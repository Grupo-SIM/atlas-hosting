import { describe, expect, test } from "bun:test";
import { gradientCss, parseGradient } from "./gradient.js";

describe("degradê do seletor de cor", () => {
  test("monta e lê de volta", () => {
    const g = { angle: 90, from: "#112233", to: "#ffffff" };
    expect(gradientCss(g)).toBe("linear-gradient(90deg, #112233, #ffffff)");
    expect(parseGradient(gradientCss(g))).toEqual(g);
  });

  test("aceita espaços, % nas pontas e ângulo fora de 0–359", () => {
    expect(
      parseGradient("linear-gradient( 450deg ,#ABC 0%, #000000 100% )")
    ).toEqual({ angle: 90, from: "#aabbcc", to: "#000000" });
  });

  test("cor lisa, radial ou três cores: não é um degradê editável", () => {
    expect(parseGradient("#ff0000")).toBeNull();
    expect(parseGradient("radial-gradient(#fff, #000)")).toBeNull();
    expect(
      parseGradient("linear-gradient(90deg, #fff, #000, #f00)")
    ).toBeNull();
  });
});
