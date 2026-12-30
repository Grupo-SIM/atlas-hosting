/**
 * Gestão do e-mail profissional pela equipe (Administração → E-mail profissional): atribuir caixas a usuários, importar
 * as que só existem no Purelymail, trocar senha, suspender, reativar, mudar dono ou cobrança e excluir. A permissão
 * (`admin_email`) é checada nas server actions; aqui ficam as regras.
 */
import { addDays } from "date-fns";
import { and, eq, inArray, isNull, ne, or, sql } from "drizzle-orm";
import { db } from "@/lib/db";
import {
  type EmailProDomain,
  type EmailProMailbox,
  pgEmailProDomain,
  pgEmailProMailbox,
  pgInvoice,
  pgOrganizationDomains,
  pgUser,
  pgUserPermission,
} from "@/lib/db/schema";
import { decrypt, encrypt } from "@/lib/encryption";
import { notifyUser } from "@/lib/notifications/inbox";
import { purelymail } from "@/lib/server/apis/purelymail";
import {
  COURTESY_PLAN_ID,
  COURTESY_TERM_MONTHS,
  findPlan,
  isCourtesy,
  normalizeDomain,
  normalizeLocalPart,
  passwordProblem,
} from "./rules";
import {
  claimForProvisioning,
  closeMailbox,
  EMAIL_PRO_GRACE_DAYS,
  ensureRenewalInvoice,
  expireOpenInvoices,
  message,
  quoteNow,
  RENEWAL_LEAD_DAYS,
  type Result,
  refreshDnsStatus,
  runProvisioning,
  suspendMailbox,
  syncEmailProDns,
  termLabel,
} from "./service";
import { emailProMetadata } from "./shared";

/** Cobrança de uma atribuição: cortesia (sem fatura nem vencimento) ou plano e prazo cobrados do cliente. */
export type BillingInput =
  | { kind: "charged"; months: number; planId: string }
  | { kind: "courtesy" };

type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];
type Executor = Tx | typeof db;

const NOT_FOUND = { error: "Caixa não encontrada.", ok: false } as const;
const LIVE = ["active", "past_due"] as const;

const lockMailbox = (tx: Tx, mailboxId: string) =>
  tx.execute(
    sql`select pg_advisory_xact_lock(hashtext(${`email-pro-renew:${mailboxId}`}))`
  );

async function findMailbox(id: string, executor: Executor = db) {
  const [mailbox] = await executor
    .select()
    .from(pgEmailProMailbox)
    .where(
      and(
        eq(pgEmailProMailbox.id, id),
        ne(pgEmailProMailbox.status, "cancelled")
      )
    )
    .limit(1);
  return mailbox;
}

async function findUser(userId: string) {
  const [user] = await db
    .select({ id: pgUser.id, organizationId: pgUser.organizationId })
    .from(pgUser)
    .where(and(eq(pgUser.id, userId), isNull(pgUser.deletedAt)))
    .limit(1);
  if (!user) throw new Error("Usuário não encontrado.");
  if (!user.organizationId)
    throw new Error("Este usuário não tem organização.");
  return { id: user.id, organizationId: user.organizationId };
}

/** Domínios que o usuário tem no Atlas: os da organização dele e os liberados para ele. */
export async function domainsOfUser(user: {
  id: string;
  organizationId: string;
}) {
  return db
    .selectDistinct({
      domain: sql<string>`lower(${pgOrganizationDomains.domain})`,
      organizationId: pgOrganizationDomains.organizationId,
      zoneId: pgOrganizationDomains.cloudflareZoneId,
    })
    .from(pgOrganizationDomains)
    .leftJoin(
      pgUserPermission,
      and(
        eq(pgUserPermission.domainId, pgOrganizationDomains.id),
        eq(pgUserPermission.userId, user.id)
      )
    )
    .where(
      and(
        eq(pgOrganizationDomains.active, true),
        or(
          eq(pgOrganizationDomains.organizationId, user.organizationId),
          eq(pgUserPermission.userId, user.id)
        )
      )
    );
}

