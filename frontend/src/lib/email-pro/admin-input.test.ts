import { describe, expect, test } from "bun:test";
import { parseBillingForm } from "./admin-input";

describe("cobrança do formulário", () => {
  test("cortesia por padrão, inclusive com valor estranho", () => {
    expect(parseBillingForm(undefined)).toEqual({ kind: "courtesy" });
    expect(parseBillingForm({ kind: "gratis" })).toEqual({ kind: "courtesy" });
    expect(parseBillingForm(null)).toEqual({ kind: "courtesy" });
  });

  test("cobrada lê plano e prazo", () => {
    expect(
      parseBillingForm({ kind: "charged", months: "12", planId: "essencial" })
    ).toEqual({ kind: "charged", months: 12, planId: "essencial" });
  });

  test("cobrada sem plano válido cai na recusa do serviço, não vira cortesia silenciosa", () => {
    const parsed = parseBillingForm({ kind: "charged", months: "x" });
    expect(parsed.kind).toBe("charged");
    expect(Number.isNaN((parsed as { months: number }).months)).toBe(true);
  });
});
