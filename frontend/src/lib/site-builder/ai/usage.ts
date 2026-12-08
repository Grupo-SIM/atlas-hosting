import { and, gte, sql } from "drizzle-orm";
import { db } from "@/lib/db";
import { pgAiBuilderUsage } from "@/lib/db/schema";

/** Início do dia de hoje em Fortaleza (mesmo relógio dos créditos grátis). */
export function startOfTodayFortaleza(now = new Date()) {
  const day = new Intl.DateTimeFormat("en-CA", {
    day: "2-digit",
    month: "2-digit",
    timeZone: "America/Fortaleza",
    year: "numeric",
  }).format(now);
  return new Date(`${day}T00:00:00-03:00`);
}

/**
 * Tokens (entrada + saída) gastos hoje por usuários do plano Free, somando todos. Serve de freio de custo:
 * passou de `ATLAS_CREDITS_FREE_GLOBAL_DAILY_TOKENS`, o Free para até a meia-noite e os planos pagos seguem.
 */
export async function freeTokensUsedToday() {
  const [row] = await db
    .select({
      tokens: sql<number>`coalesce(sum(${pgAiBuilderUsage.inputTokens} + ${pgAiBuilderUsage.outputTokens}), 0)`,
    })
    .from(pgAiBuilderUsage)
    .where(
      and(
        gte(pgAiBuilderUsage.createdAt, startOfTodayFortaleza()),
        sql`${pgAiBuilderUsage.metadata}->>'plan' = 'free'`
      )
    );
  return Number(row?.tokens ?? 0);
}