export async function domainNamesOfUser(userId: string): Promise<string[]> {
  const domains = await domainsOfUser(await findUser(userId));
  return domains.map(d => d.domain).sort();
}

/** Usuário e domínio conferidos no servidor: a tela só sugere, quem garante a posse é aqui. */
async function requireOwner(userId: string, domain: string) {
  const user = await findUser(userId);
  const owned = (await domainsOfUser(user)).find(d => d.domain === domain);
  if (!owned) throw new Error(`Este usuário não tem o domínio ${domain}.`);
  return { owned, user };
}

type Owner = Awaited<ReturnType<typeof requireOwner>>;

/** Linha do domínio de e-mail, na organização que tem o domínio hoje (ele pode ter sido transferido no Atlas). */
async function ensureDomainRow(
  tx: Tx,
  { owned, user }: Owner,
  inProvider = false
): Promise<EmailProDomain> {
  await tx.execute(
    sql`select pg_advisory_xact_lock(hashtext(${`email-pro-domain:${owned.domain}`}))`
  );
  const [row] = await tx
    .select()
    .from(pgEmailProDomain)
    .where(eq(pgEmailProDomain.domain, owned.domain))
    .limit(1);
  if (!row) {
    const [created] = await tx
      .insert(pgEmailProDomain)
      .values({
        dnsAuto: Boolean(owned.zoneId),
        domain: owned.domain,
        orgId: owned.organizationId,
        providerAddedAt: inProvider ? new Date() : null,
        userId: user.id,
      })
      .returning();
    return created;
  }
  const moved = row.orgId !== owned.organizationId;
  const added = inProvider && !row.providerAddedAt;
  if (!(moved || added)) return row;
  const [updated] = await tx
    .update(pgEmailProDomain)
    .set({
      ...(moved
        ? {
            dnsAuto: Boolean(owned.zoneId),
            orgId: owned.organizationId,
            userId: user.id,
          }
        : {}),
      ...(added ? { lastError: null, providerAddedAt: new Date() } : {}),
      updatedAt: new Date(),
    })
    .where(eq(pgEmailProDomain.id, row.id))
    .returning();
  return updated;
}

/** Colunas de cobrança da caixa, com o preço calculado no servidor. */
async function billingColumns(billing: BillingInput) {
  if (billing.kind === "courtesy")
    return {
      planId: COURTESY_PLAN_ID,
      priceBrl: 0,
      termMonths: COURTESY_TERM_MONTHS,
    };
  if (!findPlan(billing.planId)) throw new Error("Plano inválido.");
  const quote = await quoteNow(billing.planId, billing.months);
  if (!quote)
    throw new Error(
      "Não foi possível calcular o preço: confira o prazo e a margem do e-mail profissional no Financeiro."
    );
  return {
    planId: quote.planId as string,
    priceBrl: quote.totalBrl,
    termMonths: quote.months as number,
  };
}

const remoteUsers = async () =>
  (await purelymail.listUsers()).users.map(u => u.toLowerCase());

async function assertAddressFree(tx: Tx, address: string) {
  const [taken] = await tx
    .select({ id: pgEmailProMailbox.id })
    .from(pgEmailProMailbox)
    .where(
      and(
        eq(pgEmailProMailbox.address, address),
        ne(pgEmailProMailbox.status, "cancelled")
      )
    )
    .limit(1);
  if (taken) throw new Error(`O endereço ${address} já existe no Atlas.`);
}

const notifyInvoice = (userId: string, address: string, invoiceId: string) =>
  notifyUser(userId, {
    body: `A fatura do e-mail ${address} está disponível para pagamento.`,
    email: { actionText: "Pagar fatura", severity: "info" },
    href: `/checkout/${invoiceId}`,
    kind: "email_pro_invoice",
    title: "Fatura do e-mail profissional",
  }).catch(() => {});

export interface AssignInput {
  billing: BillingInput;
  domain: string;
  localPart: string;
  password: string;
  userId: string;
}

