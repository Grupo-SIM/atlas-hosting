import { describe, expect, test } from "bun:test";
import type { RenderContext } from "../blocks/types.js";
import { setBlockPosts } from "../editor/tree.js";
import type { Site } from "../model/index.js";
import { repairSite } from "../model/repair.js";
import {
  blockPostSource,
  NO_CATEGORY,
  PAGE_CATEGORY,
  withPostSource,
} from "./post-source.js";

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

describe("Layout das categorias: a origem escolhida numa categoria vale só nela", () => {
  const layout = {
    ...site,
    categoryLayout: [
      {
        id: "lay",
        posts: { category: "politica" },
        props: {},
        type: "catSlider",
      },
    ],
  } as unknown as Site;
  const block = (s: Site) =>
    s.categoryLayout[0] as Site["categoryLayout"][number];
  const pol = { slug: "politica" };
  const esp = { slug: "esporte" };

  test("trocar em Esporte não muda Política (e a categoria fixa do bloco inteiro vira a da página)", () => {
    const next = setBlockPosts(
      layout,
      "lay",
      { category: "esporte" },
      "esporte"
    );
    expect(blockPostSource(block(next), esp)).toEqual({ category: "esporte" });
    // A antiga categoria fixa do layout (que fazia as 11 mostrarem a mesma) passa a seguir a categoria aberta.
    expect(blockPostSource(block(next), pol)).toEqual({
      category: PAGE_CATEGORY,
    });
    const again = setBlockPosts(
      next,
      "lay",
      { category: "politica", skip: 2 },
      "politica"
    );
    expect(blockPostSource(block(again), pol)).toEqual({
      category: "politica",
      skip: 2,
    });
    expect(blockPostSource(block(again), esp)).toEqual({ category: "esporte" });
  });

  test("voltar ao padrão numa categoria tira só a escolha dela", () => {
    const next = setBlockPosts(
      layout,
      "lay",
      { category: "esporte" },
      "esporte"
    );
    const back = setBlockPosts(next, "lay", undefined, "esporte");
    expect(block(back).postsByCategory).toBeUndefined();
    expect(blockPostSource(block(back), esp)).toEqual({
      category: PAGE_CATEGORY,
    });
  });

  test("fora do layout (sem categoria) continua valendo para o bloco inteiro", () => {
    const next = setBlockPosts(layout, "lay", { category: "esporte" });
    expect(block(next).postsByCategory).toBeUndefined();
    expect(block(next).posts).toEqual({ category: "esporte" });
  });

  test("repair mantém a escolha por categoria e limpa o que não presta", () => {
    const raw = structuredClone(layout) as unknown as Record<string, unknown>;
    (raw.categoryLayout as Record<string, unknown>[])[0] = {
      ...(raw.categoryLayout as Record<string, unknown>[])[0],
      postsByCategory: {
        esporte: { category: "esporte", skip: 3 },
        lixo: 5,
        saude: { paging: "more", per: 8 },
      },
    };
    const fixed = repairSite(raw);
    expect(block(fixed.content as Site).postsByCategory).toEqual({
      esporte: { category: "esporte", skip: 3 },
      saude: { paging: "more", per: 8 },
    });
  });
});
