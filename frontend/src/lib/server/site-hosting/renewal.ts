import { addDays, format } from "date-fns";
import { and, eq, sql } from "drizzle-orm";
import { db } from "@/lib/db";
import {
  type BuilderHostingConfig,
  type BuilderHostingSubscription,
  type Invoice,
  pgBuilderHostingSubscription,
  pgBuilderPublication,
  pgBuilderSite,
  pgInvoice,
  pgLog,
  pgOrganization,
} from "@/lib/db/schema";
import { notifyUser } from "@/lib/notifications/inbox";
import simpayApi, { isApprovedPaymentStatus } from "@/lib/server/apis/simpay";
import { isManagedApex } from "@/lib/server/domains/cloudflare-dns";
import { isFinalCardDecline } from "@/lib/server/payments/card-failure";
import { getAtlasHostingConfig } from "@/lib/site-builder/config";
import { suspendSite } from "@/lib/site-builder/deploySite";
import { runPublish, savePublication } from "@/lib/site-builder/runPublish";
import { takeDown } from "@/lib/site-builder/takedown";
import { resolveTarget, sanitize } from "@/lib/site-builder/target";
import { toBrl } from "@/lib/utils";
import { civilDay, decideCycle, nextHostingCharge } from "./policy";
import {
  isSiteHostingInvoice,
  type SiteHostingRenewalMetadata,
  siteHostingSubscriptionId,
} from "./shared";

const LOG_PREFIX = "[SITE-HOSTING]";
const SUBSCRIPTIONS_HREF = "/minhas-assinaturas";

/** Muda só as chaves dadas do `config`: o cliente pode cancelar enquanto a cobrança roda. `null` limpa a chave. */
export const mergeHostingConfig = (patch: BuilderHostingConfig) =>
  sql`(${pgBuilderHostingSubscription.config}::jsonb || ${JSON.stringify(patch)}::jsonb)::json`;

const mergeInvoiceMetadata = (patch: Partial<SiteHostingRenewalMetadata>) =>
  sql`(${pgInvoice.metadata}::jsonb || ${JSON.stringify(patch)}::jsonb)::json`;

const findSubscription = (id: string) =>
  db.query.pgBuilderHostingSubscription.findFirst({
    where: eq(pgBuilderHostingSubscription.id, id),
  });

const findPublication = (siteId: string) =>
  db.query.pgBuilderPublication.findFirst({
    where: eq(pgBuilderPublication.siteId, siteId),
  });

async function siteName(siteId: string): Promise<string> {
  const [site] = await db
    .select({ name: pgBuilderSite.name })
    .from(pgBuilderSite)
    .where(eq(pgBuilderSite.id, siteId))
    .limit(1);
  return site?.name ?? "";
}

/**
 * Guarda na fatura o cartão que pagou a mensalidade: a entrega (`fulfillSitePublishInvoice`) passa ele para a
 * assinatura, que cobra os próximos meses nele. Não faz nada nas outras faturas.
 */
export async function rememberSiteHostingCard(
  invoice: Pick<Invoice, "id" | "metadata">,
  cardToken: string | undefined
): Promise<void> {
  if (!(cardToken && isSiteHostingInvoice(invoice))) return;
  await db
    .update(pgInvoice)
    .set({ metadata: mergeInvoiceMetadata({ hostingCardToken: cardToken }) })
    .where(eq(pgInvoice.id, invoice.id));
}

/**
 * Fatura do ciclo atual, criada no máximo uma vez por `(assinatura, ciclo)`.
 * Mesmo padrão do `ensureRenewalInvoice` das VPS: lock consultivo na transação
 * e busca por `metadata`, então duas réplicas não emitem faturas duplicadas.
 */
