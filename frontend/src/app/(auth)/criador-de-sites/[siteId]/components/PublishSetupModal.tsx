"use client";

import {
  Check,
  ChevronRight,
  CircleCheck,
  CreditCard,
  ExternalLink,
  Gift,
  Globe,
  Loader,
  type LucideIcon,
  ShoppingCart,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  getPublishJobStatus,
  startPublishCheckout,
} from "../../publish-checkout-actions";
import DomainSearchPicker, {
  brl,
  type DomainOffer,
} from "./DomainSearchPicker";
import { atlasHostingPrice } from "./publish-pricing";

type Mode = "buy" | "own" | "sub";

/** Etapas do modal: tipo de endereço → endereço → revisão e pagamento. */
const steps = ["kind", "address", "review"] as const;
type Step = (typeof steps)[number];

export interface PublishSetup {
  /** Preço mensal da hospedagem na VM do Atlas; `null` = opção desligada. */
  atlasVmMonthlyBrl: number | null;
  /** Domínio base dos subdomínios grátis; `null` quando ainda não está configurado. */
  baseDomain: string | null;
  /** Admins e a conta autorizada não pagam hospedagem na VM do Atlas. */
  complimentaryAtlasHosting: boolean;
  domains: string[];
  /** Este site já tem assinatura da hospedagem: publicar não cobra de novo. */
  hostingPaid: boolean;
  /** Só VPS contratadas no Atlas e com assinatura em dia. */
  servers: { id: string; ip: string; name: string }[];
}

interface Props extends PublishSetup {
  defaultLabel: string;
  onOpenChange: (open: boolean) => void;
  open: boolean;
  siteId: string;
}

const field =
  "h-[42px] w-full rounded-[10px] border border-[color:var(--sbx-line)] bg-[color:var(--sbx-card)] px-3.5 text-sm outline-none placeholder:text-[color:var(--sbx-faint)] focus:border-[color:var(--sbx-line-y)] dark:[color-scheme:dark]";

export const slug = (value: string) =>
  value
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 42);

/**
 * Modal central de publicação, em três etapas (tipo de endereço, endereço e revisão). Também vende o domínio e a hospedagem
 * na VM do Atlas: quando há algo a pagar, o site sobe só depois do pagamento
 * confirmado e esta tela acompanha a entrega.
 */
