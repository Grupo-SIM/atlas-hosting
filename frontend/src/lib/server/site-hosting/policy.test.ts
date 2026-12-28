import { describe, expect, test } from "bun:test";
import { civilDay, decideCycle, nextHostingCharge } from "./policy";
import { isSiteHostingInvoice } from "./shared";

const now = new Date("2026-12-28T15:00:00.000Z");
const base = { graceUntil: null, invoiceStatus: "pending" as const, now };

describe("decideCycle", () => {
  test("cobra uma vez por dia, mesmo com o agendador a cada 15 minutos", () => {
    expect(decideCycle(base)).toBe("charge");
    expect(decideCycle({ ...base, lastAttemptDay: "2026-12-27" })).toBe(
      "charge"
    );
    expect(decideCycle({ ...base, lastAttemptDay: civilDay(now) })).toBe(
      "wait"
    );
  });

  test("suspende só depois da carência, e nunca quem pagou ou está pagando", () => {
    const graceUntil = new Date(now.getTime() - 1);
    expect(decideCycle({ ...base, graceUntil })).toBe("suspend");
    expect(
      decideCycle({ ...base, graceUntil, lastAttemptDay: civilDay(now) })
    ).toBe("suspend");
    expect(decideCycle({ ...base, graceUntil, invoiceStatus: "paid" })).toBe(
      "apply"
    );
    expect(
      decideCycle({ ...base, graceUntil, invoiceStatus: "processing" })
    ).toBe("reconcile");
  });
});

describe("nextHostingCharge", () => {
  const dueDate = new Date("2026-12-25T15:00:00.000Z");
  test("pagar na carência mantém o dia do vencimento", () => {
    expect(
      nextHostingCharge({ dueDate, now, wasSuspended: false }).toISOString()
    ).toBe("2027-01-25T15:00:00.000Z");
  });
  test("suspenso conta de hoje", () => {
    expect(
      nextHostingCharge({ dueDate, now, wasSuspended: true }).toISOString()
    ).toBe("2027-01-28T15:00:00.000Z");
  });
  test("nunca devolve uma data que já passou", () => {
    const old = new Date("2026-08-01T00:00:00.000Z");
    expect(
      nextHostingCharge({ dueDate: old, now, wasSuspended: false }).getTime()
    ).toBeGreaterThan(now.getTime());
  });
});

test("reconhece a mensalidade (primeira e renovação) e mais nada", () => {
  // biome-ignore lint/suspicious/noExplicitAny: fixtures do teste
  const invoice = (metadata: unknown) => ({ metadata }) as any;
  expect(
    isSiteHostingInvoice(
      invoice({ siteHosting: { hostingAmountBrl: 29.9, siteId: "s" } })
    )
  ).toBe(true);
  expect(
    isSiteHostingInvoice(invoice({ siteHostingSubscriptionId: "sub" }))
  ).toBe(true);
  // Só o domínio, publicado na VPS do cliente: não há recorrência.
  expect(isSiteHostingInvoice(invoice({ siteHosting: { siteId: "s" } }))).toBe(
    false
  );
  expect(isSiteHostingInvoice(invoice({ vpsId: "6" }))).toBe(false);
  expect(isSiteHostingInvoice(invoice(null))).toBe(false);
});
