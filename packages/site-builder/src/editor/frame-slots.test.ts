import { describe, expect, test } from "bun:test";
import { getBlockDefinition } from "../blocks/registry.js";
import { FRAME_CATEGORIES, FRAME_SHAPES } from "../model/frame-shapes.js";
import { pullPhoto, staysPut, wholePhoto } from "./frame-slots.js";

const slot = { h: 200, w: 200 };
const photo = { h: 600, w: 1200 };
const base = { x: 0, y: 0, z: 1 };

describe("parar em cima encaixa, continuar arrastando solta", () => {
  test("antes de encaixar, andar recomeça a contagem", () => {
    const cur = { key: "a", ready: false, x: 100, y: 100 };
    expect(staysPut(cur, "a", 103, 102)).toBe(true);
    expect(staysPut(cur, "a", 108, 100)).toBe(false);
    expect(staysPut(cur, "b", 100, 100)).toBe(false);
    expect(staysPut(null, "a", 100, 100)).toBe(false);
  });

  test("encaixada, um tremor não tira; arrastar de verdade tira", () => {
    const cur = { key: "a", ready: true, x: 100, y: 100 };
    expect(staysPut(cur, "a", 109, 100)).toBe(true);
    expect(staysPut(cur, "a", 114, 100)).toBe(false);
  });
});

describe("foto dentro da moldura", () => {
  test("no 100% a foto enche o lugar, centralizada", () => {
    expect(wholePhoto(slot, photo, base)).toEqual({
      height: 200,
      left: -100,
      top: 0,
      width: 400,
    });
    expect(wholePhoto(slot, photo, { ...base, x: 100 }).left).toBe(0);
    expect(wholePhoto(slot, photo, { ...base, x: -100 }).left).toBe(-200);
  });

  test("puxar o canto aumenta a foto com o canto oposto parado", () => {
    const before = wholePhoto(slot, photo, base);
    const f = pullPhoto(slot, photo, base, { sx: 1, sy: 1 }, 200, 100);
    const after = wholePhoto(slot, photo, f);
    expect(f.z).toBeCloseTo(1.5, 5);
    expect(after.left).toBeCloseTo(before.left, 5);
    expect(after.top).toBeCloseTo(before.top, 5);
    const g = pullPhoto(slot, photo, f, { sx: -1, sy: -1 }, -100, -50);
    const last = wholePhoto(slot, photo, g);
    expect(last.left + last.width).toBeCloseTo(after.left + after.width, 5);
  });

  test("diminuir para no tamanho que enche a moldura, sem sobrar vazio", () => {
    const f = pullPhoto(
      slot,
      photo,
      { x: 100, y: -100, z: 2 },
      { sx: 1, sy: 1 },
      -900,
      -900
    );
    const r = wholePhoto(slot, photo, f);
    expect(f.z).toBe(1);
    expect(r.left).toBeLessThanOrEqual(0.001);
    expect(r.top).toBeLessThanOrEqual(0.001);
    expect(r.left + r.width).toBeGreaterThanOrEqual(199.999);
    expect(r.top + r.height).toBeGreaterThanOrEqual(199.999);
  });
});

describe("catálogo de molduras", () => {
  test("cada uma tem nome, lugar para a foto e é aceita pelo bloco", () => {
    const ids = new Set(FRAME_SHAPES.map(s => s.id));
    expect(ids.size).toBe(FRAME_SHAPES.length);
    const def = getBlockDefinition("mediaFrame");
    for (const s of FRAME_SHAPES) {
      expect(s.label).not.toBe("");
      expect(s.cells.length).toBeGreaterThan(0);
      expect(FRAME_CATEGORIES.some(c => c.id === s.cat)).toBe(true);
      expect(def?.schema.parse({ frame: s.id })).toMatchObject({
        frame: s.id,
      });
    }
  });
});
