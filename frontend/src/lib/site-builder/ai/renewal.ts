import { randomUUID } from "node:crypto";
import { format } from "date-fns";
import { and, desc, eq, inArray, isNotNull, lte, ne, sql } from "drizzle-orm";
import { db } from "@/lib/db";
import {
  type AiBuilderInvoiceOptions,
  type AiBuilderSubscription,
  type Invoice,
  pgAiBuilderSubscription,
  pgInvoice,
  pgLog,
  pgOrganization,
} from "@/lib/db/schema";
import { notifyUser } from "@/lib/notifications/inbox";
import simpayApi, { isApprovedPaymentStatus } from "@/lib/server/apis/simpay";
import { isFinalCardDecline } from "@/lib/server/payments/card-failure";
import { fulfillAtlasCreditsInvoice } from "./fulfill";
import { ATLAS_CREDITS_PREFIX } from "./pricing";
import {
  CHARGE_LEAD_MS,
  decideRenewal,
  declinedAttempts,
  MAX_ATTEMPTS,
} from "./renewal-policy";
import { aiSubscriptionData } from "./shared";

const LOG = "[ATLAS-CREDITS]";
const PLANS_HREF = "/criador-de-sites/novo/ia?planos=1";

type AiBuilderData = NonNullable<AiBuilderInvoiceOptions["aiBuilder"]>;
type DueSubscription = AiBuilderSubscription & { currentPeriodEnd: Date };
type Step =
  | { kind: "stop"; status: string }
  | { kind: "paid" | "reconcile" | "charge"; invoice: Invoice }
  | { kind: "fail"; attempts: number; reason: string };

/**
 * Recorrência das assinaturas do Atlas Créditos. Roda pelo agendador interno e cobra o próximo período no cartão
 * guardado no último pagamento, sem fatura para o cliente pagar nem aviso prévio. O registro em `invoices` nasce em
 * `processing` (nunca fica em aberto): serve de trava contra cobrança dupla e de histórico do pagamento.
 *
 * - Aprovado: `fulfillAtlasCreditsInvoice` estende o período a partir do fim do anterior.
 * - Recusado: tenta de novo no dia seguinte, até `MAX_ATTEMPTS`; depois a assinatura termina.
 * - Resultado incerto (timeout, pendente): fica em `processing` e nunca é cobrado de novo, só conciliado.
 */
export async function runAtlasCreditsRenewals(now = new Date()) {
  const due = await db
    .select()
    .from(pgAiBuilderSubscription)
    .where(
      and(
        inArray(pgAiBuilderSubscription.status, ["active", "past_due"]),
        ne(pgAiBuilderSubscription.plan, "free"),
        isNotNull(pgAiBuilderSubscription.currentPeriodEnd),
        lte(
          pgAiBuilderSubscription.currentPeriodEnd,
          new Date(now.getTime() + CHARGE_LEAD_MS)
        )
      )
    );
  const out: { id: string; status: string }[] = [];
  for (const subscription of due) {
    try {
      out.push({
        id: subscription.id,
        status: await renew(subscription as DueSubscription, now),
      });
    } catch (error) {
      console.error(`${LOG} falha na renovação ${subscription.id}:`, error);
      out.push({ id: subscription.id, status: "error" });
    }
  }
  return out;
}

async function renew(sub: DueSubscription, now: Date): Promise<string> {
  const step = await prepare(sub, now);
  switch (step.kind) {
    case "stop":
      return step.status;
    case "paid":
      await fulfillAtlasCreditsInvoice(step.invoice.id);
      return "paid";
    case "fail":
      return failed(sub, step.attempts, step.reason);
    case "reconcile":
      return reconcile(sub, step.invoice);
    case "charge":
      return charge(sub, step.invoice);
  }
}

const endSubscription = (id: string) =>
  db
    .update(pgAiBuilderSubscription)
    .set({ status: "canceled" })
    .where(eq(pgAiBuilderSubscription.id, id));

const setInvoiceStatus = (id: string, status: Invoice["status"]) =>
  db
    .update(pgInvoice)
    .set({ status, updatedAt: new Date() })
    .where(eq(pgInvoice.id, id));

