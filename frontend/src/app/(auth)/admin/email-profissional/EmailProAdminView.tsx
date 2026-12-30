"use client";

import {
  ExternalLink,
  KeyRound,
  Loader2,
  MoreHorizontal,
  PlayCircle,
  RefreshCw,
  Trash2,
  UserCog,
} from "lucide-react";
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
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { cn } from "@/lib/utils";
import {
  changePasswordAction,
  deleteMailboxAction,
  reactivateMailboxAction,
  setRenewalAction,
  suspendMailboxAction,
} from "./actions";
import { DomainNotice, type DomainNoticeView } from "./DomainNotice";
import {
  AssignDialog,
  type AssignTarget,
  type BillingOption,
  ImportDialog,
  type PriceRow,
  ReassignDialog,
} from "./MailboxDialogs";

export type { AssignTarget, BillingOption, PriceRow };

export interface MailboxRow {
  address: string;
  canCancelRenewal: boolean;
  cancelAtPeriodEnd: boolean;
  domain: string;
  expiresAt: string | null;
  graceUntil: string | null;
  hasPassword: boolean;
  id: string;
  planLabel: string;
  priceBrl: number | null;
  status:
    | "pending"
    | "provisioning"
    | "waiting_dns"
    | "active"
    | "past_due"
    | "suspended";
  statusLine: string;
  termMonths: number;
  userId: string;
  userName: string;
}

const STATUS: Record<
  MailboxRow["status"],
  { className: string; label: string }
> = {
  active: { className: "bg-emerald-500/10 text-emerald-600", label: "Ativa" },
  past_due: { className: "bg-amber-500/10 text-amber-600", label: "Vencida" },
  pending: {
    className: "bg-sky-500/10 text-sky-600",
    label: "Aguardando pagamento",
  },
  provisioning: { className: "bg-sky-500/10 text-sky-600", label: "Criando" },
  suspended: { className: "bg-red-500/10 text-red-600", label: "Suspensa" },
  waiting_dns: {
    className: "bg-sky-500/10 text-sky-600",
    label: "Aguardando DNS",
  },
};

const brl = (n: number) =>
  n.toLocaleString("pt-BR", { currency: "BRL", style: "currency" });

export interface EmailProAdminViewProps {
  available: boolean;
  canEdit: boolean;
  canSell: boolean;
  domains: string[];
  importError: string | null;
  imports: { address: string; userIds: string[] }[];
  mailboxes: MailboxRow[];
  notices: DomainNoticeView[];
  plans: BillingOption[];
  prices: PriceRow[];
  targets: AssignTarget[];
  targetsByDomain: Record<string, AssignTarget[]>;
  webmail: string;
}

