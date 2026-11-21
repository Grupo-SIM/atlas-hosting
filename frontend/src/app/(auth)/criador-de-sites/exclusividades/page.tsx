import { peekTemplate, wordpressSourceId } from "@repo/site-builder";
import { format } from "date-fns";
import { and, desc, eq, inArray, or } from "drizzle-orm";
import { ChevronRight, Crown, Eye, LayoutTemplate } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import type { ReactNode } from "react";
import { db } from "@/lib/db";
import {
  OWNED_EXCLUSIVITY_STATUSES,
  pgInvoice,
  pgTemplateExclusivity,
  pgTemplateExclusivitySetting,
  pgTemplateProposal,
  type TemplateExclusivity,
  type TemplateProposal,
} from "@/lib/db/schema";
import { requireBuilderUser } from "@/lib/site-builder/access";
import { templateThumb } from "@/lib/site-builder/template-thumbs";
import { templateName } from "@/lib/template-exclusivity/names";
import { formatBrl, saleCredit } from "@/lib/template-exclusivity/rules";
import { renewalInvoiceFilter } from "@/lib/template-exclusivity/shared";
import { getResaleConfig } from "@/lib/template-exclusivity/status";
import { Frame } from "../components/Frame";
import { TemplateThumbImage } from "../novo/components/TemplateThumbImage";
import UseTemplateButton from "../novo/components/UseTemplateButton";
import { MinPriceForm } from "./components/MinPriceForm";
import { PROPOSAL_STATUS_LABEL } from "./labels";

export const metadata: Metadata = {
  title: "Exclusividades - Atlas Hosting",
};

const BASE = "/criador-de-sites/exclusividades";
const CARD =
  "overflow-hidden rounded-[14px] border border-[color:var(--sbx-line-b)] bg-[color:var(--sbx-card)] shadow-[0_1px_2px_rgba(30,28,24,0.04)] dark:shadow-none";

type Tab = "recebidas" | "enviadas";

