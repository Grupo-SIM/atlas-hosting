import { describe, expect, test } from "bun:test";
import type { Block } from "../model/index.js";
import { CLIP_KEY, readClip, writeClip } from "./clipboard.js";

const memory = () => {
  const data = new Map<string, string>();
  return {
    getItem: (k: string) => data.get(k) ?? null,
    setItem: (k: string, v: string) => void data.set(k, v),
  };
};

const block = {
  elStyles: { "2": { display: "none" } },
  id: "b1",
  props: { title: "Oi" },
  type: "heading",
} as unknown as Block;

describe("clipboard", () => {
  test("guarda e lê o bloco copiado", () => {
    const store = memory();
    expect(writeClip(store, { block, count: 1, name: "Título" })).toBe(true);
    expect(readClip(store)).toEqual({ block, count: 1, name: "Título" });
  });

  test("nada guardado, JSON quebrado ou sem forma de bloco: null", () => {
    const store = memory();
    expect(readClip(store)).toBeNull();
    store.setItem(CLIP_KEY, "{quebrado");
    expect(readClip(store)).toBeNull();
    store.setItem(CLIP_KEY, JSON.stringify({ block: { id: 1 } }));
    expect(readClip(store)).toBeNull();
  });

  test("navegador que recusa guardar ou ler não quebra", () => {
    const broken = {
      getItem: () => {
        throw new Error("bloqueado");
      },
      setItem: () => {
        throw new Error("cota");
      },
    };
    expect(writeClip(broken, { block, count: 0, name: "x" })).toBe(false);
    expect(readClip(broken)).toBeNull();
  });
});
