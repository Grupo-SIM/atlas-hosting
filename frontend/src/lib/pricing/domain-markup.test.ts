import { describe, expect, test } from "bun:test";
import { parseMarkupPercent } from "./domain-markup";

describe("parseMarkupPercent", () => {
  test("normaliza fração, multiplicador e porcentagem", () => {
    expect(parseMarkupPercent("0.2")).toBeCloseTo(20);
    expect(parseMarkupPercent("1.2")).toBeCloseTo(20);
    expect(parseMarkupPercent("20")).toBe(20);
    expect(parseMarkupPercent(0)).toBe(0);
  });
  test("rejeita valor não numérico", () => {
    expect(parseMarkupPercent("abc")).toBeNull();
  });
});