/**
 * Atribui uma caixa nova a um usuário, num domínio dele. Cortesia: criada na hora no Purelymail (ou assim que o DNS
 * passar). Cobrada: fica `pending` com a fatura do prazo inteiro e é criada quando o cliente pagar.
 */
export async function assignMailbox(
  input: AssignInput
): Promise<Result<{ status: string }>> {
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
  const address = `${local}@${domain}`;

  try {
    const owner = await requireOwner(input.userId, domain);
    const [columns, remote] = await Promise.all([
      billingColumns(input.billing),
      remoteUsers(),
    ]);
    // Criar por cima trocaria a senha de uma caixa em uso.
    if (remote.includes(address))
      throw new Error(`${address} já existe no Purelymail: use Importar.`);
    const { id: userId, organizationId: orgId } = owner.user;
    const courtesy = isCourtesy(columns);

    const { invoiceId, mailboxId } = await db.transaction(async tx => {
      const domainRow = await ensureDomainRow(tx, owner);
      await assertAddressFree(tx, address);
      const [mailbox] = await tx
        .insert(pgEmailProMailbox)
        .values({
          ...columns,
          address,
          domainId: domainRow.id,
          encryptedPassword: encrypt(input.password),
          orgId,
          // `waiting_dns` já é a fila do agendador: se este processo cair agora, ele cria a caixa.
          status: courtesy ? "waiting_dns" : "pending",
          userId,
        })
        .returning({ id: pgEmailProMailbox.id });
      if (courtesy) return { invoiceId: null, mailboxId: mailbox.id };

      const plan = findPlan(columns.planId);
      const [invoice] = await tx
        .insert(pgInvoice)
        .values({
          amount: columns.priceBrl,
          currency: "BRL",
          description: `E-mail profissional ${address} — plano ${plan?.label} (${plan?.storageGb} GB), ${termLabel(columns.termMonths)}`,
          dueDate: addDays(new Date(), 3),
          metadata: emailProMetadata({
            kind: "purchase",
            mailboxId: mailbox.id,
          }),
          orgId,
          reference: `EMAIL-${mailbox.id}`,
          status: "pending",
          type: "subscription",
          userId,
        })
        .returning({ id: pgInvoice.id });
      await tx
        .update(pgEmailProMailbox)
        .set({ initialInvoiceId: invoice.id, lastInvoiceId: invoice.id })
        .where(eq(pgEmailProMailbox.id, mailbox.id));
      return { invoiceId: invoice.id, mailboxId: mailbox.id };
    });

    if (invoiceId) {
      await notifyInvoice(userId, address, invoiceId);
      return { ok: true, status: "pending" };
    }
    const claimed = await claimForProvisioning(mailboxId, ["waiting_dns"]);
    return {
      ok: true,
      status: claimed ? await runProvisioning(claimed) : "waiting_dns",
    };
  } catch (error) {
    return { error: message(error), ok: false };
  }
}

export interface ImportCandidate {
  address: string;
  /** Usuários do Atlas que têm o domínio da caixa. */
  userIds: string[];
}

/** Caixas que existem no Purelymail e não no Atlas, com quem pode recebê-las. */
export async function listImportCandidates(): Promise<ImportCandidate[]> {
  const [remote, local] = await Promise.all([
    remoteUsers(),
    db
      .select({ address: pgEmailProMailbox.address })
      .from(pgEmailProMailbox)
      .where(ne(pgEmailProMailbox.status, "cancelled")),
  ]);
  const known = new Set(local.map(m => m.address));
  const missing = remote.filter(a => !known.has(a)).sort();
  if (missing.length === 0) return [];
  const domainOf = (address: string) =>
    address.slice(address.lastIndexOf("@") + 1);
  const domains = [...new Set(missing.map(domainOf))];

  const owners = await db
    .selectDistinct({
      domain: sql<string>`lower(${pgOrganizationDomains.domain})`,
      userId: pgUser.id,
    })
    .from(pgOrganizationDomains)
    .leftJoin(
      pgUserPermission,
      eq(pgUserPermission.domainId, pgOrganizationDomains.id)
    )
    .innerJoin(
      pgUser,
      or(
        eq(pgUser.organizationId, pgOrganizationDomains.organizationId),
        eq(pgUser.id, pgUserPermission.userId)
      )
    )
    .where(
      and(
        inArray(sql`lower(${pgOrganizationDomains.domain})`, domains),
        eq(pgOrganizationDomains.active, true),
        isNull(pgUser.deletedAt),
        sql`${pgUser.organizationId} is not null`
      )
    );
  const byDomain = new Map<string, string[]>();
  for (const o of owners)
    byDomain.set(o.domain, [...(byDomain.get(o.domain) ?? []), o.userId]);
  return missing.map(address => ({
    address,
    userIds: byDomain.get(domainOf(address)) ?? [],
  }));
}

