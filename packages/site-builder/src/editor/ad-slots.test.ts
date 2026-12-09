import { describe, expect, test } from "bun:test";
import type { Site } from "../model/index.js";
import { formatShape, formatSpec, slotNumbers } from "./ad-slots.js";

describe("slotNumbers", () => {
  test("numera por formato, na ordem da página", () => {
    expect(
      slotNumbers([
        { format: "faixa" },
        { format: "lateral" },
        { format: "faixa" },
        { format: "lateral" },
        { format: "quadrado" },
      ])
    ).toEqual([1, 1, 2, 2, 1]);
  });

  test("os que aparecem vêm primeiro, sem buraco; os escondidos continuam a conta", () => {
    // Vídeos curtos com três quadrados livres e só o do meio aparecendo, e a coluna com dois de doze cabendo.
    expect(
      slotNumbers([
        { format: "quadrado", hidden: true },
        { format: "quadrado" },
        { format: "quadrado", hidden: true },
        { format: "lateral" },
        { format: "lateral" },
        { format: "lateral", hidden: true },
        { format: "lateral", hidden: true },
      ])
    ).toEqual([2, 1, 3, 1, 2, 3, 4]);
  });
});

describe("Lateral é o retângulo grande", () => {
  test("a Lateral pede o retângulo e o Quadrado, o quadrado; os outros formatos não trocam a forma", () => {
    expect(formatShape("lateral")).toBe("retangulo");
    expect(formatShape("quadrado")).toBe("quadrado");
    expect(formatShape("faixa")).toBeUndefined();
    expect(formatShape(null)).toBeUndefined();
  });

  test("o tamanho da Lateral é 300 × 600 com qualquer forma da coluna", () => {
    for (const adsSide of ["1", "2", "3"]) {
      const site = { theme: { adsSide } } as unknown as Site;
      expect(formatSpec(site, "lateral")).toMatchObject({ h: 600, w: 300 });
      expect(formatSpec(site, "quadrado")).toMatchObject({ h: 250, w: 300 });
    }
  });
});
