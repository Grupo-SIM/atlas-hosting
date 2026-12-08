import { describe, expect, test } from "bun:test";
import type { Block, Site } from "../model/index.js";
import { stepOrder } from "./move-step.js";
import { setElementOrders, stepBlock } from "./tree.js";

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

describe("stepBlock (setinhas do bloco)", () => {
  const block = (id: string, extra: Partial<Block> = {}): Block => ({
    id,
    props: {},
    type: "text",
    ...extra,
  });
  const site = (blocks: Block[]): Site =>
    ({
      categories: [],
      categoryLayout: [],
      footer: [],
      header: [],
      pages: [{ blocks, id: "home", slug: "", title: "Início" }],
      postLayout: [],
      posts: [],
      theme: {},
    }) as unknown as Site;
  const ids = (s: Site) => s.pages[0]?.blocks.map(b => b.id);

  test("passa para depois do vizinho; na ponta da página não anda", () => {
    const s = site([block("a"), block("b"), block("c")]);
    expect(ids(stepBlock(s, "a", 1))).toEqual(["b", "a", "c"]);
    expect(ids(stepBlock(s, "c", -1))).toEqual(["a", "c", "b"]);
    expect(stepBlock(s, "a", -1)).toBe(s);
    expect(stepBlock(s, "c", 1)).toBe(s);
  });

  test("pula o que não aparece (oculto, item solto ou o que o editor disser)", () => {
    const s = site([
      block("a"),
      block("h", { hidden: true }),
      block("f", { place: { w: 100, x: 0, y: 0 } }),
      block("b"),
    ]);
    expect(ids(stepBlock(s, "a", 1))).toEqual(["h", "f", "b", "a"]);
    expect(ids(stepBlock(s, "b", -1))).toEqual(["b", "a", "h", "f"]);
    const t = site([block("a"), block("vazio"), block("b")]);
    expect(ids(stepBlock(t, "a", 1, x => x.id !== "vazio"))).toEqual([
      "vazio",
      "b",
      "a",
    ]);
  });

  test("na ponta de um contêiner, sai dele para a seção vizinha", () => {
    const s = site([
      block("antes"),
      block("caixa", { children: [block("x"), block("y")] }),
      block("depois"),
    ]);
    const up = stepBlock(s, "x", -1);
    expect(ids(up)).toEqual(["antes", "x", "caixa", "depois"]);
    expect(up.pages[0]?.blocks[2]?.children?.map(b => b.id)).toEqual(["y"]);
    const down = stepBlock(s, "y", 1);
    expect(ids(down)).toEqual(["antes", "caixa", "y", "depois"]);
    // Dentro do contêiner, ainda troca com o irmão.
    expect(
      stepBlock(s, "x", 1).pages[0]?.blocks[1]?.children?.map(b => b.id)
    ).toEqual(["y", "x"]);
  });
});

describe("setElementOrders", () => {
  test("grava a ordem com o estilo que mantém o item como era, e o pai vira coluna flex", () => {
    const s = {
      categories: [],
      categoryLayout: [],
      footer: [],
      header: [],
      pages: [
        {
          blocks: [{ id: "m", props: {}, type: "text" }],
          id: "home",
          slug: "",
          title: "Início",
        },
      ],
      postLayout: [],
      posts: [],
      theme: {},
    } as unknown as Site;
    const next = setElementOrders(
      s,
      "m",
      [
        { order: 0, patch: { width: "100%" }, path: "1.2" },
        { order: 1, path: "1.1" },
      ],
      { patch: { display: "flex", flexDirection: "column" }, path: "1" }
    );
    const st = next.pages[0]?.blocks[0]?.elStyles ?? {};
    expect(st["1.2"]).toMatchObject({ order: 0, width: "100%" });
    expect(st["1.1"]).toMatchObject({ order: 1 });
    expect(st["1"]).toMatchObject({ display: "flex", flexDirection: "column" });
  });
});
