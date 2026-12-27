"use client";

import { ArrowLeft, Check } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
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
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { readPendingPrompt } from "@/lib/site-builder/ai/pending-prompt";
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
const credits = (value: number) => value.toLocaleString("pt-BR");
const names = { business: "Business", free: "Free", pro: "Pro" };
const descriptions = {
  business: "Mais capacidade para equipes e projetos em crescimento.",
  free: "Descubra o que a Atlas IA pode criar para você.",
  pro: "Para transformar ideias em landing pages com mais liberdade.",
};

/**
 * Planos da Atlas IA, no tema da conversa (`data-ai-chat`). A quantidade de créditos sai de uma lista em cada plano
 * pago, e o preço do cartão acompanha.
 */
export default function AiSubscriptionGate({
  backHref,
  current,
  freeDaily,
  freeMonthlyMax,
  planValidityMonths,
  plans,
}: {
  /** Para onde a seta volta: a conversa, ou a galeria para quem ainda não tem plano. */
  backHref: string;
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
  /** Maior desconto do anual entre as faixas, em %. */
  const annualOff = Math.max(
    ...[...plans.pro, ...plans.business].map(row =>
      Math.floor((1 - row.annual / (row.monthly * 12)) * 100)
    )
  );
  const topBusiness = Math.max(...plans.business.map(row => row.credits));
  const features = {
    business: [
      "Tudo do Pro",
      `Faixas de até ${credits(topBusiness)} créditos por mês`,
    ],
    free: [
      `Até ${credits(freeMonthlyMax)} créditos por mês`,
      "Criação por conversa",
      "Prévia do site",
      "Projetos salvos",
    ],
    pro: [
      "Tudo do Free, com os créditos diários",
      `Créditos do plano valem ${planValidityMonths} ${planValidityMonths === 1 ? "mês" : "meses"}`,
      "Recargas quando precisar",
      "Histórico de consumo",
    ],
  };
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

  // Chegou da home com o pedido já escrito: começa no Free sem parar na escolha de plano.
  const autoStarted = useRef(false);
  useEffect(() => {
    if (current || autoStarted.current || !readPendingPrompt()) return;
    autoStarted.current = true;
    void subscribe("free");
  }, []);

  return (
    <main
      className="flex min-h-[calc(100dvh-4rem)] flex-col text-foreground"
      data-ai-chat
    >
      <header className="flex h-14 shrink-0 items-center gap-2 px-3.5">
        <Link
          aria-label="Voltar"
          className="flex size-9 items-center justify-center rounded-md text-muted-foreground hover:bg-accent"
          href={backHref}
        >
          <ArrowLeft className="size-4" />
        </Link>
        <span className="font-medium text-sm">Planos da Atlas IA</span>
      </header>

      <div className="mx-auto flex w-full max-w-[1100px] flex-1 flex-col gap-8 px-4 pt-6 pb-14 sm:px-6 lg:pt-10">
        <div className="flex flex-col items-center gap-6 text-center">
          <div className="flex flex-col gap-3">
            <h1 className="text-balance font-medium text-[34px] leading-[1.12] tracking-[-0.03em] sm:text-[40px]">
              Escolha o seu plano
            </h1>
            <p className="text-muted-foreground text-sm sm:text-base">
              Comece de graça e mude quando precisar de mais créditos.
            </p>
          </div>
          <div className="flex gap-0.5 rounded-xl border border-border bg-card p-1">
            {(["monthly", "annual"] as const).map(value => (
              <button
                aria-pressed={cycle === value}
                className={`flex h-9 items-center gap-2 rounded-lg px-4 text-[13px] ${cycle === value ? "bg-accent font-medium text-foreground" : "text-muted-foreground hover:text-foreground"}`}
                key={value}
                onClick={() => setCycle(value)}
                type="button"
              >
                {value === "monthly" ? "Mensal" : "Anual"}
                {value === "annual" && annualOff > 0 && (
                  <span className="text-[color:var(--ai-accent-mark)] text-xs">
                    economize até {annualOff}%
                  </span>
                )}
              </button>
            ))}
          </div>
        </div>

        {current && (
          <div className="flex flex-col gap-2 rounded-xl border border-border bg-card px-5 py-3.5 text-[13px] sm:flex-row sm:items-center">
            <p className="flex-1 text-muted-foreground">
              Seu plano:{" "}
              <strong className="font-medium text-foreground">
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
                  className="w-fit text-muted-foreground underline underline-offset-[3px] hover:text-foreground disabled:opacity-50"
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

        <div className="grid gap-4 lg:grid-cols-3">
          {(["free", "pro", "business"] as const).map(plan => {
            const quote =
              plan === "free"
                ? null
                : aiQuote(plans, plan, selected[plan], cycle);
            const featured = plan === "pro";
            const tag =
              current?.plan === plan
                ? "Seu plano"
                : featured
                  ? "Recomendado"
                  : null;
            return (
              <article
                className={`flex flex-col rounded-2xl border bg-card p-6 lg:min-h-[640px] lg:p-8 ${featured ? "border-foreground/35" : "border-border"}`}
                key={plan}
                style={
                  featured
                    ? {
                        // Luz branca que desce do topo (cinza bem leve no tema claro).
                        backgroundImage:
                          "radial-gradient(120% 60% at 50% 0%, hsl(var(--foreground) / calc(var(--ai-glow) * 1.9)), transparent 75%)",
                      }
                    : undefined
                }
              >
                <div className="flex items-center justify-between gap-2">
                  <h2 className="font-medium text-lg">{names[plan]}</h2>
                  {tag && (
                    <span className="rounded-full bg-accent px-2.5 py-1 text-foreground/85 text-xs">
                      {tag}
                    </span>
                  )}
                </div>
                <p className="mt-2 text-muted-foreground text-sm leading-normal lg:min-h-[42px]">
                  {descriptions[plan]}
                </p>

                <div className="mt-8 flex items-baseline gap-1.5">
                  <strong className="font-medium text-[44px] tabular-nums leading-none tracking-[-0.03em]">
                    {money(quote?.monthlyEquivalent ?? 0)}
                  </strong>
                  <span className="text-[13px] text-muted-foreground">
                    /mês
                  </span>
                </div>
                <p
                  className={`mt-2 text-muted-foreground text-xs lg:min-h-4 ${cycle === "annual" && quote ? "" : "hidden lg:block"}`}
                >
                  {cycle === "annual" &&
                    quote &&
                    `${money(quote.amount)} cobrados por ano`}
                </p>

                {plan === "free" ? (
                  <p className="mt-6 flex h-11 items-center text-sm">
                    {credits(freeDaily)} créditos por dia
                  </p>
                ) : (
                  <Select
                    onValueChange={value =>
                      setSelected(old => ({ ...old, [plan]: Number(value) }))
                    }
                    value={String(selected[plan])}
                  >
                    <SelectTrigger
                      aria-label={`Créditos por mês do plano ${names[plan]}`}
                      className="mt-6 h-11 rounded-[10px] border-border bg-foreground/[0.03] px-3.5 hover:bg-accent focus:ring-1 focus:ring-offset-0"
                    >
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent className="max-h-[min(320px,var(--radix-select-content-available-height))]">
                      {plans[plan].map(row => (
                        <SelectItem
                          key={row.credits}
                          value={String(row.credits)}
                        >
                          {credits(row.credits)} créditos por mês
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}

                <button
                  className={`mt-3 h-11 rounded-[10px] font-medium text-sm transition-opacity disabled:opacity-50 ${
                    featured
                      ? "bg-[var(--ai-accent)] text-[var(--ai-accent-ink)] hover:opacity-90"
                      : "border border-border hover:bg-accent"
                  }`}
                  disabled={busy !== null}
                  onClick={() => void subscribe(plan)}
                  type="button"
                >
                  {busy === plan
                    ? "Aguarde…"
                    : plan === "free"
                      ? "Começar grátis"
                      : `Assinar o ${names[plan]}`}
                </button>

                <ul className="mt-8 flex flex-col gap-4 border-border border-t pt-8 text-foreground/85 text-sm">
                  {features[plan].map(feature => (
                    <li className="flex items-start gap-2.5" key={feature}>
                      <Check
                        aria-hidden
                        className="mt-[3px] size-3.5 shrink-0 text-muted-foreground"
                      />
                      {feature}
                    </li>
                  ))}
                </ul>
              </article>
            );
          })}
        </div>

        <div className="flex flex-col gap-3 rounded-2xl border border-border bg-card px-6 py-5 sm:flex-row sm:items-center">
          <div className="flex-1">
            <h2 className="font-medium text-base">Enterprise</h2>
            <p className="mt-1 text-[13px] text-muted-foreground">
              Volume maior, capacidade personalizada e atendimento comercial.
              Preço sob consulta.
            </p>
          </div>
          <a
            className="flex h-11 items-center justify-center rounded-[10px] border border-border px-5 font-medium text-sm hover:bg-accent"
            href="https://api.whatsapp.com/send/?phone=5547997801802"
            rel="noopener noreferrer"
            target="_blank"
          >
            Falar com vendas
          </a>
        </div>

        <p className="mx-auto max-w-[680px] text-pretty text-center text-muted-foreground text-xs leading-relaxed">
          A assinatura renova sozinha no cartão de crédito a cada período, e
          você cancela quando quiser. No plano anual, os créditos são liberados
          mês a mês. O consumo depende da complexidade de cada pedido. A Atlas
          IA cria landing pages, sem banco de dados; hospedagem e domínio são
          cobrados à parte, ao publicar.
        </p>
      </div>
    </main>
  );
}
