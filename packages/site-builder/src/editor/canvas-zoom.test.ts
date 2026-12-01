import { describe, expect, test } from "bun:test";
import {
  anchorScroll,
  CANVAS_ZOOM_MAX,
  CANVAS_ZOOM_MIN,
  fitZoom,
  pinchZoom,
  wheelZoom,
} from "./canvas-zoom.js";

describe("zoom do canvas", () => {
  test("sem zoom escolhido, o site cabe na largura (no máximo 100%)", () => {
    expect(fitZoom(416, 1280)).toBeCloseTo(0.3, 5);
    expect(fitZoom(2000, 390)).toBe(1);
  });

  test("pinça do trackpad (passos pequenos) é suave; abrir os dedos (delta negativo) aproxima", () => {
    const z = wheelZoom(0.5, -4);
    expect(z).toBeGreaterThan(0.5);
    expect(z).toBeLessThan(0.52);
    expect(wheelZoom(0.5, 4)).toBeLessThan(0.5);
  });

  test("roda do mouse (~100 por clique) não pula demais", () => {
    expect(wheelZoom(1, -100)).toBeCloseTo(Math.exp(0.4), 5);
    expect(wheelZoom(1, 100)).toBeCloseTo(Math.exp(-0.4), 5);
  });

  test("pinça com dois dedos: proporcional à distância; respeita os limites", () => {
    expect(pinchZoom(0.4, 100, 200)).toBeCloseTo(0.8, 5);
    expect(pinchZoom(0.4, 100, 50)).toBeCloseTo(0.2, 5);
    expect(pinchZoom(2, 100, 1000)).toBe(CANVAS_ZOOM_MAX);
    expect(pinchZoom(0.2, 100, 1)).toBe(CANVAS_ZOOM_MIN);
    expect(pinchZoom(0.5, 0, 100)).toBe(0.5);
  });

  test("o ponto sob o dedo continua no lugar depois do zoom", () => {
    // Site a partir de x=100; dedo em x=300 → ponto 400 do site (zoom 0,5). Com zoom 1 e o site no mesmo lugar,
    // esse ponto iria para x=500: rolar 200 o traz de volta para 300.
    expect(
      anchorScroll({
        frameAfter: { left: 100, top: 50 },
        frameBefore: { left: 100, top: 50 },
        point: { x: 300, y: 250 },
        zoomAfter: 1,
        zoomBefore: 0.5,
      })
    ).toEqual({ dx: 200, dy: 200 });
    // Sem mudar o zoom, não rola.
    expect(
      anchorScroll({
        frameAfter: { left: 10, top: 10 },
        frameBefore: { left: 10, top: 10 },
        point: { x: 40, y: 40 },
        zoomAfter: 0.7,
        zoomBefore: 0.7,
      })
    ).toEqual({ dx: 0, dy: 0 });
  });
});
