"use client";

import { Check, Sparkles } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  type AiBillingCycle,
  type AiPlan,
  type AiPlansConfig,
  aiQuote,
} from "@/lib/site-builder/ai/pricing";
import {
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
  pro: "Para transformar ideias em sites com mais liberdade.",
};

export default function AiSubscriptionGate({
  freeDaily,
  freeMonthlyMax,
  planValidityMonths,
  plans,
}: {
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
  return (
    <main className="min-h-screen bg-[#faf9f6] px-5 py-12 text-[#1b1b1b] md:px-10">
      <div className="mx-auto max-w-[1200px]">
        <Link className="text-sm text-stone-500" href="/criador-de-sites">
          ← Meus sites
        </Link>
        <header className="mt-5 mb-10 text-center">
          <h1 className="flex items-center justify-center gap-3 font-semibold text-5xl tracking-tight">
            <Sparkles className="size-9 text-violet-500" />
            Preços
          </h1>
          <p className="mt-4 text-stone-600">
            Comece de graça. Escolha o plano com a capacidade que seus projetos
            precisam.
          </p>
          <div className="mt-8 inline-flex rounded-full border border-stone-300 bg-stone-100 p-1">
            {(["monthly", "annual"] as const).map(value => (
              <button
                aria-pressed={cycle === value}
                className={`rounded-full px-4 py-2 text-sm ${cycle === value ? "bg-white shadow-sm ring-1 ring-stone-300" : "text-stone-500"}`}
                key={value}
                onClick={() => setCycle(value)}
                type="button"
              >
                {value === "monthly" ? "Mensal" : "Anual"}
                {value === "annual" && (
                  <span className="ml-2 text-violet-600">
                    Economize no anual
                  </span>
                )}
              </button>
            ))}
          </div>
        </header>
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {(["free", "pro", "business", "enterprise"] as const).map(plan => {
            const paid = plan === "pro" || plan === "business";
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
            return (
              <article
                className="flex flex-col rounded-[28px] border border-stone-200 bg-[#f7f6f1]"
                key={plan}
              >
                <div className="flex min-h-[355px] flex-col rounded-[28px] border-stone-200 border-b bg-white p-6 shadow-[0_5px_7px_-5px_#888]">
                  <h2 className="font-semibold text-2xl tracking-tight">
                    {plan === "free"
                      ? "Free"
                      : plan === "pro"
                        ? "Pro"
                        : plan === "business"
                          ? "Business"
                          : "Enterprise"}
                  </h2>
                  <p className="mt-2 min-h-[72px] text-sm text-stone-600 leading-relaxed">
                    {descriptions[plan]}
                  </p>
                  <div className="mt-5 mb-6 min-h-[68px]">
                    {plan === "enterprise" ? (
                      <p className="font-semibold text-stone-600 text-xl">
                        Sob consulta
                      </p>
                    ) : (
                      <>
                        <div className="flex flex-wrap items-baseline gap-1.5">
                          {paid && cycle === "annual" && (
                            <del className="font-medium text-lg text-stone-500">
                              {money(tier?.monthly ?? 0)}
                            </del>
                          )}
                          <strong className="font-semibold text-4xl tracking-tight">
                            {money(quote?.monthlyEquivalent ?? 0)}
                          </strong>
                          {paid && (
                            <span className="text-stone-600 text-xs">
                              por mês
                            </span>
                          )}
                        </div>
                        {quote && cycle === "annual" && (
                          <p className="mt-1 text-stone-600 text-xs">
                            {money(quote.amount)} cobrados por ano
                          </p>
                        )}
                      </>
                    )}
                  </div>
                  {paid && (
                    <label className="mb-3">
                      <span className="sr-only">
                        Créditos mensais do {plan}
                      </span>
                      <select
                        className="h-10 w-full rounded-full border border-stone-300 bg-white px-3 text-sm shadow-sm"
                        onChange={event =>
                          setSelected(old => ({
                            ...old,
                            [plan]: Number(event.target.value),
                          }))
                        }
                        value={selected[plan]}
                      >
                        {plans[plan].map(row => (
                          <option key={row.credits} value={row.credits}>
                            {row.credits.toLocaleString("pt-BR")} créditos ·{" "}
                            {money(
                              aiQuote(plans, plan, row.credits, cycle)
                                ?.monthlyEquivalent ?? 0
                            )}
                            /mês
                          </option>
                        ))}
                      </select>
                    </label>
                  )}
                  {plan === "enterprise" ? (
                    <Button
                      asChild
                      className="mt-auto w-full rounded-full border border-stone-300 bg-white text-black hover:bg-stone-100"
                    >
                      <a
                        href="https://api.whatsapp.com/send/?phone=5547997801802"
                        rel="noopener noreferrer"
                        target="_blank"
                      >
                        Falar com vendas
                      </a>
                    </Button>
                  ) : (
                    <Button
                      className={`mt-auto w-full rounded-full ${plan === "pro" ? "bg-black text-white hover:bg-stone-800" : "border border-stone-300 bg-white text-black hover:bg-stone-100"}`}
                      disabled={busy !== null}
                      onClick={() => void subscribe(plan)}
                    >
                      {busy === plan ? "Aguarde…" : "Começar"}
                    </Button>
                  )}
                </div>
                <ul className="space-y-4 p-6 text-sm">
                  {features.map(feature => (
                    <li className="flex items-start gap-2" key={feature}>
                      <Check className="mt-0.5 size-4 shrink-0 text-stone-500" />
                      <span>{feature}</span>
                    </li>
                  ))}
                </ul>
              </article>
            );
          })}
        </div>
        <p className="mt-8 text-center text-stone-500 text-xs leading-relaxed">
          Os créditos do plano anual são liberados mensalmente. Hospedagem e
          domínio seguem os preços de publicação da Atlas. O consumo depende da
          complexidade de cada pedido.
        </p>
      </div>
    </main>
  );
}
