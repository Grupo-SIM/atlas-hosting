import { and, eq, inArray, ne } from "drizzle-orm";
import type { Metadata } from "next";
import { getUser } from "@/lib/auth";
import { db } from "@/lib/db";
import {
  type EmailProDomain,
  pgEmailProDomain,
  pgEmailProMailbox,
  pgInvoice,
  pgOrganizationDomains,
} from "@/lib/db/schema";
import {
  EMAIL_PRO_PLANS,
  EMAIL_PRO_SETTINGS,
  emailProDnsRecords,
  findPlan,
} from "@/lib/email-pro/rules";
import {
  EMAIL_PRO_GRACE_DAYS,
  emailProConfigNow,
  ownershipCode,
  priceTable,
  refreshDnsStatus,
} from "@/lib/email-pro/service";
import type { DomainNoticeView } from "./components/DomainNotice";
import { EmailProView } from "./components/EmailProView";
import type { MailboxView } from "./components/MailboxCard";
import type { PriceRow } from "./components/OrderDialog";

export const metadata: Metadata = {
  title: "E-mail profissional — Atlas Hosting",
};

/** Para o status do DNS não ser consultado no provedor a cada visita. */
const DNS_REFRESH_MS = 5 * 60 * 1000;

/** O que falta no DNS, em palavras do cliente. */
function failingChecks(d: EmailProDomain): string[] {
  const s = d.dnsStatus;
  if (!s) return [];
  return [
    s.mx ? "" : "recebimento",
    s.spf ? "" : "autorização de envio",
    s.dkim ? "" : "assinatura dos e-mails",
    s.dmarc ? "" : "proteção contra falsificação",
  ].filter(Boolean);
}

function needsAttention(d: EmailProDomain): boolean {
  return !d.providerAddedAt || failingChecks(d).length > 0;
}

export default async function EmailProPage() {
  const user = await getUser();
  const config = await emailProConfigNow();

  if (!config.ok) {
    // O motivo (variável faltando) vai só para o log do servidor, nunca para a tela.
    console.warn(`[EMAIL-PRO] página indisponível: ${config.reason}`);
    return (
      <EmailProView
        available={false}
        mailboxes={[]}
        notices={[]}
        orderProps={{ domains: [], plans: [], prices: [] }}
        settings={EMAIL_PRO_SETTINGS}
      />
    );
  }

  let domains = await db
    .select()
    .from(pgEmailProDomain)
    .where(eq(pgEmailProDomain.userId, user.id));
  const stale = domains.some(
    d =>
      d.providerAddedAt &&
      (!d.dnsStatus ||
        Date.now() - Date.parse(d.dnsStatus.checkedAt) > DNS_REFRESH_MS)
  );
  if (stale) {
    await refreshDnsStatus(domains).catch(() => {});
    domains = await db
      .select()
      .from(pgEmailProDomain)
      .where(eq(pgEmailProDomain.userId, user.id));
  }

  const [mailboxes, orgDomains, prices] = await Promise.all([
    db
      .select()
      .from(pgEmailProMailbox)
      .where(
        and(
          eq(pgEmailProMailbox.userId, user.id),
          ne(pgEmailProMailbox.status, "cancelled")
        )
      ),
    user.organizationId
      ? db
          .select({ domain: pgOrganizationDomains.domain })
          .from(pgOrganizationDomains)
          .where(
            and(
              eq(pgOrganizationDomains.organizationId, user.organizationId),
              eq(pgOrganizationDomains.active, true)
            )
          )
      : Promise.resolve([]),
    priceTable().catch(() => [] as PriceRow[]),
  ]);

  const invoiceIds = mailboxes
    .map(m => m.lastInvoiceId)
    .filter((id): id is string => Boolean(id));
  const openInvoices = new Set(
    invoiceIds.length
      ? (
          await db
            .select({ id: pgInvoice.id })
            .from(pgInvoice)
            .where(
              and(
                inArray(pgInvoice.id, invoiceIds),
                inArray(pgInvoice.status, ["pending", "processing"])
              )
            )
        ).map(i => i.id)
      : []
  );

  // Avisos só de domínios com caixa viva e que ainda precisam de algo.
  const liveDomainIds = new Set(mailboxes.map(m => m.domainId));
  const attention = domains.filter(
    d => liveDomainIds.has(d.id) && needsAttention(d)
  );
  const code = attention.some(d => !d.dnsAuto) ? await ownershipCode() : null;
  const notices: DomainNoticeView[] = attention.map(d => ({
    dnsAuto: d.dnsAuto,
    domain: d.domain,
    failing: failingChecks(d),
    id: d.id,
    records:
      !d.dnsAuto && code
        ? emailProDnsRecords(d.domain, code).map(r => ({
            content: r.content,
            host:
              r.name === d.domain
                ? "@"
                : r.name.slice(0, -(d.domain.length + 1)),
            priority: r.priority,
            purpose: r.purpose,
            type: r.type,
          }))
        : [],
  }));

  const views: MailboxView[] = mailboxes
    .sort((a, b) => a.address.localeCompare(b.address))
    .map(m => {
      const plan = findPlan(m.planId);
      return {
        address: m.address,
        cancelAtPeriodEnd: Boolean(m.config?.cancelAtPeriodEnd),
        expiresAt: m.expiresAt?.toISOString() ?? null,
        graceUntil:
          (
            m.graceUntil ??
            (m.expiresAt
              ? new Date(
                  m.expiresAt.getTime() + EMAIL_PRO_GRACE_DAYS * 86_400_000
                )
              : null)
          )?.toISOString() ?? null,
        id: m.id,
        payInvoiceId:
          m.lastInvoiceId && openInvoices.has(m.lastInvoiceId)
            ? m.lastInvoiceId
            : null,
        planLabel: plan?.label ?? m.planId,
        status: m.status,
        storageGb: plan?.storageGb ?? null,
        termMonths: m.termMonths,
      };
    });

  const orderProps = {
    domains: [...new Set(orgDomains.map(d => d.domain.toLowerCase()))],
    plans: EMAIL_PRO_PLANS.map(p => ({ ...p })),
    prices,
  };
  const settings = {
    imap: EMAIL_PRO_SETTINGS.imap,
    smtp: EMAIL_PRO_SETTINGS.smtp,
    webmail: EMAIL_PRO_SETTINGS.webmail,
  };

  return (
    <EmailProView
      available
      mailboxes={views}
      notices={notices}
      orderProps={orderProps}
      settings={settings}
    />
  );
}
