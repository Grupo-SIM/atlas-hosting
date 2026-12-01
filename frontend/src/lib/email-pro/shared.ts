import type { EmailProInvoiceData, Invoice } from "@/lib/db/schema";

/** Dados do e-mail profissional numa fatura, ou `undefined` se ela é de outra coisa. */
export function emailProData(
  invoice: Pick<Invoice, "metadata">
): EmailProInvoiceData | undefined {
  const data = (invoice.metadata as { emailPro?: EmailProInvoiceData } | null)
    ?.emailPro;
  return data?.mailboxId ? data : undefined;
}

/**
 * Fatura de e-mail profissional. É `type: "subscription"`, mas **não é plano**: o webhook não pode gravar a
 * referência como `planId` e o checkout não pode procurar plano por ela.
 */
export function isEmailProInvoice(invoice: Pick<Invoice, "metadata">): boolean {
  return Boolean(emailProData(invoice));
}

/** Metadados da fatura no formato que o checkout espera (mesmo padrão da exclusividade de template). */
export function emailProMetadata(
  data: EmailProInvoiceData
): Invoice["metadata"] {
  return {
    emailPro: data,
    whoisguard: "true",
    years: "1",
  } as unknown as Invoice["metadata"];
}
