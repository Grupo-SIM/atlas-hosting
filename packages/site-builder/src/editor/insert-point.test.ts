import { describe, expect, test } from "bun:test";
import { type BlockBox, keepOnPage, pointTarget } from "./insert-point.js";

const blocks: BlockBox[] = [
  { bottom: 100, id: "a", top: 0 },
  { bottom: 300, id: "b", top: 120 },
  { bottom: 500, id: "c", top: 300 },
];
const b = blocks[1] as BlockBox;

describe("pointTarget", () => {
  test("soltando sobre um bloco: metade de cima encaixa acima, de baixo abaixo", () => {
    expect(pointTarget(blocks, 150, "drop", b)).toEqual({
      id: "b",
      place: "before",
    });
    expect(pointTarget(blocks, 250, "drop", b)).toEqual({
      id: "b",
      place: "after",
    });
  });

  test("clique sobre um bloco: entra logo abaixo dele", () => {
    expect(pointTarget(blocks, 130, "click", b)).toEqual({
      id: "b",
      place: "after",
    });
  });

  test("num espaço entre blocos: entra entre eles", () => {
    expect(pointTarget(blocks, 110, "click")).toEqual({
      id: "b",
      place: "before",
    });
    expect(pointTarget(blocks, 110, "drop")).toEqual({
      id: "b",
      place: "before",
    });
  });

  test("abaixo do último: depois dele; página vazia: null (fim)", () => {
    expect(pointTarget(blocks, 900, "drop")).toEqual({
      id: "c",
      place: "after",
    });
    expect(pointTarget([], 50, "click")).toBeNull();
  });

  test("bloco oculto (altura zero) não conta", () => {
    const withHidden = [{ bottom: 0, id: "x", top: 0 }, ...blocks];
    expect(pointTarget(withHidden, -10, "drop")).toEqual({
      id: "a",
      place: "before",
    });
  });
});

describe("keepOnPage", () => {
  const roots = {
    footer: [
      { bottom: 700, id: "f1", top: 500 },
      { bottom: 750, id: "f2", top: 700 },
    ],
    header: [{ bottom: 0, id: "h1", top: -80 }],
    page: blocks,
  };

  test("logo acima do rodapé: fim da página, e não dentro do rodapé", () => {
    expect(keepOnPage({ id: "f1", place: "before" }, roots)).toEqual({
      id: "c",
      place: "after",
    });
  });

  test("logo abaixo do cabeçalho: começo da página", () => {
    expect(keepOnPage({ id: "h1", place: "after" }, roots)).toEqual({
      id: "a",
      place: "before",
    });
  });

  test("outros pontos do cabeçalho, do rodapé e da página não mudam", () => {
    for (const target of [
      { id: "h1", place: "before" },
      { id: "f1", place: "after" },
      { id: "f2", place: "before" },
      { id: "b", place: "before" },
    ] as const)
      expect(keepOnPage(target, roots)).toEqual(target);
  });

  test("página vazia: null (entra nela)", () => {
    const empty = { ...roots, page: [] };
    expect(keepOnPage({ id: "f1", place: "before" }, empty)).toBeNull();
    expect(keepOnPage({ id: "h1", place: "after" }, empty)).toBeNull();
  });
});
