import { format } from "date-fns";
import { desc, eq } from "drizzle-orm";
import { Crown } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import type { ReactNode } from "react";
import { db } from "@/lib/db";
import {
  pgInvoice,
  pgTemplateExclusivity,
  pgTemplateProposal,
  pgTemplateProposalEvent,
} from "@/lib/db/schema";
import { requireBuilderUser } from "@/lib/site-builder/access";
import { templateName } from "@/lib/template-exclusivity/names";
import {
  EVICTION_DAYS,
  formatBrl,
  minimumOffer,
  PAYMENT_WINDOW_HOURS,
  PROPOSAL_TTL_DAYS,
  saleCredit,
} from "@/lib/template-exclusivity/rules";
import { getResaleConfig } from "@/lib/template-exclusivity/status";
import { Frame } from "../../../components/Frame";
import { ProposalActions } from "../../components/ProposalActions";
import {
  type PillTone,
  StatusPill,
  TemplateCover,
} from "../../components/TemplateCover";
import { EVENT_LABEL, PROPOSAL_STATUS_LABEL } from "../../labels";

export const metadata: Metadata = {
  title: "Negociação de template - Atlas Hosting",
};

const STEPS = [
  "Proposta enviada",
  "Negociação",
  `Pagamento em ${PAYMENT_WINDOW_HOURS}h`,
  "Exclusividade transferida",
];

const STATUS_TONE: Record<string, PillTone> = {
  awaiting_payment: "warn",
  paid: "ok",
};

const CARD =
  "rounded-[14px] border border-[color:var(--sbx-line-b)] bg-[color:var(--sbx-card)] p-[18px] shadow-[0_1px_2px_rgba(30,28,24,0.04)] dark:shadow-none";

