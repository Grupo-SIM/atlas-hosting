import { describe, expect, test } from "bun:test";
import { snapSize } from "./free-move.js";

describe("snapSize (encaixe ao redimensionar)", () => {
  test("borda direita encosta na guia próxima", () => {
    // Esquerda fixa em 100, zoom 1: a direita fica em 100 + tamanho.
    const out = snapSize(296, [{ base: 100, slope: 1 }], [400, 800]);
    expect(out).toEqual({ guide: 400, size: 300 });
  });

  test("longe de qualquer guia, o tamanho não muda", () => {
    expect(snapSize(250, [{ base: 100, slope: 1 }], [400])).toEqual({
      size: 250,
    });
  });

  test("centralizado: qualquer uma das duas bordas pode encaixar, com zoom", () => {
    // Centro em 500, zoom 0,5: cada borda anda 0,25 por px de tamanho.
    const edges = [
      { base: 500, slope: 0.25 },
      { base: 500, slope: -0.25 },
    ];
    // Esquerda em 500 - 0,25*790 = 302,5; a guia em 300 puxa para 800.
    expect(snapSize(790, edges, [300])).toEqual({ guide: 300, size: 800 });
  });

  test("escolhe a guia mais perto", () => {
    expect(snapSize(100, [{ base: 0, slope: 1 }], [96, 103])).toEqual({
      guide: 103,
      size: 103,
    });
  });
});
