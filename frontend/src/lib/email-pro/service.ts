import { randomBytes } from "node:crypto";
import { addDays, addMonths, format } from "date-fns";
import { and, eq, inArray, lte, sql } from "drizzle-orm";
import { db } from "@/lib/db";
import {
  type EmailProDomain,
  type EmailProMailbox,
  type Invoice,
  pgEmailProDomain,
  pgEmailProMailbox,
  pgInvoice,
  pgLog,
  pgOrganizationDomains,
  pgUser,
} from "@/lib/db/schema";
import { decrypt } from "@/lib/encryption";
import { notifyUser } from "@/lib/notifications/inbox";
import { MASTER_ADMIN_EMAIL } from "@/lib/permissions/master";
import { cloudflareApi } from "@/lib/server/apis/cloudflare";
import currencyConversion from "@/lib/server/apis/currency";
import { purelymail, purelymailToken } from "@/lib/server/apis/purelymail";
import { getMargin } from "@/lib/server/pricing/margins";
import { ensurePurelymailRates } from "@/lib/server/pricing/purelymail-live";
import {
  EMAIL_PRO_PLANS,
  EMAIL_PRO_SETTINGS,
  EMAIL_PRO_TERMS,
  type EmailProQuote,
  emailProDnsRecords,
  findPlan,
  isCourtesy,
  planDnsChanges,
  quoteMailbox,
} from "./rules";
import { emailProData, emailProMetadata } from "./shared";

const LOG = "[EMAIL-PRO]";

/** Dias de carência depois do vencimento: a caixa segue funcionando, depois é suspensa. */
export const EMAIL_PRO_GRACE_DAYS = 5;
/** A fatura de renovação sai quantos dias antes do vencimento (e os lembretes). */
export const RENEWAL_LEAD_DAYS = 7;
const REMINDER_DAYS = [7, 1];
/** Pedido não pago há tantos dias é cancelado e o endereço fica livre de novo. */
const UNPAID_ORDER_DAYS = 7;
/** Entrega parada há tanto tempo (processo caiu no meio) pode ser retomada. */
const STALE_PROVISIONING_MS = 15 * 60 * 1000;
/** Abaixo deste saldo (USD) no Purelymail, o agendador registra um alerta. */
const LOW_CREDIT_USD = Number(process.env.PURELYMAIL_LOW_CREDIT_USD || 5);

export type Result<T = object> =
  | ({ ok: true } & T)
  | { ok: false; error: string };

export const message = (error: unknown) =>
  error instanceof Error ? error.message : String(error);

/** Pronto para vender: token da API e margem do e-mail profissional (Administração → Financeiro) salva. */
export function emailProConfig(
  marginPercent: number | null
): { multiplier: number; ok: true } | { ok: false; reason: string } {
  if (!purelymailToken())
    return { ok: false, reason: "PURELYMAIL_API_TOKEN não definido." };
  if (marginPercent === null)
    return {
      ok: false,
      reason: "Margem do e-mail profissional não configurada (Financeiro).",
    };
  return { multiplier: 1 + marginPercent / 100, ok: true };
}

/** Configuração de agora: lê a margem salva no banco e as tarifas atuais do Purelymail. */
export async function emailProConfigNow() {
  await ensurePurelymailRates();
  return emailProConfig(await getMargin("email-pro"));
}

async function usdToBrl(): Promise<number> {
  return currencyConversion.convert({ amount: 1, from: "usd", to: "brl" });
}

/** Preço de um plano/prazo agora (câmbio do dia + markup do Komodo). */
export async function quoteNow(
  planId: string,
  months: number
): Promise<EmailProQuote | null> {
  const config = await emailProConfigNow();
  if (!config.ok) return null;
  return quoteMailbox({
    months,
    multiplier: config.multiplier,
    planId,
    usdToBrl: await usdToBrl(),
  });
}

/** Tabela de preços da tela de contratação: cada plano em cada prazo. */
export async function priceTable(): Promise<EmailProQuote[]> {
  const config = await emailProConfigNow();
  if (!config.ok) return [];
  const rate = await usdToBrl();
  return EMAIL_PRO_PLANS.flatMap(plan =>
    EMAIL_PRO_TERMS.map(term =>
      quoteMailbox({
        months: term.months,
        multiplier: config.multiplier,
        planId: plan.id,
        usdToBrl: rate,
      })
    )
  ).filter((q): q is EmailProQuote => q !== null);
}