/** A tela de administração do e-mail profissional, sem banco: lista as caixas e as ações da equipe. */
export function EmailProAdminView({
  available,
  canEdit,
  canSell,
  domains,
  importError,
  imports,
  mailboxes,
  notices,
  plans,
  prices,
  targets,
  targetsByDomain,
  webmail,
}: EmailProAdminViewProps) {
  const [pending, startTransition] = useTransition();
  const [busyId, setBusyId] = useState<string | null>(null);
  const [passwordFor, setPasswordFor] = useState<MailboxRow | null>(null);
  const [deleteFor, setDeleteFor] = useState<MailboxRow | null>(null);
  const [reassignFor, setReassignFor] = useState<MailboxRow | null>(null);
  const [password, setPassword] = useState("");

  const run = (
    id: string,
    fn: () => Promise<{ ok: true } | { ok: false; error: string }>,
    done: string,
    onOk?: () => void
  ) =>
    startTransition(async () => {
      setBusyId(id);
      const result = await fn();
      setBusyId(null);
      if (!result.ok) {
        toast.error(result.error);
        return;
      }
      toast.success(done);
      onOk?.();
    });

  const header = (
    <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
      <div>
        <h1 className="font-bold text-2xl tracking-tight md:text-3xl">
          E-mail profissional
        </h1>
        <p className="mt-1 text-muted-foreground">
          Caixas de e-mail no Purelymail, atribuídas aos usuários com domínio
          próprio. O cliente acompanha pelo próprio e-mail e pelo webmail.
        </p>
      </div>
      {canEdit && available ? (
        <div className="flex flex-wrap gap-2">
          <ImportDialog
            canSell={canSell}
            imports={imports}
            plans={plans}
            prices={prices}
            targets={targets}
          />
          <AssignDialog
            canSell={canSell}
            domains={domains}
            plans={plans}
            prices={prices}
            targetsByDomain={targetsByDomain}
          />
        </div>
      ) : null}
    </div>
  );

  if (!available) {
    return (
      <div className="space-y-8 p-6 pb-16">
        {header}
        <div className="rounded-xl border bg-card p-8 text-center text-muted-foreground">
          {importError
            ? `Não foi possível falar com o Purelymail (${importError}).`
            : "E-mail profissional indisponível: falta configurar o Purelymail."}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-8 p-6 pb-16">
      {header}
      {!canSell ? (
        <div className="rounded-xl border border-amber-500/30 bg-amber-500/5 p-4 text-sm">
          A margem do e-mail profissional não está definida no Financeiro: só
          cortesias podem ser atribuídas até alguém configurá-la.
        </div>
      ) : null}
      {notices.map(n => (
        <DomainNotice key={n.id} notice={n} />
      ))}

      <div className="overflow-x-auto rounded-xl border bg-card">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Endereço</TableHead>
              <TableHead>Dono</TableHead>
              <TableHead>Plano</TableHead>
              <TableHead>Situação</TableHead>
              <TableHead>Vencimento</TableHead>
              {canEdit ? (
                <TableHead className="text-right">Ações</TableHead>
              ) : null}
            </TableRow>
          </TableHeader>
          <TableBody>
            {mailboxes.length === 0 ? (
              <TableRow>
                <TableCell
                  className="py-8 text-center text-muted-foreground"
                  colSpan={canEdit ? 6 : 5}
                >
                  Nenhuma caixa de e-mail profissional.
                </TableCell>
              </TableRow>
            ) : (
              mailboxes.map(m => {
                const status = STATUS[m.status];
                const working =
                  m.status === "provisioning" ||
                  m.status === "waiting_dns" ||
                  m.status === "pending";
                const busy = pending && busyId === m.id;
                return (
                  <TableRow key={m.id}>
                    <TableCell className="font-medium">{m.address}</TableCell>
                    <TableCell>{m.userName}</TableCell>
                    <TableCell>
                      {m.planLabel}
                      {m.priceBrl !== null ? (
                        <span className="text-muted-foreground">
                          {" "}
                          · {brl(m.priceBrl)}/{m.termMonths}m
                        </span>
                      ) : null}
                    </TableCell>
                    <TableCell className="max-w-md space-y-1">
                      <Badge
                        className={cn("border-0 font-medium", status.className)}
                      >
                        {working ? (
                          <Loader2 className="mr-1 h-3 w-3 animate-spin" />
                        ) : null}
                        {status.label}
                      </Badge>
                      <p className="text-muted-foreground text-xs">
                        {m.statusLine}
                      </p>
                    </TableCell>
                    <TableCell className="whitespace-nowrap text-sm">
                      {m.expiresAt ? (
                        <>
                          {m.expiresAt}
                          {m.cancelAtPeriodEnd ? (
                            <div className="text-muted-foreground text-xs">
                              não renova
                            </div>
                          ) : null}
                        </>
                      ) : (
                        <span className="text-muted-foreground">—</span>
                      )}
                      {m.graceUntil ? (
                        <div className="text-amber-600 text-xs">
                          carência até {m.graceUntil}
                        </div>
                      ) : null}
                    </TableCell>
                    {canEdit ? (
                      <TableCell className="text-right">
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <Button
                              aria-label="Ações"
                              disabled={busy}
                              size="icon"
                              variant="ghost"
                            >
                              {busy ? (
                                <Loader2 className="h-4 w-4 animate-spin" />
                              ) : (
                                <MoreHorizontal className="h-4 w-4" />
                              )}
                            </Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end" className="w-60">
                            {["active", "past_due"].includes(m.status) ? (
                              <DropdownMenuItem asChild>
                                <a
                                  href={webmail}
                                  rel="noopener noreferrer"
                                  target="_blank"
                                >
                                  <ExternalLink className="mr-2 h-4 w-4" />
                                  Abrir webmail
                                </a>
                              </DropdownMenuItem>
                            ) : null}
                            <DropdownMenuItem
                              onSelect={() => {
                                setPassword("");
                                setPasswordFor(m);
                              }}
                            >
                              <KeyRound className="mr-2 h-4 w-4" />
                              Trocar senha
                            </DropdownMenuItem>
                            <DropdownMenuItem
                              onSelect={() => setReassignFor(m)}
                            >
                              <UserCog className="mr-2 h-4 w-4" />
                              Mudar dono ou cobrança
                            </DropdownMenuItem>
                            {m.canCancelRenewal ? (
                              <DropdownMenuItem
                                onSelect={() =>
                                  run(
                                    m.id,
                                    () =>
                                      setRenewalAction(
                                        m.id,
                                        m.cancelAtPeriodEnd
                                      ),
                                    m.cancelAtPeriodEnd
                                      ? "A renovação foi religada."
                                      : "A caixa não será renovada."
                                  )
                                }
                              >
                                <RefreshCw className="mr-2 h-4 w-4" />
                                {m.cancelAtPeriodEnd
                                  ? "Voltar a renovar"
                                  : "Não renovar"}
                              </DropdownMenuItem>
                            ) : null}
                            <DropdownMenuSeparator />
                            {m.status === "suspended" ? (
                              <DropdownMenuItem
                                disabled={!m.hasPassword}
                                onSelect={() =>
                                  run(
                                    m.id,
                                    () => reactivateMailboxAction(m.id),
                                    "Caixa reativada."
                                  )
                                }
                              >
                                <PlayCircle className="mr-2 h-4 w-4" />
                                Reativar
                              </DropdownMenuItem>
                            ) : (
                              <DropdownMenuItem
                                disabled={
                                  !["active", "past_due"].includes(m.status)
                                }
                                onSelect={() =>
                                  run(
                                    m.id,
                                    () => suspendMailboxAction(m.id),
                                    "Caixa suspensa."
                                  )
                                }
                              >
                                <PlayCircle className="mr-2 h-4 w-4 rotate-180" />
                                Suspender
                              </DropdownMenuItem>
                            )}
                            <DropdownMenuItem
                              className="text-red-600 focus:text-red-600"
                              onSelect={() => setDeleteFor(m)}
                            >
                              <Trash2 className="mr-2 h-4 w-4" />
                              Excluir
                            </DropdownMenuItem>
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </TableCell>
                    ) : null}
                  </TableRow>
                );
              })
            )}
          </TableBody>
        </Table>
      </div>

      {/* Trocar senha */}
      <Dialog
        onOpenChange={o => {
          if (!o) setPasswordFor(null);
        }}
        open={passwordFor !== null}
      >
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>Trocar senha</DialogTitle>
            <DialogDescription>{passwordFor?.address}</DialogDescription>
          </DialogHeader>
          <Input
            autoComplete="new-password"
            onChange={e => setPassword(e.target.value)}
            placeholder="Nova senha"
            type="password"
            value={password}
          />
          <p className="text-muted-foreground text-xs">
            Pelo menos 10 caracteres, com letras e números. A caixa suspensa ou
            ainda não criada guarda a senha até voltar.
          </p>
          <DialogFooter>
            <Button
              disabled={pending || !password}
              onClick={async () => {
                if (!passwordFor) return;
                run(
                  passwordFor.id,
                  () => changePasswordAction(passwordFor.id, password),
                  "Senha trocada.",
                  () => setPasswordFor(null)
                );
              }}
            >
              Salvar senha
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Excluir */}
      <Dialog
        onOpenChange={o => {
          if (!o) setDeleteFor(null);
        }}
        open={deleteFor !== null}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Excluir {deleteFor?.address}?</DialogTitle>
            <DialogDescription>
              A caixa e todos os e-mails dela são apagados no Purelymail agora.
              Não dá para desfazer. A fatura em aberto, se houver, é expirada.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button onClick={() => setDeleteFor(null)} variant="outline">
              Cancelar
            </Button>
            <Button
              disabled={pending}
              onClick={async () => {
                if (!deleteFor) return;
                run(
                  deleteFor.id,
                  () => deleteMailboxAction(deleteFor.id),
                  "Caixa excluída.",
                  () => setDeleteFor(null)
                );
              }}
              variant="destructive"
            >
              Excluir agora
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {reassignFor ? (
        <ReassignDialog
          canSell={canSell}
          current={{
            canCharge: reassignFor.hasPassword,
            courtesy: reassignFor.priceBrl === null,
            domain: reassignFor.domain,
            id: reassignFor.id,
          }}
          onClose={() => setReassignFor(null)}
          plans={plans}
          prices={prices}
          targets={targetsByDomain[reassignFor.domain] ?? []}
        />
      ) : null}
    </div>
  );
}