export default async function ProposalPage({
  params,
}: {
  params: Promise<{ proposalId: string }>;
}) {
  const user = await requireBuilderUser();
  const { proposalId } = await params;

  const [proposal] = await db
    .select()
    .from(pgTemplateProposal)
    .where(eq(pgTemplateProposal.id, proposalId))
    .limit(1);
  if (!proposal) notFound();
  const role =
    proposal.buyerUserId === user.id
      ? "buyer"
      : proposal.sellerUserId === user.id
        ? "seller"
        : null;
  if (!role) notFound();

  const [events, [exclusivity], resale, [invoice]] = await Promise.all([
    db
      .select()
      .from(pgTemplateProposalEvent)
      .where(eq(pgTemplateProposalEvent.proposalId, proposal.id))
      .orderBy(desc(pgTemplateProposalEvent.createdAt)),
    db
      .select({ minAskingPriceBrl: pgTemplateExclusivity.minAskingPriceBrl })
      .from(pgTemplateExclusivity)
      .where(eq(pgTemplateExclusivity.id, proposal.exclusivityId))
      .limit(1),
    getResaleConfig(),
    proposal.invoiceId
      ? db
          .select({
            amount: pgInvoice.amount,
            originalAmount: pgInvoice.originalAmount,
          })
          .from(pgInvoice)
          .where(eq(pgInvoice.id, proposal.invoiceId))
          .limit(1)
      : Promise.resolve([]),
  ]);

  const seller = role === "seller";
  const feePercent = proposal.feePercent ?? resale.feePercent;
  // O comprador paga o valor da fatura (= valor fechado; propostas aceitas
  // antes da mudança têm a taxa por cima). O vendedor recebe o fechado − taxa.
  // A taxa nunca aparece na tela, nem para o vendedor: ele só vê o líquido.
  const payAmount = invoice?.amount ?? proposal.amountBrl;
  const sellerReceives = saleCredit({
    agreed: proposal.amountBrl,
    feePercent,
    invoiceAmount:
      invoice?.originalAmount ?? invoice?.amount ?? proposal.amountBrl,
  });
  const minimum = minimumOffer(
    exclusivity?.minAskingPriceBrl,
    resale.minPriceBrl
  );
  const name = templateName(proposal.templateId);
  const other = seller ? "comprador" : "dono atual";
  const who = (actor: string) =>
    actor === "system"
      ? "Sistema"
      : actor === role
        ? "Você"
        : actor === "buyer"
          ? "Comprador"
          : "Dono atual";

  const open = proposal.status === "open";
  const myTurn =
    open && proposal.turn === role && proposal.expiresAt.getTime() > Date.now();
  let deadline: string | null = null;
  if (open) {
    const until = format(proposal.expiresAt, "dd/MM/yyyy HH:mm");
    deadline = myTurn
      ? `Responda até ${until} ou a proposta expira`
      : `O ${other} tem até ${until} para responder`;
  } else if (
    proposal.status === "awaiting_payment" &&
    proposal.paymentDeadline
  ) {
    const until = format(proposal.paymentDeadline, "dd/MM/yyyy HH:mm");
    deadline = seller
      ? `O comprador tem até ${until} para pagar`
      : `Pague até ${until}`;
  }

  const step =
    proposal.status === "paid"
      ? 3
      : proposal.status === "awaiting_payment"
        ? 2
        : 1;
  const closedDeal =
    proposal.status === "awaiting_payment" || proposal.status === "paid";

  return (
    <Frame
      closeHref="/criador-de-sites/exclusividades"
      crumbs={[
        { href: "/criador-de-sites", label: "Sites" },
        { href: "/criador-de-sites/exclusividades", label: "Exclusividades" },
        { label: name },
      ]}
      icon={<Crown className="size-[15px]" />}
    >
      <div className="flex-1 overflow-auto px-5 pt-9 pb-16 md:px-10">
        <div className="mx-auto flex max-w-[900px] flex-col gap-7">
          <div className="flex items-center gap-[18px]">
            <TemplateCover
              className="h-[60px] w-20 shrink-0 rounded-[10px] border border-[color:var(--sbx-line-soft)] sm:h-[72px] sm:w-24"
              templateId={proposal.templateId}
            />
            <div className="flex min-w-0 flex-1 flex-col gap-1.5">
              <div className="flex flex-wrap items-center gap-2.5">
                <h1 className="font-medium text-[22px] tracking-[-0.02em] sm:text-[26px]">
                  {seller ? "Proposta recebida" : "Sua proposta"}
                </h1>
                <StatusPill
                  dot
                  tone={
                    myTurn
                      ? "lime"
                      : (STATUS_TONE[proposal.status] ?? "neutral")
                  }
                >
                  {PROPOSAL_STATUS_LABEL[proposal.status]}
                </StatusPill>
              </div>
              <p className="text-[color:var(--sbx-mute)] text-sm">
                {seller
                  ? `Um usuário quer comprar a exclusividade do template ${name}. Vocês não trocam contato: tudo acontece aqui.`
                  : `Você está negociando o template ${name} com o dono atual.`}{" "}
                <Link
                  className="underline"
                  href={`/criador-de-sites/preview/${proposal.templateId}`}
                  rel="noopener"
                  target="_blank"
                >
                  Ver template
                </Link>
              </p>
            </div>
          </div>

          <ol className="grid grid-cols-4 gap-2">
            {STEPS.map((label, index) => (
              <li className="flex flex-col gap-2" key={label}>
                <span
                  className={`h-1 rounded-full ${
                    index <= step
                      ? "bg-[#d6f34a]"
                      : "bg-[color:var(--sbx-line-soft)]"
                  }`}
                />
                <span
                  className={`text-[11px] sm:text-[12px] ${
                    index <= step
                      ? "text-[color:var(--sbx-ink)]"
                      : "text-[color:var(--sbx-mute)]"
                  } ${index === step ? "font-medium" : ""}`}
                >
                  {label}
                </span>
              </li>
            ))}
          </ol>

          <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_300px]">
            <div className="flex min-w-0 flex-col gap-5">
              <ProposalActions
                checkoutUrl={
                  proposal.invoiceId ? `/checkout/${proposal.invoiceId}` : null
                }
                deadline={deadline}
                // Só o vendedor recebe a taxa, para calcular o líquido de uma
                // contraproposta; ela não é exibida.
                feePercent={seller ? feePercent : null}
                minimum={minimum}
                payAmount={payAmount}
                proposal={{
                  amountBrl: proposal.amountBrl,
                  expiresAt: proposal.expiresAt,
                  id: proposal.id,
                  status: proposal.status,
                  turn: proposal.turn,
                }}
                role={role}
                sellerReceives={seller ? sellerReceives : null}
              />

              <section className="flex flex-col gap-3">
                <h2 className="font-medium text-base">Histórico</h2>
                <ol className="flex flex-col">
                  {events.map((event, index) => {
                    const latest = index === 0;
                    const last = index === events.length - 1;
                    const amount =
                      event.amountBrl &&
                      (event.action === "offer" || event.action === "counter")
                        ? ` ${formatBrl(event.amountBrl)}`
                        : "";
                    return (
                      <li
                        className="grid grid-cols-[20px_minmax(0,1fr)_auto] gap-3.5"
                        key={event.id}
                      >
                        <div className="flex flex-col items-center">
                          <span
                            className={`mt-[5px] size-2.5 shrink-0 rounded-full border-2 border-[color:var(--sbx-bg)] ${
                              latest
                                ? "bg-[#d6f34a] shadow-[0_0_0_1px_#a3c21a]"
                                : "bg-[color:var(--sbx-line-strong)] shadow-[0_0_0_1px_var(--sbx-line-strong)]"
                            }`}
                          />
                          {!last && (
                            <span className="w-px flex-1 bg-[color:var(--sbx-line-soft)]" />
                          )}
                        </div>
                        <div className="flex min-w-0 flex-col gap-0.5 pb-[18px] text-sm">
                          <span>
                            <strong className="font-medium">
                              {who(event.actor)}
                            </strong>{" "}
                            {EVENT_LABEL[event.action] ?? event.action}
                            {amount}
                          </span>
                          {event.note && (
                            <span className="text-[12px] text-[color:var(--sbx-mute)]">
                              {event.note}
                            </span>
                          )}
                        </div>
                        <span className="pt-0.5 text-[12px] text-[color:var(--sbx-mute)]">
                          {format(event.createdAt, "dd/MM HH:mm")}
                        </span>
                      </li>
                    );
                  })}
                </ol>
              </section>
            </div>

            <aside className="flex flex-col gap-4">
              <div className={`${CARD} flex flex-col gap-3`}>
                <span className="font-medium text-[13px]">
                  {closedDeal ? "Negócio fechado" : "Se fechar por este valor"}
                </span>
                <div className="flex flex-col gap-2 text-[13px]">
                  {seller ? (
                    <>
                      <Row
                        label="Valor acordado"
                        value={formatBrl(proposal.amountBrl)}
                      />
                      <div className="h-px bg-[color:var(--sbx-line-soft)]" />
                      <Row
                        label="Você recebe"
                        strong
                        value={formatBrl(sellerReceives)}
                      />
                    </>
                  ) : (
                    <Row
                      label="Você paga"
                      strong
                      value={formatBrl(payAmount)}
                    />
                  )}
                </div>
                <span className="text-[12px] text-[color:var(--sbx-mute)] leading-[1.45]">
                  {seller
                    ? "O valor cai na sua carteira SimIntPay depois que o comprador pagar."
                    : `Depois do aceite, você paga por PIX ou cartão em até ${PAYMENT_WINDOW_HOURS}h.`}
                </span>
              </div>

              <div className={`${CARD} flex flex-col gap-2.5`}>
                <span className="font-medium text-[13px]">Como funciona</span>
                {[
                  `Cada lado tem ${PROPOSAL_TTL_DAYS} dias para responder; sem resposta, a proposta expira.`,
                  `Aceita a proposta, o comprador tem ${PAYMENT_WINDOW_HOURS}h para pagar o valor fechado.`,
                  `Pago, a exclusividade passa ao comprador por 12 meses. Os sites do dono anterior saem do ar em ${EVICTION_DAYS} dias.`,
                ].map((rule, index) => (
                  <Rule key={rule} n={index + 1}>
                    {rule}
                  </Rule>
                ))}
              </div>
            </aside>
          </div>
        </div>
      </div>
    </Frame>
  );
}

function Row({
  label,
  strong,
  value,
}: {
  label: string;
  strong?: boolean;
  value: string;
}) {
  return (
    <div
      className={`flex justify-between gap-3 ${strong ? "font-medium" : ""}`}
    >
      <span className={strong ? "" : "text-[color:var(--sbx-mute)]"}>
        {label}
      </span>
      <span>{value}</span>
    </div>
  );
}

function Rule({ children, n }: { children: ReactNode; n: number }) {
  return (
    <div className="flex gap-2.5 text-[12px] text-[color:var(--sbx-mid)] leading-[1.45]">
      <span className="flex size-[18px] shrink-0 items-center justify-center rounded-full border border-[color:var(--sbx-line-soft)] bg-[color:var(--sbx-fill-b)] text-[10px] text-[color:var(--sbx-ink)]">
        {n}
      </span>
      <span>{children}</span>
    </div>
  );
}
