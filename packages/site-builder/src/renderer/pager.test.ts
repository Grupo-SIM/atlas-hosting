import { describe, expect, test } from "bun:test";
import { createElement } from "react";
import { prerender } from "react-dom/static";
import { visiblePosts } from "../blocks/helpers.js";
import type { Site } from "../model/index.js";
import { getTemplate } from "../templates/index.js";
import {
  PAGER_ITEMS_JS,
  PAGER_MAX,
  pageCount,
  pagerItems,
  pagingOf,
} from "./pager.js";
import { SiteRenderer } from "./SiteRenderer.js";

describe("números da barra", () => {
  test("até 7 páginas, todas; com mais, a 1ª, a última e as vizinhas da atual", () => {
    expect(pagerItems(4, 1)).toEqual([1, 2, 3, 4]);
    expect(pagerItems(10, 1)).toEqual([1, 2, 3, 4, 0, 10]);
    expect(pagerItems(10, 5)).toEqual([1, 0, 4, 5, 6, 0, 10]);
    expect(pagerItems(10, 10)).toEqual([1, 0, 7, 8, 9, 10]);
  });

  test("o script do site numera igual ao renderer", () => {
    const js = new Function(`${PAGER_ITEMS_JS};return sbPagerItems`)() as (
      n: number,
      c: number
    ) => number[];
    for (let n = 1; n <= 16; n++)
      for (let c = 1; c <= n; c++) expect(js(n, c)).toEqual(pagerItems(n, c));
  });
});

describe("paginação ligada", () => {
  test("só com modo e posts por página válidos", () => {
    expect(pagingOf(undefined)).toBeNull();
    expect(pagingOf({ paging: "pages" })).toBeNull();
    expect(pagingOf({ paging: "more", per: 6 })).toEqual({
      mode: "more",
      per: 6,
    });
    expect(pagingOf({ paging: "pages", per: 500 })?.per).toBe(60);
  });

  test("páginas = posts ÷ posts por página, até o máximo", () => {
    expect(pageCount(25, 6)).toBe(5);
    expect(pageCount(6, 6)).toBe(1);
    expect(pageCount(0, 6)).toBe(0);
    expect(pageCount(10_000, 1)).toBe(PAGER_MAX);
  });
});

const render = async (mode: "edit" | "view", paging: "more" | "pages") => {
  const site: Site = structuredClone(getTemplate("blog-viagens")?.site as Site);
  const home = site.pages.find(p => p.slug === "");
  home?.blocks.push({
    id: "lista",
    posts: { paging, per: 2 },
    props: { limit: 2 },
    type: "postExplorer",
  });
  const { prelude } = await prerender(
    createElement(SiteRenderer, {
      mode,
      path: "/",
      site,
      skipFxRuntime: true,
    })
  );
  const html = (await new Response(prelude).text()).replace(
    /<style[\s\S]*?<\/style>/g,
    ""
  );
  return { html, site };
};

describe("bloco com paginação", () => {
  test("no site, as outras páginas vêm escondidas logo depois, cada uma com os posts seguintes", async () => {
    const { html, site } = await render("view", "pages");
    const total = visiblePosts(site, "view").length;
    const pages = Math.ceil(total / 2);
    expect(pages).toBeGreaterThan(1);
    expect(html).toContain(`data-pages="${pages}"`);
    expect(html).toContain('data-sb-pager="pages"');
    const copies = html.match(/data-block-id="lista"[^>]*data-sb-page="\d+"/g);
    expect(copies?.length).toBe(pages - 1);
    // A 2ª página mostra o 3º post (o 1º e o 2º ficam na 1ª).
    const third = visiblePosts(site, "view")[2];
    const page2 = html.slice(html.indexOf('data-sb-page="2"'));
    expect(page2).toContain(`/${third?.slug}/`);
  });

  test("no editor, só a 1ª página com a barra à mostra; “Carregar mais” vira o botão", async () => {
    const { html } = await render("edit", "more");
    expect(html).not.toContain("data-sb-page=");
    expect(html).toMatch(/<nav[^>]*data-sb-pager="more"(?![^>]*hidden)/);
    expect(html).toContain("Carregar mais");
  });
});