export const termLabel = (months: number) =>
  months === 1 ? "1 mês" : `${months} meses`;

export async function logEvent(
  userId: string,
  title: string,
  description: string,
  severity: "info" | "warning" | "danger" = "info"
) {
  await db
    .insert(pgLog)
    .values({ description, severity, title, type: "hosting", userId })
    .catch(() => {});
}

// ---------------------------------------------------------------- DNS e domínio

/**
 * Publica no Cloudflare os registros do Purelymail para um domínio cuja zona está no Atlas, mexendo no mínimo
 * (`planDnsChanges`). Sem zona no Atlas, não faz nada: o cliente configura no provedor dele (a tela mostra os
 * registros).
 */
export async function syncEmailProDns(
  domain: EmailProDomain,
  ownershipCode: string
): Promise<{ changed: number; zone: boolean }> {
  const [zone] = await db
    .select({ zoneId: pgOrganizationDomains.cloudflareZoneId })
    .from(pgOrganizationDomains)
    .where(
      and(
        eq(pgOrganizationDomains.domain, domain.domain),
        eq(pgOrganizationDomains.organizationId, domain.orgId)
      )
    )
    .limit(1);
  const zoneId = zone?.zoneId;
  if (!zoneId) return { changed: 0, zone: false };

  const existing = await cloudflareApi.listDnsRecords(zoneId);
  const plan = planDnsChanges(
    existing.map(r => ({
      content: r.content,
      id: r.id,
      name: r.name,
      priority: r.priority,
      type: r.type,
    })),
    emailProDnsRecords(domain.domain, ownershipCode)
  );
  const toInput = (r: (typeof plan.create)[number]) => ({
    comment: "E-mail profissional (Purelymail)",
    content: r.content,
    name: r.name,
    priority: r.priority,
    // DKIM e DMARC não podem passar pelo proxy do Cloudflare.
    proxied: false,
    ttl: 1,
    type: r.type,
  });
  for (const r of plan.remove)
    await cloudflareApi.deleteDnsRecord(zoneId, r.id);
  for (const u of plan.update)
    await cloudflareApi.updateDnsRecord(zoneId, u.id, toInput(u.record));
  for (const r of plan.create)
    await cloudflareApi.createDnsRecord(zoneId, toInput(r));

  const changed = plan.create.length + plan.update.length + plan.remove.length;
  if (changed > 0 || !domain.dnsAuto) {
    await db
      .update(pgEmailProDomain)
      .set({ dnsAuto: true, updatedAt: new Date() })
      .where(eq(pgEmailProDomain.id, domain.id));
  }
  if (plan.remove.length > 0) {
    await logEvent(
      domain.userId,
      "DNS do e-mail profissional",
      `${domain.domain}: removidos ${plan.remove.map(r => `${r.type} ${r.content}`).join(", ")} para o e-mail chegar no Purelymail.`
    );
  }
  return { changed, zone: true };
}

/** Status MX/SPF/DKIM/DMARC visto pelo Purelymail, gravado no domínio. */
export async function refreshDnsStatus(
  domains: EmailProDomain[]
): Promise<void> {
  const added = domains.filter(d => d.providerAddedAt);
  if (added.length === 0) return;
  const { domains: remote } = await purelymail.listDomains();
  for (const d of added) {
    const info = remote.find(r => r.name.toLowerCase() === d.domain);
    if (!info) continue;
    await db
      .update(pgEmailProDomain)
      .set({
        dnsStatus: {
          checkedAt: new Date().toISOString(),
          dkim: info.dnsSummary.passesDkim,
          dmarc: info.dnsSummary.passesDmarc,
          mx: info.dnsSummary.passesMx,
          spf: info.dnsSummary.passesSpf,
        },
        updatedAt: new Date(),
      })
      .where(eq(pgEmailProDomain.id, d.id));
  }
}

/**
 * O domínio existe no Purelymail? Publica o DNS (se a zona é do Atlas) e chama `addDomain`. O Purelymail só aceita o
 * domínio com o TXT de posse já no DNS: enquanto não aceitar, devolve `false` e a caixa espera (`waiting_dns`).
 */
