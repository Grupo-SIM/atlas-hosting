import { describe, expect, test } from "bun:test";
import {
  colorAt,
  DEFAULT_GRADIENT,
  GRADIENT_PRESETS,
  type Gradient,
  gradientCss,
  parseGradient,
  reverseGradient,
  stopColor,
} from "./gradient.js";

const two = (a: string, b: string, angle = 90): Gradient => ({
  ...DEFAULT_GRADIENT,
  angle,
  stops: [
    { alpha: 1, color: a, pos: 0 },
    { alpha: 1, color: b, pos: 100 },
  ],
});

describe("degradê do seletor de cor", () => {
  test("monta e lê de volta (linear)", () => {
    const g = two("#112233", "#ffffff");
    expect(gradientCss(g)).toBe(
      "linear-gradient(90deg, #112233 0%, #ffffff 100%)"
    );
    expect(parseGradient(gradientCss(g))).toEqual(g);
  });

  test("várias cores, transparência e radial", () => {
    const g: Gradient = {
      ...DEFAULT_GRADIENT,
      shape: "ellipse",
      stops: [
        { alpha: 1, color: "#ff0000", pos: 0 },
        { alpha: 0.5, color: "#00ff00", pos: 40 },
        { alpha: 0, color: "#0000ff", pos: 100 },
      ],
      type: "radial",
      x: 20,
      y: 80,
    };
    expect(gradientCss(g)).toBe(
      "radial-gradient(ellipse at 20% 80%, #ff0000 0%, #00ff0080 40%, #0000ff00 100%)"
    );
    const back = parseGradient(gradientCss(g));
    expect(back?.type).toBe("radial");
    expect(back?.shape).toBe("ellipse");
    expect([back?.x, back?.y]).toEqual([20, 80]);
    expect(back?.stops.map(s => [s.color, s.alpha, s.pos])).toEqual([
      ["#ff0000", 1, 0],
      ["#00ff00", 0.5, 40],
      ["#0000ff", 0, 100],
    ]);
  });

  test("paradas fora de ordem saem ordenadas no CSS", () => {
    const g: Gradient = {
      ...two("#000000", "#ffffff"),
      stops: [
        { alpha: 1, color: "#ffffff", pos: 100 },
        { alpha: 1, color: "#000000", pos: 0 },
      ],
    };
    expect(gradientCss(g)).toBe(
      "linear-gradient(90deg, #000000 0%, #ffffff 100%)"
    );
  });

  test("lê o que se cola: espaços, #abc, rgb/rgba, `to right`, sem % e ângulo fora de 0–359", () => {
    expect(
      parseGradient("linear-gradient( 450deg ,#ABC 0%, #000000 100% )")
    ).toEqual(two("#aabbcc", "#000000"));
    const g = parseGradient(
      "linear-gradient(to bottom right, rgba(255, 0, 0, .5), rgb(0 0 255), transparent)"
    );
    expect(g?.angle).toBe(135);
    expect(g?.stops.map(s => [s.color, s.alpha, s.pos])).toEqual([
      ["#ff0000", 0.5, 0],
      ["#0000ff", 1, 50],
      ["#ffffff", 0, 100],
    ]);
    expect(parseGradient("radial-gradient(#fff, #000)")?.type).toBe("radial");
  });

  test("o que não é degradê editável: null", () => {
    expect(parseGradient("#ff0000")).toBeNull();
    expect(parseGradient("linear-gradient(90deg, #fff)")).toBeNull();
    expect(parseGradient("linear-gradient(90deg, var(--x), #fff)")).toBeNull();
    expect(parseGradient("url(a.png)")).toBeNull();
  });

  test("cor de uma parada: hex puro ou com transparência", () => {
    expect(stopColor({ alpha: 1, color: "#123456", pos: 0 })).toBe("#123456");
    expect(stopColor({ alpha: 0, color: "#123456", pos: 0 })).toBe("#12345600");
  });

  test("cor no meio do degradê (para a parada nova) e inverter", () => {
    const g = two("#000000", "#ffffff");
    expect(colorAt(g, 50)).toEqual({ alpha: 1, color: "#808080", pos: 50 });
    expect(colorAt(g, 0).color).toBe("#000000");
    expect(gradientCss(reverseGradient(g))).toBe(
      "linear-gradient(90deg, #ffffff 0%, #000000 100%)"
    );
  });

  test("os prontos são degradês válidos que o seletor lê de volta", () => {
    for (const p of GRADIENT_PRESETS)
      expect(parseGradient(gradientCss(p.value))).toEqual(p.value);
  });
});
