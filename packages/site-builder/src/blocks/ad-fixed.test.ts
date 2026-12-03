import { describe, expect, test } from "bun:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { SiteRenderer } from "../renderer/SiteRenderer.js";
import { getTemplate } from "../templates/index.js";

/** Site do portal com três espaços de faixa na home: fixo no 1, fixo no 2 e rodízio. */
function siteWith(adNames: string[]) {
  const site = getTemplate("portal-noticias")?.site;
  if (!site) throw new Error("template");
  const home = site.pages.find(p => p.slug === "");
  if (!home) throw new Error("home");
  home.blocks = adNames.map((adName, i) => ({
    id: `ad-${i}`,
    props: { adName, size: "banner" },
    type: "adSlot",
  }));
  site.theme = {
    ...site.theme,
    ads: "on",
    adsConfig: JSON.stringify({
      banner: {
        items: [
          { link: "", name: "Anúncio 1", pages: [], src: "https://img/um.png" },
          {
            link: "",
            name: "Anúncio 2",
            pages: [],
            src: "https://img/dois.png",
          },
        ],
        link: "",
        seconds: 6,
      },
    }),
  };
  return site;
}

const slotHtml = (html: string, id: string) => {
  const at = html.indexOf(`data-block-id="${id}"`);
  const next = html.indexOf('data-block-type="adSlot"', at + 30);
  return html.slice(at, next < 0 ? undefined : next);
};

describe("espaço de anúncio com anúncio fixo", () => {
  test("cada espaço mostra só o anúncio dele; o rodízio mostra todos", () => {
    const html = renderToStaticMarkup(
      createElement(SiteRenderer, {
        path: "/",
        site: siteWith(["Anúncio 1", "Anúncio 2", ""]),
      })
    );
    const one = slotHtml(html, "ad-0");
    const two = slotHtml(html, "ad-1");
    const all = slotHtml(html, "ad-2");
    expect(one).toContain("um.png");
    expect(one).not.toContain("dois.png");
    expect(two).toContain("dois.png");
    expect(two).not.toContain("um.png");
    expect(all).toContain("um.png");
    expect(all).toContain("dois.png");
  });
});