async function ensureProviderDomain(domain: EmailProDomain): Promise<boolean> {
  if (domain.providerAddedAt) return true;
  const { code } = await purelymail.getOwnershipCode();
  await syncEmailProDns(domain, code).catch(error =>
    console.error(`${LOG} DNS de ${domain.domain}:`, message(error))
  );
  try {
    await purelymail.addDomain(domain.domain);
  } catch (error) {
    // Já estava na conta (nova tentativa depois de uma falha no meio): segue.
    const { domains } = await purelymail
      .listDomains()
      .catch(() => ({ domains: [] }));
    if (!domains.some(d => d.name.toLowerCase() === domain.domain)) {
      await db
        .update(pgEmailProDomain)
        .set({ lastError: message(error), updatedAt: new Date() })
        .where(eq(pgEmailProDomain.id, domain.id));
      return false;
    }
  }
  await db
    .update(pgEmailProDomain)
    .set({
      lastError: null,
      providerAddedAt: new Date(),
      updatedAt: new Date(),
    })
    .where(eq(pgEmailProDomain.id, domain.id));
  return true;
}

// ---------------------------------------------------------------- entrega

/**
 * Cria a caixa no Purelymail (chamada com a caixa já reservada em `provisioning`). Domínio ainda não aceito:
 * `waiting_dns`, e o agendador tenta de novo. O prazo começa a contar quando a caixa fica ativa.
 */
async function provisionMailbox(mailbox: EmailProMailbox): Promise<string> {
  const domain = await db.query.pgEmailProDomain.findFirst({
    where: eq(pgEmailProDomain.id, mailbox.domainId),
  });
  if (!domain) throw new Error("domínio da caixa não encontrado");

  if (!(await ensureProviderDomain(domain))) {
    // O agendador passa por aqui a cada 15 min: o aviso sai uma vez só.
    const first = !mailbox.config?.dnsNotified;
    await db
      .update(pgEmailProMailbox)
      .set({
        config: { ...mailbox.config, dnsNotified: true },
        status: "waiting_dns",
        updatedAt: new Date(),
      })
      .where(eq(pgEmailProMailbox.id, mailbox.id));
    if (first) {
      const fresh = await db.query.pgEmailProDomain.findFirst({
        where: eq(pgEmailProDomain.id, domain.id),
      });
      const code = fresh?.dnsAuto ? null : await ownershipCode();
      const records = code
        ? emailProDnsRecords(domain.domain, code)
            .map(
              r =>
                `${r.type} ${r.name} → ${r.priority ? `${r.priority} ` : ""}${r.content}`
            )
            .join("\n")
        : "";
      await notifyUser(mailbox.userId, {
        body: fresh?.dnsAuto
          ? `Estamos criando a caixa ${mailbox.address}. O DNS de ${domain.domain} já foi configurado; ela fica pronta assim que a verificação passar (normalmente em minutos).`
          : `Para criarmos a caixa ${mailbox.address}, configure estes registros de DNS em ${domain.domain}:\n${records || "fale com o suporte para receber os registros."}`,
        email: { severity: "info" },
        kind: "email_pro_dns",
        title: "Falta o DNS do seu e-mail",
      }).catch(() => {});
    }
    return "waiting_dns";
  }

  const [local] = mailbox.address.split("@");
  const password = decrypt(mailbox.encryptedPassword);
  try {
    await purelymail.createUser({
      domainName: domain.domain,
      password,
      userName: local,
    });
  } catch (error) {
    // Nova tentativa depois de uma falha no meio: a caixa já existe, só garante a senha.
    const { users } = await purelymail.listUsers();
    if (!users.map(u => u.toLowerCase()).includes(mailbox.address)) throw error;
    await purelymail.setPassword(mailbox.address, password);
  }

  const now = new Date();
  await db
    .update(pgEmailProMailbox)
    .set({
      config: { ...mailbox.config, lastFailure: undefined },
      expiresAt: isCourtesy(mailbox)
        ? null
        : addMonths(now, mailbox.termMonths),
      graceUntil: null,
      status: "active",
      updatedAt: now,
    })
    .where(eq(pgEmailProMailbox.id, mailbox.id));
  await notifyUser(mailbox.userId, {
    body: `A caixa ${mailbox.address} está pronta. Webmail: ${EMAIL_PRO_SETTINGS.webmail}\nNo celular ou computador, use IMAP ${EMAIL_PRO_SETTINGS.imap.host} (porta ${EMAIL_PRO_SETTINGS.imap.port}) e SMTP ${EMAIL_PRO_SETTINGS.smtp.host} (porta ${EMAIL_PRO_SETTINGS.smtp.port}), com SSL. Se não tiver a senha, fale com o suporte.`,
    email: { severity: "info" },
    kind: "email_pro_ready",
    title: "Seu e-mail profissional está pronto",
  }).catch(() => {});
  return "active";
}

