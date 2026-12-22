import { describe, expect, test } from "bun:test";
import {
  isClearColor,
  type PaintStyle,
  paintsOwnBox,
  showsOwnBox,
  snapSize,
  translateBasis,
} from "./free-move.js";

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

describe("translateBasis (o item segue o ponteiro mesmo dentro de algo girado)", () => {
  const c0 = { x: 500, y: 300 };
  // Arredonda (e tira o -0) para comparar contas com seno e cosseno.
  const r = (o: { x: number; y: number }) => ({
    x: Math.round(o.x * 1e6) / 1e6 + 0,
    y: Math.round(o.y * 1e6) / 1e6 + 0,
  });

  test("sem giro: só divide pelo zoom", () => {
    const z = 0.5;
    const to = translateBasis(
      c0,
      { x: c0.x + 100 * z, y: c0.y },
      { x: c0.x, y: c0.y + 100 * z },
      z
    );
    expect(r(to(60, -20))).toEqual({ x: 120, y: -40 });
  });

  test("pai girado 320° (a seta do card): o translate gira ao contrário e o item anda para onde o mouse foi", () => {
    const z = 0.64;
    const rad = (320 * Math.PI) / 180;
    // Na tela, 1 px de translate no espaço girado anda (cos, sin) em x e (-sin, cos) em y, vezes o zoom.
    const screen = (t: { x: number; y: number }) => ({
      x: z * (Math.cos(rad) * t.x - Math.sin(rad) * t.y),
      y: z * (Math.sin(rad) * t.x + Math.cos(rad) * t.y),
    });
    const at = (t: { x: number; y: number }) => {
      const s = screen(t);
      return { x: c0.x + s.x, y: c0.y + s.y };
    };
    const to = translateBasis(
      at({ x: 0, y: 0 }),
      at({ x: 100, y: 0 }),
      at({ x: 0, y: 100 }),
      z
    );
    expect(r(screen(to(120, 0)))).toEqual({ x: 120, y: 0 });
    expect(r(screen(to(-80, 90)))).toEqual({ x: -80, y: 90 });
  });

  test("escala do SVG (viewBox menor que a caixa): compensa a escala", () => {
    // Desenho de viewBox 24 numa caixa de 40: cada unidade vale 40/24 px.
    const k = 40 / 24;
    const to = translateBasis(
      c0,
      { x: c0.x + 100 * k, y: c0.y },
      { x: c0.x, y: c0.y + 100 * k },
      1
    );
    expect(r(to(40, 20))).toEqual({ x: 24, y: 12 });
  });

  test("medida degenerada (item sem tamanho ou em transição): volta a dividir pelo zoom", () => {
    const to = translateBasis(c0, c0, c0, 0.5);
    expect(to(10, 20)).toEqual({ x: 20, y: 40 });
  });
});

describe("isClearColor", () => {
  test("transparente em todas as escritas", () => {
    for (const c of [
      "transparent",
      "rgba(0, 0, 0, 0)",
      "rgb(0 0 0 / 0)",
      "color(srgb 1 0 0 / 0)",
      "oklch(0.5 0.1 200 / 0%)",
      "",
    ])
      expect(isClearColor(c)).toBe(true);
  });

  test("cor visível, inclusive com azul ou alfa parcial", () => {
    for (const c of [
      "rgb(28, 20, 51)",
      "rgb(28, 20, 0)",
      "rgba(10, 20, 30, 0.5)",
      "rgb(0 0 0 / 0.2)",
      "oklch(0.5 0.1 200)",
    ])
      expect(isClearColor(c)).toBe(false);
  });
});

describe("paintsOwnBox (caixa pintada é forma: arrastar nela move, não seleciona por área)", () => {
  const side = { Color: "rgb(0, 0, 0)", Style: "none", Width: "0px" };
  const style = (over: Partial<PaintStyle> = {}): PaintStyle => {
    const s: Record<string, string> = {
      backgroundColor: "rgba(0, 0, 0, 0)",
      backgroundImage: "none",
    };
    for (const k of ["Top", "Right", "Bottom", "Left"])
      for (const [p, v] of Object.entries(side)) s[`border${k}${p}`] = v;
    return { ...(s as unknown as PaintStyle), ...over };
  };

  test("contêiner transparente e sem borda é espaço vazio", () => {
    expect(paintsOwnBox(style())).toBe(false);
  });

  test("fundo colorido (o card roxo) ou imagem de fundo", () => {
    expect(paintsOwnBox(style({ backgroundColor: "rgb(28, 20, 51)" }))).toBe(
      true
    );
    expect(
      paintsOwnBox(style({ backgroundImage: "linear-gradient(red, blue)" }))
    ).toBe(true);
  });

  test("borda visível conta; borda transparente ou sem estilo, não", () => {
    expect(
      paintsOwnBox(style({ borderLeftStyle: "solid", borderLeftWidth: "1px" }))
    ).toBe(true);
    expect(
      paintsOwnBox(
        style({
          borderTopColor: "rgba(0, 0, 0, 0)",
          borderTopStyle: "solid",
          borderTopWidth: "2px",
        })
      )
    ).toBe(false);
    expect(paintsOwnBox(style({ borderTopWidth: "2px" }))).toBe(false);
  });
  test("showsOwnBox: a área invisível não se vê (leva tudo junto); fundo ou sombra se veem", () => {
    expect(showsOwnBox(style())).toBe(false);
    expect(showsOwnBox({ ...style(), boxShadow: "none" })).toBe(false);
    expect(
      showsOwnBox({
        ...style(),
        boxShadow: "rgba(0, 0, 0, 0.2) 0px 4px 12px 0px",
      })
    ).toBe(true);
    expect(showsOwnBox(style({ backgroundColor: "rgb(28, 20, 51)" }))).toBe(
      true
    );
  });
});
