import { describe, expect, test } from "bun:test";
import {
  ALL_CATEGORIES,
  effectiveMargin,
  parseMarginInput,
  priceWithMargin,
  resolveMargin,
  vpsScaleFor,
} from "./margins";

const rows = [
  { category: ALL_CATEGORIES, marginPercent: 50, supplier: "contabo" },
  { category: "vds", marginPercent: 80, supplier: "contabo" },
];

describe("resolveMargin", () => {
  test("a categoria vence o fornecedor", () => {
    expect(resolveMargin(rows, "contabo", "vds")).toBe(80);
  });
  test("sem linha da categoria vale a do fornecedor", () => {
    expect(resolveMargin(rows, "contabo", "vps")).toBe(50);
  });
  test("sem nada configurado devolve null (comportamento de antes)", () => {
    expect(resolveMargin(rows, "namecheap", "domains")).toBeNull();
    expect(resolveMargin([], "contabo", "vps")).toBeNull();
  });
});

describe("vpsScaleFor", () => {
  test("sem margem ou 100% não altera o preço do catálogo (custo × 2)", () => {
    expect(vpsScaleFor(null)).toBe(1);
    expect(vpsScaleFor(100)).toBe(1);
  });
  test("150% sobre o custo = 25% acima do preço do catálogo", () => {
    expect(vpsScaleFor(150)).toBe(1.25);
    expect(vpsScaleFor(0)).toBe(0.5);
  });
});

describe("parseMarginInput", () => {
  test("aceita vírgula decimal e arredonda a 2 casas", () => {
    expect(parseMarginInput("12,345")).toBe(12.35);
    expect(parseMarginInput(" 30 ")).toBe(30);
  });
  test("recusa negativo, vazio, texto e acima do limite", () => {
    expect(parseMarginInput("-1")).toBeNull();
    expect(parseMarginInput("")).toBeNull();
    expect(parseMarginInput("abc")).toBeNull();
    expect(parseMarginInput("1001")).toBeNull();
  });
});

describe("preço e margem efetiva", () => {
  test("são inversos", () => {
    expect(priceWithMargin(10, 30)).toBe(13);
    expect(effectiveMargin(10, 13)).toBeCloseTo(30);
    expect(effectiveMargin(0, 5)).toBeNull();
  });
});
