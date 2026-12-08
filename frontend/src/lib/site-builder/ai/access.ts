import { and, desc, eq, sql } from "drizzle-orm";
import { db } from "@/lib/db";
import { pgAiBuilderSubscription, pgInvoice } from "@/lib/db/schema";
import { atlasCreditsConfig } from "./config";
import {
  addMonths,
  CREDIT_SCALE,
  creditBalance,
  grantCredits,
} from "./credits";

export async function activeAiSubscription(userId: string) {
  const subscription = await db.query.pgAiBuilderSubscription.findFirst({
    orderBy: desc(pgAiBuilderSubscription.createdAt),
    where: and(
      eq(pgAiBuilderSubscription.status, "active"),
      eq(pgAiBuilderSubscription.userId, userId),
      sql`(${pgAiBuilderSubscription.currentPeriodEnd} is null or ${pgAiBuilderSubscription.currentPeriodEnd} > now())`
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
    await db.transaction(async tx => {
      await tx.execute(
        sql`select id from users where id = ${userId} for update`
      );
      const result = await tx.execute(
        sql`select count(*)::int as count from ai_builder_credit_lots where user_id = ${userId} and source_reference like ${`free:${userId}:${day.slice(0, 7)}%`}`
      );
      if (Number(result.rows[0]?.count ?? 0) < freeDays) {
        // Inserção idempotente por dia; saldo gratuito expira à meia-noite local.
        const end = new Date(`${day}T00:00:00-03:00`);
        end.setUTCDate(end.getUTCDate() + 1);
        await tx.execute(
          sql`insert into ai_builder_credit_lots (credit_type, expires_at, granted_units, remaining_units, source_reference, user_id) values ('monthly', ${end}, ${freeUnits}, ${freeUnits}, ${`free:${userId}:${day}`}, ${userId}) on conflict (source_reference) do nothing`
        );
      }
    });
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
