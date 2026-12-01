import { format } from "date-fns";
import { and, eq, inArray, ne } from "drizzle-orm";
import { CheckCircle2, CircleAlert, Mail } from "lucide-react";
import type { Metadata } from "next";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { getUser } from "@/lib/auth";
import { db } from "@/lib/db";
import {
  type EmailProMailboxStatus,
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
  emailProConfig,
  ownershipCode,
  priceTable,
  refreshDnsStatus,
} from "@/lib/email-pro/service";
import {
  MailboxActions,
  RecheckDomainButton,
} from "./components/MailboxActions";
import { OrderDialog } from "./components/OrderDialog";

export const metadata: Metadata = {
  title: "E-mail profissional — Atlas Hosting",
};

const STATUS: Record<
  EmailProMailboxStatus,
  {
    label: string;
    variant: "default" | "secondary" | "destructive" | "outline";
  }
> = {
  active: { label: "Ativa", variant: "default" },
  cancelled: { label: "Encerrada", variant: "outline" },
  past_due: { label: "Vencida", variant: "destructive" },
  pending: { label: "Aguardando pagamento", variant: "secondary" },
  provisioning: { label: "Criando…", variant: "secondary" },
  suspended: { label: "Suspensa", variant: "destructive" },
  waiting_dns: { label: "Aguardando DNS", variant: "secondary" },
};

/** Para o status do DNS não ser consultado no Purelymail a cada visita. */
const DNS_REFRESH_MS = 5 * 60 * 1000;

function DnsCheck({ label, ok }: { label: string; ok?: boolean }) {
  return (
    <span className="inline-flex items-center gap-1 text-xs">
      {ok ? (
        <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
      ) : (
        <CircleAlert className="h-3.5 w-3.5 text-amber-500" />
      )}
      {label}
    </span>
  );
}

