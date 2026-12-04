import { describe, expect, test } from "bun:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { type AdSlot, migrateAds } from "../editor/ad-slots.js";
import type { Site } from "../model/index.js";
import { SiteRenderer } from "../renderer/SiteRenderer.js";
import { getTemplate } from "../templates/index.js";
import {
  type AdManager,
  type ManagedAd,
  postSlotId,
  serializeAdManager,
  slotAds,
} from "./ad-manager.js";
import { postAdHasMedia } from "./ads.js";

/** Portal com três faixas na home (blocos "Anúncio" ad-0, ad-1, ad-2) e os anúncios antigos no `adsConfig`. */
function portal(): { home: string; site: Site } {
  const site = getTemplate("portal-noticias")?.site;
  if (!site) throw new Error("template");
  const home = site.pages.find(p => p.slug === "");
  if (!home) throw new Error("home");
  home.blocks = ["ad-0", "ad-1", "ad-2"].map(id => ({
    id,
    props: { adName: id === "ad-2" ? "Anúncio 2" : "", size: "banner" },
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
            link: "https://dois",
            name: "Anúncio 2",
            pages: [`page:${home.id}`],
            src: "https://img/dois.png",
          },
          { link: "", pages: [], src: "https://img/antigo.png" },
        ],
        link: "https://padrao",
        seconds: 9,
      },
    }),
  };
  return { home: home.id, site };
}

const ad = (p: Partial<ManagedAd> & Pick<ManagedAd, "id" | "src">) =>
  ({
    active: true,
    format: "faixa",
    link: "",
    mode: "grupo",
    name: p.id,
    pages: [],
    pagesMode: "all",
    slotId: null,
    typeId: "T1",
    ...p,
  }) as ManagedAd;

const slotHtml = (html: string, id: string) => {
  const at = html.indexOf(`data-block-id="${id}"`);
  const next = html.indexOf('data-block-type="adSlot"', at + 30);
  return html.slice(at, next < 0 ? undefined : next);
};

describe("gerenciador de anúncios (theme.adManager)", () => {
  test("tipo alterna os anúncios nos espaços dele; avulso substitui; pausado e de outra página não entram", () => {
    const { home, site } = portal();
    const s = (b: string) => `page:${home}|${b}:banner`;
    const m: AdManager = {
      ads: [
        ad({ id: "A", link: "https://a", src: "https://img/a.png" }),
        ad({
          id: "B",
          pages: ["page:outra"],
          pagesMode: "some",
          src: "https://img/b.png",
        }),
        ad({ id: "C", src: "https://img/c.png", typeId: "T1" }),
        ad({
          id: "D",
          mode: "avulso",
          slotId: s("ad-2"),
          src: "https://img/d.png",
          typeId: null,
        }),
        ad({
          active: false,
          id: "E",
          mode: "avulso",
          slotId: s("ad-0"),
          src: "https://img/e.png",
          typeId: null,
        }),
      ],
      types: [
        {
          format: "faixa",
          id: "T1",
          name: "Tipo 1",
          slots: [s("ad-0"), s("ad-1"), s("ad-2")],
        },
      ],
    };
    site.theme.adManager = serializeAdManager(m);
    const html = renderToStaticMarkup(
      createElement(SiteRenderer, { path: "/", site })
    );
    const zero = slotHtml(html, "ad-0");
    expect(zero).toContain("a.png");
    expect(zero).toContain("c.png");
    expect(zero).not.toContain("b.png");
    expect(zero).not.toContain("e.png");
    // O modelo antigo (adsConfig, anúncio fixo do bloco) não vale mais.
    expect(zero).not.toContain("um.png");
    expect(zero).toContain(`data-ad-slot="${s("ad-0")}"`);
    const two = slotHtml(html, "ad-2");
    expect(two).toContain("d.png");
    expect(two).not.toContain("a.png");
    expect(two).not.toContain("dois.png");

    expect(slotAds(m, s("ad-2")).fixed?.id).toBe("D");
    expect(slotAds(m, s("ad-2"), "D").rotation.map(a => a.id)).toEqual([
      "A",
      "C",
    ]);
  });

  test("espaço sem anúncio some no site; anúncio de dentro do post segue o tipo do espaço do texto", () => {
    const { site } = portal();
    site.theme.adManager = serializeAdManager({ ads: [], types: [] });
    const html = renderToStaticMarkup(
      createElement(SiteRenderer, { path: "/", site })
    );
    expect(slotHtml(html, "ad-0")).not.toContain("<img");
    expect(postAdHasMedia(site, "postInline")).toBe(false);
    site.theme.adManager = serializeAdManager({
      ads: [ad({ format: "texto", id: "P", src: "https://img/p.png" })],
      types: [
        {
          format: "texto",
          id: "T1",
          name: "Tipo 1",
          slots: [postSlotId("postInline")],
        },
      ],
    });
    expect(postAdHasMedia(site, "postInline")).toBe(true);
    expect(postAdHasMedia(site, "postSide")).toBe(false);
  });

  test("conversão: um tipo por posição antiga, o rodízio vira anúncios do tipo e o anúncio fixo vira avulso", () => {
    const { home, site } = portal();
    const slot = (b: string): AdSlot => ({
      format: "faixa",
      id: `page:${home}|${b}:banner`,
      legacyKey: "banner",
      name: b,
      place: `page:${home}`,
      where: "",
    });
    const m = migrateAds(site, [slot("ad-0"), slot("ad-1"), slot("ad-2")]);
    expect(m.types).toHaveLength(1);
    expect(m.types[0]?.name).toBe("Tipo 1");
    expect(m.types[0]?.seconds).toBe(9);
    expect(m.types[0]?.slots).toHaveLength(3);
    const grupo = m.ads.filter(a => a.mode === "grupo");
    expect(grupo.map(a => a.name)).toEqual([
      "Anúncio 1",
      "Anúncio 2",
      "Anúncio 3",
    ]);
    expect(grupo[0]?.link).toBe("https://padrao");
    expect(grupo[1]?.link).toBe("https://dois");
    expect(grupo[1]?.pagesMode).toBe("some");
    expect(grupo[1]?.pages).toEqual([`page:${home}`]);
    const avulso = m.ads.filter(a => a.mode === "avulso");
    expect(avulso).toHaveLength(1);
    expect(avulso[0]?.slotId).toBe(`page:${home}|ad-2:banner`);
    expect(avulso[0]?.src).toBe("https://img/dois.png");
    // Mesmo anúncio antigo (rodízio e fixo) = mesmo nome.
    expect(avulso[0]?.name).toBe("Anúncio 2");
  });
});
