import { expect, test } from "bun:test";
import {
  type AiPlan,
  type AiPlansConfig,
  aiQuote,
  billableInputTokens,
  creditsLabel,
} from "./pricing";

const plans: AiPlansConfig = {
  business: [{ annual: 2590, credits: 100, monthly: 259 }],
  pro: [{ annual: 259, credits: 20, monthly: 25 }],
};

test("usa o mensal e o total anual da tabela", () => {
  expect(aiQuote(plans, "pro", 20, "monthly")?.amount).toBe(25);
  expect(aiQuote(plans, "pro", 20, "annual")?.amount).toBe(259);
  expect(
    aiQuote(plans, "pro", 20, "annual")?.monthlyEquivalent.toFixed(2)
  ).toBe("21.58");
  expect(aiQuote(plans, "business", 100, "annual")?.amount).toBe(2590);
});

test("não aceita faixas, ciclos e planos manipulados pelo cliente", () => {
  expect(aiQuote(plans, "pro", 21, "monthly")).toBeNull();
  expect(aiQuote(plans, "business", -100, "annual")).toBeNull();
  expect(aiQuote(plans, "toString" as AiPlan, 20, "monthly")).toBeNull();
  expect(aiQuote(plans, "pro", 20, "weekly" as "monthly")).toBeNull();
});

test("tokens lidos do cache contam 10% nos créditos", () => {
  expect(billableInputTokens(10_000)).toBe(10_000);
  expect(billableInputTokens(10_000, 8000)).toBe(2800);
  // Cache nunca passa da entrada total nem fica negativo.
  expect(billableInputTokens(1000, 5000)).toBe(100);
  expect(billableInputTokens(1000, -5)).toBe(1000);
});

test("saldo de créditos não parece preço: decimais só quando é quebrado", () => {
  expect(creditsLabel(5)).toBe("5 créditos");
  expect(creditsLabel(3.75)).toBe("3,75 créditos");
  expect(creditsLabel(3.5)).toBe("3,50 créditos");
  expect(creditsLabel(1)).toBe("1 crédito");
  expect(creditsLabel(0)).toBe("0 créditos");
});