export default async function ExclusivitiesPage({
  searchParams,
}: {
  searchParams: Promise<{ aba?: string }>;
}) {
  const user = await requireBuilderUser();
  const { aba } = await searchParams;
  const tab: Tab = aba === "enviadas" ? "enviadas" : "recebidas";

  const [owned, proposals, resale, settings] = await Promise.all([
    db
      .select()
      .from(pgTemplateExclusivity)
      .where(
        and(
          eq(pgTemplateExclusivity.ownerUserId, user.id),
          inArray(pgTemplateExclusivity.status, [...OWNED_EXCLUSIVITY_STATUSES])
        )
      )
      .orderBy(desc(pgTemplateExclusivity.createdAt)),
    db
      .select()
      .from(pgTemplateProposal)
      .where(
        or(
          eq(pgTemplateProposal.buyerUserId, user.id),
          eq(pgTemplateProposal.sellerUserId, user.id)
        )
      )
      .orderBy(desc(pgTemplateProposal.updatedAt))
      .limit(100),
    getResaleConfig(),
    db.select().from(pgTemplateExclusivitySetting),
  ]);

  // Faturas das propostas aceitas (valor que o comprador paga) e da renovação
  // em aberto de cada exclusividade (botão "Pagar renovação").
  const invoiceIds = proposals.flatMap(item =>
    item.invoiceId ? [item.invoiceId] : []
  );
  const [proposalInvoices, renewals] = await Promise.all([
    invoiceIds.length
      ? db
          .select({
            amount: pgInvoice.amount,
            id: pgInvoice.id,
            originalAmount: pgInvoice.originalAmount,
          })
          .from(pgInvoice)
          .where(inArray(pgInvoice.id, invoiceIds))
      : Promise.resolve([]),
    Promise.all(owned.map(item => openRenewalInvoice(item, user.id))),
  ]);

  const received = proposals.filter(item => item.sellerUserId === user.id);
  const sent = proposals.filter(item => item.buyerUserId === user.id);
  const waiting = received.filter(
    item => item.status === "open" && item.turn === "seller"
  ).length;
  const items = tab === "recebidas" ? received : sent;
  const side = tab === "recebidas" ? "seller" : "buyer";

  return (
    <Frame
      closeHref="/criador-de-sites"
      crumbs={[
        { href: "/criador-de-sites", label: "Sites" },
        { label: "Exclusividades" },
      ]}
      icon={<Crown className="size-[15px]" />}
    >
      <div className="flex-1 overflow-auto px-5 pt-9 pb-16 md:px-10">
        <div className="mx-auto flex max-w-[880px] flex-col gap-8">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div className="flex max-w-[620px] flex-col gap-1.5">
              <h1 className="font-medium text-[28px] tracking-[-0.02em]">
                Exclusividades
              </h1>
              <p className="text-pretty text-[color:var(--sbx-mute)] text-sm leading-normal">
                Templates que são só seus e as negociações de compra e venda.
                Quando você vende, o Atlas desconta {resale.feePercent}% do
                valor fechado e o restante cai na sua{" "}
                <Link className="underline" href="/carteira">
                  carteira
                </Link>
                .
              </p>
            </div>
            <Link
              className="flex h-10 items-center gap-1.5 rounded-full border border-[color:var(--sbx-line-b)] bg-[color:var(--sbx-card)] px-4 text-[13px] hover:opacity-85"
              href="/criador-de-sites/novo"
            >
              <LayoutTemplate className="size-[14px]" />
              Ver templates
            </Link>
          </div>

          {waiting > 0 && (
            <div className="flex items-center gap-3 rounded-xl border border-[color:var(--sbx-lime-line)] bg-[color:var(--sbx-lime-bg2)] py-3 pr-3 pl-4 text-sm">
              <span className="size-2 shrink-0 rounded-full bg-[#a3c21a]" />
              <span className="flex-1">
                {waiting === 1
                  ? "1 proposta recebida está esperando sua resposta."
                  : `${waiting} propostas recebidas estão esperando sua resposta.`}
              </span>
              <Link
                className="flex h-[34px] items-center rounded-full bg-[#d6f34a] px-3.5 font-medium text-[#1d1c1a] text-[13px]"
                href={`${BASE}?aba=recebidas#negociacoes`}
                scroll={false}
              >
                Responder
              </Link>
            </div>
          )}

          <section className="flex flex-col gap-3.5">
            <div className="flex items-baseline gap-2">
              <h2 className="font-medium text-lg">Meus templates exclusivos</h2>
              <span className="text-[13px] text-[color:var(--sbx-mute)]">
                {owned.length}
              </span>
            </div>
            {owned.length === 0 ? (
              <Empty>
                Você ainda não tem templates exclusivos.{" "}
                <Link className="underline" href="/criador-de-sites/novo">
                  Ver templates
                </Link>
              </Empty>
            ) : (
              owned.map((item, index) => {
                const setting = settings.find(
                  s => s.templateId === item.templateId
                );
                const renewal = renewals[index];
                const pastDue = item.status === "past_due";
                const name = templateName(item.templateId);
                return (
                  <article
                    className={`${CARD} grid md:grid-cols-[260px_minmax(0,1fr)]`}
                    key={item.id}
                  >
                    <TemplateCover
                      className="aspect-[16/9] md:aspect-auto md:min-h-[196px]"
                      templateId={item.templateId}
                    >
                      <span className="absolute top-2.5 left-2.5 flex items-center gap-[5px] rounded-full bg-[#d6f34a] py-[5px] pr-2.5 pl-2 font-medium text-[#1d1c1a] text-[11px] shadow-[0_1px_3px_rgba(0,0,0,0.12)]">
                        <Crown className="size-3" /> Seu exclusivo
                      </span>
                    </TemplateCover>
                    <div className="flex min-w-0 flex-col">
                      <div className="flex flex-1 flex-col gap-1.5 px-5 py-[18px]">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-medium text-base">{name}</span>
                          <StatusPill dot tone={pastDue ? "err" : "ok"}>
                            {pastDue ? "Em atraso" : "Ativa"}
                          </StatusPill>
                        </div>
                        <div
                          className={`text-[13px] ${
                            pastDue
                              ? "text-[color:var(--sbx-err-fg)]"
                              : "text-[color:var(--sbx-mute)]"
                          }`}
                        >
                          {pastDue && item.graceUntil
                            ? `Venceu. Pague até ${format(item.graceUntil, "dd/MM/yyyy")} para não perder a exclusividade.`
                            : item.expiresAt
                              ? `Vale até ${format(item.expiresAt, "dd/MM/yyyy")} · renovação ${formatBrl(setting?.annualPriceBrl ?? item.paidAmountBrl)}/ano`
                              : null}
                        </div>
                        <div className="mt-auto flex flex-wrap gap-2 pt-3">
                          {renewal && (
                            <Link
                              className="flex h-9 items-center rounded-full bg-[color:var(--sbx-ink)] px-4 font-medium text-[13px] text-[color:var(--sbx-on-ink)]"
                              href={`/checkout/${renewal}`}
                            >
                              Pagar renovação
                            </Link>
                          )}
                          <UseTemplateButton
                            className="flex h-9 items-center gap-1.5 rounded-full bg-[#d6f34a] px-4 font-medium text-[#1d1c1a] text-[13px] disabled:opacity-60"
                            templateId={item.templateId}
                            templateName={name}
                          >
                            Criar site com este template
                          </UseTemplateButton>
                          <Link
                            className="flex h-9 items-center gap-1.5 rounded-full border border-[color:var(--sbx-line-b)] px-3 text-[13px]"
                            href={`/criador-de-sites/preview/${item.templateId}`}
                          >
                            <Eye className="size-[14px]" />
                            Pré-visualizar
                          </Link>
                        </div>
                      </div>
                      <MinPriceForm
                        current={item.minAskingPriceBrl}
                        exclusivityId={item.id}
                        feePercent={resale.feePercent}
                        floor={resale.minPriceBrl}
                      />
                    </div>
                  </article>
                );
              })
            )}
          </section>

          <section
            className="flex scroll-mt-6 flex-col gap-3.5"
            id="negociacoes"
          >
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="font-medium text-lg">Negociações</h2>
              <nav className="flex gap-0.5 rounded-full border border-[color:var(--sbx-line-soft)] bg-[color:var(--sbx-bg-alt)] p-[3px]">
                <TabLink
                  active={tab === "recebidas"}
                  count={received.length}
                  highlight
                  href={`${BASE}?aba=recebidas`}
                  label="Recebidas"
                />
                <TabLink
                  active={tab === "enviadas"}
                  count={sent.length}
                  href={`${BASE}?aba=enviadas`}
                  label="Enviadas"
                />
              </nav>
            </div>
            {items.length === 0 ? (
              <Empty>
                {tab === "recebidas"
                  ? "Nenhuma proposta recebida."
                  : "Você ainda não fez propostas."}
              </Empty>
            ) : (
              <ul className={CARD}>
                {items.map((item, index) => (
                  <ProposalRow
                    feePercent={resale.feePercent}
                    first={index === 0}
                    invoice={proposalInvoices.find(
                      inv => inv.id === item.invoiceId
                    )}
                    item={item}
                    key={item.id}
                    side={side}
                  />
                ))}
              </ul>
            )}
          </section>
        </div>
      </div>
    </Frame>
  );
}

