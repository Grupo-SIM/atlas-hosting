import type { MarginCategory, MarginRow } from "./margins";

/** Uma linha do comparativo: o que o produto custa ao Atlas e o que o Atlas cobra hoje, em BRL. */
export interface ComparisonRow {
  /** Preço atual ao cliente, em BRL, já com a margem em vigor. `null` = não vendido hoje. */
  atlasBrl: number | null;
  /** Custo no fornecedor, em BRL. */
  costBrl: number;
  /** Custo na moeda do fornecedor (ex.: `€ 4,40`). */
  costLabel: string;
  /** Soma fixa em BRL sobre o preço com margem (taxa fixa de domínio). */
  fixedBrl: number;
  id: string;
  name: string;
}

export interface CategoryComparison {
  /** Margem (%) em vigor quando nada foi configurado na tela (VPS 100%, domínios e e-mail: env/sistema). */
  baseMarginPercent: number | null;
  key: MarginCategory;
  label: string;
  /** Período a que os preços se referem. */
  period: string;
  rows: ComparisonRow[];
  supplier: string;
}

export interface FinanceData {
  categories: CategoryComparison[];
  eurToBrl: number;
  margins: MarginRow[];
  usdToBrl: number;
}
