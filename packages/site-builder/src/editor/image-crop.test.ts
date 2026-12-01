import { describe, expect, test } from "bun:test";
import {
  CROP_ASPECTS,
  CROP_MAX_SIDE,
  cropPlan,
  croppedName,
  croppedType,
} from "./image-crop.js";

const center = { x: 50, y: 50, zoom: 1 };
const photo = { h: 3024, w: 4032 }; // 4:3, como a câmera do iPhone

describe("recorte antes do envio", () => {
  test("Original sem zoom: vai como veio", () => {
    const p = cropPlan(photo, null, center);
    expect(p.untouched).toBe(true);
    expect(p.rect).toEqual({ h: 3024, w: 4032, x: 0, y: 0 });
  });

  test("16:9 numa foto 4:3: corta em cima e embaixo, centralizado", () => {
    const p = cropPlan(photo, 16 / 9, center);
    expect(p.untouched).toBe(false);
    expect(p.rect.w).toBe(4032);
    expect(p.rect.h).toBe(2268);
    expect(p.rect.y).toBe(378);
    expect(p.out.w / p.out.h).toBeCloseTo(16 / 9, 2);
  });

  test("ponto escolhido no topo: o corte começa em cima", () => {
    expect(cropPlan(photo, 16 / 9, { x: 50, y: 0, zoom: 1 }).rect.y).toBe(0);
    expect(cropPlan(photo, 16 / 9, { x: 50, y: 100, zoom: 1 }).rect.y).toBe(
      3024 - 2268
    );
  });

  test("1:1 com zoom 2: quadrado menor, ainda dentro da foto", () => {
    const p = cropPlan(photo, 1, { x: 50, y: 50, zoom: 2 });
    expect(p.rect.w).toBe(p.rect.h);
    expect(p.rect.w).toBe(1512);
    expect(p.rect.x + p.rect.w).toBeLessThanOrEqual(4032);
  });

  test("zoom abaixo de 1 vira 1 (o quadro nunca fica com borda vazia)", () => {
    const p = cropPlan(photo, 1, { x: 50, y: 50, zoom: 0.4 });
    expect(p.rect.h).toBe(3024);
  });

  test("resultado grande é reduzido para o lado maior de 2400px", () => {
    const p = cropPlan(photo, 16 / 9, center);
    expect(Math.max(p.out.w, p.out.h)).toBe(CROP_MAX_SIDE);
    const small = cropPlan({ h: 300, w: 400 }, 1, center);
    expect(small.out).toEqual({ h: 300, w: 300 });
  });

  test("todas as proporções dão um corte válido", () => {
    for (const a of CROP_ASPECTS) {
      const p = cropPlan(photo, a.ratio, center);
      expect(p.rect.w).toBeGreaterThan(0);
      expect(p.rect.x + p.rect.w).toBeLessThanOrEqual(photo.w);
      expect(p.rect.y + p.rect.h).toBeLessThanOrEqual(photo.h);
    }
  });

  test("formato e nome do arquivo recortado", () => {
    expect(croppedType("image/jpeg")).toBe("image/jpeg");
    expect(croppedType("image/heic")).toBe("image/jpeg");
    expect(croppedType("image/png")).toBe("image/png");
    expect(croppedName("IMG_0001.HEIC", "image/jpeg")).toBe("IMG_0001.jpg");
    expect(croppedName("logo.png", "image/png")).toBe("logo.png");
  });
});
