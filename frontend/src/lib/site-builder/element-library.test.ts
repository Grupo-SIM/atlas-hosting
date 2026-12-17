import { describe, expect, test } from "bun:test";
import {
  cleanElementCategory,
  cleanElementName,
  elementKey,
  elementsPrefix,
  globalElementKey,
  isGlobalElementKey,
  ownsElementKey,
} from "./element-library";

const A = "0a1b2c3d-1111-4222-8333-444455556666";
const B = "9f8e7d6c-1111-4222-8333-444455556666";

describe("Meus elementos (armazenamento)", () => {
  test("cada conta tem a própria pasta", () => {
    expect(elementsPrefix(A)).toBe(`site-builder/elements/${A}/`);
    expect(() => elementsPrefix("../x")).toThrow();
  });

  test("a chave é da conta certa e de um JSON de elemento", () => {
    const key = elementKey(A, "Cartão de preços!", 1764000000000, "ab-cd");
    expect(key).toBe(
      `site-builder/elements/${A}/1764000000000-abcd-cartao-de-precos.json`
    );
    expect(ownsElementKey(A, key)).toBe(true);
    expect(ownsElementKey(B, key)).toBe(false);
    expect(ownsElementKey(A, `site-builder/elements/${A}/../${B}/x.json`)).toBe(
      false
    );
    expect(
      ownsElementKey(A, `site-builder/library/${A}/1764000000000-ab-x.json`)
    ).toBe(false);
  });

  test("elementos padrão: pasta de todos, fora das contas", () => {
    const key = globalElementKey("Hero padrão", 1764000000000, "ab-cd");
    expect(key).toBe(
      "site-builder/elements-global/1764000000000-abcd-hero-padrao.json"
    );
    expect(isGlobalElementKey(key)).toBe(true);
    expect(ownsElementKey(A, key)).toBe(false);
    expect(isGlobalElementKey(elementKey(A, "x", 1764000000000, "ab"))).toBe(
      false
    );
    expect(
      isGlobalElementKey("site-builder/elements-global/../elements/x.json")
    ).toBe(false);
  });

  test("nome limpo", () => {
    expect(cleanElementName("  Meu\n  bloco  ")).toBe("Meu bloco");
    expect(cleanElementName("a".repeat(100))).toHaveLength(80);
    expect(cleanElementName(undefined)).toBe("");
  });

  test("categoria: limpa, até 40 letras; vazia = Meus elementos", () => {
    expect(cleanElementCategory("kitHero")).toBe("kitHero");
    expect(cleanElementCategory("  Banners\u0000 de\n campanha ")).toBe(
      "Banners de campanha"
    );
    expect(cleanElementCategory("b".repeat(60))).toHaveLength(40);
    expect(cleanElementCategory("   ")).toBeUndefined();
    expect(cleanElementCategory(3)).toBeUndefined();
    expect(cleanElementCategory(undefined)).toBeUndefined();
  });
});
