import { describe, expect, test } from "bun:test";
import {
  categoryLabel,
  customCategories,
  elementsIn,
  resolveCategory,
} from "./element-groups.js";
import type { SavedElement } from "./types.js";

const el = (key: string, category?: string): SavedElement => ({
  at: "",
  block: { id: key, props: {}, type: "kitHeroSplit" },
  category,
  key,
  name: key,
});

describe("categorias dos elementos salvos", () => {
  test("o que a pessoa escolhe ou digita vira a categoria certa", () => {
    expect(resolveCategory(undefined)).toBeUndefined();
    expect(resolveCategory("  ")).toBeUndefined();
    expect(resolveCategory("Meus elementos")).toBeUndefined();
    expect(resolveCategory("kitHero")).toBe("kitHero");
    // digitar o nome de uma pronta (sem acento, minúscula) cai nela
    expect(resolveCategory("conversao e precos")).toBe("kitConversion");
    expect(resolveCategory("cabecalho")).toBe("kitHeader");
    // uma já criada pela pessoa é reaproveitada
    expect(
      resolveCategory("banners  de CAMPANHA", ["Banners de campanha"])
    ).toBe("Banners de campanha");
    expect(resolveCategory("Banners novos\n")).toBe("Banners novos");
    expect(resolveCategory("x".repeat(80))?.length).toBe(40);
  });

  test("nomes e listas por categoria", () => {
    expect(categoryLabel(undefined)).toBe("Meus elementos");
    expect(categoryLabel("kitSocial")).toBe("Prova social");
    expect(categoryLabel("Banners")).toBe("Banners");
    const list = [
      el("a"),
      el("b", "kitHero"),
      el("c", "Banners"),
      el("d", "banners"),
      el("e", "Arquivo"),
    ];
    expect(customCategories(list)).toEqual(["Arquivo", "Banners"]);
    expect(elementsIn(list, undefined).map(e => e.key)).toEqual(["a"]);
    expect(elementsIn(list, "kitHero").map(e => e.key)).toEqual(["b"]);
    expect(elementsIn(list, "Banners").map(e => e.key)).toEqual(["c", "d"]);
  });
});
