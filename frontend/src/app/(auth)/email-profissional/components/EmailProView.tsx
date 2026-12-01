import { Check, Mail, ShieldCheck, Smartphone } from "lucide-react";
import type { ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { DomainNotice, type DomainNoticeView } from "./DomainNotice";
import {
  MailboxCard,
  type MailboxView,
  type MailSettings,
} from "./MailboxCard";
import { OrderDialog, type PlanInfo, type PriceRow } from "./OrderDialog";

const brl = (n: number) =>
  n.toLocaleString("pt-BR", { currency: "BRL", style: "currency" });

function PageHeader({ children }: { children?: ReactNode }) {
  return (
    <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
      <div>
        <h1 className="font-bold text-2xl tracking-tight md:text-3xl">
          E-mail profissional
        </h1>
        <p className="mt-1 text-muted-foreground">
          Endereços com o seu domínio, como contato@suaempresa.com.br.
        </p>
      </div>
      {children}
    </div>
  );
}

const FEATURES = [
  { Icon: Mail, text: "Endereço com o seu domínio" },
  { Icon: Smartphone, text: "Webmail, celular e computador" },
  { Icon: ShieldCheck, text: "Filtro antispam incluso" },
];

export interface EmailProViewProps {
  /** `false` = falta configuração no servidor (o motivo vai só para o log). */
  available: boolean;
  mailboxes: MailboxView[];
  notices: DomainNoticeView[];
  orderProps: { domains: string[]; plans: PlanInfo[]; prices: PriceRow[] };
  settings: MailSettings;
}

/**
 * A tela do e-mail profissional, sem banco: vitrine com os planos (sem caixas) ou a lista de caixas com os avisos de
 * domínio. A página busca os dados e chama esta; separada para dar para ver a tela com dados de exemplo.
 */
export function EmailProView({
  available,
  mailboxes: views,
  notices,
  orderProps,
  settings,
}: EmailProViewProps) {
  const { prices } = orderProps;

  if (!available) {
    return (
      <div className="space-y-8 p-6 pb-16">
        <PageHeader />
        <div className="rounded-xl border bg-card p-8 text-center text-muted-foreground">
          O e-mail profissional estará disponível em breve.
        </div>
      </div>
    );
  }

  if (views.length === 0) {
    const fromPrice = (planId: string) =>
      prices
        .filter(p => p.planId === planId)
        .reduce((m, p) => Math.min(m, p.monthlyBrl), Number.POSITIVE_INFINITY);
    return (
      <div className="space-y-8 p-6 pb-16">
        <PageHeader />
        <div className="overflow-hidden rounded-2xl border bg-gradient-to-br from-violet-500/10 via-indigo-500/5 to-transparent p-8">
          <div className="max-w-xl space-y-4">
            <h2 className="font-semibold text-xl">
              Passe mais confiança com um e-mail da sua empresa
            </h2>
            <ul className="space-y-2">
              {FEATURES.map(({ Icon, text }) => (
                <li className="flex items-center gap-2 text-sm" key={text}>
                  <Icon className="h-4 w-4 text-indigo-500" />
                  {text}
                </li>
              ))}
            </ul>
          </div>
        </div>

        <div className="grid gap-4 md:grid-cols-3">
          {orderProps.plans.map((plan, i) => {
            const from = fromPrice(plan.id);
            const featured = i === 1;
            return (
              <div
                className={`flex flex-col rounded-xl border bg-card p-6 ${featured ? "border-indigo-500 shadow-indigo-500/10 shadow-lg" : ""}`}
                key={plan.id}
              >
                <div className="flex items-center justify-between">
                  <h3 className="font-semibold text-lg">{plan.label}</h3>
                  {featured ? (
                    <span className="rounded-full bg-indigo-500/10 px-2 py-0.5 font-medium text-indigo-600 text-xs">
                      Mais escolhido
                    </span>
                  ) : null}
                </div>
                <p className="mt-4">
                  {Number.isFinite(from) ? (
                    <>
                      <span className="text-muted-foreground text-sm">
                        a partir de{" "}
                      </span>
                      <span className="font-bold text-3xl">{brl(from)}</span>
                      <span className="text-muted-foreground text-sm">
                        /mês
                      </span>
                    </>
                  ) : (
                    <span className="text-muted-foreground text-sm">
                      Preço indisponível agora
                    </span>
                  )}
                </p>
                <ul className="mt-4 flex-1 space-y-2 text-sm">
                  <li className="flex items-center gap-2">
                    <Check className="h-4 w-4 text-emerald-500" />
                    {plan.storageGb} GB por caixa
                  </li>
                  {FEATURES.slice(1).map(f => (
                    <li className="flex items-center gap-2" key={f.text}>
                      <Check className="h-4 w-4 text-emerald-500" />
                      {f.text}
                    </li>
                  ))}
                </ul>
                <OrderDialog {...orderProps} initialPlanId={plan.id}>
                  <Button
                    className="mt-6 w-full"
                    disabled={!Number.isFinite(from)}
                    variant={featured ? "default" : "outline"}
                  >
                    Contratar
                  </Button>
                </OrderDialog>
              </div>
            );
          })}
        </div>
        <p className="text-center text-muted-foreground text-xs">
          Pague mensal ou economize até 25% no plano de 24 meses.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-8 p-6 pb-16">
      <PageHeader>
        <OrderDialog {...orderProps} />
      </PageHeader>

      {notices.length ? (
        <div className="space-y-3">
          {notices.map(n => (
            <DomainNotice key={n.id} notice={n} />
          ))}
        </div>
      ) : null}

      <div className="space-y-3">
        {views.map(m => (
          <MailboxCard key={m.id} mailbox={m} settings={settings} />
        ))}
      </div>
    </div>
  );
}