/** Todas as faturas da assinatura, da mais nova para a mais antiga. */
const subscriptionInvoices = (
  executor: Pick<typeof db, "select">,
  sub: DueSubscription
) =>
  executor
    .select()
    .from(pgInvoice)
    .where(
      and(
        eq(pgInvoice.userId, sub.userId),
        sql`${pgInvoice.metadata}->'aiBuilder'->>'subscriptionId' = ${sub.id}`
      )
    )
    .orderBy(desc(pgInvoice.createdAt));

/** Decide o que fazer com o período e, se for cobrar, reserva a cobrança antes de falar com o gateway. */
async function prepare(sub: DueSubscription, now: Date): Promise<Step> {
  const periodStart = sub.currentPeriodEnd.toISOString();
  return db.transaction(async (tx): Promise<Step> => {
    await tx.execute(
      sql`select pg_advisory_xact_lock(hashtext(${`atlas-credits-renew:${sub.id}`}))`
    );
    const [current] = await tx
      .select()
      .from(pgAiBuilderSubscription)
      .where(eq(pgAiBuilderSubscription.id, sub.id));
    // Cancelada ou renovada por outra réplica depois da busca.
    if (
      !current ||
      (current.status !== "active" && current.status !== "past_due") ||
      current.currentPeriodEnd?.toISOString() !== periodStart
    )
      return { kind: "stop", status: "skipped" };

    const invoices = await subscriptionInvoices(tx, sub);
    const decision = decideRenewal(invoices, sub.currentPeriodEnd, now);
    if (decision.kind === "paid" || decision.kind === "reconcile")
      return decision;
    if (decision.kind === "wait")
      return { kind: "stop", status: "retry_tomorrow" };
    if (decision.kind === "fail")
      return { attempts: MAX_ATTEMPTS, kind: "fail", reason: decision.reason };
    if (decision.kind === "expire") {
      await tx
        .update(pgAiBuilderSubscription)
        .set({ status: "canceled" })
        .where(eq(pgAiBuilderSubscription.id, sub.id));
      return { kind: "stop", status: "expired" };
    }

    const { amount, data, last } = decision;
    const renewal: AiBuilderData = {
      cardToken: data.cardToken,
      credits: data.credits,
      cycle: data.cycle,
      periodStart,
      plan: data.plan,
      subscriptionId: sub.id,
    };
    const [invoice] = await tx
      .insert(pgInvoice)
      .values({
        amount,
        createdAt: now,
        currency: "BRL",
        description: `Atlas Créditos ${data.plan === "pro" ? "Pro" : "Business"} — ${data.credits} créditos/mês · ${data.cycle === "annual" ? "anual" : "mensal"} (recorrente)`,
        dueDate: sub.currentPeriodEnd,
        metadata: { aiBuilder: renewal } as Invoice["metadata"],
        orgId: last.orgId,
        reference: `${ATLAS_CREDITS_PREFIX}${randomUUID()}`,
        status: "processing",
        type: "subscription",
        userId: sub.userId,
      })
      .returning();
    return { invoice, kind: "charge" };
  });
}

async function charge(sub: DueSubscription, invoice: Invoice) {
  const cardToken = aiSubscriptionData(invoice)?.cardToken as string;
  const organization = (await db.query.pgOrganization.findFirst({
    where: eq(pgOrganization.id, invoice.orgId),
    with: { wallet: { with: { cards: true } } },
    // biome-ignore lint/suspicious/noExplicitAny: relações aninhadas do drizzle
  } as any)) as any;
  const card = organization?.wallet?.cards?.find(
    (item: { cardToken: string }) => item.cardToken === cardToken
  );
  const user = await db.query.pgUser.findFirst({
    where: (table, { eq: equals }) => equals(table.id, sub.userId),
  });
  const document = (
    user?.billingDocument ||
    organization?.document ||
    ""
  ).replace(/\D/g, "");

  // Nada foi enviado ao gateway: pode contar como tentativa sem risco de cobrança dupla.
  const missing = card
    ? document
      ? undefined
      : "CPF/CNPJ não cadastrado"
    : "o cartão foi removido da carteira";
  if (missing) return declinedCharge(sub, invoice, missing);

  try {
    await simpayApi.createCardPayment({
      bin: card.last4 || cardToken.substring(0, 6),
      brand: card.brand || "unknown",
      description: "HOSTING Assinatura Atlas Créditos",
      document,
      document_type: document.length === 14 ? "CNPJ" : "CPF",
      email: user?.email || "",
      holder_name: card.holderName || user?.name || "",
      installments: 1,
      mobile_phone: user?.billingPhone?.replace(/\D/g, "") || "",
      name: user?.name || "",
      price: invoice.amount,
      token: cardToken,
    });
  } catch (error) {
    const reason = error instanceof Error ? error.message : String(error);
    if (isFinalCardDecline(error)) return declinedCharge(sub, invoice, reason);
    // Resultado incerto: pode ter cobrado. Fica em `processing`, para conciliar, e nunca é cobrado de novo.
    const paymentId = (error as { paymentId?: string } | null)?.paymentId;
    if (paymentId)
      await db
        .update(pgInvoice)
        .set({
          metadata: {
            ...invoice.metadata,
            renewalCardPaymentId: paymentId,
          } as unknown as Invoice["metadata"],
        })
        .where(eq(pgInvoice.id, invoice.id));
    await db.insert(pgLog).values({
      description: `Assinatura ${sub.id}, fatura ${invoice.id}: ${reason}. Confira o pagamento no Simpay; a cobrança não será repetida.`,
      severity: "danger",
      title: "Atlas Créditos: cobrança recorrente sem confirmação",
      type: "account",
      userId: sub.userId,
    });
    return "payment_processing";
  }
  return approvedCharge(invoice);
}

