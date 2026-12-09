import { describe, expect, test } from "bun:test";
import { planQuickFit } from "./quick-fit.js";

describe("planQuickFit", () => {
  const base = { gap: 6, more: 60, tail: 30 };

  test("tudo cabe: sem o Mais", () => {
    // 100 + 6 + 100 + 6 + 30 = 242
    expect(planQuickFit({ ...base, room: 242, widths: [100, 100] })).toEqual({
      overflow: false,
      shown: 2,
    });
  });

  test("não cabe: mostra os do começo e guarda o resto no Mais", () => {
    // Livre para os itens: 300 − 60 (Mais) − 36 (Fechar) = 204; 100 + 6 + 80 + 6 (antes do Mais) = 192 cabe;
    // o 3º não.
    expect(
      planQuickFit({ ...base, room: 300, widths: [100, 80, 90, 50] })
    ).toEqual({ overflow: true, shown: 2 });
  });

  test("nem o primeiro cabe: só o Mais e o Fechar", () => {
    expect(planQuickFit({ ...base, room: 120, widths: [200, 50] })).toEqual({
      overflow: true,
      shown: 0,
    });
  });

  test("sem Fechar no fim", () => {
    expect(
      planQuickFit({ gap: 6, more: 60, room: 200, tail: 0, widths: [100, 100] })
    ).toEqual({ overflow: true, shown: 1 });
  });
});
