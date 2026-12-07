import { describe, expect, test } from "bun:test";
import type { Block, Page, Site } from "../model/index.js";
import {
  addCategory,
  addPage,
  duplicatePage,
  setHomePage,
  updatePage,
} from "./site-ops.js";

const page = (id: string, slug: string, title: string, blocks: Block[] = []) =>
  ({ blocks, id, slug, status: "published", title }) as Page;

const button = (href: string): Block =>
  ({ id: `b-${href}`, props: { href }, type: "button" }) as unknown as Block;

const site = (): Site =>
  ({
    categories: [],
    categoryLayout: [],
    footer: [],
    header: [button("/")],
    menu: [
      { href: "/", label: "Início" },
      { href: "/sobre/", label: "Sobre" },
    ],
    name: "Teste",
    pages: [
      page("page-home", "", "Início"),
      {
        ...page("p-sobre", "sobre", "Sobre", [button("/sobre/")]),
        status: "draft",
      },
      page("p-404", "404", "Não encontrada"),
    ],
    postLayout: [],
    posts: [],
    theme: {},
  }) as Site;

describe("setHomePage", () => {
  test("a página escolhida vira a home e é publicada; a de antes ganha endereço", () => {
    const next = setHomePage(site(), "p-sobre");
    const sobre = next.pages.find(p => p.id === "p-sobre");
    expect(sobre?.slug).toBe("");
    expect(sobre?.status).toBe("published");
    expect(next.pages.find(p => p.id === "page-home")?.slug).toBe("inicio");
    expect(next.pages.filter(p => p.slug === "")).toHaveLength(1);
  });

  test("links para o endereço antigo passam a levar para /", () => {
    const next = setHomePage(site(), "p-sobre");
    expect(next.menu.map(m => m.href)).toEqual(["/", "/"]);
    expect(next.pages[1]?.blocks[0]?.props.href).toBe("/");
    expect(next.header[0]?.props.href).toBe("/");
  });

  test("home atual, 404 e id inexistente não mudam nada", () => {
    const s = site();
    expect(setHomePage(s, "page-home")).toBe(s);
    expect(setHomePage(s, "p-404")).toBe(s);
    expect(setHomePage(s, "nada")).toBe(s);
  });

  test("a home não muda de endereço pelo updatePage, e a antiga home pode", () => {
    expect(updatePage(site(), "page-home", { slug: "x" }).pages[0]?.slug).toBe(
      ""
    );
    const next = updatePage(setHomePage(site(), "p-sobre"), "page-home", {
      slug: "404",
    });
    expect(next.pages.find(p => p.id === "page-home")?.slug).toBe("404-2");
  });
});

describe("duplicatePage", () => {
  test("cópia logo depois, rascunho, endereço próprio e blocos com ids novos e âncoras", () => {
    const s = site();
    s.pages[1]?.blocks.push({
      anchor: "contato",
      id: "b-anc",
      props: { href: "#contato" },
      type: "button",
    } as unknown as Block);
    const res = duplicatePage(s, "p-sobre");
    if (!res) throw new Error("sem cópia");
    expect(res.site.pages.map(p => p.id)[2]).toBe(res.page.id);
    expect(res.page.title).toBe("Sobre (cópia)");
    expect(res.page.slug).toBe("sobre-copia");
    expect(res.page.status).toBe("draft");
    const original = s.pages[1]?.blocks ?? [];
    expect(res.page.blocks.map(b => b.id)).not.toEqual(original.map(b => b.id));
    expect(res.page.blocks[1]?.anchor).toBe("contato");
    // A original não muda.
    expect(res.site.pages[1]).toEqual(s.pages[1]);
  });

  test("a home duplicada vira página comum; inexistente devolve null", () => {
    const res = duplicatePage(site(), "page-home");
    expect(res?.page.slug).toBe("inicio-copia");
    expect(res?.site.pages.filter(p => p.slug === "")).toHaveLength(1);
    expect(duplicatePage(site(), "nada")).toBeNull();
  });
});

describe("página nova", () => {
  test("nasce publicada (vai ao ar), mesmo com uma categoria de mesmo nome", () => {
    const withCat = addCategory(site(), "Artigos");
    const res = addPage(withCat, "Artigos");
    expect(res.page.status).toBe("published");
    expect(res.page.slug).toBe("artigos");
    expect(res.site.pages.some(p => p.id === res.page.id)).toBe(true);
    expect(res.site.categories.some(c => c.slug === "artigos")).toBe(true);
  });
});
