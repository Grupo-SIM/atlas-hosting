import { describe, expect, test } from "bun:test";
import type { Block, Page, Site } from "../model/index.js";
import { setHomePage, updatePage } from "./site-ops.js";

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
      { ...page("p-sobre", "sobre", "Sobre", [button("/sobre/")]), status: "draft" },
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
    expect(updatePage(site(), "page-home", { slug: "x" }).pages[0]?.slug).toBe("");
    const next = updatePage(setHomePage(site(), "p-sobre"), "page-home", {
      slug: "404",
    });
    expect(next.pages.find(p => p.id === "page-home")?.slug).toBe("404-2");
  });
});
