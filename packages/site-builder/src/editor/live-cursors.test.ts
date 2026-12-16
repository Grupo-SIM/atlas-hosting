import { describe, expect, test } from "bun:test";
import { activityLabel, beyond, FOLLOW_ZONE } from "./LiveCursors.js";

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

describe("balão do que a outra pessoa está fazendo", () => {
  test("escrevendo, apagando e trocando a imagem", () => {
    expect(
      activityLabel({ b: "x", e: "1", k: "typing", t: " Olá mun" })
    ).toEqual({
      state: "está escrevendo…",
      text: "Olá mun",
    });
    expect(
      activityLabel({ b: "x", del: true, e: "1", k: "typing", t: "Olá" })
    ).toEqual({ state: "está apagando…", text: "Olá" });
    expect(activityLabel({ b: "x", e: "", k: "image" })).toEqual({
      state: "está trocando a imagem",
      text: "",
    });
  });

  test("texto longo mostra o fim, onde está o cursor", () => {
    const t = `${"a".repeat(300)}FIM`;
    const { text } = activityLabel({ b: "x", e: "1", k: "typing", t });
    expect(text.startsWith("…")).toBe(true);
    expect(text.endsWith("FIM")).toBe(true);
    expect(text.length).toBe(141);
  });
});
