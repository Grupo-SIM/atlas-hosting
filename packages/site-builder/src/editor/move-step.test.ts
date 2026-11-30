import { describe, expect, test } from "bun:test";
import { stepOrder } from "./move-step.js";

describe("stepOrder", () => {
  test("troca com o vizinho de cima ou de baixo", () => {
    expect(stepOrder(["a", "b", "c"], "b", -1)).toEqual(["b", "a", "c"]);
    expect(stepOrder(["a", "b", "c"], "b", 1)).toEqual(["a", "c", "b"]);
  });

  test("na ponta não anda", () => {
    expect(stepOrder(["a", "b"], "a", -1)).toBeNull();
    expect(stepOrder(["a", "b"], "b", 1)).toBeNull();
    expect(stepOrder(["a"], "x", 1)).toBeNull();
  });

  test("pula os ocultos", () => {
    const shown = (x: string) => x !== "h";
    expect(stepOrder(["a", "h", "b"], "b", -1, shown)).toEqual(["b", "h", "a"]);
    expect(stepOrder(["h", "b"], "b", -1, shown)).toBeNull();
  });
});
