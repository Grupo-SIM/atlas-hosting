import { desc, eq, isNull, ne } from "drizzle-orm";
import type { Metadata } from "next";
import { db } from "@/lib/db";
import {
  type EmailProMailbox,
  pgEmailProDomain,
  pgEmailProMailbox,
  pgOrganizationDomains,
  pgUser,
  pgUserPermission,
} from "@/lib/db/schema";
import { listImportCandidates } from "@/lib/email-pro/admin";
import {
  EMAIL_PRO_PLANS,
  EMAIL_PRO_SETTINGS,
  type EmailProPlan,
  findPlan,
} from "@/lib/email-pro/rules";
import {
  EMAIL_PRO_GRACE_DAYS,
  emailProConfig,
  priceTable,
  refreshDnsStatus,
} from "@/lib/email-pro/service";
import { hasAreaAccess, requireAreaPage } from "@/lib/permissions/access";
import { purelymail, purelymailToken } from "@/lib/server/apis/purelymail";
import { getMargin } from "@/lib/server/pricing/margins";
import { type DomainNoticeView, failingChecks } from "./DomainNotice";
import {
  type AssignTarget,
  type BillingOption,
  EmailProAdminView,
  type MailboxRow,
} from "./EmailProAdminView";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "E-mail profissional — Admin" };

/** Para o status do DNS não ser consultado no provedor a cada visita. */
const DNS_REFRESH_MS = 5 * 60 * 1000;
const LIVE = ["active", "past_due"];

/** Uma frase sobre o momento da caixa, para a equipe. */
function statusLine(
  m: EmailProMailbox,
  plan: EmailProPlan | undefined
): string {
  switch (m.status) {
    case "pending":
      return "Aguardando o pagamento da fatura pelo cliente.";
    case "provisioning":
      return "Criando a caixa no Purelymail.";
    case "waiting_dns": {
      const last = m.config?.lastFailure;
      return `Aguardando a verificação do domínio no Purelymail (o agendador tenta a cada 15 min).${last ? ` Último erro: ${last}.` : ""}`;
    }
    case "active":
      if (m.termMonths === 0)
        return `Cortesia · ${plan?.label ?? "Essencial"} (${plan?.storageGb ?? 5} GB) — sem cobrança.`;
      return m.config?.cancelAtPeriodEnd
        ? "Não será renovada: encerra no vencimento."
        : "Ativa.";
    case "past_due":
      return "Vencida: funciona até o fim da carência, depois é suspensa.";
    case "suspended":
      return m.config?.suspendedByAdmin
        ? "Suspensa pela equipe: o cliente não acessa até ser reativada."
        : "Suspensa por falta de pagamento: o e-mail é devolvido ao pagar.";
    default:
      return "";
  }
}

const day = (d: Date | null) =>
  d ? d.toLocaleDateString("pt-BR", { timeZone: "UTC" }) : null;

