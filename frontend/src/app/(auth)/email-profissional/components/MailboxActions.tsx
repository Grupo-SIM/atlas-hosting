"use client";

import { KeyRound, RefreshCw } from "lucide-react";
import Link from "next/link";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { ConfirmActionButton } from "@/components/ui/ConfirmActionButton";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import {
  cancelOrderAction,
  changePasswordAction,
  recheckDomainAction,
  setRenewalAction,
} from "../actions";

type Status =
  | "pending"
  | "provisioning"
  | "waiting_dns"
  | "active"
  | "past_due"
  | "suspended"
  | "cancelled";

/** Ações de uma caixa: pagar, trocar senha, ligar/desligar a renovação, desistir do pedido. */
export function MailboxActions({
  address,
  cancelAtPeriodEnd,
  id,
  payInvoiceId,
  status,
}: {
  address: string;
  cancelAtPeriodEnd: boolean;
  id: string;
  /** Fatura em aberto desta caixa (pedido ou renovação), se houver. */
  payInvoiceId: string | null;
  status: Status;
}) {
  const [pending, startTransition] = useTransition();
  const [pwOpen, setPwOpen] = useState(false);
  const [password, setPassword] = useState("");

  const run = (
    fn: () => Promise<{ ok: true } | { ok: false; error: string }>,
    done: string
  ) =>
    startTransition(async () => {
      const result = await fn();
      if (result.ok) toast.success(done);
      else toast.error(result.error);
    });

  const live = status === "active" || status === "past_due";

  return (
    <div className="flex flex-wrap justify-end gap-2">
      {payInvoiceId && status !== "cancelled" ? (
        <Button asChild size="sm">
          <Link href={`/checkout/${payInvoiceId}`}>Pagar</Link>
        </Button>
      ) : null}
      {status !== "cancelled" && status !== "pending" ? (
        <Button
          disabled={pending}
          onClick={() => setPwOpen(true)}
          size="sm"
          variant="outline"
        >
          <KeyRound className="mr-1 h-3.5 w-3.5" />
          Senha
        </Button>
      ) : null}
      {live ? (
        cancelAtPeriodEnd ? (
          <Button
            disabled={pending}
            onClick={() =>
              run(() => setRenewalAction(id, true), "A renovação foi religada.")
            }
            size="sm"
            variant="outline"
          >
            Renovar
          </Button>
        ) : (
          <ConfirmActionButton
            confirmation="Clique de novo: no fim do prazo a caixa e os e-mails dela são apagados"
            disabled={pending}
            label="Não renovar"
            onConfirm={() =>
              run(
                () => setRenewalAction(id, false),
                "A caixa não será renovada."
              )
            }
            size="sm"
            variant="ghost"
          >
            Não renovar
          </ConfirmActionButton>
        )
      ) : null}
      {status === "pending" ? (
        <ConfirmActionButton
          confirmation="Clique de novo para desistir do pedido"
          disabled={pending}
          label="Cancelar pedido"
          onConfirm={() =>
            run(() => cancelOrderAction(id), "Pedido cancelado.")
          }
          size="sm"
          variant="ghost"
        >
          Cancelar pedido
        </ConfirmActionButton>
      ) : null}

      <Dialog onOpenChange={setPwOpen} open={pwOpen}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>Nova senha</DialogTitle>
            <DialogDescription>{address}</DialogDescription>
          </DialogHeader>
          <Input
            autoComplete="new-password"
            onChange={e => setPassword(e.target.value)}
            placeholder="Pelo menos 10 caracteres, com letras e números"
            type="password"
            value={password}
          />
          <DialogFooter>
            <Button
              disabled={pending || !password}
              onClick={() =>
                startTransition(async () => {
                  const result = await changePasswordAction(id, password);
                  if (!result.ok) {
                    toast.error(result.error);
                    return;
                  }
                  toast.success("Senha trocada.");
                  setPassword("");
                  setPwOpen(false);
                })
              }
            >
              Salvar senha
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

/** "Verificar DNS" de um domínio: republica (DNS no Atlas), pede nova checagem e cria o que esperava. */
export function RecheckDomainButton({ domainId }: { domainId: string }) {
  const [pending, startTransition] = useTransition();
  return (
    <Button
      disabled={pending}
      onClick={() =>
        startTransition(async () => {
          const result = await recheckDomainAction(domainId);
          if (result.ok) toast.success("DNS verificado.");
          else toast.error(result.error);
        })
      }
      size="sm"
      variant="outline"
    >
      <RefreshCw
        className={`mr-1 h-3.5 w-3.5 ${pending ? "animate-spin" : ""}`}
      />
      {pending ? "Verificando…" : "Verificar DNS"}
    </Button>
  );
}
