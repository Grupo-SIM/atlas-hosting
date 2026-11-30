import { describe, expect, test } from "bun:test";
import type { Block, Site } from "../model/index.js";
import { splitStackedBlocks } from "./split-sections.js";

const oldHub = (): Block => ({
  anchor: "destaques",
  elStyles: {
    "1.1": { color: "#111" },
    "2": { gap: "10px" },
    "3.2": { color: "#222" },
  },
  fx: { "": { enter: "fade" }, "3": { enter: "up" } } as unknown as Block["fx"],
  groups: [
    ["1.1", "2"],
    ["3.1", "3.2"],
    ["2", "3.1"],
  ],
  id: "hub",
  props: {
    columns: [{ categorySlug: "esporte", title: "Esporte" }],
    rolouLabel: "Ver mais",
    rolouTitle: "Em alta",
    rolouUrl: "/editorias/",
  },
  style: { background: "#fff" },
  type: "hubSections",
});

const site = (blocks: Block[]): Site =>
  ({
    categories: [],
    categoryLayout: [],
    footer: [],
    header: [],
    menu: [],
    name: "Teste",
    pages: [
      { blocks, id: "p", slug: "", status: "published", title: "Início" },
    ],
    postLayout: [],
    posts: [],
    theme: {},
  }) as Site;

describe("splitStackedBlocks", () => {
  test("hubSections antigo vira faixa de destaques + colunas", () => {
    const out = splitStackedBlocks(site([oldHub()])).pages[0]?.blocks ?? [];
    expect(out.map(b => b.type)).toEqual(["hubRolou", "hubSections"]);
    const [rolou, cols] = out as [Block, Block];
    expect(rolou.id).toBe("hub");
    expect(rolou.anchor).toBe("destaques");
    expect(rolou.props).toEqual({
      buttonLabel: "Ver mais",
      buttonUrl: "/editorias/",
      title: "Em alta",
    });
    expect(cols.id).not.toBe("hub");
    expect(cols.anchor).toBeUndefined();
    expect(cols.props.rolou).toBe("no");
    expect(cols.props.columns).toEqual([
      { categorySlug: "esporte", title: "Esporte" },
    ]);
  });

  test("estilos, efeitos e grupos vão para a parte certa, renumerados", () => {
    const [rolou, cols] = (splitStackedBlocks(site([oldHub()])).pages[0]
      ?.blocks ?? []) as [Block, Block];
    expect(rolou.elStyles).toEqual({
      "1.1": { color: "#111" },
      "2": { gap: "10px" },
    });
    expect(cols.elStyles).toEqual({ "1.2": { color: "#222" } });
    expect(Object.keys(rolou.fx ?? {})).toEqual([""]);
    expect(Object.keys(cols.fx ?? {}).sort()).toEqual(["", "1"]);
    // O grupo que misturava as duas partes sai.
    expect(rolou.groups).toEqual([["1.1", "2"]]);
    expect(cols.groups).toEqual([["1.1", "1.2"]]);
    expect(cols.style).toEqual({ background: "#fff" });
  });

  test("bloco já separado e site sem nada a separar ficam iguais", () => {
    const done = site([{ ...oldHub(), props: { rolou: "no" } }]);
    expect(splitStackedBlocks(done)).toBe(done);
    const empty = site([]);
    expect(splitStackedBlocks(empty)).toBe(empty);
  });
});