export async function ensureSiteHostingInvoice(
  sub: BuilderHostingSubscription
): Promise<Invoice> {
  return db.transaction(async tx => {
    await tx.execute(
      sql`select pg_advisory_xact_lock(hashtext(${`site-hosting-invoice:${sub.id}`}))`
    );
    const cycle = sub.nextChargeDate.toISOString();
    const [existing] = await tx
      .select()
      .from(pgInvoice)
      .where(
        and(
          eq(pgInvoice.userId, sub.userId),
          sql`${pgInvoice.status} in ('pending', 'processing', 'paid')`,
          sql`${pgInvoice.metadata}->>'siteHostingSubscriptionId' = ${sub.id}`,
          sql`${pgInvoice.metadata}->>'renewalCycle' = ${cycle}`
        )
      );
    if (existing) return existing;

    const [site] = await tx
      .select({ name: pgBuilderSite.name })
      .from(pgBuilderSite)
      .where(eq(pgBuilderSite.id, sub.siteId))
      .limit(1);

    const [invoice] = await tx
      .insert(pgInvoice)
      .values({
        amount: sub.amountBrl,
        currency: "BRL",
        description: `Hospedagem do site ${site?.name ?? ""} — 1 mês`,
        dueDate: addDays(sub.nextChargeDate, 1),
        metadata: {
          isRenewal: true,
          renewalCycle: cycle,
          siteHostingSubscriptionId: sub.id,
        } as unknown as Invoice["metadata"],
        orgId: sub.orgId,
        reference: `SITE-REN-${sub.id}-${cycle}`,
        status: "pending",
        type: "subscription",
        userId: sub.userId,
      })
      .returning();
    return invoice;
  });
}

/** Aviso antes de renovar, uma vez por ciclo. Sem cartão salvo, leva direto ao pagamento. */
export async function remindSiteHosting(
  sub: BuilderHostingSubscription
): Promise<"reminded" | "skipped"> {
  const cycle = sub.nextChargeDate.toISOString();
  if (sub.config?.cancelAtPeriodEnd || sub.config?.reminderCycle === cycle)
    return "skipped";
  const hasCard = Boolean(sub.config?.cardToken);
  const invoice = hasCard ? undefined : await ensureSiteHostingInvoice(sub);
  // Marca antes de enviar: se o e-mail falhar, não repete a cada 15 minutos.
  await db
    .update(pgBuilderHostingSubscription)
    .set({ config: mergeHostingConfig({ reminderCycle: cycle }) })
    .where(eq(pgBuilderHostingSubscription.id, sub.id));
  const when = format(sub.nextChargeDate, "dd/MM/yyyy");
  const what = `A hospedagem do site "${await siteName(sub.siteId)}" renova em ${when}, por ${toBrl(sub.amountBrl)}.`;
  await notifyUser(sub.userId, {
    body: hasCard
      ? `${what} A cobrança é automática no cartão da assinatura.`
      : `${what} Não há cartão salvo: pague pelo link para o site continuar no ar.`,
    email: {
      actionText: hasCard ? "Ver assinatura" : "Pagar agora",
      severity: hasCard ? "info" : "warning",
    },
    href: invoice ? `/checkout/${invoice.id}` : SUBSCRIPTIONS_HREF,
    kind: "site_hosting_reminder",
    title: "Sua hospedagem renova em breve",
  }).catch(() => {});
  return "reminded";
}

/**
 * Cobra (ou confere) o ciclo vencido de uma assinatura de hospedagem.
 *
 * - pago: avança o próximo vencimento e, se o site estava suspenso, republica;
 * - recusado: marca `past_due`, abre a carência e tenta de novo no dia seguinte;
 * - carência vencida: suspende o site (arquivos e DNS ficam intactos);
 * - cancelada pelo cliente: encerra no fim do mês pago, sem cobrar.
 */
