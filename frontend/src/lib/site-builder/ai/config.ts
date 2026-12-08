import type { AiPlansConfig, AiTopup } from "./pricing";

/**
 * Valores comerciais do Atlas Créditos (preços, pacotes, créditos grátis, validade e custo por mensagem).
 * Vêm todos do ambiente (Komodo), sem padrão no código: variável ausente ou inválida derruba a configuração
 * com uma mensagem que diz qual variável corrigir.
 */
export interface AtlasCreditsConfig {
  cost: {
    /** Custo mínimo de uma mensagem, também a base das fórmulas. */
    min: number;
    /** Teto do custo final de uma mensagem. */
    max: number;
    inputTokensPerCredit: number;
    outputTokensPerCredit: number;
    perToolCall: number;
    /** Teto da estimativa feita antes de chamar o provedor. */
    estimateMax: number;
    estimateCharsPerCredit: number;
    /** Acréscimo na estimativa quando o pedido fala em login, pagamento, API etc. */
    estimateIntegration: number;
  };
  freeDaily: number;
  /** Teto de tokens (entrada + saída) por dia, somando todos os usuários do plano Free. */
  freeGlobalDailyTokens: number;
  freeMonthlyMax: number;
  /** Quantos dias antes do vencimento a fatura de renovação é criada e o cliente avisado. */
  renewalLeadDays: number;
  planValidityMonths: number;
  plans: AiPlansConfig;
  topupValidityMonths: number;
  topups: AiTopup[];
}

const positive = (value: unknown) =>
  typeof value === "number" && Number.isFinite(value) && value > 0;

function number(name: string, integer = false): number {
  const raw = process.env[name]?.trim();
  const value = Number(raw);
  if (!raw || !positive(value) || (integer && !Number.isInteger(value)))
    throw new Error(
      `${name} deve ser um número ${integer ? "inteiro " : ""}positivo.`
    );
  return value;
}

/**
 * Números `<n>` das variáveis `<prefix>_<n>_<CAMPO>` presentes no ambiente, em ordem. `<n>` só ordena (não
 * precisa ser sequencial); cada item precisa de todos os campos, e o de menor número vem primeiro.
 */
function indexes(prefix: string, fields: string[]) {
  const pattern = new RegExp(`^${prefix}_(\\d+)_(${fields.join("|")})$`);
  const found = new Set<number>();
  for (const key of Object.keys(process.env)) {
    const match = pattern.exec(key);
    if (match) found.add(Number(match[1]));
  }
  if (!found.size)
    throw new Error(
      `Configure pelo menos ${fields.map(field => `${prefix}_1_${field}`).join(", ")}.`
    );
  return [...found].sort((a, b) => a - b);
}

function uniqueCredits<T extends { credits: number }>(
  prefix: string,
  rows: T[]
) {
  if (new Set(rows.map(row => row.credits)).size !== rows.length)
    throw new Error(`${prefix}_*_CREDITS: dois itens com a mesma quantidade.`);
  return rows;
}

/** Faixas de um plano: `ATLAS_CREDITS_PRO_<n>_CREDITS`, `_MONTHLY` e `_ANNUAL` (total cobrado no ano). */
function tiers(plan: "PRO" | "BUSINESS") {
  const prefix = `ATLAS_CREDITS_${plan}`;
  return uniqueCredits(
    prefix,
    indexes(prefix, ["CREDITS", "MONTHLY", "ANNUAL"]).map(index => ({
      annual: number(`${prefix}_${index}_ANNUAL`),
      credits: number(`${prefix}_${index}_CREDITS`, true),
      monthly: number(`${prefix}_${index}_MONTHLY`),
    }))
  );
}

/** Pacotes de créditos extras: `ATLAS_CREDITS_TOPUP_<n>_CREDITS` e `_PRICE` (BRL). */
function topups() {
  const prefix = "ATLAS_CREDITS_TOPUP";
  return uniqueCredits(
    prefix,
    indexes(prefix, ["CREDITS", "PRICE"]).map(index => ({
      credits: number(`${prefix}_${index}_CREDITS`, true),
      price: number(`${prefix}_${index}_PRICE`),
    }))
  );
}

export function atlasCreditsConfig(): AtlasCreditsConfig {
  return {
    cost: {
      estimateCharsPerCredit: number(
        "ATLAS_CREDITS_COST_ESTIMATE_CHARS_PER_CREDIT"
      ),
      estimateIntegration: number("ATLAS_CREDITS_COST_ESTIMATE_INTEGRATION"),
      estimateMax: number("ATLAS_CREDITS_COST_ESTIMATE_MAX"),
      inputTokensPerCredit: number(
        "ATLAS_CREDITS_COST_INPUT_TOKENS_PER_CREDIT"
      ),
      max: number("ATLAS_CREDITS_COST_MAX"),
      min: number("ATLAS_CREDITS_COST_MIN"),
      outputTokensPerCredit: number(
        "ATLAS_CREDITS_COST_OUTPUT_TOKENS_PER_CREDIT"
      ),
      perToolCall: number("ATLAS_CREDITS_COST_PER_TOOL_CALL"),
    },
    freeDaily: number("ATLAS_CREDITS_FREE_DAILY"),
    freeGlobalDailyTokens: number(
      "ATLAS_CREDITS_FREE_GLOBAL_DAILY_TOKENS",
      true
    ),
    freeMonthlyMax: number("ATLAS_CREDITS_FREE_MONTHLY_MAX"),
    plans: { business: tiers("BUSINESS"), pro: tiers("PRO") },
    planValidityMonths: number("ATLAS_CREDITS_PLAN_VALIDITY_MONTHS", true),
    renewalLeadDays: number("ATLAS_CREDITS_RENEWAL_LEAD_DAYS", true),
    topups: topups(),
    topupValidityMonths: number("ATLAS_CREDITS_TOPUP_VALIDITY_MONTHS", true),
  };
}

/** Para páginas: configuração ausente vira "indisponível" em vez de erro genérico do Next. */
export function atlasCreditsConfigOrNull(): AtlasCreditsConfig | null {
  try {
    return atlasCreditsConfig();
  } catch (error) {
    console.error("[ATLAS-CREDITS] configuração inválida:", error);
    return null;
  }
}
