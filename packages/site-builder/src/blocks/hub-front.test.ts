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
  // Até a próxima área (as áreas não ficam umas dentro das outras).
  const next = html.indexOf("data-sb-item=", start + 1);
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

  test("destaque e cards de baixo são áreas separadas: a categoria de um não muda o outro", async () => {
    const base = site();
    const cat = base.categories.find(c =>
      base.posts.some(p => p.categoryId === c.id)
    );
    if (!cat) throw new Error("template sem categoria com posts");
    const inCat = new Set(
      base.posts.filter(p => p.categoryId === cat.id).map(p => `/${p.slug}/`)
    );
    const before = await render(base);

    // Categoria só no destaque: o destaque muda, os cards de baixo não.
    const onlyLead = await render(site([{ categorySlug: cat.slug }]));
    expect(inCat.has(areaLinks(onlyLead, 0)[0] as string)).toBe(true);
    expect(areaLinks(onlyLead, 3).length).toBeGreaterThan(0);
    for (const link of areaLinks(onlyLead, 3)) {
      // os cards continuam com todas as categorias, sem repetir o que o destaque mostra
      expect(areaLinks(onlyLead, 0)).not.toContain(link);
    }
    expect(areaLinks(onlyLead, 1)).toEqual(areaLinks(before, 1));

    // Categoria só nos cards: os cards mudam, o destaque não.
    const onlyCards = await render(
      site([{}, {}, {}, { categorySlug: cat.slug }])
    );
    expect(areaLinks(onlyCards, 0)).toEqual(areaLinks(before, 0));
    expect(inCat.has(areaLinks(onlyCards, 3)[0] as string)).toBe(true);
  });

  test("sem nada escolhido, os cards de baixo continuam os posts seguintes ao destaque, como antes", async () => {
    const html = await render(site());
    const newest = [...site().posts]
      .filter(p => p.status === "published")
      .sort((a, b) => (b.publishedAt ?? "").localeCompare(a.publishedAt ?? ""));
    // destaque = 1º, links = 2º a 4º, cards a partir do 5º
    expect(areaLinks(html, 3)[0]).toBe(`/${newest[4]?.slug}/`);
  });
});

describe("Vitrine: foto e as 3 manchetes passam juntas", () => {
  const catWithPosts = (s: Site) => {
    const counts = new Map<string, number>();
    for (const p of s.posts)
      if (p.categoryId && p.status === "published")
        counts.set(p.categoryId, (counts.get(p.categoryId) ?? 0) + 1);
    const best = [...counts].sort((a, b) => b[1] - a[1])[0];
    const cat = s.categories.find(c => c.id === best?.[0]);
    if (!cat) throw new Error("template sem categoria com posts");
    return cat;
  };

  test("um slide por matéria; a lista tem todas, à mostra só as 3 seguintes à da foto", async () => {
    const html = await render(
      site(undefined, { leadMode: "rotate", rotateCount: 6 })
    );
    expect(html).toContain('data-follow="1"');
    const start = html.indexOf("data-sb-follow");
    const list = html.slice(start, html.indexOf("</ul>", start));
    const items = [...list.matchAll(/<li([^>]*)>/g)].map(m => m[1] as string);
    expect(items).toHaveLength(6);
    // A 1ª está na foto; as 3 seguintes aparecem; as outras esperam a vez.
    expect(items.map(a => a.includes("data-off"))).toEqual([
      true,
      false,
      false,
      false,
      true,
      true,
    ]);
    expect(items[1]).toContain("order:1");
    // Os slides são das mesmas matérias, na mesma ordem (o slide diz qual é a sua).
    const track = html.slice(
      html.indexOf("si-car-track"),
      html.indexOf("si-car-arrow")
    );
    expect([...track.matchAll(/data-post="(\d+)"/g)].map(m => m[1])).toEqual([
      "0",
      "1",
      "2",
      "3",
      "4",
      "5",
    ]);
  });

  test("puxa da categoria do destaque e completa com outras se ela tiver poucas", async () => {
    const base = site();
    const cat = catWithPosts(base);
    const inCat = base.posts
      .filter(p => p.categoryId === cat.id && p.status === "published")
      .map(p => `/${p.slug}/`);
    const html = await render(
      site([{ categorySlug: cat.slug }], {
        leadMode: "rotate",
        rotateCount: inCat.length + 2,
      })
    );
    const start = html.indexOf("data-sb-follow");
    const list = html.slice(start, html.indexOf("</ul>", start));
    const hrefs = [...list.matchAll(/href="([^"]+)"/g)].map(
      m => m[1] as string
    );
    expect(hrefs).toHaveLength(inCat.length + 2);
    expect(new Set(hrefs.slice(0, inCat.length))).toEqual(new Set(inCat));
    expect(new Set(hrefs).size).toBe(hrefs.length);
  });

  test("padrão continua 'só a foto passa' (sites salvos não mudam)", async () => {
    const html = await render(site());
    expect(html).not.toContain("data-sb-follow");
    expect(html).not.toContain("data-off");
  });
});
