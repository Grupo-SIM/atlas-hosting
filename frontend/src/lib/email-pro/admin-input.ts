import type { BillingInput } from "./admin";

export interface BillingFormValue {
  kind: "courtesy" | "charged";
  months: number;
  planId: string;
}

/**
 * Cobrança vinda de um formulário (`{ kind: "courtesy" }` ou `{ kind: "charged", planId, months }`). Qualquer coisa
 * fora disso vira cortesia: o valor de cobrança nunca é adivinhado no servidor.
 */
export function parseBillingForm(raw: unknown): BillingInput {
  const value = (raw && typeof raw === "object" ? raw : {}) as Record<
    string,
    unknown
  >;
  if (value.kind !== "charged") return { kind: "courtesy" };
  return {
    kind: "charged",
    months: Number(value.months),
    planId: String(value.planId ?? ""),
  };
}
