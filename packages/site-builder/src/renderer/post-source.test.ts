import { describe, expect, test } from "bun:test";
import type { RenderContext } from "../blocks/types.js";
import { setBlockPosts } from "../editor/tree.js";
import type { Site } from "../model/index.js";
import { repairSite } from "../model/repair.js";
import { NO_CATEGORY, PAGE_CATEGORY, withPostSource } from "./post-source.js";

const post = (id: string, cat: string, day: number) => ({
  blocks: [],
  categoryId: cat,
  coverImage: null,
  excerpt: "",
  id,
  publishedAt: `2026-11-${String(day).padStart(2, "0")}`,
  slug: id,
  status: "published" as const,
  title: id,
});

const site = {
  categories: [
    { id: "c-pol", name: "Política", slug: "politica" },
    { id: "c-esp", name: "Esporte", slug: "esporte" },
  ],
  categoryLayout: [],
  footer: [],
  header: [],
  menu: [],
  name: "Teste",
  pages: [
    {
      blocks: [{ id: "b", props: {}, type: "hubFront" }],
      id: "p",
      slug: "",
      status: "published",
      title: "Início",
    },
  ],
  postLayout: [],
  posts: [post("a", "c-pol", 1), post("b", "c-esp", 2), post("c", "c-pol", 3)],
  theme: {},
} as unknown as Site;
const ctx = { current: {}, mode: "view", site } as unknown as RenderContext;
const ids = (c: RenderContext) => c.site.posts.map(p => p.id).sort();

describe("de onde vêm os posts do bloco", () => {
  test("sem origem: o mesmo contexto", () => {
    expect(withPostSource(ctx, undefined)).toBe(ctx);
  });

  test("categoria: só os posts dela", () => {
    expect(ids(withPostSource(ctx, { category: "politica" }))).toEqual([
      "a",
      "c",
    ]);
  });

  test("pular: tira os N mais recentes (depois da categoria)", () => {
    expect(ids(withPostSource(ctx, { skip: 1 }))).toEqual(["a", "b"]);
    expect(ids(withPostSource(ctx, { category: "politica", skip: 1 }))).toEqual(
      ["a"]
    );
  });

  test("categoria removida é ignorada (não some com o conteúdo)", () => {
    expect(ids(withPostSource(ctx, { category: "nao-existe" }))).toEqual([
      "a",
      "b",
      "c",
    ]);
  });

  test("gravar e limpar no bloco; o salvar mantém e conserta", () => {
    const next = setBlockPosts(site, "b", { category: "esporte", skip: 2 });
    expect(next.pages[0]?.blocks[0]?.posts).toEqual({
      category: "esporte",
      skip: 2,
    });
    expect(
      setBlockPosts(next, "b", { skip: 0 }).pages[0]?.blocks[0]?.posts
    ).toBeUndefined();
    const bad = structuredClone(next) as unknown as {
      pages: { blocks: { posts: unknown }[] }[];
    };
    (bad.pages[0] as { blocks: { posts: unknown }[] }).blocks[0] = {
      ...(bad.pages[0]?.blocks[0] as object),
      posts: { category: 5, skip: -3 },
    };
    const fixed = repairSite(bad).content as Site;
    expect(fixed.pages[0]?.blocks[0]?.posts).toBeUndefined();
  });
});

describe("elemento do layout das categorias: seguir ou não a categoria da página", () => {
  const politica = site.categories[0] as Site["categories"][number];
  const onCategory = {
    ...ctx,
    current: { category: politica },
  } as RenderContext;

  test("seguir: só os posts da categoria aberta; fora de categoria, todos", () => {
    expect(
      ids(withPostSource(onCategory, { category: PAGE_CATEGORY }))
    ).toEqual(["a", "c"]);
    expect(ids(withPostSource(ctx, { category: PAGE_CATEGORY }))).toEqual([
      "a",
      "b",
      "c",
    ]);
  });

  test("não seguir: o bloco não vê categoria da página nenhuma", () => {
    const out = withPostSource(onCategory, { category: NO_CATEGORY });
    expect(out.current.category).toBeUndefined();
    expect(ids(out)).toEqual(["a", "b", "c"]);
  });

  test("categoria escolhida vira a categoria da página para o bloco", () => {
    const out = withPostSource(ctx, { category: "esporte" });
    expect(out.current.category?.slug).toBe("esporte");
  });
});