export default async function EmailProAdminPage() {
  const admin = await requireAreaPage("admin_email", "view");
  const canEdit = await hasAreaAccess(admin, "admin_email", "edit");
  if (!purelymailToken())
    return (
      <EmailProAdminView
        available={false}
        canEdit={false}
        canSell={false}
        domains={[]}
        importError={null}
        imports={[]}
        mailboxes={[]}
        notices={[]}
        plans={[]}
        prices={[]}
        targets={[]}
        targetsByDomain={{}}
        webmail={EMAIL_PRO_SETTINGS.webmail}
      />
    );

  const [marginPercent, prices, remote] = await Promise.all([
    getMargin("email-pro"),
    priceTable().catch(() => []),
    purelymail
      .listUsers()
      .then(r => ({
        ok: true as const,
        users: new Set(r.users.map(u => u.toLowerCase())),
      }))
      .catch(error => ({
        error: error instanceof Error ? error.message : String(error),
        ok: false as const,
      })),
  ]);
  const canSell = emailProConfig(marginPercent).ok;

  const [mailboxes, domainRows, users, orgDomains, grants] = await Promise.all([
    db
      .select()
      .from(pgEmailProMailbox)
      .where(ne(pgEmailProMailbox.status, "cancelled"))
      .orderBy(desc(pgEmailProMailbox.createdAt)),
    db.select().from(pgEmailProDomain),
    db
      .select({
        email: pgUser.email,
        id: pgUser.id,
        name: pgUser.name,
        organizationId: pgUser.organizationId,
      })
      .from(pgUser)
      .where(isNull(pgUser.deletedAt))
      .orderBy(pgUser.name),
    db
      .select({
        domain: pgOrganizationDomains.domain,
        id: pgOrganizationDomains.id,
        organizationId: pgOrganizationDomains.organizationId,
        zoneId: pgOrganizationDomains.cloudflareZoneId,
      })
      .from(pgOrganizationDomains)
      .where(eq(pgOrganizationDomains.active, true)),
    db
      .select({
        domainId: pgUserPermission.domainId,
        userId: pgUserPermission.userId,
      })
      .from(pgUserPermission),
  ]);

  // Status do DNS (listDomains) no máximo a cada 5 min por domínio com caixa viva.
  const liveDomainIds = new Set(mailboxes.map(m => m.domainId));
  const stale = domainRows.some(
    d =>
      liveDomainIds.has(d.id) &&
      d.providerAddedAt &&
      (!d.dnsStatus ||
        Date.now() - Date.parse(d.dnsStatus.checkedAt) > DNS_REFRESH_MS)
  );
  let domains = domainRows;
  if (remote.ok && stale) {
    await refreshDnsStatus(domainRows).catch(() => {});
    domains = await db.select().from(pgEmailProDomain);
  }

  // Quem tem cada domínio: a organização dona + quem recebeu o domínio liberado.
  const orgDomainById = new Map(orgDomains.map(d => [d.id, d]));
  const usersByOrg = new Map<string, string[]>();
  for (const u of users)
    if (u.organizationId)
      usersByOrg.set(u.organizationId, [
        ...(usersByOrg.get(u.organizationId) ?? []),
        u.id,
      ]);
  const domainOwners = new Map<string, string[]>();
  for (const d of orgDomains) {
    const domain = d.domain.toLowerCase();
    const ids = new Set(usersByOrg.get(d.organizationId) ?? []);
    for (const g of grants)
      if (orgDomainById.get(g.domainId)?.domain.toLowerCase() === domain)
        ids.add(g.userId);
    domainOwners.set(domain, [...(domainOwners.get(domain) ?? []), ...ids]);
  }
  const userDomains: Record<string, string[]> = {};
  for (const u of users) {
    const list = orgDomains
      .filter(d => domainOwners.get(d.domain.toLowerCase())?.includes(u.id))
      .map(d => d.domain.toLowerCase());
    if (list.length) userDomains[u.id] = [...new Set(list)].sort();
  }
  const userName = new Map(users.map(u => [u.id, u.name]));

  // Avisos de DNS: domínios com caixa que ainda espera algo.
  const attention = domains.filter(
    d =>
      mailboxes.some(m => m.domainId === d.id && m.status === "waiting_dns") &&
      (!d.providerAddedAt || failingChecks(d).length > 0)
  );
  const notices: DomainNoticeView[] = attention.map(d => ({
    dnsAuto: d.dnsAuto,
    domain: d.domain,
    failing: failingChecks(d),
    id: d.id,
    records: [],
  }));

  const candidates = remote.ok
    ? await listImportCandidates().catch(() => [])
    : [];
  const imports = candidates
    .filter(c => c.userIds.length > 0 && (canSell || Boolean(c)))
    .map(c => ({ address: c.address, userIds: c.userIds }));

  const targets: AssignTarget[] = users
    .filter(u => userDomains[u.id]?.length)
    .map(u => ({
      domains: userDomains[u.id],
      email: u.email,
      id: u.id,
      name: u.name,
    }));
  const targetsByDomain: Record<string, AssignTarget[]> = {};
  for (const t of targets)
    for (const d of t.domains)
      targetsByDomain[d] = [...(targetsByDomain[d] ?? []), t];

  const rows: MailboxRow[] = mailboxes.map(m => {
    const domain = domains.find(d => d.id === m.domainId);
    const plan = findPlan(m.planId) ?? EMAIL_PRO_PLANS[0];
    const courtesy = m.termMonths === 0;
    return {
      address: m.address,
      canCancelRenewal: !courtesy && LIVE.includes(m.status),
      cancelAtPeriodEnd: Boolean(m.config?.cancelAtPeriodEnd),
      domain: domain?.domain ?? m.address.slice(m.address.indexOf("@") + 1),
      expiresAt: day(m.expiresAt),
      graceUntil: day(
        m.graceUntil ??
          (m.expiresAt
            ? new Date(
                m.expiresAt.getTime() + EMAIL_PRO_GRACE_DAYS * 86_400_000
              )
            : null)
      ),
      hasPassword: Boolean(m.encryptedPassword),
      id: m.id,
      planLabel: courtesy ? "Cortesia" : (plan?.label ?? m.planId),
      priceBrl: courtesy ? null : m.priceBrl,
      status: m.status as MailboxRow["status"],
      statusLine: statusLine(m, plan),
      termMonths: m.termMonths,
      userId: m.userId,
      userName: userName.get(m.userId) ?? "—",
    };
  });

  const options: BillingOption[] = EMAIL_PRO_PLANS.map(p => ({
    id: p.id,
    label: `${p.label} (${p.storageGb} GB)`,
  }));

  return (
    <EmailProAdminView
      available={remote.ok}
      canEdit={canEdit}
      canSell={canSell}
      domains={Object.keys(targetsByDomain).sort()}
      importError={remote.ok ? null : remote.error}
      imports={imports}
      mailboxes={rows}
      notices={notices}
      plans={options}
      prices={prices}
      targets={targets}
      targetsByDomain={targetsByDomain}
      webmail={EMAIL_PRO_SETTINGS.webmail}
    />
  );
}
