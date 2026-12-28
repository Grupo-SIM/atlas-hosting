import { describe, expect, test } from "bun:test";
import {
  findBlock,
  insertBlockAt,
  insertBlockCopyAt,
  isEmptyContainer,
  newSection,
  rootBlocks,
  updateBlockProps,
} from "../editor/tree.js";
import type { Block, Site } from "../model/index.js";
import { getTemplate } from "../templates/index.js";
import { getBlockDefinition, listBlockDefinitions } from "./registry.js";
import { SECTION, SECTION_COLUMN } from "./section.js";

const base = getTemplate("resolvit")?.site as Site;
const root = `page:${base.pages[0]?.id}`;
const blocks = (site: Site) => rootBlocks(site, root) ?? [];
const types = (b: Block | undefined) => (b?.children ?? []).map(c => c.type);
const inside = (b: Block | undefined) => (b?.children ?? []).map(c => types(c));

/** O site com uma seção de `cols` colunas no fim da página. */
const withSection = (cols: Parameters<typeof newSection>[0]) =>
  insertBlockCopyAt(base, newSection(cols), { end: true, root });

describe("seção do +", () => {
  test("nasce com as colunas vazias da divisão escolhida, e sem coluna quando é uma só", () => {
    expect(types(newSection("1"))).toEqual([]);
    expect(types(newSection("1-2"))).toEqual([SECTION_COLUMN, SECTION_COLUMN]);
    expect(types(newSection("4"))).toHaveLength(4);
  });

  test("entra antes ou depois de um bloco sem mexer nos outros", () => {
    const first = blocks(base)[0] as Block;
    const res = insertBlockCopyAt(base, newSection("2"), {
      id: first.id,
      place: "after",
    });
    const list = blocks(res.site);
    expect(list[1]?.type).toBe(SECTION);
    expect(list.filter(b => b.id !== res.id)).toEqual(blocks(base));
  });

  test("o que entra dentro da seção vai para a primeira coluna vazia, depois para a última", () => {
    let { id, site } = withSection("2");
    for (const type of ["heading", "text", "button"])
      site = insertBlockAt(site, type, { id, place: "inside" }).site;
    expect(inside(findBlock(site, id))).toEqual([
      ["heading"],
      ["text", "button"],
    ]);
  });

  test("trocar o número de colunas nunca perde o conteúdo", () => {
    let { id, site } = withSection("3");
    for (const type of ["heading", "text", "button"])
      site = insertBlockAt(site, type, { id, place: "inside" }).site;
    site = updateBlockProps(site, id, { cols: "2" });
    expect(inside(findBlock(site, id))).toEqual([
      ["heading"],
      ["text", "button"],
    ]);
    site = updateBlockProps(site, id, { cols: "1" });
    expect(types(findBlock(site, id))).toEqual(["heading", "text", "button"]);
    site = updateBlockProps(site, id, { cols: "4" });
    expect(inside(findBlock(site, id))).toEqual([
      ["heading", "text", "button"],
      [],
      [],
      [],
    ]);
  });

  test("item solto por cima da seção continua nela ao mudar as colunas", () => {
    const { id, site } = withSection("1");
    const place = { w: 20, x: 10, y: 10 };
    const next = structuredClone(site);
    const host = findBlock(next, id) as Block;
    host.children = [{ id: "solto", place, props: {}, type: "textBox" }];
    const kids = findBlock(
      updateBlockProps(next, id, { cols: "2" }),
      id
    )?.children;
    expect(kids?.map(c => c.type)).toEqual([
      SECTION_COLUMN,
      SECTION_COLUMN,
      "textBox",
    ]);
    expect(kids?.[2]?.place).toEqual(place);
  });

  test("vazia só enquanto não tem nada à vista", () => {
    expect(isEmptyContainer(newSection("1"))).toBe(true);
    expect(isEmptyContainer(newSection("2"))).toBe(false);
    expect(isEmptyContainer(blocks(base)[0])).toBe(false);
    expect(isEmptyContainer(undefined)).toBe(false);
  });

  test("a coluna fica fora das listas de elementos, mas o tipo existe", () => {
    const listed = listBlockDefinitions().map(d => d.type);
    expect(listed).toContain(SECTION);
    expect(listed).not.toContain(SECTION_COLUMN);
    expect(getBlockDefinition(SECTION_COLUMN)?.label).toBe("Coluna");
  });
});
