import { db } from "@/lib/db";
import type { Invoice } from "@/lib/db/schema";
import simpayApi, { type SimpayTracking } from "@/lib/server/apis/simpay";
import { getActiveAttribution } from "./attribution";

/** Taxa de comissão como fração (0,10 = 10%). Aceita `10` ou `0.1` na config. */
async function commissionRate(): Promise<number> {
  const config = await db.query.pgSystemConfig.findFirst();
  const raw =
    Number(process.env.AFFILIATE_COMMISSION_RATE) ||
    config?.referrerCommission ||
    10;
  return raw > 1 ? raw / 100 : raw;
}

/**
 * Atribuição de afiliado a mandar junto do pagamento da fatura.
 *
 * A comissão é calculada e creditada pela Simpay, direto na carteira do
 * afiliado (conta no nome e CPF dele): o Atlas só informa quem indicou. Fica de
 * fora o que nunca comissionou: renovação, exclusividade de template e compra
 * do próprio afiliado.
 *
 * Nunca lança: falha ao resolver o afiliado não pode barrar o pagamento do
 * cliente, só deixa a venda sem comissão (registrado no log).
 */
export async function affiliateTrackingForInvoice(
  invoice: Pick<Invoice, "id" | "metadata" | "userId">
): Promise<SimpayTracking | undefined> {
  try {
    const meta = invoice.metadata as Record<string, unknown> | null;
    if (meta?.isRenewal === true || meta?.type === "renew") return undefined;
    if (meta?.templateExclusivity) return undefined;

    const attribution = await getActiveAttribution(invoice.userId);
    if (!attribution || attribution.affiliateUserId === invoice.userId) {
      return undefined;
    }

    const affiliate = await db.query.pgUser.findFirst({
      columns: { billingDocument: true, email: true, name: true },
      where: (t, { eq }) => eq(t.id, attribution.affiliateUserId),
    });
    const cpf = affiliate?.billingDocument?.replace(/\D/g, "") ?? "";
    if (!affiliate || (cpf.length !== 11 && cpf.length !== 14)) {
      console.warn(
        `[AFFILIATE] Afiliado ${attribution.affiliateUserId} sem CPF/CNPJ cadastrado: fatura ${invoice.id} sem comissão.`
      );
      return undefined;
    }

    const { code } = await simpayApi.ensureAffiliate({
      cpf,
      email: affiliate.email,
      name: affiliate.name,
      percentageBps: Math.round((await commissionRate()) * 10_000),
    });
    return { aff: code };
  } catch (err) {
    console.error(
      `[AFFILIATE] Falha ao resolver afiliado da fatura ${invoice.id}:`,
      err
    );
    return undefined;
  }
}
