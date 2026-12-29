"use client";

import { ExternalLink } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState, useTransition } from "react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import type { CategoryComparison, FinanceData } from "@/lib/pricing/comparison";
import {
  ALL_CATEGORIES,
  effectiveMargin,
  parseMarginInput,
  priceWithMargin,
  SUPPLIERS,
} from "@/lib/pricing/margins";
import { saveMarginAction } from "./actions";

const brl = (value: number) =>
  value.toLocaleString("pt-BR", { currency: "BRL", style: "currency" });
const pct = (value: number | null) =>
  value === null
    ? "—"
    : `${value.toLocaleString("pt-BR", { maximumFractionDigits: 1 })}%`;
const keyOf = (supplier: string, category: string) => `${supplier}|${category}`;

export function FinanceView({
  canEdit,
  data,
}: {
  canEdit: boolean;
  data: FinanceData;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const saved = useMemo(
    () =>
      Object.fromEntries(
        data.margins.map(m => [keyOf(m.supplier, m.category), m.marginPercent])
      ) as Record<string, number>,
    [data.margins]
  );
  const [drafts, setDrafts] = useState<Record<string, string>>(() =>
    Object.fromEntries(
      data.margins.map(m => [
        keyOf(m.supplier, m.category),
        String(m.marginPercent),
      ])
    )
  );

  const save = (supplier: string, category: string, value: string) =>
    startTransition(async () => {
      const result = await saveMarginAction(supplier, category, value);
      if (!result.ok) {
        toast.error(result.error);
        return;
      }
      toast.success(
        value.trim() === ""
          ? "Margem removida: volta ao padrão de antes."
          : "Margem salva. Os novos preços já valem."
      );
      router.refresh();
    });

  /** Margem usada na coluna "Com a margem digitada": a da categoria, senão a do fornecedor, senão a de antes. */
  const previewMargin = (c: CategoryComparison) =>
    parseMarginInput(drafts[keyOf(c.supplier, c.key)]) ??
    parseMarginInput(drafts[keyOf(c.supplier, ALL_CATEGORIES)]) ??
    c.baseMarginPercent;

  return (
    <div className="space-y-8">
      <p className="text-muted-foreground text-sm">
        Câmbio de hoje: € 1 = {brl(data.eurToBrl)} · US$ 1 ={" "}
        {brl(data.usdToBrl)}. Sem margem configurada, valem as regras de antes
        (VPS: custo × 2; domínios e e-mail: os markups do sistema).
      </p>

      {SUPPLIERS.map(supplier => {
        const categories = data.categories.filter(
          c => c.supplier === supplier.key
        );
        return (
          <Card key={supplier.key}>
            <CardHeader>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <CardTitle>{supplier.label}</CardTitle>
                <Badge variant="outline">
                  {categories.length}{" "}
                  {categories.length === 1 ? "categoria" : "categorias"}
                </Badge>
              </div>
              <CardDescription>{supplier.products}</CardDescription>
              <SourceLine source={data.sources[supplier.key]} />
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="overflow-x-auto rounded-md border">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Margem sobre o custo</TableHead>
                      <TableHead>Em vigor</TableHead>
                      <TableHead className="min-w-40">
                        Nova margem (%)
                      </TableHead>
                      <TableHead />
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {[
                      {
                        base: null as number | null,
                        key: ALL_CATEGORIES,
                        label: "Todas as categorias do fornecedor",
                      },
                      ...categories.map(c => ({
                        base: c.baseMarginPercent,
                        key: c.key as string,
                        label: c.label,
                      })),
                    ].map(row => {
                      const k = keyOf(supplier.key, row.key);
                      const draft = drafts[k] ?? "";
                      const dirty = draft.trim() !== String(saved[k] ?? "");
                      const invalid =
                        draft.trim() !== "" && parseMarginInput(draft) === null;
                      return (
                        <TableRow key={k}>
                          <TableCell className="font-medium">
                            {row.label}
                          </TableCell>
                          <TableCell>
                            {saved[k] !== undefined ? (
                              <Badge>{pct(saved[k])} configurada</Badge>
                            ) : (
                              <span className="text-muted-foreground text-sm">
                                {row.key === ALL_CATEGORIES
                                  ? "não definida"
                                  : `${pct(row.base)} (padrão)`}
                              </span>
                            )}
                          </TableCell>
                          <TableCell>
                            <Input
                              aria-invalid={invalid}
                              aria-label={`Margem de ${row.label}`}
                              disabled={!canEdit || pending}
                              inputMode="decimal"
                              onChange={e =>
                                setDrafts(d => ({ ...d, [k]: e.target.value }))
                              }
                              placeholder="padrão"
                              value={draft}
                            />
                          </TableCell>
                          <TableCell className="space-x-2 whitespace-nowrap text-right">
                            <Button
                              disabled={
                                !canEdit || pending || !dirty || invalid
                              }
                              onClick={() => save(supplier.key, row.key, draft)}
                              size="sm"
                            >
                              Salvar
                            </Button>
                            <Button
                              disabled={
                                !canEdit || pending || saved[k] === undefined
                              }
                              onClick={() => {
                                setDrafts(d => ({ ...d, [k]: "" }));
                                save(supplier.key, row.key, "");
                              }}
                              size="sm"
                              variant="outline"
                            >
                              Restaurar padrão
                            </Button>
                          </TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              </div>
              {!canEdit && (
                <p className="text-muted-foreground text-xs">
                  Seu acesso é só de consulta: as margens não podem ser
                  alteradas.
                </p>
              )}

              {categories.map(c => (
                <ComparisonTable
                  category={c}
                  key={c.key}
                  preview={previewMargin(c)}
                />
              ))}
            </CardContent>
          </Card>
        );
      })}

      <p className="text-muted-foreground text-xs">
        Saldo e dados das contas dos fornecedores:{" "}
        <Link
          className="inline-flex items-center gap-1 underline"
          href="/admin/suppliers"
        >
          Fornecedores <ExternalLink className="h-3 w-3" />
        </Link>
        . Renovações de VPS já emitidas mantêm o valor da fatura.
      </p>
    </div>
  );
}

function SourceLine({
  source,
}: {
  source: FinanceData["sources"][string] | undefined;
}) {
  if (!source) return null;
  const when = source.fetchedAt
    ? new Date(source.fetchedAt).toLocaleString("pt-BR")
    : null;
  const ok = source.live > 0;
  return (
    <p className={`text-xs ${ok ? "text-muted-foreground" : "text-amber-600"}`}>
      {ok
        ? `Custos lidos direto do fornecedor (${source.live}${source.total > 1 && source.live !== source.total ? ` de ${source.total}` : ""} ${source.total === 1 ? "tarifa" : "itens"}) em ${when}; atualizam sozinhos a cada poucas horas.`
        : "Não foi possível ler os preços do fornecedor agora: valem os valores de reserva do código."}
    </p>
  );
}

function ComparisonTable({
  category,
  preview,
}: {
  category: CategoryComparison;
  preview: number | null;
}) {
  const [filter, setFilter] = useState("");
  const rows = category.rows.filter(r =>
    r.name.toLowerCase().includes(filter.trim().toLowerCase())
  );

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <h3 className="font-semibold">{category.label}</h3>
          <p className="text-muted-foreground text-xs">{category.period}</p>
        </div>
        {category.rows.length > 12 && (
          <Input
            aria-label={`Filtrar ${category.label}`}
            className="max-w-48"
            onChange={e => setFilter(e.target.value)}
            placeholder="Filtrar"
            value={filter}
          />
        )}
      </div>
      <div className="max-h-[28rem] overflow-auto rounded-md border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Produto</TableHead>
              <TableHead className="text-right">Custo no fornecedor</TableHead>
              <TableHead className="text-right">Custo (R$)</TableHead>
              <TableHead className="text-right">Preço no Atlas</TableHead>
              <TableHead className="text-right">Margem hoje</TableHead>
              <TableHead className="text-right">
                Com a margem digitada ({pct(preview)})
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map(r => {
              const next =
                preview === null
                  ? null
                  : priceWithMargin(r.costBrl, preview) + r.fixedBrl;
              const changed =
                next !== null &&
                r.atlasBrl !== null &&
                Math.abs(next - r.atlasBrl) >= 0.005;
              return (
                <TableRow key={r.id}>
                  <TableCell className="font-medium">
                    {r.name}
                    {r.source === "fallback" && (
                      <span
                        className="ml-2 font-normal text-amber-600 text-xs"
                        title="O fornecedor não respondeu: valor fixo do código, pode estar desatualizado."
                      >
                        valor de reserva
                      </span>
                    )}
                  </TableCell>
                  <TableCell className="text-right">{r.costLabel}</TableCell>
                  <TableCell className="text-right">{brl(r.costBrl)}</TableCell>
                  <TableCell className="text-right">
                    {r.atlasBrl === null ? "não vendido" : brl(r.atlasBrl)}
                  </TableCell>
                  <TableCell className="text-right">
                    {r.atlasBrl === null
                      ? "—"
                      : pct(effectiveMargin(r.costBrl, r.atlasBrl))}
                  </TableCell>
                  <TableCell
                    className={`text-right ${changed ? "font-semibold" : ""}`}
                  >
                    {next === null ? "—" : brl(next)}
                  </TableCell>
                </TableRow>
              );
            })}
            {rows.length === 0 && (
              <TableRow>
                <TableCell
                  className="text-center text-muted-foreground"
                  colSpan={6}
                >
                  Nada encontrado.
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </div>
      {category.key === "domains" && (
        <p className="text-muted-foreground text-xs">
          O preço de domínio soma uma taxa fixa por ano ao custo com margem. A
          lista vem da tabela de preços já consultada na Namecheap.
        </p>
      )}
    </div>
  );
}
