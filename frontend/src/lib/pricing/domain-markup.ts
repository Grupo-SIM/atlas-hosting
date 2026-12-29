/** Margem padrão (%) dos domínios quando nada foi configurado. */
export const DEFAULT_DOMAIN_MARGIN_PERCENT = 30;
/** Taxa fixa padrão (BRL por ano) somada ao preço dos domínios. */
export const DEFAULT_DOMAIN_FIXED_FEE = 4;

/**
 * Normaliza o markup do env: 0.2 -> 20, 1.2 -> 20, 20 -> 20.
 * Devolve `null` se o valor não for numérico.
 */
export function parseMarkupPercent(raw: string | number): number | null {
  const value = typeof raw === "number" ? raw : Number.parseFloat(raw);
  if (!Number.isFinite(value)) return null;
  if (value > 0 && value < 1) return value * 100;
  if (value >= 1 && value < 5) return (value - 1) * 100;
  return value;
}
