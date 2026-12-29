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
import { decrypt, encrypt } from "@/lib/encryption";
import { notifyUser } from "@/lib/notifications/inbox";
import { MASTER_ADMIN_EMAIL } from "@/lib/permissions/master";
import { cloudflareApi } from "@/lib/server/apis/cloudflare";
import currencyConversion from "@/lib/server/apis/currency";
import {
  PurelymailError,
  purelymail,
  purelymailToken,
} from "@/lib/server/apis/purelymail";
import { getMarginOverride } from "@/lib/server/pricing/margins";
import { ensurePurelymailRates } from "@/lib/server/pricing/purelymail-live";
import {
  EMAIL_PRO_PLANS,
  EMAIL_PRO_TERMS,
  type EmailProQuote,
  emailProDnsRecords,
  findPlan,
  normalizeDomain,
  normalizeLocalPart,
  parseProfitFee,
  passwordProblem,
  planDnsChanges,
  quoteMailbox,
} from "./rules";
import { emailProData, emailProMetadata } from "./shared";

const LOG = "[EMAIL-PRO]";

/** Dias de carência depois do vencimento: a caixa segue funcionando, depois é suspensa. */
export const EMAIL_PRO_GRACE_DAYS = 5;
/** A fatura de renovação sai quantos dias antes do vencimento (e os lembretes). */
const RENEWAL_LEAD_DAYS = 7;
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

const message = (error: unknown) =>
  error instanceof Error ? error.message : String(error);

/** Pronto para vender: token da API e markup definidos no Komodo. */
export function emailProConfig(
  marginOverridePercent: number | null = null
): { multiplier: number; ok: true } | { ok: false; reason: string } {
  if (!purelymailToken())
    return { ok: false, reason: "PURELYMAIL_API_TOKEN não definido." };
  // A margem de Administração → Financeiro vence o PURELYMAIL_PROFIT_FEE.
  const multiplier =
    marginOverridePercent === null
      ? parseProfitFee(process.env.PURELYMAIL_PROFIT_FEE)
      : 1 + marginOverridePercent / 100;
  if (!multiplier)
    return {
      ok: false,
      reason: "PURELYMAIL_PROFIT_FEE não definido ou inválido.",
    };
  return { multiplier, ok: true };
}

/** Como `emailProConfig`, com a margem de Administração → Financeiro (se houver) no lugar do PURELYMAIL_PROFIT_FEE. */
export async function emailProConfigNow() {
  await ensurePurelymailRates();
  return emailProConfig(await getMarginOverride("email-pro"));
}

export const isEmailProEnabled = async () => (await emailProConfigNow()).ok;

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

const termLabel = (months: number) =>
  months === 1 ? "1 mês" : `${months} meses`;

