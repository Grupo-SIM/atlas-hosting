import { and, eq, inArray, isNull, lt, ne, or, sql } from "drizzle-orm";
import { db } from "@/lib/db";
import {
  type AiBuilderInvoiceOptions,
  pgAiBuilderSubscription,
  pgInvoice,
} from "@/lib/db/schema";
import { atlasCreditsConfig } from "./config";
import { addMonths, grantCredits } from "./credits";

/**
 * Entrega de uma fatura `ATLAS-CREDITS-*` paga: ativa a assinatura e concede o primeiro lote, ou concede o
 * pacote extra. Chamada por todos os caminhos de pagamento (webhook, cartão e, nos pacotes, Pix e boleto) via
 * `fulfillSitePublishInvoice`, e pela cobrança recorrente (`renewal.ts`). É idempotente: o lote usa a referência
 * da fatura como chave única e o período só avança.
 */
export async function fulfillAtlasCreditsInvoice(
  invoiceId: string
): Promise<{ ok: boolean; reason?: string }> {
  const invoice = await db.query.pgInvoice.findFirst({
    where: eq(pgInvoice.id, invoiceId),
  });
  if (!invoice) return { ok: false, reason: "fatura não encontrada" };
  if (invoice.status !== "paid")
    return { ok: false, reason: `fatura em ${invoice.status}` };

  const config = atlasCreditsConfig();
  const metadata = invoice.metadata as AiBuilderInvoiceOptions;

  const subscription = metadata.aiBuilder;
  if (subscription?.subscriptionId && subscription.credits) {
    const months = subscription.cycle === "annual" ? 12 : 1;
    // Primeira fatura: o período começa na criação dela. Renovação: no fim do período anterior.
    const periodStart = subscription.periodStart
      ? new Date(subscription.periodStart)
      : invoice.createdAt;
    const periodEnd = addMonths(periodStart, months);
    // Só avança: entregar de novo uma fatura antiga (webhook atrasado) não encurta o período nem reativa uma
    // assinatura cancelada. Cancelada durante a cobrança da renovação: usa o período pago e não renova mais.
    const [advanced] = await db
      .update(pgAiBuilderSubscription)
      .set({
        currentPeriodEnd: periodEnd,
        status: sql`case when ${pgAiBuilderSubscription.status} = 'canceled' then 'canceled' else 'active' end`,
      })
      .where(
        and(
          eq(pgAiBuilderSubscription.id, subscription.subscriptionId),
          or(
            isNull(pgAiBuilderSubscription.currentPeriodEnd),
            lt(pgAiBuilderSubscription.currentPeriodEnd, periodEnd)
          )
        )
      )
      .returning({ id: pgAiBuilderSubscription.id });
    // Assinou outro plano: o anterior para de renovar, senão o cartão seria cobrado pelos dois.
    if (advanced && !subscription.periodStart)
      await db
        .update(pgAiBuilderSubscription)
        .set({ status: "canceled" })
        .where(
          and(
            eq(pgAiBuilderSubscription.userId, invoice.userId),
            ne(pgAiBuilderSubscription.id, advanced.id),
            ne(pgAiBuilderSubscription.plan, "free"),
            inArray(pgAiBuilderSubscription.status, ["active", "past_due"])
          )
        );
    // Renovação cobrada pouco antes do vencimento: o lote do novo período sai quando ele começar, em
    // `activeAiSubscription` (mesma chave, então não duplica). Anual: os meses seguintes também saem lá.
    if (periodStart.getTime() <= Date.now())
      await grantCredits({
        credits: subscription.credits,
        creditType: "monthly",
        expiresAt: addMonths(periodStart, config.planValidityMonths),
        sourceReference: invoice.reference,
        userId: invoice.userId,
      });
    return { ok: true };
  }

  const topup = metadata.aiBuilderTopup;
  if (topup?.credits) {
    await grantCredits({
      credits: topup.credits,
      creditType: "topup",
      expiresAt: addMonths(new Date(), config.topupValidityMonths),
      sourceReference: invoice.reference,
      userId: invoice.userId,
    });
    return { ok: true };
  }

  return { ok: false, reason: "fatura sem dados do Atlas Créditos" };
}
