"use client";

import {
  AlertTriangle,
  Check,
  ChevronDown,
  Copy,
  RefreshCw,
} from "lucide-react";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";
import type { EmailProDomain } from "@/lib/db/schema";
import { recheckDomainAction } from "./actions";

export interface DnsRow {
  content: string;
  /** `@` ou o nome sem o domínio (`_dmarc`). */
  host: string;
  priority?: number;
  purpose: string;
  type: string;
}

export interface DomainNoticeView {
  /** Itens que ainda não passaram (ex.: "recebimento"). Vazio = falta a verificação inicial. */
  failing: string[];
  domain: string;
  /** DNS no Atlas: configurado por nós, o cliente só espera. */
  dnsAuto: boolean;
  id: string;
  /** Registros para quem tem o DNS em outro provedor. */
  records: DnsRow[];
}

function CopyButton({ value }: { value: string }) {
  const [done, setDone] = useState(false);
  return (
    <Button
      aria-label="Copiar"
      className="h-7 w-7"
      onClick={() => {
        navigator.clipboard
          .writeText(value)
          .then(() => {
            setDone(true);
            setTimeout(() => setDone(false), 1500);
          })
          .catch(() => toast.error("Não foi possível copiar."));
      }}
      size="icon"
      variant="ghost"
    >
      {done ? (
        <Check className="h-3.5 w-3.5" />
      ) : (
        <Copy className="h-3.5 w-3.5" />
      )}
    </Button>
  );
}

/** O que falta no DNS, em palavras simples (vazio se ainda não houve checagem). */
export function failingChecks(d: Pick<EmailProDomain, "dnsStatus">): string[] {
  const s = d.dnsStatus;
  if (!s) return [];
  return [
    s.mx ? "" : "recebimento",
    s.spf ? "" : "autorização de envio",
    s.dkim ? "" : "assinatura dos e-mails",
    s.dmarc ? "" : "proteção contra falsificação",
  ].filter(Boolean);
}

/** Domínio que ainda não está pronto para os e-mails: o que falta e o botão de verificar de novo. */
export function DomainNotice({ notice: d }: { notice: DomainNoticeView }) {
  const [pending, startTransition] = useTransition();
  const what = d.failing.length
    ? `Ainda falta: ${d.failing.join(", ")}.`
    : "O domínio ainda não foi verificado.";

  return (
    <div className="rounded-xl border border-amber-500/30 bg-amber-500/5 p-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="flex gap-3">
          <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-500" />
          <div className="space-y-1">
            <p className="font-medium">
              {d.dnsAuto
                ? `Configurando ${d.domain}`
                : `Configure o DNS de ${d.domain}`}
            </p>
            <p className="text-muted-foreground text-sm">
              {d.dnsAuto
                ? "O DNS deste domínio está no Atlas e já foi ajustado por nós. A verificação costuma levar alguns minutos; não precisa fazer nada."
                : "O DNS deste domínio fica em outro provedor. Crie os registros abaixo no painel dele para os e-mails funcionarem."}{" "}
              {what}
            </p>
          </div>
        </div>
        <Button
          className="shrink-0"
          disabled={pending}
          onClick={() =>
            startTransition(async () => {
              const result = await recheckDomainAction(d.id);
              if (result.ok) toast.success("Verificação feita.");
              else toast.error(result.error);
            })
          }
          size="sm"
          variant="outline"
        >
          <RefreshCw
            className={`mr-2 h-3.5 w-3.5 ${pending ? "animate-spin" : ""}`}
          />
          {pending ? "Verificando…" : "Verificar agora"}
        </Button>
      </div>

      {!d.dnsAuto && d.records.length ? (
        <Collapsible className="mt-4">
          <CollapsibleTrigger asChild>
            <Button className="group px-0" size="sm" variant="link">
              Ver registros de DNS
              <ChevronDown className="ml-1 h-4 w-4 transition-transform group-data-[state=open]:rotate-180" />
            </Button>
          </CollapsibleTrigger>
          <CollapsibleContent className="mt-2 space-y-2">
            <div className="overflow-x-auto rounded-lg border bg-background">
              <table className="w-full text-sm">
                <thead className="bg-muted/50 text-left text-muted-foreground text-xs">
                  <tr>
                    <th className="px-3 py-2 font-medium">Tipo</th>
                    <th className="px-3 py-2 font-medium">Nome</th>
                    <th className="px-3 py-2 font-medium">Valor</th>
                    <th className="px-3 py-2 font-medium">Para quê</th>
                  </tr>
                </thead>
                <tbody>
                  {d.records.map(r => (
                    <tr
                      className="border-t"
                      key={`${r.type}-${r.host}-${r.content}`}
                    >
                      <td className="px-3 py-2 font-mono text-xs">{r.type}</td>
                      <td className="px-3 py-2 font-mono text-xs">{r.host}</td>
                      <td className="px-3 py-2">
                        <div className="flex items-center gap-1">
                          <span className="break-all font-mono text-xs">
                            {r.priority ? `${r.priority} ` : ""}
                            {r.content}
                          </span>
                          <CopyButton value={r.content} />
                        </div>
                      </td>
                      <td className="px-3 py-2 text-muted-foreground text-xs">
                        {r.purpose}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="text-muted-foreground text-xs">
              Apague os outros registros MX do domínio. Se já existir um TXT que
              começa com “v=spf1”, não crie outro: acrescente
              “include:_spf.purelymail.com” nele.
            </p>
          </CollapsibleContent>
        </Collapsible>
      ) : null}
    </div>
  );
}