export default async function EmailProPage() {
  const user = await getUser();
  const config = emailProConfig();

  if (!config.ok) {
    return (
      <div className="p-6">
        <Card>
          <CardContent className="flex items-center gap-3 p-6 text-muted-foreground">
            <Mail className="h-5 w-5" />O e-mail profissional ainda não está
            disponível.
            {user.isAdmin ? ` (${config.reason})` : null}
          </CardContent>
        </Card>
      </div>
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
    priceTable().catch(() => []),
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

  const manualDns = domains.filter(d => !d.dnsAuto);
  const code = manualDns.length ? await ownershipCode() : null;

  return (
    <div className="space-y-6 p-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-semibold text-2xl">E-mail profissional</h1>
          <p className="text-muted-foreground text-sm">
            Caixas de e-mail com o seu domínio, com webmail e acesso pelo
            celular e computador.
          </p>
        </div>
        <OrderDialog
          domains={[...new Set(orgDomains.map(d => d.domain.toLowerCase()))]}
          plans={EMAIL_PRO_PLANS.map(p => ({ ...p }))}
          prices={prices}
        />
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Caixas</CardTitle>
        </CardHeader>
        <CardContent>
          {mailboxes.length === 0 ? (
            <p className="text-muted-foreground text-sm">
              Nenhuma caixa ainda. Clique em “Nova caixa” para contratar a
              primeira.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Endereço</TableHead>
                    <TableHead>Plano</TableHead>
                    <TableHead>Situação</TableHead>
                    <TableHead>Vence em</TableHead>
                    <TableHead className="text-right">Ações</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {mailboxes.map(m => {
                    const plan = findPlan(m.planId);
                    const status = STATUS[m.status] ?? STATUS.pending;
                    return (
                      <TableRow key={m.id}>
                        <TableCell className="font-medium">
                          {m.address}
                        </TableCell>
                        <TableCell>
                          {plan
                            ? `${plan.label} · ${plan.storageGb} GB`
                            : m.planId}
                          <div className="text-muted-foreground text-xs">
                            {m.termMonths === 1
                              ? "mensal"
                              : `${m.termMonths} meses`}
                          </div>
                        </TableCell>
                        <TableCell>
                          <Badge variant={status.variant}>{status.label}</Badge>
                          {m.config?.cancelAtPeriodEnd ? (
                            <div className="mt-1 text-muted-foreground text-xs">
                              não renova
                            </div>
                          ) : null}
                        </TableCell>
                        <TableCell>
                          {m.expiresAt
                            ? format(m.expiresAt, "dd/MM/yyyy")
                            : "—"}
                        </TableCell>
                        <TableCell>
                          <MailboxActions
                            address={m.address}
                            cancelAtPeriodEnd={Boolean(
                              m.config?.cancelAtPeriodEnd
                            )}
                            id={m.id}
                            payInvoiceId={
                              m.lastInvoiceId &&
                              openInvoices.has(m.lastInvoiceId)
                                ? m.lastInvoiceId
                                : null
                            }
                            status={m.status}
                          />
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>

      {domains.length > 0 ? (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Domínios</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            {domains.map(d => (
              <div className="space-y-3 rounded-lg border p-4" key={d.id}>
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <div className="font-medium">{d.domain}</div>
                    <div className="text-muted-foreground text-xs">
                      {d.dnsAuto
                        ? "DNS no Atlas: configurado automaticamente."
                        : "DNS em outro provedor: crie os registros abaixo."}
                    </div>
                  </div>
                  <RecheckDomainButton domainId={d.id} />
                </div>
                {d.providerAddedAt ? (
                  <div className="flex flex-wrap gap-4">
                    <DnsCheck label="Recebimento (MX)" ok={d.dnsStatus?.mx} />
                    <DnsCheck label="Envio (SPF)" ok={d.dnsStatus?.spf} />
                    <DnsCheck
                      label="Assinatura (DKIM)"
                      ok={d.dnsStatus?.dkim}
                    />
                    <DnsCheck label="DMARC" ok={d.dnsStatus?.dmarc} />
                  </div>
                ) : (
                  <p className="text-amber-600 text-xs">
                    Aguardando a verificação do domínio
                    {d.lastError ? `: ${d.lastError}` : "."}
                  </p>
                )}
                {!d.dnsAuto && code ? (
                  <div className="overflow-x-auto">
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>Tipo</TableHead>
                          <TableHead>Nome</TableHead>
                          <TableHead>Valor</TableHead>
                          <TableHead>Para que serve</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {emailProDnsRecords(d.domain, code).map(r => (
                          <TableRow key={`${r.type}-${r.name}-${r.content}`}>
                            <TableCell>{r.type}</TableCell>
                            <TableCell className="font-mono text-xs">
                              {r.name === d.domain
                                ? "@"
                                : r.name.slice(0, -(d.domain.length + 1))}
                            </TableCell>
                            <TableCell className="break-all font-mono text-xs">
                              {r.priority ? `${r.priority} ` : ""}
                              {r.content}
                            </TableCell>
                            <TableCell className="text-xs">
                              {r.purpose}
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                    <p className="mt-2 text-muted-foreground text-xs">
                      Apague os outros registros MX do domínio e, se já existir
                      um SPF (TXT começando com “v=spf1”), acrescente
                      “include:_spf.purelymail.com” nele em vez de criar outro.
                    </p>
                  </div>
                ) : null}
              </div>
            ))}
          </CardContent>
        </Card>
      ) : null}

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Como acessar</CardTitle>
        </CardHeader>
        <CardContent className="space-y-2 text-sm">
          <p>
            Webmail:{" "}
            <a
              className="text-primary underline"
              href={EMAIL_PRO_SETTINGS.webmail}
              rel="noopener noreferrer"
              target="_blank"
            >
              {EMAIL_PRO_SETTINGS.webmail.replace("https://", "")}
            </a>{" "}
            — entre com o endereço completo e a senha da caixa.
          </p>
          <p className="text-muted-foreground">
            No celular, Outlook ou Thunderbird: usuário = endereço completo.
          </p>
          <ul className="grid gap-1 font-mono text-xs sm:grid-cols-2">
            <li>
              Entrada (IMAP): {EMAIL_PRO_SETTINGS.imap.host} · porta{" "}
              {EMAIL_PRO_SETTINGS.imap.port} ·{" "}
              {EMAIL_PRO_SETTINGS.imap.security}
            </li>
            <li>
              Saída (SMTP): {EMAIL_PRO_SETTINGS.smtp.host} · porta{" "}
              {EMAIL_PRO_SETTINGS.smtp.port} ·{" "}
              {EMAIL_PRO_SETTINGS.smtp.security}
            </li>
            <li>
              Saída alternativa: porta {EMAIL_PRO_SETTINGS.smtpStarttls.port} ·{" "}
              {EMAIL_PRO_SETTINGS.smtpStarttls.security}
            </li>
            <li>
              POP3: {EMAIL_PRO_SETTINGS.pop3.host} · porta{" "}
              {EMAIL_PRO_SETTINGS.pop3.port}
            </li>
          </ul>
        </CardContent>
      </Card>
    </div>
  );
}
