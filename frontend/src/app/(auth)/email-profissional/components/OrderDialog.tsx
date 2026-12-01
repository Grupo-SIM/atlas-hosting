"use client";

import { Plus } from "lucide-react";
import { useRouter } from "next/navigation";
import { type ReactNode, useId, useMemo, useState, useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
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
import { cn } from "@/lib/utils";
import { orderMailboxAction } from "../actions";

export interface PriceRow {
  discount: number;
  monthlyBrl: number;
  months: number;
  planId: string;
  totalBrl: number;
}

export interface PlanInfo {
  id: string;
  label: string;
  storageGb: number;
}

const brl = (n: number) =>
  n.toLocaleString("pt-BR", { currency: "BRL", style: "currency" });

const OTHER = "__outro__";

/** Contratar uma caixa: domínio, nome, senha, plano e prazo; o pedido vira fatura e abre o checkout. */
export function OrderDialog({
  children,
  domains,
  initialPlanId,
  plans,
  prices,
}: {
  /** Botão que abre a janela; sem ele, "Nova caixa". */
  children?: ReactNode;
  /** Domínios da conta (os com DNS no Atlas são configurados sozinhos). */
  domains: string[];
  /** Plano já marcado ao abrir (botão "Contratar" de um plano). */
  initialPlanId?: string;
  plans: PlanInfo[];
  prices: PriceRow[];
}) {
  const router = useRouter();
  const uid = useId();
  const [open, setOpen] = useState(false);
  const [pending, startTransition] = useTransition();
  const [domainChoice, setDomainChoice] = useState(domains[0] ?? OTHER);
  const [otherDomain, setOtherDomain] = useState("");
  const [localPart, setLocalPart] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [planId, setPlanId] = useState(initialPlanId ?? plans[0]?.id ?? "");
  const [months, setMonths] = useState(12);

  const domain = domainChoice === OTHER ? otherDomain.trim() : domainChoice;
  const terms = useMemo(
    () =>
      prices
        .filter(p => p.planId === planId)
        .sort((a, b) => a.months - b.months),
    [prices, planId]
  );
  const price = terms.find(t => t.months === months);

  const submit = () => {
    if (!(domain && localPart))
      return toast.error("Preencha o domínio e o nome do e-mail.");
    if (password !== confirm) return toast.error("As senhas não conferem.");
    startTransition(async () => {
      const result = await orderMailboxAction({
        domain,
        localPart,
        months,
        password,
        planId,
      });
      if (!result.ok) {
        toast.error(result.error);
        return;
      }
      setOpen(false);
      router.push(result.checkoutUrl);
    });
  };

  return (
    <Dialog onOpenChange={setOpen} open={open}>
      <DialogTrigger asChild>
        {children ?? (
          <Button>
            <Plus className="mr-2 h-4 w-4" />
            Nova caixa
          </Button>
        )}
      </DialogTrigger>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Contratar e-mail profissional</DialogTitle>
          <DialogDescription>
            Um endereço com o seu domínio. A caixa é criada assim que o
            pagamento é confirmado.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor={`${uid}-domain`}>Domínio</Label>
            <select
              className="h-9 w-full rounded-md border bg-background px-3 text-sm"
              id={`${uid}-domain`}
              onChange={e => setDomainChoice(e.target.value)}
              value={domainChoice}
            >
              {domains.map(d => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
              <option value={OTHER}>Outro domínio…</option>
            </select>
            {domainChoice === OTHER ? (
              <Input
                onChange={e => setOtherDomain(e.target.value)}
                placeholder="empresa.com.br"
                value={otherDomain}
              />
            ) : null}
          </div>

          <div className="space-y-2">
            <Label htmlFor={`${uid}-local`}>Endereço</Label>
            <div className="flex items-center gap-2">
              <Input
                autoComplete="off"
                id={`${uid}-local`}
                onChange={e => setLocalPart(e.target.value)}
                placeholder="contato"
                value={localPart}
              />
              <span className="shrink-0 text-muted-foreground text-sm">
                @{domain || "seudominio.com"}
              </span>
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor={`${uid}-pass`}>Senha</Label>
              <Input
                autoComplete="new-password"
                id={`${uid}-pass`}
                onChange={e => setPassword(e.target.value)}
                type="password"
                value={password}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor={`${uid}-pass2`}>Repita a senha</Label>
              <Input
                autoComplete="new-password"
                id={`${uid}-pass2`}
                onChange={e => setConfirm(e.target.value)}
                type="password"
                value={confirm}
              />
            </div>
          </div>
          <p className="text-muted-foreground text-xs">
            Pelo menos 10 caracteres, com letras e números.
          </p>

          <div className="space-y-2">
            <Label>Plano</Label>
            <div className="grid gap-2 sm:grid-cols-3">
              {plans.map(plan => {
                const from = prices
                  .filter(p => p.planId === plan.id)
                  .reduce(
                    (m, p) => Math.min(m, p.monthlyBrl),
                    Number.POSITIVE_INFINITY
                  );
                return (
                  <button
                    className={cn(
                      "rounded-lg border p-3 text-left transition-colors",
                      plan.id === planId
                        ? "border-primary bg-primary/5"
                        : "hover:bg-muted"
                    )}
                    key={plan.id}
                    onClick={() => setPlanId(plan.id)}
                    type="button"
                  >
                    <div className="font-medium text-sm">{plan.label}</div>
                    <div className="text-muted-foreground text-xs">
                      {plan.storageGb} GB por caixa
                    </div>
                    {Number.isFinite(from) ? (
                      <div className="mt-1 text-xs">
                        a partir de {brl(from)}/mês
                      </div>
                    ) : null}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="space-y-2">
            <Label>Prazo</Label>
            <div className="grid gap-2 sm:grid-cols-3">
              {terms.map(t => (
                <button
                  className={cn(
                    "rounded-lg border p-3 text-left transition-colors",
                    t.months === months
                      ? "border-primary bg-primary/5"
                      : "hover:bg-muted"
                  )}
                  key={t.months}
                  onClick={() => setMonths(t.months)}
                  type="button"
                >
                  <div className="font-medium text-sm">
                    {t.months === 1 ? "1 mês" : `${t.months} meses`}
                  </div>
                  <div className="text-xs">{brl(t.monthlyBrl)}/mês</div>
                  {t.discount > 0 ? (
                    <div className="text-emerald-600 text-xs">
                      {Math.round(t.discount * 100)}% de desconto
                    </div>
                  ) : null}
                </button>
              ))}
            </div>
          </div>

          {price ? (
            <div className="rounded-lg bg-muted p-3 text-sm">
              Total agora: <b>{brl(price.totalBrl)}</b>
              {price.months > 1 ? ` (${price.months} meses)` : ""}. Renova
              sozinho no fim do prazo, com fatura antes do vencimento.
            </div>
          ) : null}
        </div>

        <DialogFooter>
          <Button
            disabled={pending}
            onClick={() => setOpen(false)}
            variant="outline"
          >
            Cancelar
          </Button>
          <Button disabled={pending || !price} onClick={submit}>
            {pending ? "Gerando fatura…" : "Ir para o pagamento"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
