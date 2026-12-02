import { describe, expect, test } from "bun:test";
import { createElement } from "react";
import { prerender } from "react-dom/static";
import type { Site } from "../model/index.js";
import { SiteRenderer } from "../renderer/SiteRenderer.js";
import { getTemplate } from "../templates/index.js";

/** Portal com a home só com a Vitrine, com as áreas (e outras props) dadas. */
function site(areas?: unknown[], props: Record<string, unknown> = {}): Site {
  const s: Site = structuredClone(getTemplate("portal-noticias")?.site as Site);
  const home = s.pages.find(p => p.slug === "");
  if (home)
    home.blocks = [
      {
        id: "vit",
        props: { ...(areas ? { areas } : {}), ...props },
        type: "hubFront",
      },
    ];
  return s;
}

/** Slides do destaque (links dentro do carrossel), ou `[]` sem carrossel. */
function slides(html: string): string[] {
  const start = html.indexOf('class="si-car-track"');
  if (start === -1) return [];
  const part = html.slice(start, html.indexOf("si-car-arrow", start));
  return [...part.matchAll(/<img[^>]*src="([^"]+)"/g)].map(m => m[1] as string);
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

/** Links de post dentro de uma das áreas (pelo `data-sb-item`). */
function areaLinks(html: string, item: number): string[] {
  const start = html.indexOf(`data-sb-item="${item}"`);
  const next = html.indexOf(`data-sb-item="${item + 1}"`, start);
  const part = html.slice(
    start,
    next === -1 ? html.indexOf("</section>", start) : next
  );
  return [...part.matchAll(/href="([^"]+)"/g)].map(m => m[1] as string);
}

describe("Vitrine do portal: cada área com a sua categoria", () => {
  test("categoria só na coluna do meio: ela muda, o destaque e a direita ficam como estavam", async () => {
    const base = site();
    const cat = base.categories.find(c =>
      base.posts.some(p => p.categoryId === c.id)
    );
    if (!cat) throw new Error("template sem categoria com posts");
    const before = await render(base);
    const after = await render(site([{}, { categorySlug: cat.slug }]));

    expect(areaLinks(after, 0)).toEqual(areaLinks(before, 0));
    expect(areaLinks(after, 2)).toEqual(areaLinks(before, 2));

    const slugOf = (href: string) => href.split("/").filter(Boolean).pop();
    const inCat = new Set(
      base.posts.filter(p => p.categoryId === cat.id).map(p => p.slug)
    );
    const middle = areaLinks(after, 1).map(slugOf);
    // Os primeiros cards da coluna são da categoria escolhida (o resto completa com outros, se faltar).
    expect(middle.length).toBeGreaterThan(0);
    expect(inCat.has(middle[0] as string)).toBe(true);
    expect(middle).not.toEqual(areaLinks(before, 1).map(slugOf));
  });

  test("bloco salvo sem áreas desenha igual ao de antes, com as 3 áreas marcadas para o editor", async () => {
    const html = await render(site());
    for (const i of [0, 1, 2]) expect(html).toContain(`data-sb-item="${i}"`);
  });

  test("destaque com 1 post e só a capa: sem slide, igual a antes", async () => {
    const html = await render(site());
    expect(html).not.toContain("data-si-car");
  });

  test("vários posts no destaque viram slide; links e cards continuam com os posts seguintes", async () => {
    const base = site();
    const html = await render(
      site(undefined, { leadCount: 3, leadSeconds: 4 })
    );
    expect(html).toContain("data-si-car");
    expect(html).toContain('data-delay="4000"');
    expect(slides(html)).toHaveLength(3);
    // O primeiro link embaixo do destaque é o 4º post (os 3 primeiros estão no slide).
    const newest = [...base.posts]
      .filter(p => p.status === "published")
      .sort((a, b) => (b.publishedAt ?? "").localeCompare(a.publishedAt ?? ""));
    const list = html.slice(html.indexOf("<ul>", html.indexOf("si-car-dots")));
    expect(list).toContain(`/${newest[3]?.slug}/`);
  });

  test("mais imagens do post: a capa e cada imagem extra viram slides do mesmo post", async () => {
    const s = site();
    const newest = [...s.posts]
      .filter(p => p.status === "published")
      .sort((a, b) =>
        (b.publishedAt ?? "").localeCompare(a.publishedAt ?? "")
      )[0];
    if (!newest) throw new Error("sem posts");
    newest.gallery = ["https://ex.com/2.jpg", "", "https://ex.com/3.jpg"];
    const html = await render(s);
    const imgs = slides(html);
    expect(imgs).toHaveLength(3);
    expect(imgs).toContain("https://ex.com/2.jpg");
    expect(imgs).toContain("https://ex.com/3.jpg");
  });
});
