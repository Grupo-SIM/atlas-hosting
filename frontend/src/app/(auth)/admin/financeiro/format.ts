import {
  ALL_CATEGORIES,
  type MarginRow,
  resolveMargin,
} from "@/lib/pricing/margins";

export const brl = (value: number) =>
  value.toLocaleString("pt-BR", { currency: "BRL", style: "currency" });

export const pct = (value: number | null) =>
  value === null
    ? "—"
    : `${value.toLocaleString("pt-BR", { maximumFractionDigits: 1 })}%`;

/** Margem como texto do campo: vírgula decimal, sem separador de milhar (que o parser leria como decimal). */
export const marginText = (value: number | null | undefined) =>
  value === null || value === undefined
    ? ""
    : value.toLocaleString("pt-BR", {
        maximumFractionDigits: 2,
        useGrouping: false,
      });

/** Duas casas, a precisão em que a margem é salva. */
export const sameMargin = (a: number | null, b: number | null) =>
  a === b || (a !== null && b !== null && Math.abs(a - b) < 0.005);

export type MarginSource = "category" | "default" | "supplier";

/** Margem em vigor numa categoria e de onde ela vem. */
export function marginInForce(
  margins: readonly MarginRow[],
  supplier: string,
  category: string,
  base: number | null
): { source: MarginSource; value: number | null } {
  const configured = resolveMargin(margins, supplier, category);
  if (configured === null) return { source: "default", value: base };
  const own = margins.some(
    m => m.supplier === supplier && m.category === category
  );
  return { source: own ? "category" : "supplier", value: configured };
}

export const supplierMargin = (
  margins: readonly MarginRow[],
  supplier: string
) => resolveMargin(margins, supplier, ALL_CATEGORIES);
