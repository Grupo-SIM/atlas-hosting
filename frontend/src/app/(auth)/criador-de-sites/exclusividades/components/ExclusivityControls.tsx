"use client";

import { format } from "date-fns";
import { Crown, Loader, Lock, Sparkles } from "lucide-react";
import { useRouter } from "next/navigation";
import { type ReactNode, useState } from "react";
import { toast } from "sonner";
import { MoneyInput } from "@/components/MoneyInput";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import {
  EVICTION_DAYS,
  formatBrl,
  PAYMENT_WINDOW_HOURS,
  PROPOSAL_TTL_DAYS,
  type TemplateExclusivityState,
} from "@/lib/template-exclusivity/rules";
import { buyExclusivity, sendProposal } from "../actions";

/**
 * Estado do template para quem está na galeria. Não leva a taxa do Atlas: o
 * comprador só vê o valor que paga (a taxa sai da parte do vendedor).
 */
export type ExclusivityView = TemplateExclusivityState;

/** Selo curto que fica sobre a miniatura do template. */
/** Selo da categoria no card: Exclusivo em dourado, Premium em roxo (sem exclusividade ligada). */
export function ExclusivityBadge({
  premium,
  state,
}: {
  premium?: boolean;
  state?: ExclusivityView;
}) {
  const base =
    "absolute top-2.5 left-2.5 z-10 flex items-center gap-[5px] rounded-full py-[5px] pr-2.5 pl-2 font-medium text-[11px] shadow-[0_1px_3px_rgba(0,0,0,0.12)]";
  if (!state || state.kind === "public") {
    if (!premium) return null;
    return (
      <span className={`${base} bg-[#7c3aed] text-white`}>
        <Sparkles className="size-3" /> Premium
      </span>
    );
  }
  if (state.kind === "available") {
    return (
      <span className={`${base} bg-[#1d1c1a] text-[#f7d774]`}>
        <Crown className="size-3" /> Pode ser só seu
      </span>
    );
  }
  if (state.kind === "owned_by_me") {
    return (
      <span
        className={`${base} bg-[linear-gradient(135deg,#f7d774,#d4a017)] text-[#3a2a00]`}
      >
        <Crown className="size-3" /> Seu exclusivo
      </span>
    );
  }
  return (
    <span className={`${base} bg-[#1d1c1a] text-[#f7d774]`}>
      <Lock className="size-3" />
      {state.kind === "reserved" ? "Reservado" : "Exclusivo"}
    </span>
  );
}

/** Compra a exclusividade e leva para o checkout da anuidade. */
export function BuyExclusivityButton({
  children,
  className,
  templateId,
}: {
  children: ReactNode;
  className?: string;
  templateId: string;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  return (
    <button
      className={className}
      disabled={busy}
      onClick={async () => {
        setBusy(true);
        const result = await buyExclusivity(templateId);
        if (!result.ok) {
          toast.error(result.error);
          setBusy(false);
          return;
        }
        router.push(result.checkoutUrl);
      }}
      type="button"
    >
      {busy && <Loader className="size-[13px] animate-spin" />}
      {children}
    </button>
  );
}

/** Abre a proposta de compra para o dono atual do template. */
export function ProposalButton({
  children,
  className,
  minOfferBrl,
  templateId,
  templateName,
}: {
  children: ReactNode;
  className?: string;
  minOfferBrl: number;
  templateId: string;
  templateName: string;
}) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button className={className} onClick={() => setOpen(true)} type="button">
        {children}
      </button>
      <OfferDialog
        minimum={minOfferBrl}
        onClose={() => setOpen(false)}
        open={open}
        templateId={templateId}
        templateName={templateName}
      />
    </>
  );
}

/** Explica como funciona a compra de um template exclusivo de outra pessoa. */
export function ExclusivityRulesButton({
  className,
  minOfferBrl,
}: {
  className?: string;
  minOfferBrl: number;
}) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button className={className} onClick={() => setOpen(true)} type="button">
        Ver regras
      </button>
      <Dialog onOpenChange={setOpen} open={open}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Como funciona a proposta</DialogTitle>
            <DialogDescription>
              Este template é exclusivo de outro usuário. Você pode comprar a
              exclusividade dele por uma proposta, sem trocar contato.
            </DialogDescription>
          </DialogHeader>
          <ol className="flex list-decimal flex-col gap-2 pl-5 text-sm leading-relaxed">
            <li>
              Ofereça a partir de <strong>{formatBrl(minOfferBrl)}</strong>, o
              mínimo definido pelo dono.
            </li>
            <li>
              O dono pode aceitar, recusar ou mandar uma contraproposta. Cada
              lado tem {PROPOSAL_TTL_DAYS} dias para responder; sem resposta, a
              proposta expira.
            </li>
            <li>
              Aceita a proposta, você tem {PAYMENT_WINDOW_HOURS}h para pagar o
              valor fechado, por PIX ou cartão.
            </li>
            <li>
              Pago, a exclusividade passa a ser sua por 12 meses (renovação
              anual). Os sites do dono anterior saem do ar em {EVICTION_DAYS}{" "}
              dias.
            </li>
          </ol>
          <DialogFooter>
            <Button onClick={() => setOpen(false)}>Entendi</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}