/** Reserva a caixa para a entrega (só um processo cria no Purelymail). */
export async function claimForProvisioning(
  mailboxId: string,
  from: EmailProMailbox["status"][]
): Promise<EmailProMailbox | undefined> {
  const staleBefore = new Date(Date.now() - STALE_PROVISIONING_MS);
  const [claimed] = await db
    .update(pgEmailProMailbox)
    .set({ status: "provisioning", updatedAt: new Date() })
    .where(
      and(
        eq(pgEmailProMailbox.id, mailboxId),
        sql`(${inArray(pgEmailProMailbox.status, from)} or (${pgEmailProMailbox.status} = 'provisioning' and ${pgEmailProMailbox.updatedAt} < ${staleBefore}))`
      )
    )
    .returning();
  return claimed;
}

export async function runProvisioning(
  mailbox: EmailProMailbox
): Promise<string> {
  try {
    return await provisionMailbox(mailbox);
  } catch (error) {
    // Falhou no meio: volta para a fila do agendador.
    await db
      .update(pgEmailProMailbox)
      .set({
        config: { ...mailbox.config, lastFailure: message(error) },
        status: "waiting_dns",
        updatedAt: new Date(),
      })
      .where(eq(pgEmailProMailbox.id, mailbox.id));
    await logEvent(
      mailbox.userId,
      "Falha ao criar caixa de e-mail profissional",
      `${mailbox.address}: ${message(error)}`,
      "danger"
    );
    return "error";
  }
}

/**
 * Entrega pós-pagamento (chamada por `fulfillSitePublishInvoice`, que todos os caminhos de fatura paga usam).
 * Idempotente: compra só sai de `pending` uma vez; renovação grava o ciclo aplicado.
 */
export async function fulfillEmailProInvoice(
  invoiceId: string
): Promise<{ ok: boolean; reason?: string }> {
  const invoice = await db.query.pgInvoice.findFirst({
    where: eq(pgInvoice.id, invoiceId),
  });
  if (!invoice) return { ok: false, reason: "fatura não encontrada" };
  const data = emailProData(invoice);
  if (!data) return { ok: true, reason: "não é de e-mail" };
  if (invoice.status !== "paid")
    return { ok: false, reason: `fatura em ${invoice.status}` };

  if (data.kind === "renewal") return applyEmailProRenewal(invoice);

  const mailbox = await claimForProvisioning(data.mailboxId, ["pending"]);
  if (!mailbox) return { ok: true, reason: "já entregue ou em andamento" };
  const status = await runProvisioning(mailbox);
  return { ok: status !== "error", reason: status };
}

// ---------------------------------------------------------------- renovação

/** Fatura de renovação do ciclo atual, criada uma vez por `(caixa, ciclo)`. */
export async function ensureRenewalInvoice(
  mailbox: EmailProMailbox
): Promise<Invoice> {
  const cycle = (mailbox.expiresAt as Date).toISOString();
  const quote = await quoteNow(mailbox.planId, mailbox.termMonths).catch(
    () => null
  );
  const plan = findPlan(mailbox.planId);
  return db.transaction(async tx => {
    await tx.execute(
      sql`select pg_advisory_xact_lock(hashtext(${`email-pro-invoice:${mailbox.id}`}))`
    );
    const [existing] = await tx
      .select()
      .from(pgInvoice)
      .where(
        and(
          eq(pgInvoice.userId, mailbox.userId),
          sql`${pgInvoice.status} in ('pending', 'processing', 'paid')`,
          sql`${pgInvoice.metadata}->'emailPro'->>'mailboxId' = ${mailbox.id}`,
          sql`${pgInvoice.metadata}->'emailPro'->>'renewalCycle' = ${cycle}`
        )
      );
    if (existing) return existing;
    const amount = quote?.totalBrl ?? mailbox.priceBrl;
    const [invoice] = await tx
      .insert(pgInvoice)
      .values({
        amount,
        currency: "BRL",
        description: `Renovação do e-mail ${mailbox.address} — plano ${plan?.label ?? mailbox.planId}, ${termLabel(mailbox.termMonths)}`,
        dueDate: mailbox.expiresAt as Date,
        metadata: emailProMetadata({
          kind: "renewal",
          mailboxId: mailbox.id,
          renewalCycle: cycle,
        }),
        orgId: mailbox.orgId,
        reference: `EMAIL-REN-${mailbox.id}-${cycle}`,
        status: "pending",
        type: "subscription",
        userId: mailbox.userId,
      })
      .returning();
    await tx
      .update(pgEmailProMailbox)
      .set({ lastInvoiceId: invoice.id, updatedAt: new Date() })
      .where(eq(pgEmailProMailbox.id, mailbox.id));
    return invoice;
  });
}

