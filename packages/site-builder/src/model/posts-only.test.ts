import { describe, expect, test } from "bun:test";
import { getTemplate } from "../templates/index.js";
import type { Site } from "./index.js";
import { mergePostsOnly, onlyPostsChanged } from "./posts-only.js";

const base = () =>
  structuredClone(getTemplate("portal-noticias")?.site as Site);

describe("subconta só posts", () => {
  test("mudar só os posts passa; tema, páginas, menu ou categorias não", () => {
    const a = base();
    const posts = structuredClone(a);
    posts.posts[0] = { ...posts.posts[0], title: "Outro título" };
    posts.posts.push({ ...posts.posts[0], id: "novo", slug: "novo" });
    expect(onlyPostsChanged(a, posts)).toBe(true);

    const theme = structuredClone(a);
    theme.theme = { ...theme.theme, accent: "#000000" };
    expect(onlyPostsChanged(a, theme)).toBe(false);

    const page = structuredClone(a);
    page.pages[0] = { ...page.pages[0], title: "Mudou" };
    expect(onlyPostsChanged(a, page)).toBe(false);

    const menu = structuredClone(a);
    menu.menu = [];
    expect(onlyPostsChanged(a, menu)).toBe(false);

    const cats = structuredClone(a);
    cats.categories = [...cats.categories, { id: "x", name: "X", slug: "x" }];
    expect(onlyPostsChanged(a, cats)).toBe(false);
  });

  test("o servidor grava só os posts por cima do salvo", () => {
    const stored = base();
    const incoming = structuredClone(stored);
    incoming.theme = { ...incoming.theme, accent: "#ff0000" };
    incoming.pages = [];
    incoming.name = "Hackeado";
    incoming.posts[0] = { ...incoming.posts[0], title: "Post editado" };
    const merged = mergePostsOnly(stored, incoming);
    expect(merged.theme).toEqual(stored.theme);
    expect(merged.pages).toEqual(stored.pages);
    expect(merged.name).toBe(stored.name);
    expect(merged.posts[0].title).toBe("Post editado");
  });

  test("categoria inexistente no site salvo vira sem categoria", () => {
    const stored = base();
    const incoming = structuredClone(stored);
    incoming.posts[0] = { ...incoming.posts[0], categoryId: "nao-existe" };
    const keep = stored.categories[0]?.id ?? null;
    incoming.posts[1] = { ...incoming.posts[1], categoryId: keep };
    const merged = mergePostsOnly(stored, incoming);
    expect(merged.posts[0].categoryId).toBeNull();
    expect(merged.posts[1].categoryId).toBe(keep);
  });
});
