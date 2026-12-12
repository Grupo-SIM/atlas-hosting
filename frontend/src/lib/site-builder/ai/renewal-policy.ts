import type { AiBuilderInvoiceOptions, Invoice } from "@/lib/db/schema";
import { aiSubscriptionData } from "./shared";

const HOUR_MS = 3_600_000;
const DAY_MS = 24 * HOUR_MS;
/** Cobra um pouco antes do fim do período, para o acesso não cair entre duas rodadas do agendador. */
export const CHARGE_LEAD_MS = HOUR_MS;
/** Cartão recusado: uma tentativa por dia, até este total; depois a assinatura termina. */
export const MAX_ATTEMPTS = 3;
/** Assinatura vencida há mais tempo que isso nunca é cobrada (ex.: agendador parado): só termina. */
const MAX_OVERDUE_MS = 7 * DAY_MS;

export type AiSubscriptionInvoice = Pick<
  Invoice,
  | "amount"
  | "createdAt"
  | "metadata"
  | "originalAmount"
  | "reference"
  | "status"
>;

export type RenewalDecision<T> =
  /** O período já foi pago: falta só entregar. */
  | { kind: "paid"; invoice: T }
  /** Há uma cobrança sem resultado: só conciliar. */
  | { kind: "reconcile"; invoice: T }
  | { kind: "wait" }
  | { kind: "expire" }
  | { kind: "fail"; reason: string }
  | {
      amount: number;
      data: NonNullable<AiBuilderInvoiceOptions["aiBuilder"]>;
      kind: "charge";
      last: T;
    };

/** Cobranças recusadas do período (a fatura recusada fica `expired`, com o cartão usado). */
export function declinedAttempts<T extends AiSubscriptionInvoice>(
  invoices: T[],
  periodStart: string
): T[] {
  return invoices.filter(row => {
    const data = aiSubscriptionData(row);
    return (
      row.status === "expired" &&
      data?.periodStart === periodStart &&
      Boolean(data.cardToken)
    );
  });
}

/**
 * O que fazer com uma assinatura que chegou ao fim do período. `invoices` são todas as faturas dela, da mais nova
 * para a mais antiga. Plano, faixa, ciclo, valor e cartão vêm do último pagamento: cobra o que foi contratado.
 */
export function decideRenewal<T extends AiSubscriptionInvoice>(
  invoices: T[],
  periodEnd: Date,
  now: Date
): RenewalDecision<T> {
  const periodStart = periodEnd.toISOString();
  const cycle = invoices.filter(
    row => aiSubscriptionData(row)?.periodStart === periodStart
  );
  const paid = cycle.find(row => row.status === "paid");
  if (paid) return { invoice: paid, kind: "paid" };
  const processing = cycle.find(row => row.status === "processing");
  if (processing) return { invoice: processing, kind: "reconcile" };
  if (periodEnd.getTime() < now.getTime() - MAX_OVERDUE_MS)
    return { kind: "expire" };

  const last = invoices.find(row => row.status === "paid");
  const data = last && aiSubscriptionData(last);
  if (!(last && data?.credits && data.cycle && data.plan !== "starter"))
    return { kind: "fail", reason: "assinatura sem pagamento anterior" };
  if (!data.cardToken)
    return { kind: "fail", reason: "assinatura sem cartão salvo" };

  const declined = declinedAttempts(cycle, periodStart);
  if (declined.length >= MAX_ATTEMPTS)
    return { kind: "fail", reason: "tentativas esgotadas" };
  if (declined[0] && now.getTime() - declined[0].createdAt.getTime() < DAY_MS)
    return { kind: "wait" };
  return {
    // Sem o desconto de voucher, que vale só para a primeira cobrança.
    amount: last.originalAmount ?? last.amount,
    data,
    kind: "charge",
    last,
  };
}
