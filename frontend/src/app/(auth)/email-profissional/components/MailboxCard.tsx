"use client";

import { format } from "date-fns";
import {
  ExternalLink,
  KeyRound,
  Loader2,
  Mail,
  MoreHorizontal,
  RefreshCw,
  Smartphone,
  XCircle,
} from "lucide-react";
import Link from "next/link";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import {
  cancelOrderAction,
  changePasswordAction,
  setRenewalAction,
} from "../actions";

export type MailboxStatus =
  | "pending"
  | "provisioning"
  | "waiting_dns"
  | "active"
  | "past_due"
  | "suspended"
  | "cancelled";

export interface MailboxView {
  address: string;
  cancelAtPeriodEnd: boolean;
  /** ISO. */
  expiresAt: string | null;
  /** ISO. */
  graceUntil: string | null;
  id: string;
  /** Fatura em aberto desta caixa (pedido ou renovação), se houver. */
  payInvoiceId: string | null;
  planLabel: string;
  status: MailboxStatus;
  storageGb: number | null;
  termMonths: number;
}

/** Servidores para configurar a caixa num aplicativo de e-mail (só aparecem quando o cliente pede). */
export interface MailSettings {
  imap: { host: string; port: number };
  smtp: { host: string; port: number };
  webmail: string;
}

const day = (iso: string | null) =>
  iso ? format(new Date(iso), "dd/MM/yyyy") : "";

const STATUS: Record<MailboxStatus, { className: string; label: string }> = {
  active: { className: "bg-emerald-500/10 text-emerald-600", label: "Ativa" },
  cancelled: {
    className: "bg-muted text-muted-foreground",
    label: "Encerrada",
  },
  past_due: { className: "bg-amber-500/10 text-amber-600", label: "Vencida" },
  pending: {
    className: "bg-sky-500/10 text-sky-600",
    label: "Aguardando pagamento",
  },
  provisioning: { className: "bg-sky-500/10 text-sky-600", label: "Criando" },
  suspended: { className: "bg-red-500/10 text-red-600", label: "Suspensa" },
  waiting_dns: {
    className: "bg-sky-500/10 text-sky-600",
    label: "Configurando",
  },
};

/** Uma frase sobre o momento da caixa, sem termos técnicos. */
function statusLine(m: MailboxView): string {
  switch (m.status) {
    case "pending":
      return "Pague a fatura para criarmos a caixa.";
    case "provisioning":
      return "Pagamento confirmado. Criando a caixa…";
    case "waiting_dns":
      return "Pagamento confirmado. Estamos preparando o seu domínio para receber e-mails.";
    case "past_due":
      return `Venceu em ${day(m.expiresAt)}. Pague até ${day(m.graceUntil)} para não ser suspensa.`;
    case "suspended":
      return "Suspensa por falta de pagamento. Os e-mails continuam guardados.";
    case "active":
      return m.cancelAtPeriodEnd
        ? `Não será renovada: encerra em ${day(m.expiresAt)}.`
        : `Renova em ${day(m.expiresAt)}.`;
    default:
      return "";
  }
}

