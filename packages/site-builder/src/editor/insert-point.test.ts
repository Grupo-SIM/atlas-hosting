import { describe, expect, test } from "bun:test";
import { type BlockBox, pointTarget } from "./insert-point.js";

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
