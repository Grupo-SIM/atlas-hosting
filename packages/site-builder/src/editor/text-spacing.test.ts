import { describe, expect, test } from "bun:test";
import {
  elementStylesCss,
  inheritedCss,
  isStyleEntry,
} from "../model/style.js";
import {
  letterUnits,
  letterValue,
  lineRatio,
  lineValue,
  spacingOf,
} from "./text-spacing.js";

describe("espaçamento do texto (como no Canva)", () => {
  test("letras: milésimos de em ↔ valor gravado", () => {
    expect(letterValue(0)).toBe("0em");
    expect(letterValue(50)).toBe("0.05em");
    expect(letterValue(-120)).toBe("-0.12em");
    expect(letterValue(5000)).toBe("0.8em");
    expect(letterUnits("0.05em")).toBe(50);
    expect(letterUnits("normal")).toBe(0);
    expect(letterUnits(undefined)).toBe(0);
    // O que a tela calcula vem em px: converte pelo tamanho da letra.
    expect(letterUnits("1.6px", 16)).toBe(100);
    expect(letterUnits("-0.8px", 16)).toBe(-50);
  });

  test("linhas: múltiplo do tamanho da letra", () => {
    expect(lineRatio(1.4)).toBe(1.4);
    expect(lineRatio("22.4px", 16)).toBe(1.4);
    expect(lineRatio("normal")).toBe(1.2);
    expect(lineRatio("150%")).toBe(1.5);
    expect(lineRatio(undefined)).toBeUndefined();
    expect(lineValue(1.456)).toBe(1.46);
    expect(lineValue(9)).toBe(2.5);
    expect(lineValue(0.1)).toBe(0.5);
  });

  test("o controle começa no gravado; sem ele, no que a tela mostra", () => {
    const live = { letters: 30, lines: 1.6 };
    expect(spacingOf({}, live)).toEqual(live);
    expect(
      spacingOf({ letterSpacing: "0.1em", lineHeight: 1.2 }, live)
    ).toEqual({ letters: 100, lines: 1.2 });
    expect(spacingOf({}, undefined)).toEqual({ letters: 0, lines: 1.2 });
  });

  test("grava e desenha no item e no texto de dentro de uma caixa", () => {
    expect(isStyleEntry("letterSpacing", "0.05em")).toBe(true);
    expect(isStyleEntry("lineHeight", 1.4)).toBe(true);
    const css = elementStylesCss("b1", {
      "1": { letterSpacing: "0.05em", lineHeight: 1.4 },
    });
    expect(css).toContain(
      '[data-block-id="b1"]>:nth-child(1){letter-spacing:0.05em!important;line-height:1.4!important}'
    );
    expect(
      inheritedCss("#c", { letterSpacing: "-0.02em", lineHeight: 1.1 })
    ).toBe(
      "#c :where(*){letter-spacing:-0.02em!important;line-height:1.1!important}"
    );
  });
});
