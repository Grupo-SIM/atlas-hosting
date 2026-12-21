import { describe, expect, test } from "bun:test";
import {
  clampWidth,
  readScreenSizes,
  SCREEN_PRESETS,
  SCREEN_RANGE,
  screenLabel,
  screenWidth,
} from "./screen-sizes.js";

describe("tamanhos de tela do canvas", () => {
  test("sem escolha, o Padrão de sempre", () => {
    expect(screenWidth("desktop", {}, 1600)).toBe(1600);
    expect(screenWidth("tablet", {}, 1600)).toBe(820);
    expect(screenWidth("mobile", {}, 1600)).toBe(390);
    expect(screenLabel("mobile", {})).toBe("Padrão");
  });

  test("modelo ou personalizado, sempre dentro da faixa do aparelho", () => {
    expect(screenWidth("mobile", { mobile: 430 }, 1600)).toBe(430);
    expect(screenLabel("mobile", { mobile: 430 })).toBe(
      "iPhone Pro Max / Plus"
    );
    expect(screenLabel("tablet", { tablet: 900 })).toBe("Personalizado");
    expect(clampWidth("mobile", 900)).toBe(767);
    expect(clampWidth("tablet", 500)).toBe(768);
    expect(clampWidth("desktop", 800)).toBe(1025);
    expect(clampWidth("desktop", 1440.4)).toBe(1440);
  });

  test("os modelos de cada aparelho cabem na faixa dele e não repetem largura", () => {
    for (const [device, list] of Object.entries(SCREEN_PRESETS)) {
      const { max, min } = SCREEN_RANGE[device as keyof typeof SCREEN_RANGE];
      const widths = list.map(p => p.width);
      expect(new Set(widths).size).toBe(widths.length);
      for (const w of widths) {
        expect(w).toBeGreaterThanOrEqual(min);
        expect(w).toBeLessThanOrEqual(max);
      }
    }
  });

  test("o guardado no navegador é conferido", () => {
    expect(readScreenSizes(null)).toEqual({});
    expect(readScreenSizes("{quebrado")).toEqual({});
    expect(
      readScreenSizes(
        JSON.stringify({ desktop: 1920, mobile: 9999, outro: 1, tablet: "x" })
      )
    ).toEqual({ desktop: 1920, mobile: 767 });
  });
});
