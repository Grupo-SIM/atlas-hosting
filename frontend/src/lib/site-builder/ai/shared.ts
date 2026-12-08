import type { Invoice } from "@/lib/db/schema";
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
