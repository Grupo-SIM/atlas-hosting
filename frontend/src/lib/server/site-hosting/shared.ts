import type { Invoice, SitePublishInvoiceOptions } from "@/lib/db/schema";

/** Marca a fatura de renovação da hospedagem de um site. */
export interface SiteHostingRenewalMetadata {
  /** Cartão que pagou esta fatura: vira o cartão da recorrência (`rememberSiteHostingCard`). */
  hostingCardToken?: string;
  isRenewal: true;
  /** Cobrança de cartão sem resultado definitivo: ID do gateway, para conciliar sem cobrar de novo. */
  renewalCardPaymentId?: string;
  renewalCycle: string;
  /** Lido por `fulfillSitePublishInvoice` para saber que é renovação de hospedagem. */
  siteHostingSubscriptionId: string;
}

type WithMetadata = Pick<Invoice, "metadata">;

/** Assinatura que a fatura renova; `undefined` quando não é renovação de hospedagem de site. */
export function siteHostingSubscriptionId(
  invoice: WithMetadata
): string | undefined {
  return (
    (invoice.metadata as unknown as Partial<SiteHostingRenewalMetadata> | null)
      ?.siteHostingSubscriptionId || undefined
  );
}

/**
 * Fatura que cobra a mensalidade da hospedagem de um site: a primeira (sozinha ou junto do domínio) ou uma renovação.
 * A sozinha e a renovação são `type: "subscription"`, mas **não são plano**: a referência é `SITE-…`, e procurar plano
 * por ela derruba a consulta (`plans.id` é uuid).
 */
export function isSiteHostingInvoice(invoice: WithMetadata): boolean {
  if (siteHostingSubscriptionId(invoice)) return true;
  const meta = invoice.metadata as Partial<SitePublishInvoiceOptions> | null;
  return Boolean(meta?.siteHosting?.hostingAmountBrl);
}

/** A mensalidade é recorrente no cartão: Pix e boleto não servem, porque não há como cobrar o mês seguinte. */
export const SITE_HOSTING_CARD_ONLY =
  "A hospedagem do site é uma assinatura mensal e aceita só cartão de crédito.";
