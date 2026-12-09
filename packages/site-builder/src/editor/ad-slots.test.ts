import { describe, expect, test } from "bun:test";
import { slotNumbers } from "./ad-slots.js";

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
