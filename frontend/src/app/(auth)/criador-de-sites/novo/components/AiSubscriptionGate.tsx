"use client";

import { Check, ChevronRight, Sparkles, X } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import {
  type AiBillingCycle,
  type AiPlan,
  type AiPlansConfig,
  aiQuote,
} from "@/lib/site-builder/ai/pricing";
import {
  cancelAiBuilderSubscription,
  createAiBuilderSubscription,
  startFreeAiBuilder,
} from "../../ai-actions";

const money = (value: number) =>
  value.toLocaleString("pt-BR", {
    currency: "BRL",
    maximumFractionDigits: Number.isInteger(value) ? 0 : 2,
    style: "currency",
  });
const descriptions = {
  business: "Mais capacidade para equipes e projetos em crescimento.",
  enterprise:
    "Para organizações com necessidades de volume e atendimento personalizado.",
  free: "Descubra o que a Atlas IA pode criar para você.",
  pro: "Para transformar ideias em landing pages com mais liberdade.",
};

export default function AiSubscriptionGate({
  current,
  freeDaily,
  freeMonthlyMax,
  planValidityMonths,
  plans,
}: {
  /** Assinatura paga em vigor, para mostrar a próxima cobrança e o cancelamento. */
  current: { periodEnd: Date | null; plan: string; renews: boolean } | null;
  freeDaily: number;
  freeMonthlyMax: number;
  planValidityMonths: number;
  plans: AiPlansConfig;
}) {
  const [cycle, setCycle] = useState<AiBillingCycle>("monthly");
  const [selected, setSelected] = useState({
    business: plans.business[0].credits,
    pro: plans.pro[0].credits,
  });
  const freeLine = `${freeDaily.toLocaleString("pt-BR")} créditos por dia (até ${freeMonthlyMax.toLocaleString("pt-BR")}/mês)`;
  const [busy, setBusy] = useState<string | null>(null);
  const router = useRouter();
  const cancel = async () => {
    setBusy("cancel");
    try {
      const result = await cancelAiBuilderSubscription();
      if (result.ok) {
        toast.success("Assinatura cancelada. Não haverá novas cobranças.");
        router.refresh();
      } else toast.error(result.error);
    } catch {
      toast.error("Não foi possível cancelar a assinatura. Tente de novo.");
    } finally {
      setBusy(null);
    }
  };
  const subscribe = async (plan: AiPlan | "free") => {
    setBusy(plan);
    try {
      const result =
        plan === "free"
          ? await startFreeAiBuilder()
          : await createAiBuilderSubscription({
              credits: selected[plan],
              cycle,
              plan,
            });
      if (result.ok) window.location.href = result.redirect;
      else toast.error(result.error);
    } catch {
      toast.error("Não foi possível iniciar seu plano. Tente novamente.");
    } finally {
      setBusy(null);
    }
  };
  const names = {
    business: "Business",
    enterprise: "Enterprise",
    free: "Free",
    pro: "Pro",
  };
  return (
    <main className="relative min-h-[calc(100dvh-4rem)] overflow-hidden bg-[#0b111d] text-[#e9edf5]">
      <div
        className="pointer-events-none absolute inset-0"
        style={{
          backgroundImage:
            "radial-gradient(rgba(255,255,255,.07) 1px, transparent 1px)",
          backgroundSize: "16px 16px",
        }}
      />
      <div className="pointer-events-none absolute top-[-260px] left-1/2 h-[520px] w-[900px] -translate-x-1/2 bg-[radial-gradient(closest-side,rgba(214,243,74,.16),rgba(214,243,74,0))]" />

      <div className="relative flex h-[52px] items-center gap-2 border-[#1c2639] border-b bg-[rgba(11,17,29,.6)] px-[18px] text-[#97a3b8] text-[13px] backdrop-blur-[10px]">
        <Sparkles className="size-[15px] text-[#d6f34a]" />
        <Link className="hover:text-[#e9edf5]" href="/criador-de-sites">
          Sites
        </Link>
        <ChevronRight className="size-[13px]" />
        <Link className="hover:text-[#e9edf5]" href="/criador-de-sites/novo">
          Novo site
        </Link>
        <ChevronRight className="size-[13px]" />
        <span className="font-medium text-[#e9edf5]">Planos da Atlas IA</span>
        <div className="flex-1" />
        <span className="mr-3.5 hidden items-center gap-2 font-mono text-[#6f7b90] text-[11px] tracking-[.06em] sm:flex">
          <span className="size-1.5 rounded-full bg-[#d6f34a] shadow-[0_0_10px_#d6f34a]" />
          ATLAS IA · ONLINE
        </span>
        <Link
          aria-label="Fechar"
          className="text-[#e9edf5] hover:opacity-80"
          href="/criador-de-sites/novo"
        >
          <X className="size-4" />
        </Link>
      </div>

      <div className="relative mx-auto flex w-full max-w-[1240px] flex-col items-center gap-10 px-5 pt-14 pb-16 md:px-10">
        <header className="flex flex-col items-center gap-4 text-center">
          <span className="inline-flex items-center gap-2 rounded-full border border-[rgba(214,243,74,.35)] bg-[rgba(214,243,74,.06)] px-3.5 py-1.5 font-mono text-[#d6f34a] text-[11px] tracking-[.12em]">
            {"// ATLAS CRÉDITOS"}
          </span>
          <h1 className="bg-[linear-gradient(180deg,#ffffff_30%,#97a3b8)] bg-clip-text font-medium text-5xl text-transparent leading-none tracking-[-0.04em] md:text-[64px]">
            Preços
          </h1>
          <p className="max-w-[520px] text-[#97a3b8] text-base">
            Comece de graça. Escolha o plano com a capacidade que seus projetos
            precisam.
          </p>
          <div className="mt-2 flex gap-1 rounded-full border border-[#26324a] bg-[rgba(18,26,42,.7)] p-1 backdrop-blur-[10px]">
            {(["monthly", "annual"] as const).map(value => (
              <button
                aria-pressed={cycle === value}
                className={`flex h-9 items-center gap-2 rounded-full font-medium text-[13px] ${value === "annual" ? "pr-1.5 pl-[18px]" : "px-[18px]"} ${cycle === value ? "bg-[#d6f34a] text-[#0b111d]" : "text-[#97a3b8] hover:text-[#e9edf5]"}`}
                key={value}
                onClick={() => setCycle(value)}
                type="button"
              >
                {value === "monthly" ? "Mensal" : "Anual"}
                {value === "annual" && (
                  <span className="rounded-full border border-[rgba(214,243,74,.4)] bg-[#0b111d] px-[9px] py-[3px] text-[#d6f34a] text-[11px]">
                    Economize no anual
                  </span>
                )}
              </button>
            ))}
          </div>
        </header>

        {current && (
          <div className="flex w-full flex-col gap-3 rounded-2xl border border-[#26324a] bg-[rgba(18,26,42,.85)] px-6 py-4 text-sm sm:flex-row sm:items-center">
            <p className="flex-1 text-[#b8c1d0]">
              Seu plano:{" "}
              <strong className="font-medium text-[#e9edf5]">
                {names[current.plan as keyof typeof names] ?? current.plan}
              </strong>
              {" · "}
              {current.renews ? "próxima cobrança no cartão em " : "ativo até "}
              {current.periodEnd?.toLocaleDateString("pt-BR", {
                timeZone: "America/Fortaleza",
              })}
              {!current.renews && " (cancelado, sem novas cobranças)"}
            </p>
            {current.renews && (
              <AlertDialog>
                <AlertDialogTrigger
                  className="w-fit text-[#97a3b8] underline underline-offset-2 hover:text-[#e9edf5] disabled:opacity-50"
                  disabled={busy !== null}
                >
                  Cancelar assinatura
                </AlertDialogTrigger>
                <AlertDialogContent>
                  <AlertDialogHeader>
                    <AlertDialogTitle>Cancelar a assinatura?</AlertDialogTitle>
                    <AlertDialogDescription>
                      O cartão não será mais cobrado. Você continua usando o
                      plano até o fim do período já pago.
                    </AlertDialogDescription>
                  </AlertDialogHeader>
                  <AlertDialogFooter>
                    <AlertDialogCancel>Voltar</AlertDialogCancel>
                    <AlertDialogAction onClick={() => void cancel()}>
                      Cancelar assinatura
                    </AlertDialogAction>
                  </AlertDialogFooter>
                </AlertDialogContent>
              </AlertDialog>
            )}
          </div>
        )}

        <div className="grid w-full items-stretch gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {(["free", "pro", "business", "enterprise"] as const).map(
            (plan, index) => {
              const paid = plan === "pro" || plan === "business";
              const featured = plan === "pro";
              const quote = paid
                ? aiQuote(plans, plan, selected[plan], cycle)
                : null;
              const tier = paid
                ? plans[plan].find(row => row.credits === selected[plan])
                : null;
              const features =
                plan === "free"
                  ? [
                      freeLine,
                      "Criação por conversa",
                      "Prévia do site",
                      "Salvamento dos projetos",
                    ]
                  : paid
                    ? [
                        `${selected[plan].toLocaleString("pt-BR")} créditos por mês`,
                        `${freeLine} extras`,
                        "Criação e edição por conversa",
                        `Créditos do plano valem ${planValidityMonths} ${planValidityMonths === 1 ? "mês" : "meses"}`,
                        "Recargas de créditos sob demanda",
                        "Histórico de consumo",
                      ]
                    : [
                        "Preços por volume",
                        "Capacidade personalizada",
                        "Atendimento comercial",
                      ];
              const card = (
                <article
                  className={`relative flex flex-1 flex-col overflow-hidden rounded-2xl ${featured ? "bg-[linear-gradient(180deg,#141f12,#0d1422_55%)]" : "border border-[#26324a] bg-[linear-gradient(180deg,rgba(18,26,42,.85),rgba(13,20,34,.85))] backdrop-blur-[12px]"}`}
                >
                  {featured && (
                    <div className="pointer-events-none absolute top-[-80px] right-[-60px] size-60 bg-[radial-gradient(closest-side,rgba(214,243,74,.22),transparent)]" />
                  )}
                  <div className="relative flex min-h-[340px] flex-col gap-2 p-6">
                    <div className="flex items-center justify-between">
                      <span
                        className={`font-mono text-[11px] tracking-[.1em] ${featured ? "text-[#d6f34a]" : "text-[#6f7b90]"}`}
                      >
                        {String(index + 1).padStart(2, "0")}
                      </span>
                      {featured && (
                        <span className="rounded-full bg-[#d6f34a] px-[9px] py-[3px] font-medium font-mono text-[#0b111d] text-[10.5px] tracking-[.1em]">
                          RECOMENDADO
                        </span>
                      )}
                    </div>
                    <h2 className="font-medium text-[22px] tracking-[-0.01em]">
                      {names[plan]}
                    </h2>
                    <p
                      className={`min-h-11 text-[13.5px] leading-normal ${featured ? "text-[#b8c1d0]" : "text-[#97a3b8]"}`}
                    >
                      {descriptions[plan]}
                    </p>
                    <div className="mt-2.5 flex min-h-[72px] flex-col gap-1">
                      {plan === "enterprise" ? (
                        <strong className="pt-2.5 font-medium text-[28px] tracking-[-0.02em]">
                          Sob consulta
                        </strong>
                      ) : (
                        <>
                          <div className="flex flex-wrap items-baseline gap-1.5">
                            {paid && cycle === "annual" && (
                              <del className="text-[#6f7b90] text-[17px]">
                                {money(tier?.monthly ?? 0)}
                              </del>
                            )}
                            <strong
                              className={`font-medium text-[42px] tracking-[-0.03em] ${featured ? "text-[#d6f34a] [text-shadow:0_0_24px_rgba(214,243,74,.35)]" : ""}`}
                            >
                              {money(quote?.monthlyEquivalent ?? 0)}
                            </strong>
                            {paid && (
                              <span className="text-[#97a3b8] text-xs">
                                por mês
                              </span>
                            )}
                          </div>
                          {quote && cycle === "annual" && (
                            <span className="text-[#97a3b8] text-xs">
                              {money(quote.amount)} cobrados por ano
                            </span>
                          )}
                        </>
                      )}
                    </div>
                    {paid && (
                      <>
                        <div className="mt-1 font-mono text-[#6f7b90] text-[10.5px] tracking-[.1em]">
                          CRÉDITOS / MÊS
                        </div>
                        <div className="mb-3 flex flex-wrap gap-1.5">
                          {plans[plan].map(row => {
                            const on = row.credits === selected[plan];
                            return (
                              <button
                                aria-pressed={on}
                                className={`h-8 rounded-full border px-[13px] font-mono text-[12.5px] ${on ? "border-[#d6f34a] bg-[#d6f34a] text-[#1d1c1a]" : "border-[rgba(255,255,255,.2)] text-[rgba(255,255,255,.85)] hover:border-[rgba(255,255,255,.4)]"}`}
                                key={row.credits}
                                onClick={() =>
                                  setSelected(old => ({
                                    ...old,
                                    [plan]: row.credits,
                                  }))
                                }
                                title={`${money(aiQuote(plans, plan, row.credits, cycle)?.monthlyEquivalent ?? 0)}/mês`}
                                type="button"
                              >
                                {row.credits.toLocaleString("pt-BR")}
                              </button>
                            );
                          })}
                        </div>
                      </>
                    )}
                    <div className="flex-1" />
                    {plan === "enterprise" ? (
                      <a
                        className="flex h-11 items-center justify-center rounded-full border border-[#33415c] font-medium text-sm transition-colors hover:border-[#d6f34a] hover:text-[#d6f34a]"
                        href="https://api.whatsapp.com/send/?phone=5547997801802"
                        rel="noopener noreferrer"
                        target="_blank"
                      >
                        Falar com vendas
                      </a>
                    ) : (
                      <button
                        className={`h-11 rounded-full font-medium text-sm transition-[box-shadow,background-color,border-color,color] disabled:opacity-60 ${
                          featured
                            ? "bg-[#d6f34a] text-[#0b111d] shadow-[0_0_24px_rgba(214,243,74,.35)] hover:shadow-[0_0_36px_rgba(214,243,74,.6)]"
                            : plan === "business"
                              ? "border border-[#e9edf5] bg-[#e9edf5] text-[#0b111d] hover:bg-white"
                              : "border border-[#33415c] hover:border-[#d6f34a] hover:text-[#d6f34a]"
                        }`}
                        disabled={busy !== null}
                        onClick={() => void subscribe(plan)}
                        type="button"
                      >
                        {busy === plan ? "Aguarde…" : "Começar"}
                      </button>
                    )}
                  </div>
                  <ul
                    className={`relative flex flex-1 flex-col gap-3 border-t border-dashed px-6 pt-5 pb-6 text-[13.5px] leading-[1.45] ${featured ? "border-[rgba(214,243,74,.25)] text-[#e9edf5]" : "border-[#26324a] text-[#b8c1d0]"}`}
                  >
                    {features.map(feature => (
                      <li className="flex items-start gap-2.5" key={feature}>
                        <Check
                          className={`mt-px size-4 shrink-0 ${featured ? "text-[#d6f34a]" : plan === "business" ? "text-[#97a3b8]" : "text-[#6f7b90]"}`}
                          strokeWidth={2.5}
                        />
                        <span>{feature}</span>
                      </li>
                    ))}
                  </ul>
                </article>
              );
              return featured ? (
                <div
                  className="flex rounded-[17px] bg-[linear-gradient(160deg,#d6f34a,rgba(214,243,74,.15)_45%,rgba(56,189,248,.5))] p-px shadow-[0_0_0_1px_rgba(214,243,74,.08),0_20px_60px_-10px_rgba(214,243,74,.25)]"
                  key={plan}
                >
                  {card}
                </div>
              ) : (
                <div className="flex" key={plan}>
                  {card}
                </div>
              );
            }
          )}
        </div>

        <p className="max-w-[720px] text-center text-[#6f7b90] text-xs leading-relaxed">
          A assinatura é recorrente no cartão de crédito: renova sozinha a cada
          período e pode ser cancelada quando quiser. Os créditos do plano anual
          são liberados mensalmente. A Atlas IA cria landing pages, sem banco de
          dados. Hospedagem e domínio seguem os preços de publicação da Atlas. O
          consumo depende da complexidade de cada pedido.
        </p>
      </div>
    </main>
  );
}
