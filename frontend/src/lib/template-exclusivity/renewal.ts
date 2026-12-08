import { format } from "date-fns";
import { and, eq, inArray, sql } from "drizzle-orm";
import { db } from "@/lib/db";
import {
  type Invoice,
  pgInvoice,
  pgOrganization,
  pgTemplateExclusivity,
  pgTemplateExclusivitySetting,
  type TemplateExclusivity,
} from "@/lib/db/schema";
import { sendNotificationEmail } from "@/lib/email/service";
import { notifyUser } from "@/lib/notifications/inbox";
import { MASTER_ADMIN_EMAIL } from "@/lib/permissions/master";
import simpayApi, { isApprovedPaymentStatus } from "@/lib/server/apis/simpay";
import { getServerPublicBaseUrl } from "@/lib/server/public-base-url";
import { releaseBlockedSites } from "./evictions";
import { templateName } from "./names";
import { cancelOpenProposals } from "./proposals";
import { fulfillExclusivityInvoice } from "./purchase";
import {
  daysUntil,
  dueReminder,
  formatBrl,
  GRACE_DAYS,
  graceDeadline,
  renewalInvoiceDue,
} from "./rules";
import {
  exclusivityMetadata,
  expirePendingInvoices,
  LOG_PREFIX,
  renewalInvoiceFilter,
} from "./shared";

const RENEWAL_HREF = "/criador-de-sites/exclusividades";

/**
 * Fatura da anuidade do ciclo que vence em `expires_at`, criada no máximo uma
 * vez (lock consultivo + busca por metadados, como nas renovações de VPS).
 * O valor é o preço anual atual definido pelo admin.
 */
export async function ensureRenewalInvoice(
  exclusivity: TemplateExclusivity
): Promise<Invoice | undefined> {
  const dueDate = exclusivity.expiresAt;
  if (!dueDate) return undefined;
  const cycle = dueDate.toISOString();
  return db.transaction(async tx => {
    await tx.execute(
      sql`select pg_advisory_xact_lock(hashtext(${`template-exclusivity-invoice:${exclusivity.id}`}))`
    );
    const [existing] = await tx
      .select()
      .from(pgInvoice)
      .where(
        and(
          eq(pgInvoice.userId, exclusivity.ownerUserId),
          renewalInvoiceFilter(exclusivity.id, cycle)
        )
      )
      .limit(1);
    if (existing) return existing;

    const [setting] = await tx
      .select()
      .from(pgTemplateExclusivitySetting)
      .where(
        eq(pgTemplateExclusivitySetting.templateId, exclusivity.templateId)
      )
      .limit(1);
    const amount =
      setting && setting.annualPriceBrl > 0
        ? setting.annualPriceBrl
        : exclusivity.paidAmountBrl;

    const [invoice] = await tx
      .insert(pgInvoice)
      .values({
        amount,
        currency: "BRL",
        description: `Renovação da exclusividade do template ${templateName(exclusivity.templateId)} — 12 meses`,
        dueDate,
        metadata: {
          ...(exclusivityMetadata({
            exclusivityId: exclusivity.id,
            kind: "renewal",
            renewalCycle: cycle,
            templateId: exclusivity.templateId,
          }) as object),
          isRenewal: true,
        } as Invoice["metadata"],
        orgId: exclusivity.orgId,
        reference: `EXCL-REN-${exclusivity.id}-${cycle}`,
        status: "pending",
        type: "subscription",
        userId: exclusivity.ownerUserId,
      })
      .returning();
    return invoice;
  });
}