export default function PublishSetupModal({
  atlasVmMonthlyBrl,
  baseDomain,
  complimentaryAtlasHosting,
  defaultLabel,
  domains,
  hostingPaid,
  onOpenChange,
  open,
  siteId,
}: Props) {
  const router = useRouter();
  const atlasVmEnabled = atlasVmMonthlyBrl !== null;
  // O site fica só na hospedagem do Atlas: a opção de publicar na própria VPS saiu da tela.
  const canHost = atlasVmEnabled;

  const modes: {
    disabled?: boolean;
    hint: string;
    icon: LucideIcon;
    id: Mode;
    label: string;
  }[] = [
    ...(baseDomain
      ? [
          {
            hint: `Um endereço pronto, terminado em .${baseDomain}`,
            icon: Gift,
            id: "sub" as const,
            label: "Endereço grátis",
          },
        ]
      : []),
    {
      disabled: domains.length === 0,
      hint:
        domains.length > 0
          ? "Use um domínio que já está na sua conta"
          : "Você ainda não tem um domínio na sua conta",
      icon: Globe,
      id: "own",
      label: "Meu domínio",
    },
    {
      hint: "Registre um domínio novo, pago junto com o site",
      icon: ShoppingCart,
      id: "buy",
      label: "Comprar domínio",
    },
  ];

  const [step, setStep] = useState<Step>("kind");
  const [mode, setMode] = useState<Mode>(baseDomain ? "sub" : "buy");
  const [label, setLabel] = useState(defaultLabel);
  const [ownDomain, setOwnDomain] = useState(domains[0] ?? "");
  const [offer, setOffer] = useState<DomainOffer | null>(null);
  const target = "atlas_vm" as const;
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [publishedDomain, setPublishedDomain] = useState<string | null>(null);
  const [waitingPayment, setWaitingPayment] = useState(false);

  const fullDomain =
    mode === "sub" && baseDomain
      ? `${label || "seu-site"}.${baseDomain}`
      : mode === "buy"
        ? (offer?.domain ?? "")
        : ownDomain;

  // Hospedagem na VM do Atlas é uma assinatura mensal; site que já assina e contas isentas não pagam aqui.
  const hostingPrice = atlasHostingPrice({
    atlasVmMonthlyBrl,
    complimentaryAtlasHosting,
    hostingPaid,
    target,
  });
  const domainPrice = mode === "buy" ? (offer?.priceBrl ?? null) : null;
  const total = (hostingPrice ?? 0) + (domainPrice ?? 0);

  const hasAddress =
    mode === "sub"
      ? label.length > 0
      : mode === "buy"
        ? Boolean(offer)
        : ownDomain.length > 0;
  const canPublish = canHost && hasAddress;

  const goTo = (next: Step) => {
    setError(null);
    setStep(next);
  };
  const heading = {
    address: {
      buy: {
        text: "Busque um nome e escolha um dos disponíveis.",
        title: "Encontre um domínio",
      },
      own: {
        text: "O site passa a abrir nesse domínio.",
        title: "Escolha o domínio",
      },
      sub: {
        text: "É o que as pessoas digitam para abrir o seu site.",
        title: "Escolha o nome do endereço",
      },
    }[mode],
    kind: {
      text: "Como as pessoas vão encontrar o seu site?",
      title: "Escolha o endereço",
    },
    review: {
      text: "Confira antes de colocar o site no ar.",
      title: "Revise e publique",
    },
  }[step];

  // Reabrir começa da primeira etapa, com o que já foi preenchido.
  useEffect(() => {
    if (!open) return;
    setError(null);
    setStep("kind");
  }, [open]);

  // Volta do checkout: acompanha a entrega até o site subir.
  useEffect(() => {
    if (!waitingPayment) return;
    const timer = setInterval(async () => {
      const status = await getPublishJobStatus(siteId);
      if (!status.ok) return;
      if (status.publishedDomain) {
        setWaitingPayment(false);
        setPublishedDomain(status.publishedDomain);
        router.refresh();
        return;
      }
      if (status.job?.status === "failed") {
        setWaitingPayment(false);
        setError(
          status.job.error ??
            "O pagamento foi confirmado, mas a publicação falhou. Fale com o suporte."
        );
      }
    }, 5000);
    return () => clearInterval(timer);
  }, [router, siteId, waitingPayment]);

  const submit = async () => {
    setPending(true);
    setError(null);
    const result = await startPublishCheckout({
      domain: mode === "buy" ? offer?.domain : ownDomain,
      kind: mode === "sub" ? "subdomain" : mode === "buy" ? "buy" : "domain",
      label,
      siteId,
      target,
    });
    setPending(false);
    if (!result.ok) {
      setError(result.error);
      return;
    }
    if (result.published) {
      setPublishedDomain(result.domain);
      router.refresh();
      return;
    }
    if (result.checkoutUrl) {
      // O site sobe sozinho quando o pagamento é confirmado.
      setWaitingPayment(true);
      window.open(result.checkoutUrl, "_blank", "noopener");
    }
  };

  return (
    <Dialog
      onOpenChange={next => {
        if (!pending) onOpenChange(next);
      }}
      open={open}
    >
      <DialogContent className="w-[calc(100vw-32px)] max-w-[460px] gap-5 overflow-hidden rounded-2xl bg-[color:var(--sbx-bg)] p-7 text-[color:var(--sbx-ink)] [&>*]:min-w-0">
        {publishedDomain ? (
          <div className="flex flex-col items-start gap-4">
            <div className="flex size-11 items-center justify-center rounded-full bg-[color:var(--sbx-cta)] text-[color:var(--sbx-cta-ink)]">
              <Check className="size-[22px]" />
            </div>
            <DialogHeader className="gap-1.5 text-left">
              <DialogTitle className="font-medium text-2xl tracking-[-0.02em]">
                Site publicado
              </DialogTitle>
              <DialogDescription>
                Ele estará acessível em alguns minutos: o endereço precisa
                propagar e o certificado HTTPS é emitido no primeiro acesso. Se
                aparecer um erro ao abrir, aguarde um pouco e atualize.
              </DialogDescription>
            </DialogHeader>
            <div className="flex flex-wrap gap-2">
              <a
                className="flex items-center gap-1.5 rounded-[var(--sbx-btn-radius)] bg-[color:var(--sbx-cta)] px-5 py-[11px] font-medium text-[color:var(--sbx-cta-ink)] text-sm"
                href={`https://${publishedDomain}`}
                rel="noreferrer"
                target="_blank"
              >
                <ExternalLink className="size-[15px]" />
                Abrir {publishedDomain}
              </a>
              <button
                className="rounded-[var(--sbx-btn-radius)] border border-[color:var(--sbx-line)] bg-[color:var(--sbx-card)] px-4 py-[11px] text-sm"
                onClick={() => onOpenChange(false)}
                type="button"
              >
                Continuar editando
              </button>
            </div>
          </div>
        ) : waitingPayment ? (
          <div className="flex flex-col items-start gap-4">
            <div className="flex size-11 items-center justify-center rounded-full bg-[color:var(--sbx-fill)]">
              <Loader className="size-[22px] animate-spin" />
            </div>
            <DialogHeader className="gap-1.5 text-left">
              <DialogTitle className="font-medium text-2xl tracking-[-0.02em]">
                Aguardando o pagamento
              </DialogTitle>
              <DialogDescription>
                Abrimos o checkout em outra aba. Assim que o pagamento for
                confirmado, publicamos o site automaticamente — esta tela avisa
                quando ele estiver no ar. Pode fechar e voltar depois.
              </DialogDescription>
            </DialogHeader>
            {error ? (
              <p className="text-[13px] text-destructive">{error}</p>
            ) : null}
            <button
              className="rounded-[var(--sbx-btn-radius)] border border-[color:var(--sbx-line)] bg-[color:var(--sbx-card)] px-4 py-[11px] text-sm"
              onClick={() => onOpenChange(false)}
              type="button"
            >
              Fechar
            </button>
          </div>
        ) : (
          <>
            <DialogHeader className="gap-1.5 text-left">
              {canHost ? (
                <div className="mb-2 flex items-center gap-2.5 pr-8">
                  <span className="text-[color:var(--sbx-mute)] text-xs">
                    Etapa {steps.indexOf(step) + 1} de {steps.length}
                  </span>
                  <span aria-hidden className="flex gap-1">
                    {steps.map((s, i) => (
                      <span
                        className={`h-1 w-6 rounded-full ${
                          i <= steps.indexOf(step)
                            ? "bg-[color:var(--sbx-cta)]"
                            : "bg-[color:var(--sbx-line)]"
                        }`}
                        key={s}
                      />
                    ))}
                  </span>
                </div>
              ) : null}
              <DialogTitle className="font-medium text-2xl tracking-[-0.02em]">
                {canHost ? heading.title : "Publicar seu site"}
              </DialogTitle>
              <DialogDescription>
                {canHost
                  ? heading.text
                  : "A hospedagem do Atlas não está disponível agora."}
              </DialogDescription>
            </DialogHeader>

            {canHost ? (
              <div
                className="fade-in-0 slide-in-from-right-2 flex min-w-0 animate-in flex-col gap-4 duration-200 motion-reduce:animate-none"
                key={step}
              >
                {step === "kind"
                  ? modes.map(m => (
                      <button
                        className="-mb-1.5 flex items-center gap-3.5 rounded-xl border border-[color:var(--sbx-line)] bg-[color:var(--sbx-card)] p-3.5 text-left enabled:cursor-pointer enabled:hover:border-[color:var(--sbx-line-y)] disabled:opacity-55"
                        disabled={m.disabled}
                        key={m.id}
                        onClick={() => {
                          setMode(m.id);
                          goTo("address");
                        }}
                        type="button"
                      >
                        <span className="flex size-10 shrink-0 items-center justify-center rounded-[10px] bg-[color:var(--sbx-fill)]">
                          <m.icon className="size-[18px]" />
                        </span>
                        <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                          <span className="font-medium text-sm">{m.label}</span>
                          <span className="text-[color:var(--sbx-mute)] text-xs">
                            {m.hint}
                          </span>
                        </span>
                        <ChevronRight className="size-4 shrink-0 text-[color:var(--sbx-mute)]" />
                      </button>
                    ))
                  : null}

                {step === "address" ? (
                  <div className="flex min-w-0 flex-col gap-2">
                    {mode === "sub" && baseDomain ? (
                      <div className="flex h-[42px] items-center overflow-hidden rounded-[10px] border border-[color:var(--sbx-line)] bg-[color:var(--sbx-card)]">
                        <input
                          aria-label="Nome do endereço"
                          className="h-full min-w-0 flex-1 border-0 bg-transparent px-3.5 text-sm outline-none"
                          onChange={e =>
                            setLabel(
                              e.target.value.toLowerCase().replace(/\s/g, "")
                            )
                          }
                          onKeyDown={e => {
                            if (e.key === "Enter" && hasAddress) goTo("review");
                          }}
                          value={label}
                        />
                        <span className="flex h-full items-center border-[color:var(--sbx-line-soft)] border-l bg-[color:var(--sbx-fill-d)] px-3.5 text-[color:var(--sbx-mute)] text-sm">
                          .{baseDomain}
                        </span>
                      </div>
                    ) : null}
                    {mode === "own" ? (
                      <Select onValueChange={setOwnDomain} value={ownDomain}>
                        <SelectTrigger
                          aria-label="Domínio"
                          className={`${field} focus:ring-0 focus:ring-offset-0`}
                        >
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent className="max-h-[min(240px,var(--radix-select-content-available-height))]">
                          {domains.map(d => (
                            <SelectItem key={d} value={d}>
                              {d}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    ) : null}
                    {mode === "buy" ? (
                      <DomainSearchPicker
                        fieldClassName={field}
                        onSelect={setOffer}
                        selected={offer}
                      />
                    ) : null}
                    {mode === "buy" ? null : (
                      <p className="flex items-center gap-1.5 text-xs">
                        <CircleCheck className="size-[13px] text-[color:var(--sbx-ok-fg)]" />
                        <span className="text-[color:var(--sbx-ok-fg)]">
                          {mode === "sub"
                            ? "Você pode conectar um domínio próprio depois."
                            : "O DNS é configurado automaticamente pelo Atlas."}
                        </span>
                      </p>
                    )}
                  </div>
                ) : null}

                {step === "review" ? (
                  <>
                    <div className="flex min-w-0 flex-col gap-2">
                      <span className="font-medium text-[13px]">Endereço</span>
                      <div
                        className={`${field} flex items-center justify-between gap-3`}
                      >
                        <span className="min-w-0 truncate">{fullDomain}</span>
                        <button
                          className="shrink-0 text-[color:var(--sbx-mute)] text-xs underline underline-offset-2"
                          disabled={pending}
                          onClick={() => goTo("address")}
                          type="button"
                        >
                          Alterar
                        </button>
                      </div>
                    </div>
                    <div className="flex flex-col gap-2">
                      <span className="font-medium text-[13px]">Servidor</span>
                      <div className={`${field} flex items-center`}>
                        Hospedagem do Atlas —{" "}
                        {complimentaryAtlasHosting
                          ? "gratuita"
                          : `${brl(atlasVmMonthlyBrl)}/mês`}
                      </div>
                      <p className="text-[color:var(--sbx-mute)] text-xs">
                        {complimentaryAtlasHosting
                          ? "Nós cuidamos do servidor, do HTTPS e das atualizações sem cobrança para sua conta."
                          : "Nós cuidamos do servidor, do HTTPS e das atualizações. Cobrança mensal, cancela quando quiser."}
                      </p>
                    </div>

                    {total > 0 ? (
                      <div className="flex flex-col gap-1.5 rounded-[10px] border border-[color:var(--sbx-line)] bg-[color:var(--sbx-card)] p-3.5 text-sm">
                        {domainPrice !== null && offer ? (
                          <div className="flex justify-between gap-3">
                            <span className="min-w-0 truncate text-[color:var(--sbx-mute)]">
                              Registro de {offer.domain} (1 ano)
                            </span>
                            <span>{brl(domainPrice)}</span>
                          </div>
                        ) : null}
                        {hostingPrice !== null ? (
                          <div className="flex justify-between gap-3">
                            <span className="text-[color:var(--sbx-mute)]">
                              Hospedagem (assinatura mensal)
                            </span>
                            <span className="shrink-0">
                              {brl(hostingPrice)}/mês
                            </span>
                          </div>
                        ) : null}
                        <div className="mt-1 flex justify-between gap-3 border-[color:var(--sbx-line-soft)] border-t pt-2 font-medium">
                          <span>Total agora</span>
                          <span>{brl(total)}</span>
                        </div>
                        <p className="text-[color:var(--sbx-mute)] text-xs">
                          {hostingPrice === null
                            ? ""
                            : `${brl(hostingPrice)} cobrados todo mês no cartão. `}
                          O site é publicado assim que o pagamento for
                          confirmado.
                        </p>
                      </div>
                    ) : null}

                    {error ? (
                      <p className="text-[13px] text-destructive">{error}</p>
                    ) : null}
                  </>
                ) : null}

                {step === "kind" ? null : (
                  <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                    <button
                      className="rounded-[var(--sbx-btn-radius)] border border-[color:var(--sbx-line)] bg-[color:var(--sbx-card)] px-4 py-[11px] text-sm disabled:opacity-50"
                      disabled={pending}
                      onClick={() =>
                        goTo(step === "review" ? "address" : "kind")
                      }
                      type="button"
                    >
                      Voltar
                    </button>
                    {step === "address" ? (
                      <button
                        className="rounded-[var(--sbx-btn-radius)] bg-[color:var(--sbx-cta)] px-5 py-[11px] font-medium text-[color:var(--sbx-cta-ink)] text-sm disabled:opacity-50"
                        disabled={!hasAddress}
                        onClick={() => goTo("review")}
                        type="button"
                      >
                        Continuar
                      </button>
                    ) : (
                      <button
                        className="flex items-center gap-2 rounded-[var(--sbx-btn-radius)] bg-[color:var(--sbx-cta)] px-5 py-[11px] font-medium text-[color:var(--sbx-cta-ink)] text-sm disabled:opacity-50"
                        disabled={pending || !canPublish}
                        onClick={() => void submit()}
                        type="button"
                      >
                        {pending ? (
                          <Loader className="size-[15px] animate-spin" />
                        ) : total > 0 ? (
                          <CreditCard className="size-[15px]" />
                        ) : null}
                        {pending
                          ? "Enviando..."
                          : hostingPrice !== null
                            ? "Assinar e publicar"
                            : total > 0
                              ? `Pagar ${brl(total)}`
                              : "Publicar"}
                      </button>
                    )}
                  </div>
                )}
              </div>
            ) : null}
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
