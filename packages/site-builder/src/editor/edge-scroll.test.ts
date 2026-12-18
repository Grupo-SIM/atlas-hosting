import { describe, expect, test } from "bun:test";
import {
  EDGE,
  EDGE_MAX_SPEED,
  edgeSpeed,
  scrolledGuides,
} from "./edge-scroll.js";

describe("rolagem automática ao arrastar", () => {
  test("longe das bordas não rola", () => {
    expect(edgeSpeed(400, 100, 900)).toBe(0);
    expect(edgeSpeed(100 + EDGE, 100, 900)).toBe(0);
    expect(edgeSpeed(900 - EDGE, 100, 900)).toBe(0);
  });

  test("perto de cima sobe, perto de baixo desce, mais rápido quanto mais perto", () => {
    const leve = edgeSpeed(100 + EDGE - 4, 100, 900);
    const forte = edgeSpeed(104, 100, 900);
    expect(leve).toBeLessThan(0);
    expect(forte).toBeLessThan(leve);
    expect(edgeSpeed(900 - EDGE + 4, 100, 900)).toBeGreaterThan(0);
    expect(edgeSpeed(896, 100, 900)).toBeGreaterThan(
      edgeSpeed(900 - EDGE + 4, 100, 900)
    );
  });

  test("com o ponteiro fora do canvas, rola no máximo na velocidade limite", () => {
    expect(edgeSpeed(-500, 100, 900)).toBe(-EDGE_MAX_SPEED);
    expect(edgeSpeed(3000, 100, 900)).toBe(EDGE_MAX_SPEED);
  });

  test("canvas baixo demais para as duas faixas não rola", () => {
    expect(edgeSpeed(110, 100, 200)).toBe(0);
  });
});

test("guias acompanham o que o canvas rolou", () => {
  expect(scrolledGuides(10, 500, { x: 0, y: 120 })).toEqual([10, 380]);
  expect(scrolledGuides(undefined, undefined, { x: 5, y: 5 })).toEqual([
    undefined,
    undefined,
  ]);
});