/** Renovação paga: estende o prazo e, se estava suspensa, devolve a senha da caixa. */
export async function applyEmailProRenewal(
  invoice: Invoice
): Promise<{ ok: boolean; reason?: string }> {
  const data = emailProData(invoice);
  if (!data?.renewalCycle) return { ok: false, reason: "renovação sem ciclo" };
  return db.transaction(async tx => {
    await tx.execute(
      sql`select pg_advisory_xact_lock(hashtext(${`email-pro-renew:${data.mailboxId}`}))`
    );
    const [mailbox] = await tx
      .select()
      .from(pgEmailProMailbox)
      .where(eq(pgEmailProMailbox.id, data.mailboxId))
      .limit(1);
    if (!mailbox) return { ok: false, reason: "caixa não encontrada" };
    if (mailbox.config?.lastRenewalCycle === data.renewalCycle)
      return { ok: true, reason: "ciclo já aplicado" };
    if (mailbox.status === "cancelled")
      return { ok: false, reason: "caixa encerrada antes do pagamento" };
    if (isCourtesy(mailbox))
      return { ok: false, reason: "caixa virou cortesia antes do pagamento" };
    // Suspensa pela equipe: o prazo pago conta, mas só a equipe devolve o acesso.
    const held =
      mailbox.status === "suspended" &&
      Boolean(mailbox.config?.suspendedByAdmin);

    if (mailbox.status === "suspended" && !held) {
      await purelymail.setPassword(
        mailbox.address,
        decrypt(mailbox.encryptedPassword)
      );
    }
    const current = mailbox.expiresAt ?? new Date();
    const base = current.getTime() > Date.now() ? current : new Date();
    await tx
      .update(pgEmailProMailbox)
      .set({
        config: {
          ...mailbox.config,
          lastFailure: undefined,
          lastRenewalCycle: data.renewalCycle,
          remindersSent: [],
        },
        expiresAt: addMonths(base, mailbox.termMonths),
        graceUntil: null,
        lastInvoiceId: invoice.id,
        priceBrl: invoice.amount,
        status: held ? "suspended" : "active",
        suspendedAt: held ? mailbox.suspendedAt : null,
        updatedAt: new Date(),
      })
      .where(eq(pgEmailProMailbox.id, mailbox.id));
    return { ok: true };
  });
}

/** Troca a senha no Purelymail por uma aleatória (fim da carência ou decisão da equipe). Os e-mails continuam guardados. */
export async function suspendMailbox(
  mailbox: EmailProMailbox,
  reason: string,
  byAdmin = false
) {
  await purelymail.setPassword(
    mailbox.address,
    `${randomBytes(24).toString("base64url")}9a`
  );
  await db
    .update(pgEmailProMailbox)
    .set({
      config: {
        ...mailbox.config,
        lastFailure: reason,
        suspendedByAdmin: byAdmin,
      },
      status: "suspended",
      suspendedAt: new Date(),
      updatedAt: new Date(),
    })
    .where(eq(pgEmailProMailbox.id, mailbox.id));
  await notifyUser(mailbox.userId, {
    ...(byAdmin
      ? {
          body: `A caixa ${mailbox.address} foi suspensa pela equipe do Atlas. Os e-mails continuam guardados: fale com o suporte para voltar a acessar.`,
          email: { severity: "danger" as const },
        }
      : {
          body: `A caixa ${mailbox.address} foi suspensa porque a renovação não foi paga. Os e-mails continuam guardados: pague a fatura para voltar a acessar.`,
          email: {
            actionText: "Pagar renovação",
            severity: "danger" as const,
          },
          href: mailbox.lastInvoiceId
            ? `/checkout/${mailbox.lastInvoiceId}`
            : "/billing",
        }),
    kind: "email_pro_suspended",
    title: "E-mail profissional suspenso",
  }).catch(() => {});
}