export interface ImportInput {
  address: string;
  billing: BillingInput;
  /** Vazia = mantém a senha atual (só cortesia). */
  password: string;
  userId: string;
}

/**
 * Vincula uma caixa que já existe no Purelymail a um usuário, sem mexer nos e-mails nem no DNS. A API não devolve a
 * senha: sem uma nova, o Atlas não consegue devolver o acesso depois de suspender. Por isso a cobrada, que é suspensa
 * sozinha por falta de pagamento, exige senha nova. A primeira fatura vence em 7 dias, com a caixa funcionando.
 */
export async function importMailbox(input: ImportInput): Promise<Result> {
  const address = input.address.trim().toLowerCase();
  const domain = address.slice(address.lastIndexOf("@") + 1);
  if (!input.password && input.billing.kind === "charged")
    return {
      error: "Caixa cobrada precisa de uma senha nova ao importar.",
      ok: false,
    };
  const weak = input.password ? passwordProblem(input.password) : null;
  if (weak) return { error: weak, ok: false };

  try {
    const owner = await requireOwner(input.userId, domain);
    const [columns, remote] = await Promise.all([
      billingColumns(input.billing),
      remoteUsers(),
    ]);
    if (!remote.includes(address))
      throw new Error(`${address} não existe no Purelymail.`);

    const mailbox = await db.transaction(async tx => {
      const domainRow = await ensureDomainRow(tx, owner, true);
      await assertAddressFree(tx, address);
      const [created] = await tx
        .insert(pgEmailProMailbox)
        .values({
          ...columns,
          address,
          domainId: domainRow.id,
          encryptedPassword: input.password ? encrypt(input.password) : "",
          expiresAt: isCourtesy(columns)
            ? null
            : addDays(new Date(), RENEWAL_LEAD_DAYS),
          orgId: owner.user.organizationId,
          status: "active",
          userId: owner.user.id,
        })
        .returning();
      // Por último: se o Purelymail recusar, nada fica gravado.
      if (input.password) await purelymail.setPassword(address, input.password);
      return created;
    });
    await invoiceIfDue(mailbox);
    return { ok: true };
  } catch (error) {
    return { error: message(error), ok: false };
  }
}

/** Emite já a fatura de quem está na janela de renovação. Se falhar, o agendador emite em até 15 min. */
async function invoiceIfDue(mailbox: EmailProMailbox) {
  if (
    isCourtesy(mailbox) ||
    !mailbox.expiresAt ||
    mailbox.expiresAt > addDays(new Date(), RENEWAL_LEAD_DAYS)
  )
    return;
  try {
    const invoice = await ensureRenewalInvoice(mailbox);
    if (invoice.status === "pending")
      await notifyInvoice(mailbox.userId, mailbox.address, invoice.id);
  } catch (error) {
    console.error(`[EMAIL-PRO] fatura de ${mailbox.address}:`, message(error));
  }
}

