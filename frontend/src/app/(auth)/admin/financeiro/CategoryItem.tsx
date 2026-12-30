"use client";

import { useState } from "react";
import {
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import type { CategoryComparison } from "@/lib/pricing/comparison";
import {
  effectiveMargin,
  MAX_MARGIN_PERCENT,
  parseMarginInput,
  priceWithMargin,
  repriceWithMargin,
} from "@/lib/pricing/margins";
import { brl, type MarginSource, marginText, pct, sameMargin } from "./format";

/** Linhas visíveis antes de "Ver todos" (a lista de domínios tem centenas). */
const VISIBLE_ROWS = 12;

function profitRange(category: CategoryComparison): string {
  const profits = category.rows.flatMap(r =>
    r.atlasBrl === null ? [] : [r.atlasBrl - r.costBrl]
  );
  if (profits.length === 0)
    return category.rows.length === 0 ? "Sem produtos" : "Não vendido";
  const min = brl(Math.min(...profits));
  const max = brl(Math.max(...profits));
  return min === max ? min : `${min} a ${max}`;
}

export function CategoryItem({
  canEdit,
  category,
  draft,
  fallback,
  margin,
  onDraft,
  onRestore,
  onSave,
  pending,
  restorable,
  supplierLabel,
}: {
  canEdit: boolean;
  category: CategoryComparison;
  draft: string | undefined;
  /** Margem que passa a valer ao remover a desta categoria. */
  fallback: number | null;
  margin: { source: MarginSource; value: number | null };
  onDraft: (value: string | null) => void;
  onRestore: () => void;
  onSave: (value: string) => void;
  pending: boolean;
  restorable: boolean;
  supplierLabel: string;
}) {
  const text = draft ?? marginText(margin.value);
  const typed = parseMarginInput(text);
  const invalid = draft !== undefined && typed === null;
  const next =
    draft !== undefined && typed !== null && !sameMargin(typed, margin.value)
      ? typed
      : null;
  const shown = typed ?? margin.value;
  const fixed = category.rows[0]?.fixedBrl ?? 0;
  const inputId = `margem-${category.key}`;

  return (
    <AccordionItem className="last:border-b-0" value={category.key}>
      <AccordionTrigger className="gap-4 px-4 text-left hover:bg-muted/40 hover:no-underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset sm:px-6">
        <span className="grid min-w-0 flex-1 gap-x-6 gap-y-2 sm:grid-cols-[minmax(0,1fr)_9rem_14rem] sm:items-center">
          <span className="flex flex-wrap items-center gap-2">
            {category.label}
            {next !== null && <Badge variant="outline">Não salva</Badge>}
          </span>
          <span className="flex items-baseline gap-2 sm:block">
            <span className="block font-normal text-muted-foreground text-xs">
              {margin.value === null
                ? "Sem margem"
                : margin.source === "supplier"
                  ? "Margem geral"
                  : margin.source === "default"
                    ? "Margem padrão"
                    : "Margem própria"}
            </span>
            <span className="tabular-nums">{pct(margin.value)}</span>
          </span>
          <span className="flex items-baseline gap-2 sm:block">
            <span className="block font-normal text-muted-foreground text-xs">
              Lucro por venda
            </span>
            <span className="tabular-nums">{profitRange(category)}</span>
          </span>
        </span>
      </AccordionTrigger>

      <AccordionContent className="space-y-6 border-t px-4 pt-5 pb-6 sm:px-6">
        {canEdit && (
          <form
            className="space-y-2"
            onSubmit={e => {
              e.preventDefault();
              if (next !== null && !pending) onSave(text);
            }}
          >
            <Label htmlFor={inputId}>Margem sobre o custo</Label>
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative w-32">
                <Input
                  aria-describedby={`${inputId}-ajuda`}
                  aria-invalid={invalid}
                  autoComplete="off"
                  className="pr-8 tabular-nums"
                  disabled={pending}
                  id={inputId}
                  inputMode="decimal"
                  onChange={e => onDraft(e.target.value)}
                  value={text}
                />
                <span className="pointer-events-none absolute inset-y-0 right-3 flex items-center text-muted-foreground">
                  %
                </span>
              </div>
              <Button disabled={pending || next === null} type="submit">
                {pending ? "Salvando..." : "Salvar margem"}
              </Button>
              {draft !== undefined ? (
                <Button
                  disabled={pending}
                  onClick={() => onDraft(null)}
                  type="button"
                  variant="ghost"
                >
                  Cancelar
                </Button>
              ) : (
                restorable && (
                  <Button
                    disabled={pending}
                    onClick={onRestore}
                    type="button"
                    variant="ghost"
                  >
                    {fallback === null
                      ? "Remover margem e parar de vender"
                      : `Voltar para ${pct(fallback)}`}
                  </Button>
                )
              )}
            </div>
            <p
              className={invalid ? "text-foreground" : "text-muted-foreground"}
              id={`${inputId}-ajuda`}
            >
              {invalid
                ? `Digite um número de 0 a ${MAX_MARGIN_PERCENT}.`
                : shown === null
                  ? "Sem margem definida, este produto não é vendido."
                  : `O que custa ${brl(100)} é vendido por ${brl(priceWithMargin(100, shown) + fixed)}${fixed > 0 ? `, já com ${brl(fixed)} de taxa fixa por ano` : ""}.`}
              {next !== null &&
                " Os novos preços estão na lista abaixo e só valem depois de salvar."}
            </p>
          </form>
        )}

        <ProductTable
          category={category}
          current={margin.value}
          next={next}
          supplierLabel={supplierLabel}
        />
      </AccordionContent>
    </AccordionItem>
  );
}

function ProductTable({
  category,
  current,
  next,
  supplierLabel,
}: {
  category: CategoryComparison;
  current: number | null;
  /** Margem digitada e ainda não salva; `null` mostra só os preços de hoje. */
  next: number | null;
  supplierLabel: string;
}) {
  const [filter, setFilter] = useState("");
  const [showAll, setShowAll] = useState(false);
  const found = category.rows.filter(r =>
    r.name.toLowerCase().includes(filter.trim().toLowerCase())
  );
  const rows = showAll ? found : found.slice(0, VISIBLE_ROWS);

  if (category.rows.length === 0)
    return (
      <p className="text-muted-foreground">
        Nenhum preço consultado na {supplierLabel} ainda.
      </p>
    );

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-muted-foreground">Preços {category.period}</p>
        {category.rows.length > VISIBLE_ROWS && (
          <Input
            aria-label={`Buscar em ${category.label}`}
            className="w-full sm:w-52"
            onChange={e => setFilter(e.target.value)}
            placeholder="Buscar"
            type="search"
            value={filter}
          />
        )}
      </div>
      <div className="overflow-x-auto">
        <Table>
          <TableHeader>
            <TableRow className="hover:bg-transparent">
              <TableHead className="h-10 pl-0">Produto</TableHead>
              <TableHead className="hidden h-10 text-right sm:table-cell">
                Custo
              </TableHead>
              <TableHead className="h-10 px-2 text-right sm:px-4">
                Preço
              </TableHead>
              <TableHead className="h-10 pr-0 pl-2 text-right sm:pl-4">
                Lucro
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map(r => {
              const price =
                next === null
                  ? r.atlasBrl
                  : repriceWithMargin(r, current, next);
              return (
                <TableRow className="hover:bg-transparent" key={r.id}>
                  <TableCell className="py-3 pl-0 font-medium">
                    {r.name}
                    {r.source === "fallback" && (
                      <span
                        className="ml-2 font-normal text-amber-600 text-xs"
                        title="O fornecedor não respondeu: valor fixo do código, pode estar desatualizado."
                      >
                        valor de reserva
                      </span>
                    )}
                    <span className="block font-normal text-muted-foreground text-xs sm:hidden">
                      custo {brl(r.costBrl)}
                    </span>
                  </TableCell>
                  <TableCell className="hidden whitespace-nowrap py-3 text-right tabular-nums sm:table-cell">
                    {brl(r.costBrl)}
                    <span className="block text-muted-foreground text-xs">
                      {r.costLabel}
                    </span>
                  </TableCell>
                  <TableCell className="whitespace-nowrap px-2 py-3 text-right tabular-nums sm:px-4">
                    {price === null ? "Não vendido" : brl(price)}
                    {next !== null && (
                      <span className="block text-muted-foreground text-xs">
                        {r.atlasBrl === null
                          ? "não vendido hoje"
                          : `hoje ${brl(r.atlasBrl)}`}
                      </span>
                    )}
                  </TableCell>
                  <TableCell className="whitespace-nowrap py-3 pr-0 pl-2 text-right font-medium tabular-nums sm:pl-4">
                    {price === null ? "—" : brl(price - r.costBrl)}
                    {price !== null && (
                      <span className="block font-normal text-muted-foreground text-xs">
                        {pct(effectiveMargin(r.costBrl, price))}
                      </span>
                    )}
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </div>
      {found.length === 0 && (
        <p className="py-4 text-center text-muted-foreground">
          Nada encontrado para "{filter.trim()}".
        </p>
      )}
      {found.length > VISIBLE_ROWS && (
        <Button
          onClick={() => setShowAll(v => !v)}
          size="sm"
          type="button"
          variant="outline"
        >
          {showAll ? "Ver menos" : `Ver todos (${found.length})`}
        </Button>
      )}
    </div>
  );
}