export function MailboxCard({
  mailbox: m,
  settings,
}: {
  mailbox: MailboxView;
  settings: MailSettings;
}) {
  const [pending, startTransition] = useTransition();
  const [pwOpen, setPwOpen] = useState(false);
  const [setupOpen, setSetupOpen] = useState(false);
  const [closeOpen, setCloseOpen] = useState(false);
  const [password, setPassword] = useState("");

  const run = (
    fn: () => Promise<{ ok: true } | { ok: false; error: string }>,
    done: string,
    after?: () => void
  ) =>
    startTransition(async () => {
      const result = await fn();
      if (!result.ok) {
        toast.error(result.error);
        return;
      }
      toast.success(done);
      after?.();
    });

  const live = m.status === "active" || m.status === "past_due";
  const status = STATUS[m.status];
  const working = m.status === "provisioning" || m.status === "waiting_dns";

  return (
    <div className="flex flex-col gap-4 rounded-xl border bg-card p-5 sm:flex-row sm:items-center">
      <div className="flex min-w-0 flex-1 items-start gap-4">
        <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-gradient-to-br from-violet-500 to-indigo-600 text-white">
          <Mail className="h-5 w-5" />
        </div>
        <div className="min-w-0 space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="truncate font-semibold">{m.address}</span>
            <Badge className={cn("border-0 font-medium", status.className)}>
              {working ? (
                <Loader2 className="mr-1 h-3 w-3 animate-spin" />
              ) : null}
              {status.label}
            </Badge>
          </div>
          <p className="text-muted-foreground text-sm">
            {m.planLabel}
            {m.storageGb ? ` · ${m.storageGb} GB` : ""} ·{" "}
            {m.termMonths === 1 ? "mensal" : `${m.termMonths} meses`}
          </p>
          <p className="text-sm">{statusLine(m)}</p>
        </div>
      </div>

      <div className="flex items-center gap-2 sm:justify-end">
        {m.payInvoiceId ? (
          <Button asChild>
            <Link href={`/checkout/${m.payInvoiceId}`}>
              {m.status === "active" ? "Pagar renovação" : "Pagar"}
            </Link>
          </Button>
        ) : live ? (
          <Button asChild variant="outline">
            <a
              href={settings.webmail}
              rel="noopener noreferrer"
              target="_blank"
            >
              <ExternalLink className="mr-2 h-4 w-4" />
              Abrir webmail
            </a>
          </Button>
        ) : null}

        {m.status !== "cancelled" ? (
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button
                aria-label="Mais opções"
                disabled={pending}
                size="icon"
                variant="ghost"
              >
                {pending ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <MoreHorizontal className="h-4 w-4" />
                )}
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-60">
              {live && m.payInvoiceId ? (
                <DropdownMenuItem asChild>
                  <a
                    href={settings.webmail}
                    rel="noopener noreferrer"
                    target="_blank"
                  >
                    <ExternalLink className="mr-2 h-4 w-4" />
                    Abrir webmail
                  </a>
                </DropdownMenuItem>
              ) : null}
              {live ? (
                <DropdownMenuItem onSelect={() => setSetupOpen(true)}>
                  <Smartphone className="mr-2 h-4 w-4" />
                  Configurar no celular ou computador
                </DropdownMenuItem>
              ) : null}
              {m.status !== "pending" ? (
                <DropdownMenuItem onSelect={() => setPwOpen(true)}>
                  <KeyRound className="mr-2 h-4 w-4" />
                  Trocar senha
                </DropdownMenuItem>
              ) : null}
              {live ? <DropdownMenuSeparator /> : null}
              {live && m.cancelAtPeriodEnd ? (
                <DropdownMenuItem
                  onSelect={() =>
                    run(
                      () => setRenewalAction(m.id, true),
                      "A renovação foi religada."
                    )
                  }
                >
                  <RefreshCw className="mr-2 h-4 w-4" />
                  Voltar a renovar
                </DropdownMenuItem>
              ) : null}
              {live && !m.cancelAtPeriodEnd ? (
                <DropdownMenuItem
                  className="text-red-600 focus:text-red-600"
                  onSelect={() => setCloseOpen(true)}
                >
                  <XCircle className="mr-2 h-4 w-4" />
                  Não renovar
                </DropdownMenuItem>
              ) : null}
              {m.status === "pending" ? (
                <DropdownMenuItem
                  className="text-red-600 focus:text-red-600"
                  onSelect={() =>
                    run(() => cancelOrderAction(m.id), "Pedido cancelado.")
                  }
                >
                  <XCircle className="mr-2 h-4 w-4" />
                  Cancelar pedido
                </DropdownMenuItem>
              ) : null}
            </DropdownMenuContent>
          </DropdownMenu>
        ) : null}
      </div>

      {/* Trocar senha */}
      <Dialog onOpenChange={setPwOpen} open={pwOpen}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>Trocar senha</DialogTitle>
            <DialogDescription>{m.address}</DialogDescription>
          </DialogHeader>
          <Input
            autoComplete="new-password"
            onChange={e => setPassword(e.target.value)}
            placeholder="Nova senha"
            type="password"
            value={password}
          />
          <p className="text-muted-foreground text-xs">
            Pelo menos 10 caracteres, com letras e números. Depois, atualize a
            senha também no celular e no computador.
          </p>
          <DialogFooter>
            <Button
              disabled={pending || !password}
              onClick={() =>
                run(
                  () => changePasswordAction(m.id, password),
                  "Senha trocada.",
                  () => {
                    setPassword("");
                    setPwOpen(false);
                  }
                )
              }
            >
              Salvar senha
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Não renovar */}
      <Dialog onOpenChange={setCloseOpen} open={closeOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Não renovar {m.address}?</DialogTitle>
            <DialogDescription>
              A caixa continua funcionando até {day(m.expiresAt)}. Nessa data
              ela é encerrada e todos os e-mails dela são apagados. Você pode
              voltar atrás até lá.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button onClick={() => setCloseOpen(false)} variant="outline">
              Manter
            </Button>
            <Button
              disabled={pending}
              onClick={() =>
                run(
                  () => setRenewalAction(m.id, false),
                  "A caixa não será renovada.",
                  () => setCloseOpen(false)
                )
              }
              variant="destructive"
            >
              Não renovar
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Configurar em aplicativos */}
      <Dialog onOpenChange={setSetupOpen} open={setupOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Configurar no celular ou computador</DialogTitle>
            <DialogDescription>
              No Gmail, Outlook, Apple Mail ou Thunderbird, escolha adicionar
              uma conta “IMAP” e use estes dados.
            </DialogDescription>
          </DialogHeader>
          <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 rounded-lg bg-muted p-4 text-sm">
            <dt className="text-muted-foreground">Usuário</dt>
            <dd className="break-all font-medium">{m.address}</dd>
            <dt className="text-muted-foreground">Senha</dt>
            <dd>a senha da caixa</dd>
            <dt className="text-muted-foreground">Entrada</dt>
            <dd className="font-mono text-xs">
              {settings.imap.host} · porta {settings.imap.port} · SSL
            </dd>
            <dt className="text-muted-foreground">Saída</dt>
            <dd className="font-mono text-xs">
              {settings.smtp.host} · porta {settings.smtp.port} · SSL
            </dd>
          </dl>
        </DialogContent>
      </Dialog>
    </div>
  );
}