/** Fatura de renovação em aberto do ciclo atual, se houver. */
async function openRenewalInvoice(
  exclusivity: TemplateExclusivity,
  userId: string
): Promise<string | null> {
  if (!exclusivity.expiresAt) return null;
  const [invoice] = await db
    .select({ id: pgInvoice.id })
    .from(pgInvoice)
    .where(
      and(
        eq(pgInvoice.userId, userId),
        eq(pgInvoice.status, "pending"),
        renewalInvoiceFilter(
          exclusivity.id,
          exclusivity.expiresAt.toISOString()
        )
      )
    )
    .limit(1);
  return invoice?.id ?? null;
}

/** Miniatura pré-gerada do template ou, se não houver, a cor de fundo dele. */
function TemplateCover({
  children,
  className,
  templateId,
}: {
  children?: ReactNode;
  className?: string;
  templateId: string;
}) {
  const image = templateThumb(wordpressSourceId(templateId));
  const background = peekTemplate(templateId)?.site.theme.bg ?? "#1d1c1a";
  return (
    <div
      className={`relative overflow-hidden ${className ?? ""}`}
      style={{ background }}
    >
      {image && (
        <TemplateThumbImage
          alt={`Prévia do template ${templateName(templateId)}`}
          thumb={image}
        />
      )}
      {children}
    </div>
  );
}

const TONES = {
  err: "bg-[color:var(--sbx-err-bg)] text-[color:var(--sbx-err-fg)]",
  lime: "bg-[#d6f34a] text-[#1d1c1a]",
  neutral: "bg-[color:var(--sbx-bg-alt)] text-[color:var(--sbx-mid)]",
  ok: "bg-[color:var(--sbx-ok-bg)] text-[color:var(--sbx-ok-fg)]",
  warn: "bg-[color:var(--sbx-warn-bg)] text-[color:var(--sbx-warn-fg)]",
} as const;

function StatusPill({
  children,
  className,
  dot,
  tone,
}: {
  children: ReactNode;
  className?: string;
  dot?: boolean;
  tone: keyof typeof TONES;
}) {
  return (
    <span
      className={`inline-flex items-center gap-[5px] whitespace-nowrap rounded-full ${
        dot ? "px-[9px] py-0.5 text-[11px]" : "px-2.5 py-1 text-xs"
      } ${TONES[tone]} ${className ?? ""}`}
    >
      {dot && <span className="size-1.5 rounded-full bg-current" />}
      {children}
    </span>
  );
}