async function logEvent(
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

// ---------------------------------------------------------------- pedido

export interface OrderInput {
  domain: string;
  localPart: string;
  months: number;
  password: string;
  planId: string;
}

/**
 * Pedido de uma caixa: valida, reserva o endereço (`pending`) e cria a fatura do prazo inteiro.
 * A caixa só é criada no Purelymail depois do pagamento (`fulfillEmailProInvoice`).
 */
export async function orderMailbox(
  user: { id: string; organizationId: string | null },
  input: OrderInput
): Promise<Result<{ invoiceId: string }>> {
  const config = await emailProConfigNow();
  if (!config.ok)
    return { error: "E-mail profissional indisponível no momento.", ok: false };
  if (!user.organizationId)
    return { error: "Conta sem organização.", ok: false };

  const domain = normalizeDomain(input.domain);
  if (!domain) return { error: "Domínio inválido.", ok: false };
  const local = normalizeLocalPart(input.localPart);
  if (!local)
    return {
      error:
        "Nome do e-mail inválido: use letras, números, ponto, hífen ou sublinhado.",
      ok: false,
    };
  const weak = passwordProblem(input.password);
  if (weak) return { error: weak, ok: false };
  const plan = findPlan(input.planId);
  if (!plan) return { error: "Plano inválido.", ok: false };
  const quote = await quoteNow(plan.id, input.months);
  if (!quote) return { error: "Prazo inválido.", ok: false };
  const address = `${local}@${domain}`;

  try {
    const invoiceId = await db.transaction(async tx => {
      await tx.execute(
        sql`select pg_advisory_xact_lock(hashtext(${`email-pro-domain:${domain}`}))`
      );
      let [domainRow] = await tx
        .select()
        .from(pgEmailProDomain)
        .where(eq(pgEmailProDomain.domain, domain))
        .limit(1);
      if (domainRow && domainRow.userId !== user.id)
        throw new Error(
          "Este domínio já tem e-mail profissional em outra conta."
        );
      if (!domainRow) {
        const [zone] = await tx
          .select({ zoneId: pgOrganizationDomains.cloudflareZoneId })
          .from(pgOrganizationDomains)
          .where(
            and(
              eq(pgOrganizationDomains.domain, domain),
              eq(
                pgOrganizationDomains.organizationId,
                user.organizationId as string
              )
            )
          )
          .limit(1);
        [domainRow] = await tx
          .insert(pgEmailProDomain)
          .values({
            dnsAuto: Boolean(zone?.zoneId),
            domain,
            orgId: user.organizationId as string,
            userId: user.id,
          })
          .returning();
      }

      const [taken] = await tx
        .select({ id: pgEmailProMailbox.id })
        .from(pgEmailProMailbox)
        .where(
          and(
            eq(pgEmailProMailbox.address, address),
            sql`${pgEmailProMailbox.status} <> 'cancelled'`
          )
        )
        .limit(1);
      if (taken) throw new Error(`O endereço ${address} já existe.`);

      const [mailbox] = await tx
        .insert(pgEmailProMailbox)
        .values({
          address,
          domainId: domainRow.id,
          encryptedPassword: encrypt(input.password),
          orgId: user.organizationId as string,
          planId: plan.id,
          priceBrl: quote.totalBrl,
          status: "pending",
          termMonths: quote.months,
          userId: user.id,
        })
        .returning();

      const [invoice] = await tx
        .insert(pgInvoice)
        .values({
          amount: quote.totalBrl,
          currency: "BRL",
          description: `E-mail profissional ${address} — plano ${plan.label} (${plan.storageGb} GB), ${termLabel(quote.months)}`,
          dueDate: addDays(new Date(), 3),
          metadata: emailProMetadata({
            kind: "purchase",
            mailboxId: mailbox.id,
          }),
          orgId: user.organizationId as string,
          reference: `EMAIL-${mailbox.id}`,
          status: "pending",
          type: "subscription",
          userId: user.id,
        })
        .returning({ id: pgInvoice.id });

      await tx
        .update(pgEmailProMailbox)
        .set({ initialInvoiceId: invoice.id, lastInvoiceId: invoice.id })
        .where(eq(pgEmailProMailbox.id, mailbox.id));
      return invoice.id;
    });
    return { invoiceId, ok: true };
  } catch (error) {
    return { error: message(error), ok: false };
  }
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
    const first = mailbox.status !== "waiting_dns";
    await db
      .update(pgEmailProMailbox)
      .set({ status: "waiting_dns", updatedAt: new Date() })
      .where(eq(pgEmailProMailbox.id, mailbox.id));
    if (first) {
      await notifyUser(mailbox.userId, {
        body: domain.dnsAuto
          ? `O pagamento de ${mailbox.address} foi confirmado. Já configuramos o DNS de ${domain.domain}; a caixa fica pronta assim que a verificação passar (normalmente em minutos).`
          : `O pagamento de ${mailbox.address} foi confirmado. Para a caixa ser criada, configure os registros de DNS de ${domain.domain} mostrados na página de E-mail profissional.`,
        href: "/email-profissional",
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
      expiresAt: addMonths(now, mailbox.termMonths),
      graceUntil: null,
      status: "active",
      updatedAt: now,
    })
    .where(eq(pgEmailProMailbox.id, mailbox.id));
  await notifyUser(mailbox.userId, {
    body: `A caixa ${mailbox.address} está pronta. Entre pelo webmail ou configure no celular e no computador com os dados da página de E-mail profissional.`,
    email: { actionText: "Ver como acessar", severity: "info" },
    href: "/email-profissional",
    kind: "email_pro_ready",
    title: "Seu e-mail profissional está pronto",
  }).catch(() => {});
  return "active";
}

/** Reserva a caixa para a entrega (só um processo cria no Purelymail). */
async function claimForProvisioning(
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

async function runProvisioning(mailbox: EmailProMailbox): Promise<string> {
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
async function ensureRenewalInvoice(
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

    if (mailbox.status === "suspended") {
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
        status: "active",
        suspendedAt: null,
        updatedAt: new Date(),
      })
      .where(eq(pgEmailProMailbox.id, mailbox.id));
    return { ok: true };
  });
}

/** Passou da carência: troca a senha no Purelymail por uma aleatória. Os e-mails continuam guardados. */
async function suspendMailbox(mailbox: EmailProMailbox, reason: string) {
  await purelymail.setPassword(
    mailbox.address,
    `${randomBytes(24).toString("base64url")}9a`
  );
  await db
    .update(pgEmailProMailbox)
    .set({
      config: { ...mailbox.config, lastFailure: reason },
      status: "suspended",
      suspendedAt: new Date(),
      updatedAt: new Date(),
    })
    .where(eq(pgEmailProMailbox.id, mailbox.id));
  await notifyUser(mailbox.userId, {
    body: `A caixa ${mailbox.address} foi suspensa porque a renovação não foi paga. Os e-mails continuam guardados: pague a fatura para voltar a acessar.`,
    email: { actionText: "Pagar renovação", severity: "danger" },
    href: mailbox.lastInvoiceId
      ? `/checkout/${mailbox.lastInvoiceId}`
      : "/email-profissional",
    kind: "email_pro_suspended",
    title: "E-mail profissional suspenso",
  }).catch(() => {});
}

/** Encerra a caixa: apaga no Purelymail (com os e-mails) e libera o endereço. */
async function closeMailbox(mailbox: EmailProMailbox, reason: string) {
  if (!["pending", "cancelled"].includes(mailbox.status)) {
    await purelymail.deleteUser(mailbox.address).catch(error => {
      if (!(error instanceof PurelymailError)) throw error;
      console.warn(`${LOG} deleteUser ${mailbox.address}: ${error.message}`);
    });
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
  if (mailbox.status === "pending" && mailbox.lastInvoiceId) {
    await db
      .update(pgInvoice)
      .set({ status: "expired", updatedAt: new Date() })
      .where(
        and(
          eq(pgInvoice.id, mailbox.lastInvoiceId),
          eq(pgInvoice.status, "pending")
        )
      );
  }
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
  if (!(await emailProConfigNow()).ok) return out;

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
    await closeMailbox(mb, "renovação cancelada pelo cliente");
    await notifyUser(mb.userId, {
      body: `A caixa ${mb.address} foi encerrada no fim do prazo, como você pediu.`,
      href: "/email-profissional",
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

// ---------------------------------------------------------------- ações do cliente

async function ownMailbox(userId: string, mailboxId: string) {
  return db.query.pgEmailProMailbox.findFirst({
    where: and(
      eq(pgEmailProMailbox.id, mailboxId),
      eq(pgEmailProMailbox.userId, userId)
    ),
  });
}

export async function changeMailboxPassword(
  userId: string,
  mailboxId: string,
  password: string
): Promise<Result> {
  const weak = passwordProblem(password);
  if (weak) return { error: weak, ok: false };
  const mb = await ownMailbox(userId, mailboxId);
  if (!mb || mb.status === "cancelled")
    return { error: "Caixa não encontrada.", ok: false };
  try {
    // Suspensa ou ainda não criada: só guarda; a senha vale quando ela voltar ou for criada.
    if (["active", "past_due"].includes(mb.status))
      await purelymail.setPassword(mb.address, password);
    await db
      .update(pgEmailProMailbox)
      .set({ encryptedPassword: encrypt(password), updatedAt: new Date() })
      .where(eq(pgEmailProMailbox.id, mb.id));
    return { ok: true };
  } catch (error) {
    return {
      error: `Não foi possível trocar a senha: ${message(error)}`,
      ok: false,
    };
  }
}

/** Liga/desliga "não renovar": no vencimento a caixa é encerrada (e os e-mails apagados). */
export async function setCancelAtPeriodEnd(
  userId: string,
  mailboxId: string,
  cancel: boolean
): Promise<Result> {
  const mb = await ownMailbox(userId, mailboxId);
  if (!mb || !["active", "past_due"].includes(mb.status))
    return { error: "Só caixas ativas podem mudar a renovação.", ok: false };
  await db
    .update(pgEmailProMailbox)
    .set({
      config: { ...mb.config, cancelAtPeriodEnd: cancel },
      updatedAt: new Date(),
    })
    .where(eq(pgEmailProMailbox.id, mb.id));
  return { ok: true };
}

/** Desiste de um pedido ainda não pago: a fatura expira e o endereço fica livre. */
export async function cancelPendingOrder(
  userId: string,
  mailboxId: string
): Promise<Result> {
  const mb = await ownMailbox(userId, mailboxId);
  if (mb?.status !== "pending")
    return {
      error: "Só pedidos aguardando pagamento podem ser cancelados.",
      ok: false,
    };
  await closeMailbox(mb, "pedido cancelado pelo cliente");
  return { ok: true };
}

/** "Verificar DNS": publica de novo (zona do Atlas), pede nova checagem ao Purelymail e tenta criar o que esperava. */
export async function recheckDomain(
  userId: string,
  domainId: string
): Promise<Result> {
  const domain = await db.query.pgEmailProDomain.findFirst({
    where: and(
      eq(pgEmailProDomain.id, domainId),
      eq(pgEmailProDomain.userId, userId)
    ),
  });
  if (!domain) return { error: "Domínio não encontrado.", ok: false };
  try {
    const { code } = await purelymail.getOwnershipCode();
    await syncEmailProDns(domain, code);
    if (domain.providerAddedAt)
      await purelymail.recheckDns(domain.domain).catch(() => {});
    const waiting = await db
      .select()
      .from(pgEmailProMailbox)
      .where(
        and(
          eq(pgEmailProMailbox.domainId, domain.id),
          eq(pgEmailProMailbox.status, "waiting_dns")
        )
      );
    for (const mb of waiting) {
      const claimed = await claimForProvisioning(mb.id, ["waiting_dns"]);
      if (claimed) await runProvisioning(claimed);
    }
    const fresh = await db.query.pgEmailProDomain.findFirst({
      where: eq(pgEmailProDomain.id, domain.id),
    });
    if (fresh) await refreshDnsStatus([fresh]);
    return { ok: true };
  } catch (error) {
    return { error: message(error), ok: false };
  }
}

/** Valor do TXT de posse, para a tela mostrar os registros a quem tem o DNS fora do Atlas. */
export async function ownershipCode(): Promise<string | null> {
  return purelymail
    .getOwnershipCode()
    .then(r => r.code)
    .catch(() => null);
}