async function assertNoPaymentInProgress(
  mailboxId: string,
  executor: Executor = db
) {
  const [processing] = await executor
    .select({ id: pgInvoice.id })
    .from(pgInvoice)
    .where(
      and(
        eq(pgInvoice.status, "processing"),
        sql`${pgInvoice.metadata}->'emailPro'->>'mailboxId' = ${mailboxId}`
      )
    )
    .limit(1);
  if (processing)
    throw new Error(
      "Há um pagamento desta caixa em processamento. Tente de novo quando ele terminar."
    );
}

/**
 * Muda o dono e/ou a cobrança de uma caixa já criada. As faturas em aberto deixam de valer. `billing: null` mantém a
 * cobrança. Passar a cobrar emite uma fatura com vencimento em 7 dias, com a caixa funcionando.
 */
export async function reassignMailbox(input: {
  billing: BillingInput | null;
  mailboxId: string;
  /** Ausente = mantém o dono atual. */
  userId?: string;
}): Promise<Result> {
  try {
    const current = await findMailbox(input.mailboxId);
    if (!current) return NOT_FOUND;
    const domain = current.address.slice(current.address.lastIndexOf("@") + 1);
    // Sem novo dono, o dono atual precisa continuar tendo o domínio (ao menos para mudar a cobrança).
    const owner = await requireOwner(input.userId ?? current.userId, domain);
    const columns = input.billing ? await billingColumns(input.billing) : null;

    const { changed, mailbox } = await db.transaction(async tx => {
      await lockMailbox(tx, input.mailboxId);
      const mb = await findMailbox(input.mailboxId, tx);
      if (!(mb && [...LIVE, "suspended"].includes(mb.status)))
        throw new Error(
          "Só caixas já criadas podem mudar de dono ou cobrança."
        );
      if (columns && !isCourtesy(columns) && !mb.encryptedPassword)
        throw new Error(
          "Troque a senha da caixa antes de cobrar: o Atlas precisa dela para reativar depois de uma suspensão."
        );
      if (!columns && owner.user.id === current.userId)
        return { changed: false, mailbox: mb };
      await assertNoPaymentInProgress(mb.id, tx);
      await expireOpenInvoices(mb.id, tx);
      const domainRow = await ensureDomainRow(tx, owner, true);

      const [updated] = await tx
        .update(pgEmailProMailbox)
        .set({
          domainId: domainRow.id,
          lastInvoiceId: null,
          orgId: owner.user.organizationId,
          updatedAt: new Date(),
          userId: owner.user.id,
          ...(columns
            ? {
                ...columns,
                config: {
                  ...mb.config,
                  cancelAtPeriodEnd: false,
                  remindersSent: [],
                },
                expiresAt: isCourtesy(columns)
                  ? null
                  : addDays(new Date(), RENEWAL_LEAD_DAYS),
                graceUntil: null,
                status:
                  mb.status === "suspended"
                    ? ("suspended" as const)
                    : ("active" as const),
              }
            : {}),
        })
        .where(eq(pgEmailProMailbox.id, mb.id))
        .returning();
      return { changed: true, mailbox: updated };
    });
    if (changed) await invoiceIfDue(mailbox);
    return { ok: true };
  } catch (error) {
    return { error: message(error), ok: false };
  }
}

