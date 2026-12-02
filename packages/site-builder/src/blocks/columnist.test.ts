import { describe, expect, test } from "bun:test";
import { createElement } from "react";
import { prerender } from "react-dom/static";
import type { Post, Site } from "../model/index.js";
import { SiteRenderer } from "../renderer/SiteRenderer.js";
import { getTemplate } from "../templates/index.js";

const post = (id: string, categoryId: string | null, day: number): Post => ({
  blocks: [],
  categoryId,
  coverImage: null,
  excerpt: "",
  id,
  publishedAt: `2026-11-${String(day).padStart(2, "0")}T12:00:00.000Z`,
  slug: id,
  status: "published",
  title: `Artigo ${id}`,
});

/** Blog com uma categoria de colunista, posts dela e de outra, e a home só com o bloco. */
function site(props: Record<string, unknown>, ads: "on" | "off" = "on"): Site {
  const s: Site = structuredClone(getTemplate("blog-viagens")?.site as Site);
  s.categories = [
    { id: "c1", name: "Coluna do João", slug: "coluna-do-joao" },
    { id: "c2", name: "Esportes", slug: "esportes" },
  ] as Site["categories"];
  s.posts = [
    post("joao-1", "c1", 1),
    post("joao-2", "c1", 3),
    post("joao-3", "c1", 2),
    post("bola", "c2", 4),
  ];
  s.theme.ads = ads;
  s.theme.adsConfig = JSON.stringify({
    side: { items: [{ src: "https://ex.com/esq.jpg" }], link: "", seconds: 6 },
    side2: { items: [{ src: "https://ex.com/dir.jpg" }], link: "", seconds: 6 },
  });
  const home = s.pages.find(p => p.slug === "");
  if (home) home.blocks = [{ id: "col", props, type: "columnist" }];
  return s;
}

async function render(s: Site): Promise<string> {
  const { prelude } = await prerender(
    createElement(SiteRenderer, { path: "/", site: s, skipFxRuntime: true })
  );
  return (await new Response(prelude).text()).replace(
    /<style[\s\S]*?<\/style>/g,
    ""
  );
}

const titles = (html: string) =>
  [...html.matchAll(/<strong>(Artigo [^<]+)<\/strong>/g)].map(m => m[1]);

describe("bloco Colunista", () => {
  test("foto, nome e descrição em cima; só os artigos da categoria, do mais novo ao mais antigo", async () => {
    const html = await render(
      site({
        bio: "Escreve sobre a cidade.",
        categorySlug: "coluna-do-joao",
        name: "João Silva",
        photo: "https://ex.com/joao.jpg",
      })
    );
    expect(html).toContain("João Silva");
    expect(html).toContain("Escreve sobre a cidade.");
    expect(html).toContain("https://ex.com/joao.jpg");
    expect(titles(html)).toEqual([
      "Artigo joao-2",
      "Artigo joao-3",
      "Artigo joao-1",
    ]);
  });

  test("anúncios do site nas duas laterais; desligados, as laterais nem entram", async () => {
    const props = { categorySlug: "coluna-do-joao" };
    const on = await render(site(props));
    expect(on).toContain("https://ex.com/esq.jpg");
    expect(on).toContain("https://ex.com/dir.jpg");
    expect(on.match(/sb-colpage-ad"/g)?.length).toBe(2);
    const off = await render(site(props, "off"));
    expect(off).not.toContain("sb-colpage-ad");
  });

  test("'Sem anúncio' tira a lateral; quantidade limita a lista e mostra o link da categoria", async () => {
    const html = await render(
      site({ categorySlug: "coluna-do-joao", count: 2, leftAd: "none" })
    );
    expect(html).not.toContain("https://ex.com/esq.jpg");
    expect(html).toContain("https://ex.com/dir.jpg");
    expect(titles(html)).toHaveLength(2);
    expect(html).toContain("/category/coluna-do-joao/");
  });
});