export async function chargeSiteHostingCycle(
  subscriptionId: string,
  now = new Date()
): Promise<string> {
  // Relê: o cliente pode ter pago ou cancelado depois da busca do agendador.
  const sub = await findSubscription(subscriptionId);
  if (!sub || (sub.status !== "active" && sub.status !== "past_due"))
    return "skipped";

  if (sub.config?.cancelAtPeriodEnd) {
    if (sub.nextChargeDate.getTime() > now.getTime()) return "cancel_scheduled";
    const ended = await endSiteHosting(sub, now);
    if (!ended.ok) return "cancel_failed";
    await notifyUser(sub.userId, {
      body: `A hospedagem do site "${await siteName(sub.siteId)}" foi encerrada no fim do mês pago, como você pediu. O conteúdo continua salvo no editor.`,
      href: "/criador-de-sites",
      kind: "site_hosting_ended",
      title: "Hospedagem encerrada",
    }).catch(() => {});
    return "cancelled";
  }

  const invoice = await ensureSiteHostingInvoice(sub);
  const step = decideCycle({
    graceUntil: sub.graceUntil,
    invoiceStatus: invoice.status,
    lastAttemptDay: sub.config?.lastAttemptDay,
    now,
  });
  switch (step) {
    case "apply":
      await applySiteHostingRenewal(invoice);
      return "charged";
    case "reconcile":
      return reconcile(sub, invoice, now);
    case "suspend":
      return suspendOverdue(
        sub,
        invoice,
        sub.config?.lastFailure ?? "fatura em aberto após a carência"
      );
    case "wait":
      return "retry_tomorrow";
    case "charge":
      return charge(sub, invoice, now);
  }
}

