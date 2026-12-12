import { expect, test } from "bun:test";
import {
  type AiSubscriptionInvoice,
  decideRenewal,
  MAX_ATTEMPTS,
} from "./renewal-policy";

const end = new Date("2026-11-20T12:00:00Z");
const hours = (n: number) => new Date(end.getTime() + n * 3_600_000);

const row = (
  status: AiSubscriptionInvoice["status"],
  patch: {
    amount?: number;
    cardToken?: string;
    createdAt?: Date;
    originalAmount?: number;
    renewal?: boolean;
  } = {}
) =>
  ({
    amount: patch.amount ?? 50,
    createdAt: patch.createdAt ?? new Date("2026-10-20T12:00:00Z"),
    metadata: {
      aiBuilder: {
        cardToken: "cardToken" in patch ? patch.cardToken : "tok",
        credits: 100,
        cycle: "monthly",
        periodStart: patch.renewal ? end.toISOString() : undefined,
        plan: "pro",
        subscriptionId: "sub",
      },
    },
    originalAmount: patch.originalAmount ?? null,
    reference: "ATLAS-CREDITS-x",
    status,
  }) as unknown as AiSubscriptionInvoice;

const first = row("paid");

test("no vencimento cobra o valor contratado no cartão do último pagamento", () => {
  const decision = decideRenewal([first], end, hours(-0.5));
  expect(decision).toMatchObject({
    amount: 50,
    data: { cardToken: "tok", credits: 100 },
    kind: "charge",
  });
});

test("voucher da primeira cobrança não vale na recorrência", () => {
  const discounted = row("paid", { amount: 10, originalAmount: 50 });
  expect(decideRenewal([discounted], end, end)).toMatchObject({ amount: 50 });
});

test("período pago ou com cobrança sem resultado nunca é cobrado de novo", () => {
  expect(
    decideRenewal([row("paid", { renewal: true }), first], end, end).kind
  ).toBe("paid");
  const pending = [row("processing", { renewal: true }), first];
  expect(decideRenewal(pending, end, end).kind).toBe("reconcile");
  expect(decideRenewal(pending, end, hours(24 * 30)).kind).toBe("reconcile");
});

test("cartão recusado: espera um dia, tenta de novo e desiste no limite", () => {
  const declined = row("expired", { createdAt: end, renewal: true });
  expect(decideRenewal([declined, first], end, hours(23)).kind).toBe("wait");
  expect(decideRenewal([declined, first], end, hours(24)).kind).toBe("charge");
  const all = Array.from({ length: MAX_ATTEMPTS }, () => declined);
  expect(decideRenewal([...all, first], end, hours(72)).kind).toBe("fail");
});

test("sem cartão salvo ou vencida há muito tempo, não cobra", () => {
  const noCard = row("paid", { cardToken: undefined });
  expect(decideRenewal([noCard], end, end).kind).toBe("fail");
  expect(decideRenewal([first], end, hours(24 * 8)).kind).toBe("expire");
});