/** Faturas ainda não pagas desta caixa deixam de valer (caixa encerrada, dono ou cobrança trocados). */
export async function expireOpenInvoices(
  mailboxId: string,
  executor: Pick<typeof db, "update"> = db
) {
  await executor
    .update(pgInvoice)
    .set({ status: "expired", updatedAt: new Date() })
    .where(
      and(
        eq(pgInvoice.status, "pending"),
        sql`${pgInvoice.metadata}->'emailPro'->>'mailboxId' = ${mailboxId}`
      )
    );
}

/** Encerra a caixa: apaga no Purelymail (com os e-mails) e libera o endereço. */
export async function closeMailbox(mailbox: EmailProMailbox, reason: string) {
  if (!["pending", "cancelled"].includes(mailbox.status)) {
    try {
      await purelymail.deleteUser(mailbox.address);
    } catch (error) {
      // Só segue se a caixa não existe mesmo lá: encerrar aqui com ela viva deixaria custo e acesso sem dono.
      const { users } = await purelymail.listUsers();
      if (users.some(u => u.toLowerCase() === mailbox.address)) throw error;
      console.warn(`${LOG} deleteUser ${mailbox.address}: ${message(error)}`);
    }
  }
  await db
    .update(pgEmailProMailbox)
    .set({
      cancelledAt: new Date(),
      config: { ...mailbox.config, lastFailure: reason },
      status: "cancelled",
      updatedAt: new Date(),
    })
    .where(eq(pgEmailProMailbox.id, mailbox.id));
  await expireOpenInvoices(mailbox.id);
}

let lastCreditAlertDay = "";

/**
 * Rotina do agendador (a cada 15 min, `/api/internal/email-pro`):
 * 1. retoma caixas pagas que esperam DNS (ou cuja entrega caiu no meio);
 * 2. emite a fatura de renovação 7 dias antes do vencimento, com lembretes em 7 e 1 dia;
 * 3. no vencimento: encerra quem cancelou a renovação; quem não pagou entra na carência e, depois dela, é suspenso;
 * 4. cancela pedidos não pagos há 7 dias;
 * 5. alerta (log) quando o saldo pré-pago do Purelymail está baixo.
 */
export async function runEmailProJobs(now = new Date()) {
  const out: { id: string; status: string }[] = [];
  // Sem margem salva ainda há o que fazer: cortesias não têm preço, e a renovação usa o último valor cobrado.
  if (!purelymailToken()) return out;

  // 1) Entregas pendentes.
  const waiting = await db
    .select()
    .from(pgEmailProMailbox)
    .where(inArray(pgEmailProMailbox.status, ["waiting_dns", "provisioning"]));
  for (const mb of waiting) {
    const claimed = await claimForProvisioning(mb.id, ["waiting_dns"]);
    if (claimed)
      out.push({ id: mb.id, status: await runProvisioning(claimed) });
  }

  // 2) e 3) Renovação, carência, suspensão e encerramento.
  const due = await db
    .select()
    .from(pgEmailProMailbox)
    .where(
      and(
        inArray(pgEmailProMailbox.status, ["active", "past_due"]),
        lte(pgEmailProMailbox.expiresAt, addDays(now, RENEWAL_LEAD_DAYS))
      )
    );
  for (const mb of due) {
    try {
      out.push({ id: mb.id, status: await handleDue(mb, now) });
    } catch (error) {
      await logEvent(
        mb.userId,
        "Falha na renovação do e-mail profissional",
        `${mb.address}: ${message(error)}`,
        "danger"
      );
      out.push({ id: mb.id, status: "error" });
    }
  }

  // 4) Pedidos abandonados.
  const abandoned = await db
    .select()
    .from(pgEmailProMailbox)
    .where(
      and(
        eq(pgEmailProMailbox.status, "pending"),
        lte(pgEmailProMailbox.createdAt, addDays(now, -UNPAID_ORDER_DAYS))
      )
    );
  for (const mb of abandoned) {
    const invoice = mb.lastInvoiceId
      ? await db.query.pgInvoice.findFirst({
          where: eq(pgInvoice.id, mb.lastInvoiceId),
        })
      : undefined;
    if (
      invoice &&
      (invoice.status === "processing" || invoice.status === "paid")
    )
      continue;
    await closeMailbox(mb, "pedido não pago");
    out.push({ id: mb.id, status: "abandoned" });
  }

  // 5) Saldo do Purelymail (uma vez por dia).
  const day = now.toISOString().slice(0, 10);
  if (lastCreditAlertDay !== day) {
    const credit = await purelymail
      .checkAccountCredit()
      .then(r => Number.parseFloat(r.credit))
      .catch(() => Number.NaN);
    if (Number.isFinite(credit) && credit < LOW_CREDIT_USD) {
      lastCreditAlertDay = day;
      console.warn(`${LOG} Saldo baixo no Purelymail: US$ ${credit}`);
      const master = await db.query.pgUser.findFirst({
        columns: { id: true },
        where: eq(pgUser.email, MASTER_ADMIN_EMAIL),
      });
      if (master) {
        await notifyUser(master.id, {
          body: `O saldo pré-pago do Purelymail está em US$ ${credit.toFixed(2)} (alerta abaixo de US$ ${LOW_CREDIT_USD}). Sem saldo, as caixas de e-mail dos clientes param. Recarregue em purelymail.com/manage ou ligue a recarga automática.`,
          email: { severity: "danger" },
          kind: "email_pro_low_credit",
          title: "Saldo baixo no Purelymail",
        }).catch(() => {});
      }
    }
  }
  return out;
}

