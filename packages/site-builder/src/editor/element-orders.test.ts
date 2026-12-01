import { describe, expect, test } from "bun:test";
import type { Block, Site } from "../model/index.js";
import { clearElementOrders, hasElementOrders } from "./tree.js";

const block = (elStyles?: Block["elStyles"]): Block =>
  ({ elStyles, id: "b", props: {}, type: "newsFeed" }) as Block;
const site = (b: Block) =>
  ({
    categoryLayout: [],
    footer: [],
    header: [],
    pages: [
      { blocks: [b], id: "p", slug: "", status: "published", title: "Início" },
    ],
    postLayout: [],
    posts: [],
  }) as unknown as Site;

describe("voltar à ordem original", () => {
  test("tira só o order; o resto do estilo fica e caminho vazio sai", () => {
    const b = block({ "1": { order: 2 }, "2": { color: "#f00", order: 0 } });
    expect(hasElementOrders(b)).toBe(true);
    const out = clearElementOrders(site(b), "b").pages[0]?.blocks[0];
    expect(out?.elStyles).toEqual({ "2": { color: "#f00" } });
    expect(hasElementOrders(out)).toBe(false);
  });

  test("sem ordem trocada: o mesmo site", () => {
    const s = site(block({ "1": { color: "#000" } }));
    expect(clearElementOrders(s, "b")).toBe(s);
    expect(hasElementOrders(block())).toBe(false);
  });
});
