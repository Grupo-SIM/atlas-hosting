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