async function approvedCharge(invoice: Invoice) {
  await setInvoiceStatus(invoice.id, "paid");
  await fulfillAtlasCreditsInvoice(invoice.id);
  return "charged";
}

async function declinedCharge(
  sub: DueSubscription,
  invoice: Invoice,
  reason: string
) {
  // `expired`, e não `failed`: a fatura recusada não pode ser paga à mão depois.
  await setInvoiceStatus(invoice.id, "expired");
  const rows = await subscriptionInvoices(db, sub);
  const attempts = declinedAttempts(
    rows,
    sub.currentPeriodEnd.toISOString()
  ).length;
  return failed(sub, attempts, reason);
}

/** Cobrança de resultado incerto: consulta o gateway, sem cobrar de novo. */
async function reconcile(sub: DueSubscription, invoice: Invoice) {
  const paymentId = (
    invoice.metadata as unknown as { renewalCardPaymentId?: string }
  ).renewalCardPaymentId;
  if (!paymentId) return "payment_processing";
  const { status } = await simpayApi.getPaymentStatus(paymentId);
  if (isApprovedPaymentStatus(status)) return approvedCharge(invoice);
  if (isFinalCardDecline({ gatewayStatus: status }))
    return declinedCharge(sub, invoice, `pagamento não aprovado (${status})`);
  return "payment_processing";
}

/** Só aqui o cliente é avisado: na primeira recusa e quando a assinatura termina por falta de pagamento. */
async function failed(sub: DueSubscription, attempts: number, reason: string) {
  console.warn(
    `${LOG} renovação ${sub.id} não paga (tentativa ${attempts}): ${reason}`
  );
  const final = attempts >= MAX_ATTEMPTS;
  if (final) await endSubscription(sub.id);
  else
    await db
      .update(pgAiBuilderSubscription)
      .set({ status: "past_due" })
      .where(
        and(
          eq(pgAiBuilderSubscription.id, sub.id),
          eq(pgAiBuilderSubscription.status, "active")
        )
      );
  if (final || attempts === 1)
    await notifyUser(sub.userId, {
      body: final
        ? "Não conseguimos cobrar sua assinatura do Criador com IA no cartão, e ela foi encerrada. Os créditos que ainda não venceram continuam no seu saldo. Para voltar, assine de novo com um cartão válido."
        : `Não conseguimos cobrar sua assinatura do Criador com IA no cartão (vencimento em ${format(sub.currentPeriodEnd, "dd/MM/yyyy")}). Vamos tentar de novo amanhã. Se preferir usar outro cartão, assine de novo com ele.`,
      email: {
        actionText: "Ver assinatura",
        severity: final ? "danger" : "warning",
      },
      href: PLANS_HREF,
      kind: "atlas_credits_renewal",
      title: final
        ? "Assinatura do Atlas Créditos encerrada"
        : "Cartão recusado na assinatura do Atlas Créditos",
    }).catch(() => {});
  return final ? "ended" : "declined";
}