/**
 * Ações de exclusividade de um template (usado na barra da pré-visualização):
 * comprar, mostrar que é seu, ou fazer proposta ao dono atual.
 */
export function ExclusivityAction({
  className,
  state,
  templateId,
  templateName,
}: {
  className?: string;
  state?: ExclusivityView;
  templateId: string;
  templateName: string;
}) {
  if (!state || state.kind === "public") return null;

  if (state.kind === "available") {
    return (
      <BuyExclusivityButton className={className} templateId={templateId}>
        <Crown className="size-[14px]" />
        Exclusividade · {formatBrl(state.annualPriceBrl)}/ano
      </BuyExclusivityButton>
    );
  }

  if (state.kind === "owned_by_me") {
    return (
      <span className="flex items-center gap-1.5 px-1 py-2 text-[12px] text-[color:var(--sbx-mid)]">
        <Crown className="size-[13px]" />
        Só seu
        {state.expiresAt
          ? ` até ${format(new Date(state.expiresAt), "dd/MM/yyyy")}`
          : ""}
      </span>
    );
  }

  if (state.kind === "reserved") {
    return (
      <span className="flex items-center gap-1.5 px-1 py-2 text-[12px] text-[color:var(--sbx-mid)]">
        <Lock className="size-[13px]" /> Sendo adquirido por outra pessoa
      </span>
    );
  }

  return (
    <ProposalButton
      className={className}
      minOfferBrl={state.minOfferBrl}
      templateId={templateId}
      templateName={templateName}
    >
      <Lock className="size-[14px]" />
      Fazer proposta · mín. {formatBrl(state.minOfferBrl)}
    </ProposalButton>
  );
}

function OfferDialog({
  minimum,
  onClose,
  open,
  templateId,
  templateName,
}: {
  minimum: number;
  onClose: () => void;
  open: boolean;
  templateId: string;
  templateName: string;
}) {
  const router = useRouter();
  const [amount, setAmount] = useState(minimum);
  const [busy, setBusy] = useState(false);
  const tooLow = amount < minimum;

  const submit = async () => {
    setBusy(true);
    const result = await sendProposal(templateId, amount);
    setBusy(false);
    if (!result.ok) {
      toast.error(result.error);
      return;
    }
    toast.success("Proposta enviada! O dono foi avisado.");
    onClose();
    router.push(
      `/criador-de-sites/exclusividades/propostas/${result.proposalId}`
    );
  };

  return (
    <Dialog onOpenChange={value => !value && onClose()} open={open}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Proposta pelo template {templateName}</DialogTitle>
          <DialogDescription>
            Este template é exclusivo de outro usuário. Ofereça um valor para
            comprar a exclusividade; ele pode aceitar, recusar ou mandar uma
            contraproposta. Vocês não trocam contato: tudo acontece aqui.
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-2">
          <Label htmlFor="offer-amount">Sua oferta</Label>
          <MoneyInput id="offer-amount" onChange={setAmount} value={amount} />
          <p
            className={
              tooLow
                ? "text-destructive text-xs"
                : "text-muted-foreground text-xs"
            }
          >
            Mínimo de {formatBrl(minimum)}.
          </p>
          {!tooLow && (
            <p className="text-muted-foreground text-sm">
              Se fechar por este valor, você paga{" "}
              <strong>{formatBrl(amount)}</strong> e ganha 12 meses de
              exclusividade.
            </p>
          )}
        </div>
        <DialogFooter>
          <Button onClick={onClose} variant="outline">
            Cancelar
          </Button>
          <Button disabled={busy || tooLow} onClick={submit}>
            {busy && <Loader className="mr-2 size-4 animate-spin" />}
            Enviar proposta
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
