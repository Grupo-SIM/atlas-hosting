/**
 * Custos da Contabo lidos do site dela (ver `lib/server/pricing/contabo-live.ts`), em euro por mês e por prazo.
 * Os catálogos (`vps-catalog`, `vds-catalog`, `storage-vps-catalog`) consultam este overlay antes de usar os valores
 * fixos do código, que ficam só como reserva quando o site da Contabo não responde. Sem dependências de servidor:
 * vale no servidor (preenchido por `ensureLiveCosts`) e no navegador (preenchido com `costs` de `/api/currency/euro`).
 */
export type LiveCategory = "storage-vps" | "vds" | "vps";

export interface TermCosts {
  /** Preço mensal no contrato de 1 mês. */
  m1: number;
  /** Preço mensal no contrato de 12 meses. */
  m12: number;
  /** Preço mensal no contrato de 24 meses. */
  m24: number;
  /** Taxa de instalação do contrato de 1 mês (€), se houver. */
  setup: number;
}

export type LiveContaboCosts = Record<LiveCategory, Record<string, TermCosts>>;

let overlay: LiveContaboCosts | null = null;

export function applyLiveCosts(costs: LiveContaboCosts | null | undefined) {
  overlay = costs ?? null;
}

export function currentLiveCosts(): LiveContaboCosts | null {
  return overlay;
}

/**
 * Taxa de instalação do contrato de 1 mês, em euro, já no preço do Atlas (custo × 2, como o resto do catálogo; a
 * margem entra depois, pelo fator). Outros prazos não têm taxa.
 */
export function liveSetupEuro(
  category: LiveCategory,
  planId: string,
  months: number
): number {
  if (months !== 1) return 0;
  const setup = overlay?.[category]?.[planId]?.setup ?? 0;
  return Math.round(setup * 2 * 100) / 100;
}

export function liveTermCosts(
  category: LiveCategory,
  planId: string
): TermCosts | undefined {
  return overlay?.[category]?.[planId];
}