async function handleDue(mb: EmailProMailbox, now: Date): Promise<string> {
  const expiresAt = mb.expiresAt as Date;

  if (mb.config?.cancelAtPeriodEnd) {
    if (expiresAt.getTime() > now.getTime()) return "cancel_scheduled";
    await closeMailbox(mb, "renovação cancelada");
    await notifyUser(mb.userId, {
      body: `A caixa ${mb.address} foi encerrada no fim do prazo.`,
      kind: "email_pro_closed",
      title: "E-mail profissional encerrado",
    }).catch(() => {});
    return "closed";
  }

  const invoice = await ensureRenewalInvoice(mb);
  if (invoice.status === "paid") {
    await applyEmailProRenewal(invoice);
    return "renewed";
  }

  const cycle = expiresAt.toISOString();
  const daysLeft = Math.ceil(
    (expiresAt.getTime() - now.getTime()) / 86_400_000
  );
  const reminder = REMINDER_DAYS.find(
    d =>
      daysLeft <= d &&
      !(mb.config?.remindersSent ?? []).includes(`${cycle}:${d}`)
  );
  if (reminder !== undefined && daysLeft > 0 && invoice.status === "pending") {
    await db
      .update(pgEmailProMailbox)
      .set({
        config: {
          ...mb.config,
          remindersSent: [
            ...(mb.config?.remindersSent ?? []),
            `${cycle}:${reminder}`,
          ],
        },
        updatedAt: now,
      })
      .where(eq(pgEmailProMailbox.id, mb.id));
    await notifyUser(mb.userId, {
      body: `A caixa ${mb.address} vence ${daysLeft <= 1 ? "amanhã" : `em ${daysLeft} dias`} (${format(expiresAt, "dd/MM/yyyy")}). Pague a renovação para não perder o acesso.`,
      email: { actionText: "Pagar renovação", severity: "warning" },
      href: `/checkout/${invoice.id}`,
      kind: "email_pro_reminder",
      title: "Seu e-mail profissional vai vencer",
    }).catch(() => {});
    return "reminded";
  }

  if (expiresAt.getTime() > now.getTime()) return "invoiced";

  const graceUntil = mb.graceUntil ?? addDays(expiresAt, EMAIL_PRO_GRACE_DAYS);
  if (graceUntil.getTime() <= now.getTime()) {
    await suspendMailbox(mb, "renovação não paga após a carência");
    return "suspended";
  }
  if (mb.status !== "past_due") {
    await db
      .update(pgEmailProMailbox)
      .set({ graceUntil, status: "past_due", updatedAt: now })
      .where(eq(pgEmailProMailbox.id, mb.id));
  }
  return "past_due";
}

/** Valor do TXT de posse, para a tela mostrar os registros a quem tem o DNS fora do Atlas. */
export async function ownershipCode(): Promise<string | null> {
  return purelymail
    .getOwnershipCode()
    .then(r => r.code)
    .catch(() => null);
}