/** Cobra a anuidade no cartão salvo. Devolve `true` quando aprovada. */
async function chargeSavedCard(
  exclusivity: TemplateExclusivity,
  invoice: Invoice
): Promise<{ ok: true } | { ok: false; reason: string }> {
  const cardToken = exclusivity.config?.cardToken;
  if (!cardToken) return { ok: false, reason: "sem cartão salvo" };
  try {
    const organization = await db.query.pgOrganization.findFirst({
      where: eq(pgOrganization.id, exclusivity.orgId),
      with: { wallet: { with: { cards: true } } },
      // biome-ignore lint/suspicious/noExplicitAny: relações aninhadas do drizzle
    } as any);
    // biome-ignore lint/suspicious/noExplicitAny: relações aninhadas do drizzle
    const card = (organization as any)?.wallet?.cards?.find(
      // biome-ignore lint/suspicious/noExplicitAny: relações aninhadas do drizzle
      (item: any) => item.cardToken === cardToken
    );
    const user = await db.query.pgUser.findFirst({
      where: (table, { eq: equals }) =>
        equals(table.id, exclusivity.ownerUserId),
    });
    const document = user?.billingDocument?.replace(/\D/g, "") || "";

    // Reserva a fatura antes de cobrar: outra réplica não cobra de novo.
    const [claimed] = await db
      .update(pgInvoice)
      .set({ status: "processing", updatedAt: new Date() })
      .where(and(eq(pgInvoice.id, invoice.id), eq(pgInvoice.status, "pending")))
      .returning({ id: pgInvoice.id });
    if (!claimed) return { ok: false, reason: "fatura já em cobrança" };

    const payment = await simpayApi.createCardPayment({
      bin: card?.last4 || cardToken.substring(0, 6),
      brand: card?.brand || "unknown",
      description: "HOSTING Exclusividade de template",
      document,
      document_type: document.length === 14 ? "CNPJ" : "CPF",
      email: user?.email || "",
      holder_name: card?.holderName || user?.name || "",
      installments: 1,
      mobile_phone: user?.billingPhone?.replace(/\D/g, "") || "",
      name: user?.name || "",
      price: invoice.amount,
      token: cardToken,
    });

    if (isApprovedPaymentStatus(payment.status)) {
      await db
        .update(pgInvoice)
        .set({ status: "paid", updatedAt: new Date() })
        .where(eq(pgInvoice.id, invoice.id));
      await fulfillExclusivityInvoice(invoice.id);
      return { ok: true };
    }
    await db
      .update(pgInvoice)
      .set({ status: "pending", updatedAt: new Date() })
      .where(eq(pgInvoice.id, invoice.id));
    return { ok: false, reason: `pagamento não aprovado (${payment.status})` };
  } catch (error) {
    // Resultado incerto: a fatura fica em `processing` para conciliação manual.
    console.error(
      `${LOG_PREFIX} Falha ao cobrar a renovação ${invoice.id}:`,
      error
    );
    return {
      ok: false,
      reason: error instanceof Error ? error.message : String(error),
    };
  }
}

