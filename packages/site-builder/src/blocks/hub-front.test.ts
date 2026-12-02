import { describe, expect, test } from "bun:test";
import { createElement } from "react";
import { prerender } from "react-dom/static";
import type { Site } from "../model/index.js";
import { SiteRenderer } from "../renderer/SiteRenderer.js";
import { getTemplate } from "../templates/index.js";

/** Portal com a home só com a Vitrine, com as áreas dadas. */
function site(areas?: unknown[]): Site {
  const s: Site = structuredClone(getTemplate("portal-noticias")?.site as Site);
  const home = s.pages.find(p => p.slug === "");
  if (home)
    home.blocks = [
      { id: "vit", props: areas ? { areas } : {}, type: "hubFront" },
    ];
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
});
