"use client";

import { Clock, Loader } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";
import { MoneyInput } from "@/components/MoneyInput";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Label } from "@/components/ui/label";
import type { ProposalResponse } from "@/lib/template-exclusivity/proposals";
import {
  formatBrl,
  proposalActionError,
  sellerNet,
} from "@/lib/template-exclusivity/rules";
import { answerProposal } from "../actions";

interface Props {
  checkoutUrl: string | null;
  /** Prazo já formatado no servidor (responder ou pagar), ou `null`. */
  deadline: string | null;
  /**
   * Taxa do Atlas (%), só para o vendedor calcular quanto recebe numa
   * contraproposta. Nunca aparece na tela; o comprador recebe `null`.
   */
  feePercent: number | null;
  minimum: number;
  /** Quanto o comprador paga na fatura já emitida. */
  payAmount: number;
  proposal: {
    amountBrl: number;
    expiresAt: Date;
    id: string;
    status: string;
    turn: "buyer" | "seller";
  };
  role: "buyer" | "seller";
  /** Quanto o vendedor recebe pelo valor na mesa (`null` para o comprador). */
  sellerReceives: number | null;
}

const PILL =
  "flex h-10 items-center rounded-full px-[18px] font-medium text-sm disabled:opacity-40";
const OUTLINE =
  "flex h-10 items-center rounded-full border border-[color:var(--sbx-line-b)] px-4 text-sm disabled:opacity-40";
const DANGER =
  "flex h-10 items-center rounded-full px-3.5 text-[color:var(--sbx-err-fg)] text-sm disabled:opacity-40";

/** Ação que pede confirmação no modal antes de ir para o servidor. */
interface PendingConfirm {
  confirmLabel: string;
  danger?: boolean;
  description: string;
  response: ProposalResponse;
  title: string;
}

