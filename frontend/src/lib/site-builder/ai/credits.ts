import { and, asc, eq, gt, sql } from "drizzle-orm";
import { db } from "@/lib/db";
import { limitTransaction } from "@/lib/db/limits";
import { pgAiBuilderCreditLedger, pgAiBuilderCreditLot } from "@/lib/db/schema";
import { atlasCreditsConfig } from "./config";
import { billableInputTokens } from "./pricing";

export const CREDIT_SCALE = 100;
const units = (credits: number) =>
  Math.max(1, Math.ceil(credits * CREDIT_SCALE));

/** Estimativa antes de chamar o provedor; sem saldo para ela, a chamada nem sai. */
export function estimateCreditCost(prompt: string) {
  const { cost } = atlasCreditsConfig();
  const complexity = prompt.length / cost.estimateCharsPerCredit;
  const integration =
    /login|pagamento|banco|api|autentica|formulário|dashboard/i.test(prompt)
      ? cost.estimateIntegration
      : 0;
  return Math.min(
    cost.estimateMax,
    Math.max(cost.min, cost.min + complexity + integration)
  );
}

/** Custo real de uma mensagem. `cachedInputTokens`: parte da entrada lida do cache, que conta só 10%. */
export function actualCreditCost(
  inputTokens: number,
  outputTokens: number,
  toolCalls: number,
  cachedInputTokens = 0
) {
  const { cost } = atlasCreditsConfig();
  return Math.min(
    cost.max,
    Math.max(
      cost.min,
      cost.min +
        billableInputTokens(inputTokens, cachedInputTokens) /
          cost.inputTokensPerCredit +
        outputTokens / cost.outputTokensPerCredit +
        toolCalls * cost.perToolCall
    )
  );
}

/** Soma meses em UTC (validade dos lotes). */
export function addMonths(date: Date, months: number) {
  const result = new Date(date);
  result.setUTCMonth(result.getUTCMonth() + months);
  return result;
}

export async function creditBalance(userId: string) {
  const [row] = await db
    .select({
      units: sql<number>`coalesce(sum(${pgAiBuilderCreditLot.remainingUnits}), 0)`,
    })
    .from(pgAiBuilderCreditLot)
    .where(
      and(
        eq(pgAiBuilderCreditLot.userId, userId),
        gt(pgAiBuilderCreditLot.remainingUnits, 0),
        gt(pgAiBuilderCreditLot.expiresAt, new Date())
      )
    );
  return Math.max(0, Number(row?.units ?? 0) / CREDIT_SCALE);
}

/**
 * `true` quando o saldo é só a cota grátis de hoje (e sobras dela): nada vence depois da próxima meia-noite, como
 * vencem os créditos de plano e de pacote.
 */
export async function onlyFreeCredits(userId: string) {
  const lasting = await db.$count(
    pgAiBuilderCreditLot,
    and(
      eq(pgAiBuilderCreditLot.userId, userId),
      gt(pgAiBuilderCreditLot.remainingUnits, 0),
      gt(pgAiBuilderCreditLot.expiresAt, new Date(Date.now() + 86_400_000))
    )
  );
  return lasting === 0;
}

export async function grantCredits(input: {
  creditType: "monthly" | "topup" | "refund";
  credits: number;
  expiresAt: Date;
  metadata?: Record<string, unknown>;
  sourceReference: string;
  userId: string;
}) {
  const creditUnits = units(input.credits);
  const [lot] = await db
    .insert(pgAiBuilderCreditLot)
    .values({
      creditType: input.creditType,
      expiresAt: input.expiresAt,
      grantedUnits: creditUnits,
      remainingUnits: creditUnits,
      sourceReference: input.sourceReference,
      userId: input.userId,
    })
    .onConflictDoNothing({ target: pgAiBuilderCreditLot.sourceReference })
    .returning({ id: pgAiBuilderCreditLot.id });
  if (lot) {
    await db
      .insert(pgAiBuilderCreditLedger)
      .values({
        deltaUnits: creditUnits,
        metadata: { ...input.metadata, creditType: input.creditType },
        reason: "grant",
        requestId: `grant:${input.sourceReference}`,
        userId: input.userId,
      })
      .onConflictDoNothing({ target: pgAiBuilderCreditLedger.requestId });
  }
  return Boolean(lot);
}

/**
 * Consome lotes mais próximos do vencimento, como uma carteira de créditos. Os lotes ficam travados
 * (`FOR UPDATE`) até o fim da transação, então dois pedidos ao mesmo tempo não gastam o mesmo saldo.
 * Com `partial`, cobra o que houver quando o saldo não cobre tudo (acerto depois do uso).
 */
export async function consumeCredits(input: {
  credits: number;
  metadata?: Record<string, unknown>;
  partial?: boolean;
  reason: string;
  requestId: string;
  userId: string;
}) {
  const wanted = units(input.credits);
  return db.transaction(async tx => {
    await limitTransaction(tx);
    const lots = await tx
      .select()
      .from(pgAiBuilderCreditLot)
      .where(
        and(
          eq(pgAiBuilderCreditLot.userId, input.userId),
          gt(pgAiBuilderCreditLot.remainingUnits, 0),
          gt(pgAiBuilderCreditLot.expiresAt, new Date())
        )
      )
      .orderBy(
        asc(pgAiBuilderCreditLot.expiresAt),
        asc(pgAiBuilderCreditLot.createdAt)
      )
      .for("update");
    const available = lots.reduce((sum, lot) => sum + lot.remainingUnits, 0);
    if (available < wanted && !input.partial)
      return { balance: available / CREDIT_SCALE, ok: false as const };
    const needed = Math.min(wanted, available);
    let left = needed;
    /** Vencimento do último lote usado: a devolução de uma reserva volta com ele. */
    let latestExpiry: Date | undefined;
    for (const lot of lots) {
      if (!left) break;
      const take = Math.min(left, lot.remainingUnits);
      await tx
        .update(pgAiBuilderCreditLot)
        .set({
          remainingUnits: sql`${pgAiBuilderCreditLot.remainingUnits} - ${take}`,
        })
        .where(eq(pgAiBuilderCreditLot.id, lot.id));
      left -= take;
      latestExpiry = lot.expiresAt;
    }
    if (needed)
      await tx
        .insert(pgAiBuilderCreditLedger)
        .values({
          deltaUnits: -needed,
          metadata: input.metadata,
          reason: input.reason,
          requestId: input.requestId,
          userId: input.userId,
        })
        .onConflictDoNothing({ target: pgAiBuilderCreditLedger.requestId });
    return {
      balance: (available - needed) / CREDIT_SCALE,
      charged: needed / CREDIT_SCALE,
      latestExpiry,
      ok: true as const,
    };
  });
}

/** Devolve créditos de uma reserva (lote `refund`, idempotente por `requestId`). */
export async function refundCredits(input: {
  credits: number;
  expiresAt: Date;
  requestId: string;
  userId: string;
}) {
  if (input.credits <= 0) return false;
  return grantCredits({
    credits: input.credits,
    creditType: "refund",
    expiresAt: input.expiresAt,
    sourceReference: `refund:${input.requestId}`,
    userId: input.userId,
  });
}