async function charge(
  sub: BuilderHostingSubscription,
  invoice: Invoice,
  now: Date
): Promise<string> {
  const cardToken = sub.config?.cardToken;
  if (!cardToken)
    return markPastDue(sub, invoice, now, "não há cartão salvo na assinatura");

  const organization = (await db.query.pgOrganization.findFirst({
    where: eq(pgOrganization.id, sub.orgId),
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
  if (!card)
    return markPastDue(
      sub,
      invoice,
      now,
      "o cartão da assinatura foi removido da carteira"
    );
  if (!document)
    return markPastDue(sub, invoice, now, "falta o CPF/CNPJ no cadastro");
  // Voucher integral reservado: não há o que cobrar, o cliente confirma no checkout.
  if (invoice.amount <= 0)
    return markPastDue(sub, invoice, now, "voucher aguardando confirmação");

  // Reserva antes de falar com o gateway: o checkout aberto do cliente ou outra réplica não cobra a mesma fatura.
  const [claimed] = await db
    .update(pgInvoice)
    .set({ status: "processing", updatedAt: now })
    .where(
      and(
        eq(pgInvoice.id, invoice.id),
        eq(pgInvoice.status, "pending"),
        eq(pgInvoice.amount, invoice.amount)
      )
    )
    .returning({ id: pgInvoice.id });
  if (!claimed) return "payment_processing";

  try {
    await simpayApi.createCardPayment({
      bin: card.last4 || cardToken.substring(0, 6),
      brand: card.brand || "unknown",
      description: "HOSTING Renovação hospedagem de site",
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
    if (isFinalCardDecline(error))
      return declined(sub, invoice, now, sanitize(error));
    // Resultado incerto: pode ter cobrado. A fatura fica em `processing`, para conciliar, e nunca é cobrada de novo.
    const paymentId = (error as { paymentId?: string } | null)?.paymentId;
    if (paymentId)
      await db
        .update(pgInvoice)
        .set({
          metadata: mergeInvoiceMetadata({ renewalCardPaymentId: paymentId }),
        })
        .where(eq(pgInvoice.id, invoice.id));
    await db.insert(pgLog).values({
      description: `Assinatura ${sub.id}, fatura ${invoice.id}: ${sanitize(error)}. Confira o pagamento no Simpay; a cobrança não será repetida.`,
      severity: "danger",
      title: "Hospedagem de site: cobrança recorrente sem confirmação",
      type: "hosting",
      userId: sub.userId,
    });
    return "payment_processing";
  }
  return approved(invoice);
}

async function approved(invoice: Invoice): Promise<string> {
  await db
    .update(pgInvoice)
    .set({ status: "paid", updatedAt: new Date() })
    .where(eq(pgInvoice.id, invoice.id));
  await applySiteHostingRenewal({ ...invoice, status: "paid" });
  return "charged";
}

async function declined(
  sub: BuilderHostingSubscription,
  invoice: Invoice,
  now: Date,
  reason: string
): Promise<string> {
  // Volta a `pending`: o cliente pode pagar a mesma fatura com outro cartão.
  await db
    .update(pgInvoice)
    .set({
      metadata: sql`(${pgInvoice.metadata}::jsonb - 'renewalCardPaymentId')::json`,
      status: "pending",
      updatedAt: now,
    })
    .where(
      and(eq(pgInvoice.id, invoice.id), eq(pgInvoice.status, "processing"))
    );
  return markPastDue(sub, invoice, now, reason);
}

/** Cobrança de resultado incerto: consulta o gateway, sem cobrar de novo. */
async function reconcile(
  sub: BuilderHostingSubscription,
  invoice: Invoice,
  now: Date
): Promise<string> {
  const paymentId = (invoice.metadata as unknown as SiteHostingRenewalMetadata)
    .renewalCardPaymentId;
  // Sem ID: o cliente está no checkout, ou o gateway não respondeu (já registrado no log do admin).
  if (!paymentId) return "payment_processing";
  const { status } = await simpayApi.getPaymentStatus(paymentId);
  if (isApprovedPaymentStatus(status)) return approved(invoice);
  if (isFinalCardDecline({ gatewayStatus: status }))
    return declined(sub, invoice, now, `pagamento não aprovado (${status})`);
  return "payment_processing";
}

/** Abre (ou mantém) a carência; passado o prazo, suspende o site. Avisa o cliente só na primeira falha. */
async function markPastDue(
  sub: BuilderHostingSubscription,
  invoice: Invoice,
  now: Date,
  reason: string
): Promise<string> {
  const { hostingGraceDays } = getAtlasHostingConfig();
  const graceUntil = sub.graceUntil ?? addDays(now, hostingGraceDays);

  if (graceUntil.getTime() <= now.getTime())
    return suspendOverdue(sub, invoice, reason);

  await db
    .update(pgBuilderHostingSubscription)
    .set({
      config: mergeHostingConfig({
        lastAttemptDay: civilDay(now),
        lastFailure: reason,
      }),
      failureCount: sub.failureCount + 1,
      graceUntil,
      status: "past_due",
      updatedAt: now,
    })
    .where(eq(pgBuilderHostingSubscription.id, sub.id));
  console.warn(
    `${LOG_PREFIX} Assinatura ${sub.id} em atraso até ${graceUntil.toISOString()}: ${reason}`
  );
  if (sub.status === "active")
    await notifyUser(sub.userId, {
      body: `Não conseguimos cobrar a hospedagem do site "${await siteName(sub.siteId)}" (${toBrl(invoice.amount)}). Pague até ${format(graceUntil, "dd/MM/yyyy")} para o site continuar no ar.`,
      email: { actionText: "Pagar agora", severity: "warning" },
      href: `/checkout/${invoice.id}`,
      kind: "site_hosting_past_due",
      title: "Pagamento da hospedagem não aprovado",
    }).catch(() => {});
  return "past_due";
}

async function suspendOverdue(
  sub: BuilderHostingSubscription,
  invoice: Invoice,
  reason: string
): Promise<string> {
  const result = await suspendSiteHosting(sub, reason);
  if (!result.ok) return "suspend_failed";
  await notifyUser(sub.userId, {
    body: `O site "${await siteName(sub.siteId)}" foi suspenso porque a hospedagem não foi paga. O conteúdo continua guardado: pague a fatura e ele volta ao ar sozinho.`,
    email: { actionText: "Pagar e reativar", severity: "danger" },
    href: `/checkout/${invoice.id}`,
    kind: "site_hosting_suspended",
    title: "Site suspenso por falta de pagamento",
  }).catch(() => {});
  return "suspended";
}

/**
 * Suspende o site: o Caddy passa a servir a página de suspensão no mesmo
 * endereço. Os arquivos publicados e o DNS continuam, então pagar e republicar
 * devolve o site ao ar.
 */
async function suspendSiteHosting(
  sub: BuilderHostingSubscription,
  reason: string
): Promise<{ ok: boolean; reason?: string }> {
  const publication = await findPublication(sub.siteId);

  try {
    // Site que mudou para a VPS do cliente não depende desta assinatura.
    if (
      publication?.status === "published" &&
      publication.target === "atlas_vm"
    ) {
      const target = await resolveTarget(
        sub.userId,
        { target: publication.target },
        { allowIneligible: true }
      );
      if ("error" in target) throw new Error(target.error);

      await suspendSite({
        domain: publication.domain,
        includeWww:
          publication.kind === "domain" &&
          (await isManagedApex(publication.domain)),
        target: target.deploy,
      });

      await savePublication(sub.siteId, {
        domain: publication.domain,
        ip: publication.serverIp,
        kind: publication.kind,
        lastError: null,
        status: "suspended",
        target: publication.target,
        vpsNodeId: publication.vpsNodeId,
      });
    }

    await db
      .update(pgBuilderHostingSubscription)
      .set({
        config: mergeHostingConfig({ lastFailure: reason }),
        status: "suspended",
        suspendedAt: new Date(),
        updatedAt: new Date(),
      })
      .where(eq(pgBuilderHostingSubscription.id, sub.id));

    await db.insert(pgLog).values({
      description: `Site ${sub.siteId} suspenso: ${reason}`,
      severity: "warning",
      title: "Hospedagem de site suspensa por falta de pagamento",
      type: "hosting",
      userId: sub.userId,
    });
    return { ok: true };
  } catch (error) {
    const message = sanitize(error);
    console.error(
      `${LOG_PREFIX} Falha ao suspender o site ${sub.siteId}: ${message}`
    );
    return { ok: false, reason: message };
  }
}

/** Encerra a assinatura: tira o site do ar, cancela a fatura em aberto e para de cobrar. O conteúdo fica no editor. */
async function endSiteHosting(
  sub: BuilderHostingSubscription,
  now = new Date()
): Promise<{ ok: true } | { error: string; ok: false }> {
  const publication = await findPublication(sub.siteId);
  if (publication?.target === "atlas_vm") {
    const result = await takeDown(sub.userId, publication, undefined, {
      detachOnSshFailure: true,
    });
    if (!result.ok) return result;
  }
  await db
    .update(pgBuilderHostingSubscription)
    .set({
      cancelledAt: now,
      config: mergeHostingConfig({ cancelAtPeriodEnd: null }),
      graceUntil: null,
      status: "cancelled",
      suspendedAt: null,
      updatedAt: now,
    })
    .where(eq(pgBuilderHostingSubscription.id, sub.id));
  await db
    .update(pgInvoice)
    .set({ status: "expired", updatedAt: now })
    .where(
      and(
        eq(pgInvoice.userId, sub.userId),
        eq(pgInvoice.status, "pending"),
        sql`${pgInvoice.metadata}->>'siteHostingSubscriptionId' = ${sub.id}`
      )
    );
  return { ok: true };
}

/**
 * Cancelamento pedido pelo cliente (ou site tirado do ar). Em dia: o site fica até o fim do mês já pago e a assinatura
 * não renova. Em atraso ou suspensa: encerra agora, porque não há período pago.
 */
export async function cancelSiteHosting(
  sub: BuilderHostingSubscription
): Promise<{ ok: true } | { error: string; ok: false }> {
  if (sub.status === "cancelled") return { ok: true };
  if (sub.status !== "active") {
    const paying = await db.query.pgInvoice.findFirst({
      columns: { id: true },
      where: and(
        eq(pgInvoice.userId, sub.userId),
        eq(pgInvoice.status, "processing"),
        sql`${pgInvoice.metadata}->>'siteHostingSubscriptionId' = ${sub.id}`
      ),
    });
    if (paying)
      return {
        error: "Há um pagamento em andamento. Tente de novo em alguns minutos.",
        ok: false,
      };
    return endSiteHosting(sub);
  }
  await db
    .update(pgBuilderHostingSubscription)
    .set({
      config: mergeHostingConfig({ cancelAtPeriodEnd: true }),
      updatedAt: new Date(),
    })
    .where(eq(pgBuilderHostingSubscription.id, sub.id));
  return { ok: true };
}

/** Desfaz o cancelamento enquanto o mês pago não terminou. */
export async function resumeSiteHosting(subscriptionId: string) {
  await db
    .update(pgBuilderHostingSubscription)
    .set({
      config: mergeHostingConfig({ cancelAtPeriodEnd: null }),
      updatedAt: new Date(),
    })
    .where(
      and(
        eq(pgBuilderHostingSubscription.id, subscriptionId),
        eq(pgBuilderHostingSubscription.status, "active")
      )
    );
}

/**
 * Renovação paga: avança o ciclo, reativa a assinatura e, se o site estava
 * suspenso, republica para tirar a página de suspensão.
 */
export async function applySiteHostingRenewal(
  invoice: Invoice
): Promise<{ ok: boolean; reason?: string }> {
  const subscriptionId = siteHostingSubscriptionId(invoice);
  if (!subscriptionId) return { ok: true, reason: "não é renovação de site" };
  const meta = invoice.metadata as unknown as SiteHostingRenewalMetadata;

  const sub = await findSubscription(subscriptionId);
  if (!sub) return { ok: false, reason: "assinatura não encontrada" };

  const cycle = meta.renewalCycle;
  // Ciclo já aplicado: nada a fazer (a chamada pode repetir).
  if (sub.config?.lastRenewalCycle === cycle && sub.status === "active") {
    return { ok: true, reason: "ciclo já aplicado" };
  }

  const now = new Date();
  await db
    .update(pgBuilderHostingSubscription)
    .set({
      cancelledAt: null,
      config: mergeHostingConfig({
        lastAttemptDay: null,
        lastFailure: null,
        lastRenewalCycle: cycle,
        // Pago à mão com outro cartão: os próximos meses saem nele.
        ...(meta.hostingCardToken ? { cardToken: meta.hostingCardToken } : {}),
      }),
      failureCount: 0,
      graceUntil: null,
      lastInvoiceId: invoice.id,
      nextChargeDate: nextHostingCharge({
        dueDate: sub.nextChargeDate,
        now,
        wasSuspended: sub.status !== "active" && sub.status !== "past_due",
      }),
      status: "active",
      suspendedAt: null,
      updatedAt: now,
    })
    .where(eq(pgBuilderHostingSubscription.id, sub.id));

  // Estava suspenso: republica para o endereço voltar a servir o site.
  const publication = await findPublication(sub.siteId);
  if (publication?.status !== "suspended") return { ok: true };

  const { baseDomain } = getAtlasHostingConfig();
  const label =
    publication.kind === "subdomain" && baseDomain
      ? publication.domain.replace(`.${baseDomain}`, "")
      : undefined;

  const result = await runPublish(
    { id: sub.userId, organizationId: sub.orgId },
    {
      domain: publication.domain,
      kind: publication.kind,
      label,
      siteId: sub.siteId,
      target: publication.target,
      vpsNodeId: publication.vpsNodeId ?? undefined,
    },
    { skipHostingCheck: true }
  );
  if (!result.ok) {
    console.error(
      `${LOG_PREFIX} Pagou mas não voltou ao ar (site ${sub.siteId}): ${result.error}`
    );
    await db.insert(pgLog).values({
      description: `Site ${sub.siteId}, fatura ${invoice.id}: ${result.error}`,
      severity: "danger",
      title: "Hospedagem paga, mas o site não voltou ao ar",
      type: "hosting",
      userId: sub.userId,
    });
    return { ok: false, reason: result.error };
  }
  return { ok: true };
}