/** Cartão principal da negociação: valor na mesa, prazo e as ações da vez. */
export function ProposalActions({
  checkoutUrl,
  deadline,
  feePercent,
  minimum,
  payAmount,
  proposal,
  role,
  sellerReceives,
}: Props) {
  const router = useRouter();
  const [busy, setBusy] = useState<string | null>(null);
  const [countering, setCountering] = useState(false);
  const [amount, setAmount] = useState(Math.max(proposal.amountBrl, minimum));
  const [confirm, setConfirm] = useState<PendingConfirm | null>(null);

  const can = (action: ProposalResponse["action"]) =>
    proposalActionError(
      { ...proposal, expiresAt: new Date(proposal.expiresAt) },
      role,
      action
    ) === null;
  const net = (value: number) => formatBrl(sellerNet(value, feePercent ?? 0));

  const send = async (response: ProposalResponse) => {
    setBusy(response.action);
    const result = await answerProposal(proposal.id, response);
    setBusy(null);
    if (!result.ok) {
      toast.error(result.error);
      router.refresh();
      return;
    }
    setCountering(false);
    if (result.checkoutUrl) {
      router.push(result.checkoutUrl);
      return;
    }
    toast.success("Resposta enviada.");
    router.refresh();
  };

  const myTurn = can("accept");
  const canCancel = role === "buyer" && can("cancel");
  const buyerPays =
    role === "buyer" && proposal.status === "awaiting_payment" && checkoutUrl;
  const highlight = myTurn || Boolean(buyerPays);
  const closed =
    proposal.status === "awaiting_payment" || proposal.status === "paid";
  const receives = sellerReceives ?? 0;
  const value = formatBrl(proposal.amountBrl);

  let text: string;
  if (myTurn) {
    text =
      role === "seller"
        ? `O comprador propôs este valor. Se aceitar, você recebe ${formatBrl(receives)}. O que você quer fazer?`
        : "O dono pediu este valor. O que você quer fazer?";
  } else if (proposal.status === "open") {
    text =
      role === "seller"
        ? "Sua contraproposta. Aguardando o comprador."
        : "Sua proposta. Aguardando o dono atual.";
  } else if (proposal.status === "awaiting_payment") {
    text =
      role === "buyer"
        ? "Negócio fechado! Pague este valor para receber a exclusividade."
        : `Negócio fechado. Assim que o comprador pagar, ${formatBrl(receives)} caem na sua carteira.`;
  } else if (proposal.status === "paid") {
    text =
      role === "buyer"
        ? "Compra concluída. A exclusividade é sua por 12 meses."
        : `Venda concluída. ${formatBrl(receives)} entraram na sua carteira.`;
  } else if (proposal.status === "declined") {
    text = "Esta negociação foi recusada.";
  } else if (proposal.status === "expired") {
    text = "Esta proposta expirou sem resposta.";
  } else {
    text = "Esta negociação foi cancelada.";
  }

  const low = amount < minimum;
  const showButtons = myTurn || canCancel || buyerPays;

  return (
    <div
      className={`overflow-hidden rounded-[14px] border shadow-[0_1px_2px_rgba(30,28,24,0.04)] dark:shadow-none ${
        highlight
          ? "border-[color:var(--sbx-lime-line)] bg-[color:var(--sbx-lime-bg2)]"
          : "border-[color:var(--sbx-line-b)] bg-[color:var(--sbx-card)]"
      }`}
    >
      <div className="flex flex-col gap-1.5 px-[22px] py-5">
        <span className="text-[12px] text-[color:var(--sbx-mute)]">
          {closed ? "Valor fechado" : "Valor na mesa"}
        </span>
        <span className="font-medium text-[34px] leading-tight tracking-[-0.02em]">
          {role === "buyer" && buyerPays ? formatBrl(payAmount) : value}
        </span>
        <span className="text-[color:var(--sbx-mid)] text-sm">{text}</span>
        {deadline && (
          <span className="mt-0.5 flex items-center gap-1.5 text-[12px] text-[color:var(--sbx-mute)]">
            <Clock className="size-[13px]" />
            {deadline}
          </span>
        )}
      </div>

      {myTurn && countering && (
        <div className="flex flex-col gap-2 border-[color:var(--sbx-line-soft)] border-t bg-[color:var(--sbx-card)] px-[22px] py-4">
          <Label className="font-medium text-[13px]" htmlFor="counter-amount">
            Sua contraproposta
          </Label>
          <div className="w-[220px]">
            <MoneyInput
              className="h-10 border-[color:var(--sbx-line-strong)] bg-[color:var(--sbx-card)]"
              id="counter-amount"
              onChange={setAmount}
              value={amount}
            />
          </div>
          <span
            className={`text-[12px] ${
              low
                ? "text-[color:var(--sbx-err-fg)]"
                : "text-[color:var(--sbx-mute)]"
            }`}
          >
            Mínimo de {formatBrl(minimum)}.
            {!low &&
              (role === "seller"
                ? ` Se fechar por este valor, você recebe ${net(amount)}.`
                : ` Se fechar por este valor, você paga ${formatBrl(amount)}.`)}
          </span>
        </div>
      )}

      {showButtons && (
        <div className="flex flex-wrap items-center gap-2 border-[color:var(--sbx-line-soft)] border-t bg-[color:var(--sbx-card)] px-[22px] py-3.5">
          {buyerPays ? (
            <>
              <Link
                className={`${PILL} bg-[#d6f34a] text-[#1d1c1a]`}
                href={checkoutUrl}
              >
                Pagar agora
              </Link>
              <div className="flex-1" />
              <button
                className={DANGER}
                disabled={busy !== null}
                onClick={() =>
                  setConfirm({
                    confirmLabel: "Desistir da compra",
                    danger: true,
                    description:
                      "A fatura será cancelada e a negociação encerrada.",
                    response: { action: "cancel" },
                    title: "Desistir da compra?",
                  })
                }
                type="button"
              >
                {busy === "cancel" && (
                  <Loader className="mr-2 size-4 animate-spin" />
                )}
                Desistir
              </button>
            </>
          ) : myTurn && countering ? (
            <>
              <button
                className={`${PILL} bg-[color:var(--sbx-ink)] text-[color:var(--sbx-on-ink)]`}
                disabled={busy !== null || low}
                onClick={() => send({ action: "counter", amount })}
                type="button"
              >
                {busy === "counter" && (
                  <Loader className="mr-2 size-4 animate-spin" />
                )}
                Enviar contraproposta
              </button>
              <button
                className={OUTLINE}
                onClick={() => setCountering(false)}
                type="button"
              >
                Voltar
              </button>
            </>
          ) : myTurn ? (
            <>
              <button
                className={`${PILL} bg-[#d6f34a] text-[#1d1c1a]`}
                disabled={busy !== null}
                onClick={() =>
                  setConfirm({
                    confirmLabel: `Aceitar ${value}`,
                    description:
                      role === "seller"
                        ? `O comprador terá 48 horas para pagar. Quando ele pagar, você recebe ${formatBrl(receives)} na sua carteira.`
                        : "Você terá 48 horas para pagar, por PIX ou cartão. Depois do pagamento, a exclusividade passa a ser sua por 12 meses.",
                    response: { action: "accept" },
                    title: `Aceitar ${value}?`,
                  })
                }
                type="button"
              >
                {busy === "accept" && (
                  <Loader className="mr-2 size-4 animate-spin" />
                )}
                Aceitar {value}
              </button>
              <button
                className={OUTLINE}
                disabled={busy !== null}
                onClick={() => setCountering(true)}
                type="button"
              >
                Contraproposta
              </button>
              <div className="flex-1" />
              <button
                className={DANGER}
                disabled={busy !== null}
                onClick={() =>
                  setConfirm({
                    confirmLabel: "Recusar",
                    danger: true,
                    description:
                      "A negociação será encerrada. Para voltar a negociar, será preciso uma nova proposta.",
                    response: { action: "decline" },
                    title: "Recusar esta proposta?",
                  })
                }
                type="button"
              >
                {busy === "decline" && (
                  <Loader className="mr-2 size-4 animate-spin" />
                )}
                Recusar
              </button>
            </>
          ) : (
            <>
              <span className="flex h-10 flex-1 items-center text-[color:var(--sbx-mute)] text-sm">
                Aguardando a resposta do dono atual.
              </span>
              <button
                className={DANGER}
                disabled={busy !== null}
                onClick={() =>
                  setConfirm({
                    confirmLabel: "Cancelar proposta",
                    danger: true,
                    description:
                      "A negociação será encerrada e o dono será avisado.",
                    response: { action: "cancel" },
                    title: "Cancelar sua proposta?",
                  })
                }
                type="button"
              >
                {busy === "cancel" && (
                  <Loader className="mr-2 size-4 animate-spin" />
                )}
                Cancelar proposta
              </button>
            </>
          )}
        </div>
      )}

      <AlertDialog
        onOpenChange={open => !open && setConfirm(null)}
        open={confirm !== null}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{confirm?.title}</AlertDialogTitle>
            <AlertDialogDescription>
              {confirm?.description}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Voltar</AlertDialogCancel>
            <AlertDialogAction
              className={
                confirm?.danger
                  ? "bg-destructive text-destructive-foreground hover:bg-destructive/90"
                  : "bg-[#d6f34a] text-[#1d1c1a] hover:bg-[#cbe83f]"
              }
              onClick={() => {
                if (confirm) void send(confirm.response);
              }}
            >
              {confirm?.confirmLabel}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