/** Uma rodada do ciclo de vida de uma exclusividade ativa ou em carência. */
async function processExclusivity(
  exclusivity: TemplateExclusivity,
  now: Date
): Promise<void> {
  const expiresAt = exclusivity.expiresAt;
  if (!expiresAt) return;
  const name = templateName(exclusivity.templateId);
  const cycle = expiresAt.toISOString();

  // 1) Fatura de renovação, 15 dias antes.
  let invoice: Invoice | undefined;
  if (renewalInvoiceDue(expiresAt, now) || exclusivity.status === "past_due") {
    invoice = await ensureRenewalInvoice(exclusivity);
  }
  if (invoice?.status === "paid") {
    await fulfillExclusivityInvoice(invoice.id);
    return;
  }

  // 2) Lembretes em 7 e 1 dia (sino + e-mail para o dono).
  const reminder = dueReminder(
    expiresAt,
    exclusivity.config?.remindersSent,
    now
  );
  if (reminder && invoice && invoice.status === "pending") {
    await db
      .update(pgTemplateExclusivity)
      .set({
        config: {
          ...exclusivity.config,
          remindersSent: [
            ...(exclusivity.config?.remindersSent ?? []),
            reminder.key,
          ],
        },
        updatedAt: now,
      })
      .where(eq(pgTemplateExclusivity.id, exclusivity.id));
    const auto = exclusivity.config?.cardToken
      ? " Se não pagar antes, tentamos cobrar no cartão salvo no dia do vencimento."
      : "";
    await notifyUser(exclusivity.ownerUserId, {
      body: `A exclusividade do template "${name}" vence ${reminder.days === 1 ? "amanhã" : `em ${reminder.days} dias`} (${format(expiresAt, "dd/MM/yyyy")}). Para o template continuar exclusivo do seu site, pague a renovação de ${formatBrl(invoice.amount)} por PIX ou cartão.${auto} Sem o pagamento, outras pessoas voltam a poder usar o template.`,
      email: { actionText: "Pagar renovação", severity: "warning" },
      href: `/checkout/${invoice.id}`,
      kind: "template_exclusivity_reminder",
      title:
        reminder.days === 1
          ? "Sua exclusividade vence amanhã"
          : "Sua exclusividade vai vencer",
    }).catch(() => {});
  }

  if (expiresAt.getTime() > now.getTime()) return;

  // 3) Venceu: tenta o cartão uma vez por ciclo e abre a carência.
  if (exclusivity.status === "active" && invoice) {
    let failure =
      invoice.status === "processing"
        ? "pagamento iniciado (PIX ou cartão) ainda não confirmado"
        : "sem cartão salvo para a cobrança automática";
    if (exclusivity.config?.cardToken && invoice.status === "pending") {
      const charged = await chargeSavedCard(exclusivity, invoice);
      if (charged.ok) return;
      failure = charged.reason;
    }
    const graceUntil = graceDeadline(now);
    const moved = await db
      .update(pgTemplateExclusivity)
      .set({
        config: { ...exclusivity.config, lastFailure: failure },
        graceUntil,
        status: "past_due",
        updatedAt: now,
      })
      .where(
        and(
          eq(pgTemplateExclusivity.id, exclusivity.id),
          eq(pgTemplateExclusivity.status, "active")
        )
      )
      .returning({ id: pgTemplateExclusivity.id });
    // Outra réplica já abriu a carência (e avisou).
    if (moved.length === 0) return;

    await keepInvoicePayableUntil(invoice, graceUntil);
    await notifyUser(exclusivity.ownerUserId, {
      body: `A anuidade do template "${name}" venceu e não foi paga. Você tem ${GRACE_DAYS} dias (até ${format(graceUntil, "dd/MM/yyyy")}) para pagar a renovação de ${formatBrl(invoice.amount)} por PIX ou cartão; depois disso o template deixa de ser exclusivo do seu site e volta a ser público.`,
      email: { actionText: "Pagar renovação", severity: "danger" },
      href: `/checkout/${invoice.id}`,
      kind: "template_exclusivity_past_due",
      title: "Exclusividade em atraso",
    }).catch(() => {});
    await alertAdmin(
      "Exclusividade não renovada",
      `${await ownerLabel(exclusivity.ownerUserId)} não pagou a renovação da exclusividade do template "${name}" (${formatBrl(invoice.amount)}, venceu em ${format(expiresAt, "dd/MM/yyyy")}). Motivo: ${failure}. O dono foi avisado e tem até ${format(graceUntil, "dd/MM/yyyy")} para pagar; depois disso o template volta a ser público.`,
      "warning"
    );
    console.warn(
      `${LOG_PREFIX} Exclusividade ${exclusivity.id} em atraso até ${graceUntil.toISOString()}: ${failure} (ciclo ${cycle})`
    );
    return;
  }

  // Em carência: a fatura precisa continuar pagável até o fim do prazo
  // (o checkout recusa fatura com vencimento no passado).
  if (exclusivity.status === "past_due" && exclusivity.graceUntil && invoice) {
    await keepInvoicePayableUntil(invoice, exclusivity.graceUntil);
  }

  // 4) Carência acabou: perde a exclusividade.
  if (
    exclusivity.status === "past_due" &&
    exclusivity.graceUntil &&
    exclusivity.graceUntil.getTime() <= now.getTime()
  ) {
    if (invoice?.status === "processing") return; // pagamento em andamento
    await expireExclusivity(exclusivity, invoice);
  }
}

/** Fim da exclusividade: template volta a ser público. O site do ex-dono continua no ar. */
export async function expireExclusivity(
  exclusivity: TemplateExclusivity,
  renewalInvoice?: Invoice
): Promise<void> {
  const updated = await db
    .update(pgTemplateExclusivity)
    .set({ status: "expired", updatedAt: new Date() })
    .where(
      and(
        eq(pgTemplateExclusivity.id, exclusivity.id),
        inArray(pgTemplateExclusivity.status, ["active", "past_due"])
      )
    )
    .returning({ id: pgTemplateExclusivity.id });
  if (updated.length === 0) return;

  await expirePendingInvoices(db, [renewalInvoice?.id]);
  await cancelOpenProposals(
    exclusivity.id,
    "o dono perdeu a exclusividade do template."
  );
  await releaseBlockedSites(exclusivity.templateId);
  const name = templateName(exclusivity.templateId);
  await notifyUser(exclusivity.ownerUserId, {
    body: `A exclusividade do template "${name}" terminou por falta de pagamento. Seu site continua no ar, mas outras pessoas voltam a poder usar o template.`,
    email: { severity: "danger" },
    href: RENEWAL_HREF,
    kind: "template_exclusivity_expired",
    title: "Exclusividade encerrada",
  }).catch(() => {});
  await alertAdmin(
    "Exclusividade encerrada por falta de pagamento",
    `${await ownerLabel(exclusivity.ownerUserId)} não pagou a renovação dentro da carência. A exclusividade do template "${name}" foi encerrada e o template voltou a ser público.`,
    "danger"
  );
}

