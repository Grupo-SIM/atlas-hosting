import type { AiBuilderInvoiceOptions, Invoice } from "@/lib/db/schema";
import { ATLAS_CREDITS_PREFIX } from "./pricing";

/**
 * Fatura do Atlas Créditos (`ATLAS-CREDITS-<id>`): assinatura do Criador com IA (`metadata.aiBuilder`) ou
 * pacote de créditos extras (`metadata.aiBuilderTopup`). É `type: "subscription"`, mas **não é plano**: o
 * webhook não pode gravá-la como `planId` e o checkout não pode procurar plano pela referência.
 */
export function isAtlasCreditsInvoice(
  invoice: Pick<Invoice, "reference">
): boolean {
  return invoice.reference?.startsWith(ATLAS_CREDITS_PREFIX) ?? false;
}

/** Dados da assinatura, quando a fatura é de assinatura do Atlas Créditos (não de pacote extra). */
export function aiSubscriptionData(
  invoice: Pick<Invoice, "metadata" | "reference">
): AiBuilderInvoiceOptions["aiBuilder"] {
  if (!isAtlasCreditsInvoice(invoice)) return undefined;
  return (invoice.metadata as AiBuilderInvoiceOptions | null)?.aiBuilder;
}

/** Assinatura é recorrente no cartão: Pix e boleto não servem, porque não há como cobrar o período seguinte. */
export const AI_SUBSCRIPTION_CARD_ONLY =
  "A assinatura do Atlas Créditos é recorrente e aceita só cartão de crédito.";
