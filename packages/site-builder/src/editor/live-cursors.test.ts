import { describe, expect, test } from "bun:test";
import { beyond, FOLLOW_ZONE } from "./LiveCursors.js";

describe("Seguir: folga em volta do centro", () => {
  test("dentro da folga a tela não anda", () => {
    expect(beyond(0, 100)).toBe(0);
    expect(beyond(99, 100)).toBe(0);
    expect(beyond(-100, 100)).toBe(0);
  });

  test("passou da folga, anda só o que passou (para os dois lados)", () => {
    expect(beyond(130, 100)).toBe(30);
    expect(beyond(-130, 100)).toBe(-30);
  });

  test("sem folga (Ir até), leva o ponto ao centro", () => {
    expect(beyond(42, 0)).toBe(42);
    expect(beyond(-42, 0)).toBe(-42);
  });

  test("a folga deixa o cursor andar no miolo da tela", () => {
    expect(FOLLOW_ZONE).toBeGreaterThan(0);
    expect(FOLLOW_ZONE).toBeLessThan(0.5);
  });
});
