import { randomUUID } from "node:crypto";
import { format } from "date-fns";
import { and, desc, eq, isNotNull, lte, ne, sql } from "drizzle-orm";
import { db } from "@/lib/db";
import {
  type AiBuilderInvoiceOptions,
  type Invoice,
  pgAiBuilderSubscription,
  pgInvoice,
} from "@/lib/db/schema";
import { notifyUser } from "@/lib/notifications/inbox";
import { atlasCreditsConfig } from "./config";
import { ATLAS_CREDITS_PREFIX, aiQuote } from "./pricing";

const LOG = "[ATLAS-CREDITS]";
const DAY_MS = 86_400_000;

type AiBuilderData = NonNullable<AiBuilderInvoiceOptions["aiBuilder"]>;

const aiData = (invoice: Pick<Invoice, "metadata">) =>
  (invoice.metadata as AiBuilderInvoiceOptions | null)?.aiBuilder;

/**
 * Renovação das assinaturas pagas do Atlas Créditos. Roda pelo agendador interno:
 * 1. `ATLAS_CREDITS_RENEWAL_LEAD_DAYS` antes do vencimento, cria a fatura do próximo período (uma por período,
 *    com o preço atual da tabela do ambiente) e avisa o cliente no sino e por e-mail;
 * 2. na véspera, se ainda não pagou, avisa de novo.
 * O pagamento entra por `fulfillAtlasCreditsInvoice`, que estende o período a partir do fim do anterior. Sem
 * pagamento, o acesso pago termina no vencimento (o saldo que ainda não venceu continua valendo).
 */
export async function runAtlasCreditsRenewals(now = new Date()) {
  const config = atlasCreditsConfig();
  const due = await db
    .select()
    .from(pgAiBuilderSubscription)
    .where(
      and(
        eq(pgAiBuilderSubscription.status, "active"),
        ne(pgAiBuilderSubscription.plan, "free"),
        isNotNull(pgAiBuilderSubscription.currentPeriodEnd),
        sql`${pgAiBuilderSubscription.currentPeriodEnd} > ${now}`,
        lte(
          pgAiBuilderSubscription.currentPeriodEnd,
          new Date(now.getTime() + config.renewalLeadDays * DAY_MS)
        )
      )
    );
  const out: { id: string; status: string }[] = [];
  for (const subscription of due) {
    try {
      out.push({
        id: subscription.id,
        status: await renew(
          subscription.id,
          subscription.userId,
          subscription.currentPeriodEnd as Date,
          now
        ),
      });
    } catch (error) {
      console.error(`${LOG} falha na renovação ${subscription.id}:`, error);
      out.push({ id: subscription.id, status: "error" });
    }
  }
  return out;
}

async function renew(
  subscriptionId: string,
  userId: string,
  periodEnd: Date,
  now: Date
): Promise<string> {
  const periodStart = periodEnd.toISOString();
  const forSubscription = sql`${pgInvoice.metadata}->'aiBuilder'->>'subscriptionId' = ${subscriptionId}`;

  // Plano, faixa e ciclo vêm da última fatura paga da assinatura.
  const lastPaid = await db.query.pgInvoice.findFirst({
    orderBy: desc(pgInvoice.createdAt),
    where: and(
      eq(pgInvoice.userId, userId),
      eq(pgInvoice.status, "paid"),
      forSubscription
    ),
  });
  const last = lastPaid ? aiData(lastPaid) : undefined;
  if (!(lastPaid && last?.credits && last.cycle && last.plan !== "starter"))
    return "no_paid_invoice";
  const orgId = lastPaid.orgId;

  const { invoice, created } = await db.transaction(async tx => {
    await tx.execute(
      sql`select pg_advisory_xact_lock(hashtext(${`atlas-credits-renew:${subscriptionId}`}))`
    );
    const [existing] = await tx
      .select()
      .from(pgInvoice)
      .where(
        and(
          eq(pgInvoice.userId, userId),
          sql`${pgInvoice.status} in ('pending', 'processing', 'paid')`,
          forSubscription,
          sql`${pgInvoice.metadata}->'aiBuilder'->>'periodStart' = ${periodStart}`
        )
      );
    if (existing) return { created: false, invoice: existing };
    const quote = aiQuote(
      atlasCreditsConfig().plans,
      last.plan as "pro" | "business",
      last.credits as number,
      last.cycle as "monthly" | "annual"
    );
    if (!quote) return { created: false, invoice: undefined };
    const data: AiBuilderData = {
      credits: quote.credits,
      cycle: quote.cycle,
      periodStart,
      plan: quote.plan,
      subscriptionId,
    };
    const [row] = await tx
      .insert(pgInvoice)
      .values({
        amount: quote.amount,
        currency: "BRL",
        description: `Renovação Atlas Créditos ${quote.plan === "pro" ? "Pro" : "Business"} — ${quote.credits} créditos/mês · ${quote.cycle === "annual" ? "anual" : "mensal"}`,
        dueDate: periodEnd,
        metadata: { aiBuilder: data } as Invoice["metadata"],
        orgId,
        reference: `${ATLAS_CREDITS_PREFIX}${randomUUID()}`,
        status: "pending",
        type: "subscription",
        userId,
      })
      .returning();
    return { created: true, invoice: row };
  });

  if (!invoice) {
    console.warn(
      `${LOG} faixa ${last.plan}/${last.credits} não existe mais na tabela; assinatura ${subscriptionId} não renovada.`
    );
    return "tier_removed";
  }
  if (invoice.status !== "pending") return "paid_or_processing";

  const daysLeft = Math.ceil((periodEnd.getTime() - now.getTime()) / DAY_MS);
  const when = daysLeft <= 1 ? "amanhã" : `em ${daysLeft} dias`;
  const notice = {
    body: `Seu plano do Criador com IA vence ${when} (${format(periodEnd, "dd/MM/yyyy")}). Pague a renovação para continuar recebendo seus créditos mensais.`,
    email: { actionText: "Pagar renovação", severity: "warning" as const },
    href: `/checkout/${invoice.id}`,
    kind: "atlas_credits_renewal",
    title: "Renovação do Atlas Créditos",
  };

  if (created) {
    await notifyUser(userId, notice).catch(() => {});
    return "invoiced";
  }
  const data = aiData(invoice);
  if (daysLeft <= 1 && !data?.lastDayReminderSent) {
    await db
      .update(pgInvoice)
      .set({
        metadata: {
          aiBuilder: { ...data, lastDayReminderSent: true },
        } as Invoice["metadata"],
        updatedAt: now,
      })
      .where(eq(pgInvoice.id, invoice.id));
    await notifyUser(userId, notice).catch(() => {});
    return "reminded";
  }
  return "waiting_payment";
}