export async function changeMailboxPassword(
  mailboxId: string,
  password: string
): Promise<Result> {
  const weak = passwordProblem(password);
  if (weak) return { error: weak, ok: false };
  const mb = await findMailbox(mailboxId);
  if (!mb) return NOT_FOUND;
  if (mb.status === "provisioning")
    return { error: "A caixa está sendo criada. Aguarde.", ok: false };
  try {
    // Suspensa ou ainda não criada: só guarda; a senha vale quando ela voltar ou for criada.
    if (mb.status === "active" || mb.status === "past_due")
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

export async function suspendMailboxByAdmin(
  mailboxId: string
): Promise<Result> {
  const mb = await findMailbox(mailboxId);
  if (!mb) return NOT_FOUND;
  if (mb.status !== "active" && mb.status !== "past_due")
    return { error: "Só caixas ativas podem ser suspensas.", ok: false };
  try {
    await suspendMailbox(mb, "suspensa pela equipe", true);
    return { ok: true };
  } catch (error) {
    return { error: message(error), ok: false };
  }
}

/** Devolve a senha guardada. Com o prazo vencido, a caixa volta com uma nova carência para o cliente pagar. */
export async function reactivateMailbox(mailboxId: string): Promise<Result> {
  const mb = await findMailbox(mailboxId);
  if (!mb) return NOT_FOUND;
  if (mb.status !== "suspended")
    return { error: "A caixa não está suspensa.", ok: false };
  if (!mb.encryptedPassword)
    return {
      error:
        "O Atlas não tem a senha desta caixa importada. Defina uma nova em Trocar senha e reative.",
      ok: false,
    };
  try {
    await purelymail.setPassword(mb.address, decrypt(mb.encryptedPassword));
    const now = new Date();
    const overdue = mb.expiresAt !== null && mb.expiresAt <= now;
    await db
      .update(pgEmailProMailbox)
      .set({
        config: {
          ...mb.config,
          // Vencida com "não renovar" seria apagada pelo agendador logo depois de voltar.
          cancelAtPeriodEnd: overdue ? false : mb.config?.cancelAtPeriodEnd,
          lastFailure: undefined,
          suspendedByAdmin: false,
        },
        graceUntil: overdue ? addDays(now, EMAIL_PRO_GRACE_DAYS) : null,
        status: overdue ? "past_due" : "active",
        suspendedAt: null,
        updatedAt: now,
      })
      .where(eq(pgEmailProMailbox.id, mb.id));
    return { ok: true };
  } catch (error) {
    return { error: message(error), ok: false };
  }
}

/** Liga/desliga "não renovar": no vencimento a caixa é encerrada (e os e-mails apagados). */
export async function setCancelAtPeriodEnd(
  mailboxId: string,
  cancel: boolean
): Promise<Result> {
  const mb = await findMailbox(mailboxId);
  if (!mb) return NOT_FOUND;
  if (isCourtesy(mb) || (mb.status !== "active" && mb.status !== "past_due"))
    return {
      error: "Só caixas cobradas e ativas podem mudar a renovação.",
      ok: false,
    };
  await db
    .update(pgEmailProMailbox)
    .set({
      config: { ...mb.config, cancelAtPeriodEnd: cancel },
      updatedAt: new Date(),
    })
    .where(eq(pgEmailProMailbox.id, mb.id));
  return { ok: true };
}

/** Exclui agora: apaga a caixa e os e-mails no Purelymail, expira a fatura em aberto e libera o endereço. */
export async function deleteMailbox(mailboxId: string): Promise<Result> {
  try {
    let mb = await findMailbox(mailboxId);
    if (!mb) return NOT_FOUND;
    await assertNoPaymentInProgress(mb.id);
    if (mb.status === "provisioning" || mb.status === "waiting_dns") {
      // Reserva a caixa para o agendador não criá-la enquanto ela é excluída.
      const claimed = await claimForProvisioning(mb.id, ["waiting_dns"]);
      if (!claimed) throw new Error("A caixa está sendo criada. Aguarde.");
      mb = claimed;
    }
    await closeMailbox(mb, "excluída pela equipe");
    return { ok: true };
  } catch (error) {
    return { error: message(error), ok: false };
  }
}

/** "Verificar DNS": publica de novo (zona do Atlas), pede nova checagem ao Purelymail e tenta criar o que esperava. */
export async function recheckDomain(domainId: string): Promise<Result> {
  const domain = await db.query.pgEmailProDomain.findFirst({
    where: eq(pgEmailProDomain.id, domainId),
  });
  if (!domain) return { error: "Domínio não encontrado.", ok: false };
  try {
    const { code } = await purelymail.getOwnershipCode();
    await syncEmailProDns(domain, code);
    if (domain.providerAddedAt)
      await purelymail.recheckDns(domain.domain).catch(() => {});
    const waiting = await db
      .select({ id: pgEmailProMailbox.id })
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
