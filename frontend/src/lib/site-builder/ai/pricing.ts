export type AiPlan = "pro" | "business";
export type AiBillingCycle = "monthly" | "annual";

/** Faixa de um plano: créditos por mês, preço mensal e total cobrado no anual (BRL). */
export interface AiPlanTier {
  annual: number;
  credits: number;
  monthly: number;
}

export type AiPlansConfig = Record<AiPlan, AiPlanTier[]>;

export interface AiTopup {
  credits: number;
  price: number;
}

/** "5 créditos", "3,75 créditos", "1 crédito": decimais só em saldo quebrado, para não parecer preço em reais. */
export function creditsLabel(value: number) {
  const rounded = Math.round(value * 100) / 100;
  const text = rounded.toLocaleString("pt-BR", {
    maximumFractionDigits: 2,
    minimumFractionDigits: Number.isInteger(rounded) ? 0 : 2,
  });
  return `${text} ${rounded === 1 ? "crédito" : "créditos"}`;
}

/** Prefixo das faturas do Atlas Créditos (assinatura e pacotes extras). */
export const ATLAS_CREDITS_PREFIX = "ATLAS-CREDITS-";

/** Preço de uma faixa, validado contra a tabela do ambiente (o cliente só escolhe). */
export function aiQuote(
  plans: AiPlansConfig,
  plan: AiPlan,
  credits: number,
  cycle: AiBillingCycle
) {
  if (plan !== "pro" && plan !== "business") return null;
  if (cycle !== "monthly" && cycle !== "annual") return null;
  const tier = plans[plan].find(row => row.credits === credits);
  if (!tier) return null;
  const amount = cycle === "annual" ? tier.annual : tier.monthly;
  return {
    amount,
    credits,
    cycle,
    monthlyEquivalent: amount / (cycle === "annual" ? 12 : 1),
    plan,
  };
}

/**
 * Peso, nos créditos, dos tokens de entrada lidos do cache do Claude: a API cobra a leitura do cache a ~10% do preço
 * da entrada normal, e o usuário paga na mesma proporção.
 */
export const CACHED_INPUT_WEIGHT = 0.1;

/** Entrada que conta para os créditos: a parte lida do cache entra com `CACHED_INPUT_WEIGHT`. */
export function billableInputTokens(
  inputTokens: number,
  cachedInputTokens = 0
) {
  const cached = Math.min(Math.max(0, cachedInputTokens), inputTokens);
  return inputTokens - cached + cached * CACHED_INPUT_WEIGHT;
}
