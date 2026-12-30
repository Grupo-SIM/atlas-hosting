"use client";

import { Plus, Upload } from "lucide-react";
import { useId, useMemo, useState, useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { cn } from "@/lib/utils";
import {
  assignMailboxAction,
  importMailboxAction,
  reassignMailboxAction,
} from "./actions";

export interface AssignTarget {
  domains: string[];
  email: string;
  id: string;
  name: string;
}

export interface BillingOption {
  id: string;
  label: string;
}

export interface PriceRow {
  discount: number;
  monthlyBrl: number;
  months: number;
  planId: string;
  totalBrl: number;
}

const brl = (n: number) =>
  n.toLocaleString("pt-BR", { currency: "BRL", style: "currency" });

const termLabel = (months: number) =>
  months === 1 ? "1 mês" : `${months} meses`;

type Billing =
  | { kind: "courtesy" }
  | { kind: "charged"; months: number; planId: string };

/** Cortesia (sem fatura nem vencimento) ou cobrada (plano e prazo; o preço sai do Financeiro). */
function BillingPicker({
  billing,
  canSell,
  onChange,
  plans,
  prices,
  required,
}: {
  billing: Billing;
  canSell: boolean;
  onChange: (b: Billing) => void;
  plans: BillingOption[];
  prices: PriceRow[];
  /** Cobrança obrigatória (importação): não oferece cortesia. */
  required?: boolean;
}) {
  const planId =
    billing.kind === "charged" ? billing.planId : (plans[0]?.id ?? "");
  const terms = prices
    .filter(p => p.planId === planId)
    .sort((a, b) => a.months - b.months);
  const months = billing.kind === "charged" ? billing.months : 12;
  const price = terms.find(t => t.months === months);
  const charged = (): Billing => ({ kind: "charged", months, planId });

  return (
    <div className="space-y-3">
      <Label>Cobrança</Label>
      <div className="grid gap-2 sm:grid-cols-2">
        {required ? null : (
          <button
            className={cn(
              "rounded-lg border p-3 text-left text-sm transition-colors",
              billing.kind === "courtesy"
                ? "border-primary bg-primary/5"
                : "hover:bg-muted"
            )}
            onClick={() => onChange({ kind: "courtesy" })}
            type="button"
          >
            <div className="font-medium">Cortesia</div>
            <div className="text-muted-foreground text-xs">
              Sem fatura e sem vencimento. O custo fica com o Atlas.
            </div>
          </button>
        )}
        {canSell ? (
          <button
            className={cn(
              "rounded-lg border p-3 text-left text-sm transition-colors",
              billing.kind === "charged"
                ? "border-primary bg-primary/5"
                : "hover:bg-muted"
            )}
            onClick={() => onChange(charged())}
            type="button"
          >
            <div className="font-medium">Cobrada do cliente</div>
            <div className="text-muted-foreground text-xs">
              Fatura com o prazo inteiro; renova sozinha.
            </div>
          </button>
        ) : null}
      </div>
      {billing.kind === "charged" ? (
        <div className="space-y-3 rounded-lg bg-muted/50 p-3">
          <div className="space-y-1.5">
            <Label>Plano</Label>
            <Select
              onValueChange={value =>
                onChange({ kind: "charged", months, planId: value })
              }
              value={planId}
            >
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {plans.map(p => (
                  <SelectItem key={p.id} value={p.id}>
                    {p.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="grid gap-2 sm:grid-cols-3">
            {terms.map(t => (
              <button
                className={cn(
                  "rounded-lg border p-2 text-left text-xs transition-colors",
                  t.months === months
                    ? "border-primary bg-primary/5"
                    : "bg-background hover:bg-muted"
                )}
                key={t.months}
                onClick={() =>
                  onChange({ kind: "charged", months: t.months, planId })
                }
                type="button"
              >
                <div className="font-medium text-sm">{termLabel(t.months)}</div>
                <div>{brl(t.monthlyBrl)}/mês</div>
                {t.discount > 0 ? (
                  <div className="text-emerald-600">
                    {Math.round(t.discount * 100)}% de desconto
                  </div>
                ) : null}
              </button>
            ))}
          </div>
          {price ? (
            <p className="text-muted-foreground text-xs">
              Fatura de <b>{brl(price.totalBrl)}</b> ({termLabel(price.months)}
              ).
            </p>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}

function UserSelect({
  onChange,
  targets,
  value,
}: {
  onChange: (id: string) => void;
  targets: AssignTarget[];
  value: string;
}) {
  return (
    <Select onValueChange={onChange} value={value}>
      <SelectTrigger>
        <SelectValue placeholder="Escolha o usuário" />
      </SelectTrigger>
      <SelectContent>
        {targets.map(t => (
          <SelectItem key={t.id} value={t.id}>
            {t.name} ({t.email})
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

function PasswordFields({
  onConfirm,
  onPassword,
  password,
  confirm,
  optionalNote,
}: {
  confirm: string;
  onConfirm: (v: string) => void;
  onPassword: (v: string) => void;
  optionalNote: string;
  password: string;
}) {
  const uid = useId();
  return (
    <div className="space-y-1.5">
      <Label htmlFor={`${uid}-p`}>Senha</Label>
      <div className="grid gap-2 sm:grid-cols-2">
        <Input
          autoComplete="new-password"
          id={`${uid}-p`}
          onChange={e => onPassword(e.target.value)}
          type="password"
          value={password}
        />
        <Input
          autoComplete="new-password"
          onChange={e => onConfirm(e.target.value)}
          placeholder="Repita"
          type="password"
          value={confirm}
        />
      </div>
      <p className="text-muted-foreground text-xs">
        Pelo menos 10 caracteres, com letras e números. {optionalNote}
      </p>
    </div>
  );
}

/** Atribuir uma caixa nova a um usuário, num domínio dele. */
export function AssignDialog({
  canSell,
  domains,
  plans,
  prices,
  targetsByDomain,
}: {
  canSell: boolean;
  domains: string[];
  plans: BillingOption[];
  prices: PriceRow[];
  targetsByDomain: Record<string, AssignTarget[]>;
}) {
  const [open, setOpen] = useState(false);
  const [pending, startTransition] = useTransition();
  const [domain, setDomain] = useState("");
  const [userId, setUserId] = useState("");
  const [localPart, setLocalPart] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [billing, setBilling] = useState<Billing>({ kind: "courtesy" });

  const users = domain ? (targetsByDomain[domain] ?? []) : [];
  const close = () => {
    setOpen(false);
    setLocalPart("");
    setPassword("");
    setConfirm("");
    setDomain("");
    setUserId("");
    setBilling({ kind: "courtesy" });
  };
  const submit = () => {
    if (!(domain && userId && localPart)) {
      toast.error("Preencha domínio, usuário e endereço.");
      return;
    }
    if (password !== confirm) {
      toast.error("As senhas não conferem.");
      return;
    }
    startTransition(async () => {
      const result = await assignMailboxAction({
        billing,
        domain,
        localPart,
        password,
        userId,
      });
      if (!result.ok) {
        toast.error(result.error);
        return;
      }
      toast.success(
        result.status === "pending"
          ? "Fatura criada e enviada ao cliente."
          : result.status === "active"
            ? "Caixa criada."
            : "Caixa em criação; o agendador conclui quando o DNS passar."
      );
      close();
    });
  };

  return (
    <Dialog onOpenChange={o => (o ? setOpen(true) : close())} open={open}>
      <DialogTrigger asChild>
        <Button>
          <Plus className="mr-2 h-4 w-4" /> Atribuir caixa
        </Button>
      </DialogTrigger>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Atribuir e-mail profissional</DialogTitle>
          <DialogDescription>
            Cria uma caixa nova com um domínio que o usuário já tem no Atlas.
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label>Domínio</Label>
              <Select
                onValueChange={value => {
                  setDomain(value);
                  setUserId("");
                }}
                value={domain}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Domínio do cliente" />
                </SelectTrigger>
                <SelectContent>
                  {domains.map(d => (
                    <SelectItem key={d} value={d}>
                      {d}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>Usuário</Label>
              <UserSelect onChange={setUserId} targets={users} value={userId} />
            </div>
          </div>
          <div className="space-y-1.5">
            <Label>Endereço</Label>
            <div className="flex items-center gap-2">
              <Input
                onChange={e => setLocalPart(e.target.value)}
                placeholder="contato"
                value={localPart}
              />
              <span className="shrink-0 text-muted-foreground text-sm">
                @{domain || "dominio"}
              </span>
            </div>
          </div>
          <PasswordFields
            confirm={confirm}
            onConfirm={setConfirm}
            onPassword={setPassword}
            optionalNote=""
            password={password}
          />
          <BillingPicker
            billing={billing}
            canSell={canSell}
            onChange={setBilling}
            plans={plans}
            prices={prices}
          />
        </div>
        <DialogFooter>
          <Button disabled={pending} onClick={close} variant="outline">
            Cancelar
          </Button>
          <Button disabled={pending} onClick={submit}>
            {pending ? "Salvando…" : "Atribuir"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/** Importar caixas que já existem no Purelymail e não no Atlas. */
export function ImportDialog({
  canSell,
  imports,
  plans,
  prices,
  targets,
}: {
  canSell: boolean;
  imports: { address: string; userIds: string[] }[];
  plans: BillingOption[];
  prices: PriceRow[];
  targets: AssignTarget[];
}) {
  const [open, setOpen] = useState(false);
  const [pending, startTransition] = useTransition();
  const [address, setAddress] = useState("");
  const [userId, setUserId] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [billing, setBilling] = useState<Billing>({ kind: "courtesy" });

  const targetById = useMemo(
    () => new Map(targets.map(t => [t.id, t])),
    [targets]
  );
  const users = (imports.find(i => i.address === address)?.userIds ?? [])
    .map(id => targetById.get(id))
    .filter((t): t is AssignTarget => Boolean(t));
  const charged = billing.kind === "charged";
  const close = () => {
    setOpen(false);
    setAddress("");
    setUserId("");
    setPassword("");
    setConfirm("");
    setBilling({ kind: "courtesy" });
  };
  const submit = () => {
    if (!(address && userId)) {
      toast.error("Escolha o endereço e o usuário.");
      return;
    }
    if (charged && !password) {
      toast.error(
        "Caixa cobrada precisa de uma senha nova: o Atlas não tem a senha atual."
      );
      return;
    }
    if (password !== confirm) {
      toast.error("As senhas não conferem.");
      return;
    }
    startTransition(async () => {
      const result = await importMailboxAction({
        address,
        billing,
        password,
        userId,
      });
      if (!result.ok) {
        toast.error(result.error);
        return;
      }
      toast.success("Caixa importada.");
      close();
    });
  };

  if (imports.length === 0) return null;

  return (
    <Dialog onOpenChange={o => (o ? setOpen(true) : close())} open={open}>
      <DialogTrigger asChild>
        <Button variant="outline">
          <Upload className="mr-2 h-4 w-4" /> Importar do Purelymail
        </Button>
      </DialogTrigger>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Importar caixas do Purelymail</DialogTitle>
          <DialogDescription>
            Vincula caixas que já existem no provedor, sem mexer nos e-mails nem
            no DNS.
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-4">
          <div className="space-y-1.5">
            <Label>Caixa</Label>
            <Select
              onValueChange={value => {
                setAddress(value);
                setUserId("");
              }}
              value={address}
            >
              <SelectTrigger>
                <SelectValue placeholder="Endereço no Purelymail" />
              </SelectTrigger>
              <SelectContent>
                {imports.map(i => (
                  <SelectItem key={i.address} value={i.address}>
                    {i.address}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label>Usuário dono</Label>
            <UserSelect onChange={setUserId} targets={users} value={userId} />
          </div>
          <PasswordFields
            confirm={confirm}
            onConfirm={setConfirm}
            onPassword={setPassword}
            optionalNote={
              charged
                ? "Obrigatória: substitui a senha atual no Purelymail."
                : "Opcional: vazia mantém a senha atual da caixa."
            }
            password={password}
          />
          <BillingPicker
            billing={billing}
            canSell={canSell}
            onChange={setBilling}
            plans={plans}
            prices={prices}
          />
          {charged ? (
            <p className="text-muted-foreground text-xs">
              A primeira fatura vence em 7 dias; a caixa segue funcionando.
            </p>
          ) : null}
        </div>
        <DialogFooter>
          <Button disabled={pending} onClick={close} variant="outline">
            Cancelar
          </Button>
          <Button disabled={pending} onClick={submit}>
            {pending ? "Importando…" : "Importar"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/** Transferir a caixa para outro usuário e/ou trocar a cobrança. */
export function ReassignDialog({
  canSell,
  current,
  onClose,
  plans,
  prices,
  targets,
}: {
  canSell: boolean;
  current: {
    canCharge: boolean;
    courtesy: boolean;
    domain: string;
    id: string;
  };
  onClose: () => void;
  plans: BillingOption[];
  prices: PriceRow[];
  targets: AssignTarget[];
}) {
  const [pending, startTransition] = useTransition();
  const [userId, setUserId] = useState("");
  const [changeBilling, setChangeBilling] = useState(false);
  const [billing, setBilling] = useState<Billing>(
    current.courtesy
      ? { kind: "courtesy" }
      : { kind: "charged", months: 12, planId: plans[0]?.id ?? "" }
  );
  const submit = () => {
    if (!userId && !changeBilling) {
      toast.error("Escolha o novo dono ou mude a cobrança.");
      return;
    }
    startTransition(async () => {
      const result = await reassignMailboxAction({
        billing: changeBilling ? billing : null,
        mailboxId: current.id,
        userId: userId || undefined,
      });
      if (!result.ok) {
        toast.error(result.error);
        return;
      }
      toast.success("Caixa atualizada.");
      onClose();
    });
  };
  return (
    <Dialog onOpenChange={o => (o ? undefined : onClose())} open>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Mudar dono ou cobrança</DialogTitle>
          <DialogDescription>
            Domínio {current.domain}. As faturas em aberto desta caixa param de
            valer.
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-4">
          <div className="space-y-1.5">
            <Label>Novo dono</Label>
            {targets.length ? (
              <UserSelect
                onChange={setUserId}
                targets={targets}
                value={userId}
              />
            ) : (
              <p className="text-muted-foreground text-sm">
                Nenhum usuário tem este domínio.
              </p>
            )}
          </div>
          <div className="flex items-center gap-2 text-sm">
            <Checkbox
              checked={changeBilling}
              id="reassign-billing"
              onCheckedChange={v => setChangeBilling(v === true)}
            />
            <Label htmlFor="reassign-billing">Mudar a cobrança</Label>
          </div>
          {changeBilling ? (
            <>
              <BillingPicker
                billing={billing}
                canSell={canSell}
                onChange={setBilling}
                plans={plans}
                prices={prices}
              />
              {billing.kind === "charged" && !current.canCharge ? (
                <p className="text-amber-600 text-xs">
                  Defina uma senha nova em “Trocar senha” antes de cobrar: o
                  Atlas precisa dela para reativar depois de uma suspensão.
                </p>
              ) : null}
            </>
          ) : null}
        </div>
        <DialogFooter>
          <Button disabled={pending} onClick={onClose} variant="outline">
            Cancelar
          </Button>
          <Button disabled={pending} onClick={submit}>
            {pending ? "Salvando…" : "Salvar"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