function TabLink({
  active,
  count,
  highlight,
  href,
  label,
}: {
  active: boolean;
  count: number;
  highlight?: boolean;
  href: string;
  label: string;
}) {
  return (
    <Link
      aria-current={active ? "page" : undefined}
      className={`flex h-8 items-center gap-1.5 rounded-full px-3.5 text-[13px] ${
        active
          ? "bg-[color:var(--sbx-card)] shadow-[0_1px_2px_rgba(0,0,0,0.12)]"
          : "hover:opacity-80"
      }`}
      href={`${href}#negociacoes`}
      scroll={false}
    >
      {label}
      <span
        className={`flex h-[18px] min-w-[18px] items-center justify-center rounded-full px-[5px] text-[11px] ${
          highlight
            ? "bg-[#d6f34a] text-[#1d1c1a]"
            : "bg-[color:var(--sbx-line-soft)] text-[color:var(--sbx-mute)]"
        }`}
      >
        {count}
      </span>
    </Link>
  );
}

const CLOSED = new Set(["declined", "expired", "cancelled"]);

function ProposalRow({
  feePercent,
  first,
  invoice,
  item,
  side,
}: {
  feePercent: number;
  first: boolean;
  invoice?: { amount: number; originalAmount: number | null };
  item: TemplateProposal;
  side: "buyer" | "seller";
}) {
  const waitingMe = item.status === "open" && item.turn === side;
  const awaiting = item.status === "awaiting_payment";

  let status: { label: string; tone: keyof typeof TONES };
  if (waitingMe) status = { label: "Sua vez de responder", tone: "lime" };
  else if (awaiting && side === "buyer")
    status = { label: "Pagar agora", tone: "lime" };
  else if (awaiting) status = { label: "Aguardando pagamento", tone: "warn" };
  else if (item.status === "paid")
    status = { label: PROPOSAL_STATUS_LABEL.paid, tone: "ok" };
  else status = { label: PROPOSAL_STATUS_LABEL[item.status], tone: "neutral" };

  // Vendedor: quanto cai na carteira (a taxa sai da parte dele). Comprador:
  // só o que paga — a taxa do Atlas não aparece para ele.
  let note: string;
  if (side === "seller") {
    const credit = saleCredit({
      agreed: item.amountBrl,
      feePercent: item.feePercent ?? feePercent,
      invoiceAmount:
        invoice?.originalAmount ?? invoice?.amount ?? item.amountBrl,
    });
    note = `você recebe ${formatBrl(credit)}`;
  } else {
    const pays = invoice?.amount ?? item.amountBrl;
    const verb = CLOSED.has(item.status) ? "você pagaria" : "você paga";
    note =
      Math.abs(pays - item.amountBrl) > 0.005
        ? `${verb} ${formatBrl(pays)}`
        : verb;
  }

  const pill = <StatusPill tone={status.tone}>{status.label}</StatusPill>;
  return (
    <li
      className={
        first ? undefined : "border-[color:var(--sbx-line-soft)] border-t"
      }
    >
      <Link
        className={`grid grid-cols-[48px_minmax(0,1fr)_auto] items-center gap-3 px-4 py-3.5 hover:brightness-[0.98] md:grid-cols-[64px_minmax(0,1fr)_auto_auto_16px] md:gap-4 md:px-5 ${
          waitingMe ? "bg-[color:var(--sbx-lime-bg2)]" : ""
        }`}
        href={`${BASE}/propostas/${item.id}`}
      >
        <TemplateCover
          className="h-9 w-12 rounded-lg border border-[color:var(--sbx-line-soft)] md:h-12 md:w-16"
          templateId={item.templateId}
        />
        <div className="flex min-w-0 flex-col gap-[3px]">
          <span className="truncate font-medium text-sm">
            {templateName(item.templateId)}
          </span>
          <span className="text-[12px] text-[color:var(--sbx-mute)]">
            {side === "seller" ? "Proposta de comprador" : "Sua proposta"} ·
            atualizada {format(item.updatedAt, "dd/MM/yyyy HH:mm")}
          </span>
          <span className="mt-1 md:hidden">{pill}</span>
        </div>
        <div className="flex flex-col items-end gap-0.5">
          <span className="font-medium text-sm">
            {formatBrl(item.amountBrl)}
          </span>
          <span className="text-[11px] text-[color:var(--sbx-mute)]">
            {note}
          </span>
        </div>
        <span className="hidden justify-self-end md:block">{pill}</span>
        <ChevronRight className="hidden size-4 text-[color:var(--sbx-mute)] md:block" />
      </Link>
    </li>
  );
}

function Empty({ children }: { children: ReactNode }) {
  return (
    <div className="rounded-[14px] border border-[color:var(--sbx-line-strong)] border-dashed p-6 text-center text-[color:var(--sbx-mute)] text-sm">
      {children}
    </div>
  );
}
