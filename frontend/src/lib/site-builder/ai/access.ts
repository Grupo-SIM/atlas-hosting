import { and, asc, desc, eq, gt, inArray, isNull, or, sql } from "drizzle-orm";
import { db } from "@/lib/db";
import { isLockTimeout, limitTransaction } from "@/lib/db/limits";
import { pgAiBuilderSubscription, pgInvoice } from "@/lib/db/schema";
import { atlasCreditsConfig } from "./config";
import {
  addMonths,
  CREDIT_SCALE,
  creditBalance,
  grantCredits,
} from "./credits";

/**
 * Assinatura que dá acesso agora, ou `undefined`. O acesso pago vai até o fim do período já pago, mesmo cancelada
 * (`canceled`) ou com a renovação recusada (`past_due`). Plano pago vem antes do Free.
 */
export async function activeAiSubscription(userId: string) {
  const subscription = await db.query.pgAiBuilderSubscription.findFirst({
    orderBy: [
      asc(sql`${pgAiBuilderSubscription.plan} = 'free'`),
      desc(pgAiBuilderSubscription.createdAt),
    ],
    where: and(
      eq(pgAiBuilderSubscription.userId, userId),
      or(
        and(
          eq(pgAiBuilderSubscription.status, "active"),
          isNull(pgAiBuilderSubscription.currentPeriodEnd)
        ),
        and(
          inArray(pgAiBuilderSubscription.status, [
            "active",
            "past_due",
            "canceled",
          ]),
          gt(pgAiBuilderSubscription.currentPeriodEnd, new Date())
        )
      )
    ),
  });
  if (!subscription) return undefined;
  const config = atlasCreditsConfig();
  const now = new Date();
  {
    const day = new Intl.DateTimeFormat("en-CA", {
      day: "2-digit",
      month: "2-digit",
      timeZone: "America/Fortaleza",
      year: "numeric",
    }).format(now);
    // Cada dia de uso recebe ATLAS_CREDITS_FREE_DAILY, até ATLAS_CREDITS_FREE_MONTHLY_MAX no mês.
    const freeDays = Math.floor(config.freeMonthlyMax / config.freeDaily);
    const freeUnits = Math.round(config.freeDaily * CREDIT_SCALE);
    const reference = `free:${userId}:${day}`;
    const granted = async (source: Pick<typeof db, "execute">) => {
      const result = await source.execute(
        sql`select count(*)::int as count, coalesce(bool_or(source_reference = ${reference}), false) as today from ai_builder_credit_lots where user_id = ${userId} and source_reference like ${`free:${userId}:${day.slice(0, 7)}%`}`
      );
      const row = result.rows[0];
      return row?.today === true || Number(row?.count ?? 0) >= freeDays;
    };
    // Trava o usuário só quando há crédito a lançar (uma vez por dia), e não a cada página aberta.
    if (!(await granted(db)))
      try {
        await db.transaction(async tx => {
          await limitTransaction(tx, 5);
          await tx.execute(
            sql`select id from users where id = ${userId} for update`
          );
          if (await granted(tx)) return;
          // Inserção idempotente por dia; saldo gratuito expira à meia-noite local.
          const end = new Date(`${day}T00:00:00-03:00`);
          end.setUTCDate(end.getUTCDate() + 1);
          await tx.execute(
            sql`insert into ai_builder_credit_lots (credit_type, expires_at, granted_units, remaining_units, source_reference, user_id) values ('monthly', ${end}, ${freeUnits}, ${freeUnits}, ${reference}, ${userId}) on conflict (source_reference) do nothing`
          );
        });
      } catch (error) {
        // Outro pedido está com a trava (em geral, lançando estes mesmos créditos): a próxima página tenta de novo.
        if (!isLockTimeout(error)) throw error;
        console.warn("[AI] créditos do dia: usuário travado, tenta depois.");
      }
  }
  if (subscription.plan !== "free") {
    const invoice = await db.query.pgInvoice.findFirst({
      orderBy: desc(pgInvoice.createdAt),
      where: and(
        eq(pgInvoice.userId, userId),
        eq(pgInvoice.status, "paid"),
        sql`${pgInvoice.metadata}->'aiBuilder'->>'subscriptionId' = ${subscription.id}`
      ),
    });
    const data =
      invoice?.metadata && "aiBuilder" in invoice.metadata
        ? invoice.metadata.aiBuilder
        : undefined;
    if (invoice && data?.credits && subscription.currentPeriodEnd) {
      const start = new Date(subscription.currentPeriodEnd);
      start.setUTCMonth(
        start.getUTCMonth() - (data.cycle === "annual" ? 12 : 1)
      );
      for (let month = 0; month < (data.cycle === "annual" ? 12 : 1); month++) {
        const grantDate = new Date(start);
        grantDate.setUTCMonth(start.getUTCMonth() + month);
        if (grantDate > now) break;
        const expiry = addMonths(grantDate, config.planValidityMonths);
        if (expiry <= now) continue;
        await grantCredits({
          credits: data.credits,
          creditType: "monthly",
          expiresAt: expiry,
          sourceReference:
            month === 0
              ? invoice.reference
              : `${invoice.reference}:month:${month}`,
          userId,
        });
      }
    }
  }
  return subscription;
}

export { creditBalance };
