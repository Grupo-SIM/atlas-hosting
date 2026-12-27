/**
 * Fornecedores, categorias e regras puras de margem (sem banco, usáveis no cliente). Margem = % sobre o custo:
 * preço = custo × (1 + margem/100).
 */
export const ALL_CATEGORIES = "*";

export type MarginCategory =
  | "domains"
  | "email-pro"
  | "storage-vps"
  | "vds"
  | "vps";

export interface SupplierDef {
  categories: { key: MarginCategory; label: string }[];
  /** Margem de antes da tela (VPS: custo × 2). `null` = vem de configuração própria (env/system_config). */
  defaultMarginPercent: number | null;
  key: string;
  label: string;
  products: string;
}

export const SUPPLIERS: SupplierDef[] = [
  {
    categories: [
      { key: "vps", label: "Cloud VPS (Linux e Windows)" },
      { key: "vds", label: "Cloud VDS" },
      { key: "storage-vps", label: "Storage VPS" },
    ],
    defaultMarginPercent: 100,
    key: "contabo",
    label: "Contabo",
    products: "Servidores VPS, VDS e Storage",
  },
  {
    categories: [{ key: "domains", label: "Domínios" }],
    defaultMarginPercent: null,
    key: "namecheap",
    label: "Namecheap",
    products: "Registro e renovação de domínios",
  },
  {
    categories: [{ key: "email-pro", label: "E-mail profissional" }],
    defaultMarginPercent: null,
    key: "purelymail",
    label: "Purelymail",
    products: "Caixas de e-mail profissional",
  },
];

export const supplierDef = (key: string) => SUPPLIERS.find(s => s.key === key);

export const supplierOfCategory = (category: string) =>
  SUPPLIERS.find(s => s.categories.some(c => c.key === category));

export interface MarginRow {
  category: string;
  marginPercent: number;
  supplier: string;
}

/** Margem que vale para a categoria: a da categoria, senão a do fornecedor, senão `null` (comportamento de antes). */
export function resolveMargin(
  rows: readonly MarginRow[],
  supplier: string,
  category: string
): number | null {
  const own = rows.find(
    r => r.supplier === supplier && r.category === category
  );
  if (own) return own.marginPercent;
  const all = rows.find(
    r => r.supplier === supplier && r.category === ALL_CATEGORIES
  );
  return all ? all.marginPercent : null;
}

export const MAX_MARGIN_PERCENT = 1000;

/** Valida o que veio do formulário (aceita vírgula decimal). `null` = valor inválido. */
export function parseMarginInput(raw: unknown): number | null {
  const value = Number.parseFloat(String(raw ?? "").replace(",", "."));
  if (!Number.isFinite(value) || value < 0 || value > MAX_MARGIN_PERCENT)
    return null;
  return Math.round(value * 100) / 100;
}

/** Preço de venda para um custo e uma margem. */
export const priceWithMargin = (cost: number, marginPercent: number) =>
  cost * (1 + marginPercent / 100);

/**
 * Preço que um produto terá ao trocar a margem em vigor (`current`) por `next`. Parte do preço cobrado hoje, como a
 * cobrança de VPS faz (preço do catálogo × fator); sem preço hoje, parte do custo. A taxa fixa não leva margem.
 */
export function repriceWithMargin(
  row: { atlasBrl: number | null; costBrl: number; fixedBrl: number },
  current: number | null,
  next: number
): number {
  if (row.atlasBrl === null || current === null)
    return priceWithMargin(row.costBrl, next) + row.fixedBrl;
  return (
    ((row.atlasBrl - row.fixedBrl) * (1 + next / 100)) / (1 + current / 100) +
    row.fixedBrl
  );
}

/** Margem efetiva (%) de um preço sobre o custo; `null` sem custo. */
export const effectiveMargin = (cost: number, price: number) =>
  cost > 0 ? (price / cost - 1) * 100 : null;

/**
 * Fator sobre os preços de VPS do catálogo, que já vêm com a margem de antes (custo × 2): 100% → 1, 150% → 1,25.
 * Preço configurado = preço do catálogo × fator.
 */
export const VPS_BASELINE_MARGIN_PERCENT = 100;
export const vpsScaleFor = (marginPercent: number | null): number =>
  marginPercent === null
    ? 1
    : (1 + marginPercent / 100) / (1 + VPS_BASELINE_MARGIN_PERCENT / 100);
