import { describe, expect, test } from "bun:test";
import type { Page, Site } from "../model/index.js";
import { dropIndex, rowShift } from "./drag-list.js";
import {
  moveItem,
  orderEntries,
  readPagesOrder,
  setPagesOrder,
} from "./panel-order.js";

const page = (id: string): Page =>
  ({ blocks: [], id, slug: id, status: "published", title: id }) as Page;

const site = (): Site =>
  ({
    categories: [],
    menu: [],
    pages: [page("a"), page("b"), page("c")],
    posts: [],
    theme: { accent: "#000" },
  }) as unknown as Site;

describe("mover na lista", () => {
  test("leva o item para a posição e as outras andam uma casa", () => {
    expect(moveItem(["a", "b", "c", "d"], 3, 1)).toEqual(["a", "d", "b", "c"]);
    expect(moveItem(["a", "b", "c", "d"], 0, 2)).toEqual(["b", "c", "a", "d"]);
    expect(moveItem(["a", "b"], 1, 1)).toEqual(["a", "b"]);
  });
});

describe("ordem da lista de Páginas (páginas e abas do menu juntas)", () => {
  const entries = [
    { key: "p:a" },
    { key: "p:b" },
    { key: "p:c" },
    { key: "m:/category/politica" },
  ];

  test("sem ordem guardada: a de sempre", () => {
    expect(orderEntries(entries, []).map(e => e.key)).toEqual(
      entries.map(e => e.key)
    );
  });

  test("aba do menu no meio das páginas; o que não tem lugar vai para o fim", () => {
    const saved = ["p:c", "m:/category/politica", "p:a"];
    expect(orderEntries(entries, saved).map(e => e.key)).toEqual([
      "p:c",
      "m:/category/politica",
      "p:a",
      "p:b",
    ]);
  });

  test("gravar põe as páginas do site na mesma ordem e guarda a lista no tema", () => {
    const next = setPagesOrder(site(), [
      "p:c",
      "m:/category/politica",
      "p:a",
      "p:b",
    ]);
    expect(next.pages.map(p => p.id)).toEqual(["c", "a", "b"]);
    expect(readPagesOrder(next.theme)).toEqual([
      "p:c",
      "m:/category/politica",
      "p:a",
      "p:b",
    ]);
    expect(next.theme.accent).toBe("#000");
  });

  test("ordem estragada no tema: volta à de sempre", () => {
    expect(readPagesOrder({ pagesOrder: "{x" })).toEqual([]);
    expect(readPagesOrder({ pagesOrder: '{"a":1}' })).toEqual([]);
  });
});

describe("arrastar a linha", () => {
  const rows = [0, 1, 2, 3].map(i => ({ height: 30, top: i * 34 }));

  test("o destino é onde o centro da linha arrastada passou", () => {
    expect(dropIndex(rows, 0, 15)).toBe(0);
    expect(dropIndex(rows, 0, 15 + 34 * 2 + 5)).toBe(2);
    expect(dropIndex(rows, 3, 10)).toBe(0);
  });

  test("as outras abrem espaço", () => {
    // Descendo a 1ª até a 3ª: a 2ª e a 3ª sobem.
    expect([0, 1, 2, 3].map(i => rowShift(i, 0, 2, 34))).toEqual([
      0, -34, -34, 0,
    ]);
    // Subindo a 4ª até a 2ª: a 2ª e a 3ª descem.
    expect([0, 1, 2, 3].map(i => rowShift(i, 3, 1, 34))).toEqual([
      0, 34, 34, 0,
    ]);
  });
});
