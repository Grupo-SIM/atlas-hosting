import { describe, expect, test } from "bun:test";
import {
  exactSize,
  formatGap,
  formatSize,
  gapAbove,
  type SizeStyle,
} from "./measure.js";

const style = (over: Partial<SizeStyle> = {}): SizeStyle => ({
  borderBottomWidth: "0px",
  borderLeftWidth: "0px",
  borderRightWidth: "0px",
  borderTopWidth: "0px",
  boxSizing: "content-box",
  display: "block",
  height: "45px",
  paddingBottom: "0px",
  paddingLeft: "0px",
  paddingRight: "0px",
  paddingTop: "0px",
  width: "316.4px",
  ...over,
});

describe("exactSize (etiqueta L × A da seleção)", () => {
  test("content-box soma padding e borda; não usa a caixa da tela (zoom do canvas, rotação)", () => {
    const s = exactSize(
      style({
        borderLeftWidth: "2px",
        borderRightWidth: "2px",
        borderTopWidth: "1px",
        paddingLeft: "10px",
        paddingRight: "10px",
        paddingTop: "4px",
      }),
      { height: 67, width: 216 },
      1,
      0.63
    );
    expect(s.width).toBeCloseTo(340.4, 5);
    expect(s.height).toBeCloseTo(50, 5);
  });

  test("border-box: o width calculado já é a caixa inteira", () => {
    expect(
      exactSize(
        style({ boxSizing: "border-box", paddingLeft: "10px" }),
        { height: 0, width: 0 },
        1,
        1
      )
    ).toEqual({ height: 45, width: 316.4 });
  });

  test("zoom do próprio item multiplica", () => {
    const s = exactSize(style(), { height: 0, width: 0 }, 2, 1.26);
    expect(s.width).toBeCloseTo(632.8, 5);
    expect(s.height).toBeCloseTo(90, 5);
  });

  test("texto em linha (ou width auto): caixa da tela dividida pela escala", () => {
    expect(
      exactSize(
        style({ display: "inline", height: "auto", width: "auto" }),
        { height: 31.5, width: 126 },
        1,
        0.63
      )
    ).toEqual({ height: 50, width: 200 });
  });
});

describe("formatSize", () => {
  test("inteiro sem casa; decimal com vírgula e uma casa", () => {
    expect(formatSize({ height: 148, width: 440 })).toBe("440 × 148 px");
    expect(formatSize({ height: 147.796875, width: 316.394 })).toBe(
      "316,4 × 147,8 px"
    );
    expect(formatSize({ height: 44.96, width: 120.04 })).toBe("120 × 45 px");
  });
});

describe("gapAbove (linha tracejada até o item de cima)", () => {
  const box = (left: number, top: number, right: number, bottom: number) => ({
    bottom,
    left,
    right,
    top,
  });
  const section = box(0, 0, 1000, 800);

  test("pega o mais baixo dos que ficam acima e cruzam na horizontal", () => {
    const target = box(100, 300, 500, 400);
    const g = gapAbove(
      target,
      [
        box(100, 50, 400, 120),
        box(200, 150, 600, 220), // o mais perto
        box(600, 250, 900, 290), // acima, mas fora da faixa horizontal
        box(100, 310, 300, 330), // começa abaixo do topo
      ],
      section
    );
    expect(g).toEqual({ from: 220, x: 350 });
  });

  test("sem nada acima: a borda de cima da seção", () => {
    expect(gapAbove(box(100, 300, 500, 400), [], section)).toEqual({
      from: 0,
      x: 300,
    });
  });

  test("formatGap arredonda", () => {
    expect(formatGap(143.6)).toBe("144 px");
    expect(formatGap(1200)).toBe("1.200 px");
  });
});