/**
 * O admin retira a exclusividade (ou a reserva de checkout) do dono atual: o
 * template volta a ser público. Vira `expired`, então um pagamento que chegar
 * depois cai em "pago sem entrega" e o admin é avisado para estornar. O site do
 * ex-dono continua no ar. Devolve `false` se não havia exclusividade viva.
 */
export async function revokeExclusivity(templateId: string): Promise<boolean> {
  const now = new Date();
  const [revoked] = await db
    .update(pgTemplateExclusivity)
    .set({
      graceUntil: null,
      reservedUntil: null,
      status: "expired",
      updatedAt: now,
    })
    .where(
      and(
        eq(pgTemplateExclusivity.templateId, templateId),
        inArray(pgTemplateExclusivity.status, [
          "reserved",
          "active",
          "past_due",
        ])
      )
    )
    .returning();
  if (!revoked) return false;

  // Compra, renovação ou revenda ainda não paga desta exclusividade.
  await db
    .update(pgInvoice)
    .set({ status: "expired", updatedAt: now })
    .where(
      and(
        sql`${pgInvoice.metadata}->'templateExclusivity'->>'exclusivityId' = ${revoked.id}`,
        inArray(pgInvoice.status, ["pending", "failed"])
      )
    );
  await cancelOpenProposals(
    revoked.id,
    "a exclusividade do template foi retirada pela administração."
  );
  await releaseBlockedSites(templateId);

  const name = templateName(templateId);
  await notifyUser(revoked.ownerUserId, {
    body:
      revoked.status === "reserved"
        ? `A reserva do template "${name}" foi cancelada pela administração. A fatura pendente não vale mais.`
        : `A exclusividade do template "${name}" foi retirada pela administração. Seu site continua no ar, mas outras pessoas voltam a poder usar o template.`,
    email: { severity: "warning" },
    href: RENEWAL_HREF,
    kind: "template_exclusivity_expired",
    title: "Exclusividade retirada",
  }).catch(() => {});
  console.log(
    `${LOG_PREFIX} Exclusividade ${revoked.id} (${templateId}) retirada pelo admin.`
  );
  return true;
}

/** Garante que a fatura de renovação ainda possa ser paga até `until`. */
async function keepInvoicePayableUntil(
  invoice: Invoice,
  until: Date
): Promise<void> {
  if (invoice.status !== "pending" && invoice.status !== "processing") return;
  if (invoice.dueDate.getTime() >= until.getTime()) return;
  await db
    .update(pgInvoice)
    .set({ dueDate: until, updatedAt: new Date() })
    .where(
      and(
        eq(pgInvoice.id, invoice.id),
        inArray(pgInvoice.status, ["pending", "processing"])
      )
    );
}

/** "Nome (e-mail)" do dono, para os avisos ao admin. */
async function ownerLabel(userId: string): Promise<string> {
  const user = await db.query.pgUser
    .findFirst({ where: (table, { eq: equals }) => equals(table.id, userId) })
    .catch(() => undefined);
  if (!user) return `O usuário ${userId}`;
  return user.name ? `${user.name} (${user.email})` : user.email;
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

/** E-mail para o admin master. Falha no envio só fica no log. */
async function alertAdmin(
  title: string,
  message: string,
  severity: "warning" | "danger"
): Promise<void> {
  try {
    await sendNotificationEmail(
      MASTER_ADMIN_EMAIL,
      "",
      "Atlas Hosting",
      title,
      escapeHtml(message),
      severity,
      new URL("/admin/exclusividade", getServerPublicBaseUrl()).toString(),
      "Abrir exclusividades"
    );
  } catch (error) {
    console.error(`${LOG_PREFIX} Falha ao avisar o admin (${title}):`, error);
  }
}

/** Rodada de renovações de todas as exclusividades em dia ou em carência. */
export async function processRenewals(now = new Date()): Promise<void> {
  const rows = await db
    .select()
    .from(pgTemplateExclusivity)
    .where(inArray(pgTemplateExclusivity.status, ["active", "past_due"]));
  for (const row of rows) {
    if (!row.expiresAt) continue;
    // Só mexe no que está perto de vencer (ou já venceu).
    if (row.status === "active" && daysUntil(row.expiresAt, now) > 15) continue;
    try {
      await processExclusivity(row, now);
    } catch (error) {
      console.error(`${LOG_PREFIX} Falha na renovação de ${row.id}:`, error);
    }
  }
}
