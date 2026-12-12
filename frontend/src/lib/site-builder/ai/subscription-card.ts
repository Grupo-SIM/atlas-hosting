import { eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { type Invoice, pgInvoice } from "@/lib/db/schema";
import { aiSubscriptionData } from "./shared";

/**
 * Guarda na fatura da assinatura o cartão usado no pagamento: é nele que `renewal.ts` cobra os próximos períodos.
 * Não faz nada em faturas que não são de assinatura do Atlas Créditos.
 */
export async function rememberAiSubscriptionCard(
  invoice: Pick<Invoice, "id" | "metadata" | "reference">,
  cardToken: string | undefined
): Promise<void> {
  if (!(cardToken && aiSubscriptionData(invoice))) return;
  // Relê a fatura: o checkout acabou de gravar outros campos nos metadados.
  const fresh = await db.query.pgInvoice.findFirst({
    where: eq(pgInvoice.id, invoice.id),
  });
  const data = fresh && aiSubscriptionData(fresh);
  if (!(fresh && data)) return;
  await db
    .update(pgInvoice)
    .set({
      metadata: {
        ...fresh.metadata,
        aiBuilder: { ...data, cardToken },
      } as Invoice["metadata"],
    })
    .where(eq(pgInvoice.id, invoice.id));
}
