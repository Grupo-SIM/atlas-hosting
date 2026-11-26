import { describe, expect, test } from "bun:test";
import { createElement } from "react";
import { prerender } from "react-dom/static";
import type { Site } from "../model/index.js";
import { SiteRenderer } from "../renderer/SiteRenderer.js";
import { getTemplate } from "../templates/index.js";
import { adPagesOf, adPlaces } from "./ads.js";

/** Blog com anúncios ligados, um espaço de faixa no fim da home e da página "Categorias". */
function siteWithAds(items: unknown[]): Site {
  const site: Site = structuredClone(getTemplate("blog-viagens")?.site as Site);
  site.theme.ads = "on";
  site.theme.adsConfig = JSON.stringify({
    banner: { items, link: "https://padrao.com", seconds: 6 },
  });
  for (const page of site.pages)
    page.blocks.push({ id: `ad-${page.id}`, props: {}, type: "adSlot" });
  return site;
}

const pageId = (site: Site, slug: string) =>
  `page:${site.pages.find(p => p.slug === slug)?.id}`;

async function render(site: Site, path: string): Promise<string> {
  const { prelude } = await prerender(
    createElement(SiteRenderer, { path, site, skipFxRuntime: true })
  );
  return (await new Response(prelude).text()).replace(
    /<style[\s\S]*?<\/style>/g,
    ""
  );
}

describe("anúncio do site por página", () => {
  test("mídia marcada só para a home não aparece nas outras páginas", async () => {
    const base = siteWithAds([]);
    const site = siteWithAds([
      { src: "https://ex.com/todas.jpg" },
      { pages: [pageId(base, "")], src: "https://ex.com/so-home.jpg" },
    ]);
    const home = await render(site, "/");
    expect(home).toContain("https://ex.com/todas.jpg");
    expect(home).toContain("https://ex.com/so-home.jpg");
    const other = await render(site, "/categorias/");
    expect(other).toContain("https://ex.com/todas.jpg");
    expect(other).not.toContain("https://ex.com/so-home.jpg");
  });

  test("página sem nenhuma mídia marcada: o espaço some no site", async () => {
    const base = siteWithAds([]);
    const site = siteWithAds([
      { pages: [pageId(base, "")], src: "https://ex.com/so-home.jpg" },
    ]);
    expect(await render(site, "/categorias/")).not.toContain(
      'data-ad-key="banner"'
    );
  });

  test("link de cada mídia: com links diferentes, cada uma leva o seu", async () => {
    const site = siteWithAds([
      { src: "https://ex.com/a.jpg" },
      { link: "https://anunciante.com", src: "https://ex.com/b.jpg" },
    ]);
    const out = await render(site, "/");
    expect(out).toContain('href="https://padrao.com"');
    expect(out).toContain('href="https://anunciante.com"');
    expect(out).toContain("sb-ad-a");
  });

  test("mesmo link em todas: um link só em volta da caixa, como antes", async () => {
    const site = siteWithAds([
      { src: "https://ex.com/a.jpg" },
      { src: "https://ex.com/b.jpg" },
    ]);
    const out = await render(site, "/");
    expect(out).toContain('href="https://padrao.com"');
    expect(out).not.toContain("sb-ad-a");
  });

  test("página excluída deixa de contar: a mídia volta a valer em todas", () => {
    const site = siteWithAds([]);
    expect(adPagesOf(site, ["page:nao-existe"])).toEqual([]);
    const home = pageId(site, "");
    expect(adPagesOf(site, [home, "page:nao-existe"])).toEqual([home]);
    expect(adPlaces(site).map(p => p.value)).toContain(home);
  });
});
