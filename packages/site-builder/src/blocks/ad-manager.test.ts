import { describe, expect, test } from "bun:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { type AdSlot, migrateAds } from "../editor/ad-slots.js";
import type { Site } from "../model/index.js";
import { FLOW_FIT_JS } from "../renderer/flow-fit.js";
import { FX_RUNTIME } from "../renderer/fx-runtime.js";
import { SiteRenderer } from "../renderer/SiteRenderer.js";
import { getTemplate } from "../templates/index.js";
import {
  type AdManager,
  adManagerOf,
  adSlides,
  adsOfType,
  isFreeSlot,
  MAX_AD_SLIDES,
  type ManagedAd,
  postSlotId,
  removeAdType,
  serializeAdManager,
  slotAds,
  slotMedia,
} from "./ad-manager.js";
import {
  adShapes,
  postAdHasMedia,
  SIDE_FIT_MAX,
  spotShapeSize,
  withAdShape,
} from "./ads.js";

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

describe("anúncio com várias imagens (slide)", () => {
  const slot = "page:h|ad-0:banner";
  const types = [
    {
      format: "faixa" as const,
      id: "T1",
      name: "Tipo 1",
      seconds: 8,
      slots: [slot],
    },
  ];

  test("cada imagem entra na sequência com os segundos do anúncio; o de uma imagem só usa os do tipo", () => {
    const m: AdManager = {
      ads: [
        ad({
          extra: [{ src: "https://img/a2.png" }, { src: "https://img/a3.png" }],
          id: "A",
          link: "https://a",
          seconds: 3,
          src: "https://img/a1.png",
        }),
        ad({ id: "B", src: "https://img/b.png" }),
      ],
      types,
    };
    const { items } = slotMedia(m, slot);
    expect(items.map(i => [i.src, i.seconds, i.link])).toEqual([
      ["https://img/a1.png", 3, "https://a"],
      ["https://img/a2.png", 3, "https://a"],
      ["https://img/a3.png", 3, "https://a"],
      ["https://img/b.png", 8, ""],
    ]);
  });

  test("gravado e lido de volta: imagens vazias saem, no máximo 10, segundos entre 2 e 60", () => {
    const extra = Array.from({ length: 15 }, (_, i) => ({
      src: `https://img/${i}.png`,
    }));
    const raw = serializeAdManager({
      ads: [
        ad({
          extra: [{ src: " " }, ...extra],
          id: "A",
          seconds: 999,
          src: "https://img/a.png",
        }),
      ],
      types,
    });
    const back = adManagerOf({ adManager: raw })?.ads[0];
    expect(back?.seconds).toBe(60);
    expect(back && adSlides(back).length).toBe(MAX_AD_SLIDES);
    expect(back?.extra?.[0]?.src).toBe("https://img/0.png");
    // Anúncio antigo (sem extra): uma imagem, como antes.
    const old = adManagerOf({
      adManager: serializeAdManager({
        ads: [ad({ id: "B", src: "https://img/b.png" })],
        types,
      }),
    })?.ads[0];
    expect(old?.extra).toBeUndefined();
    expect(old && adSlides(old)).toEqual([
      { link: "", src: "https://img/b.png" },
    ]);
  });

  test("no site: os segundos em cada imagem e a barrinha com um traço por imagem; uma imagem só, sem barrinha", () => {
    const { home, site } = portal();
    const s = (b: string) => `page:${home}|${b}:banner`;
    site.theme.adManager = serializeAdManager({
      ads: [
        ad({
          extra: [
            { frame: { x: 50, y: 100, zoom: 1.5 }, src: "https://img/s2.png" },
            { src: "https://img/s3.png" },
          ],
          id: "S",
          mode: "avulso",
          seconds: 4,
          slotId: s("ad-0"),
          src: "https://img/s1.png",
          typeId: null,
        }),
        ad({
          id: "U",
          mode: "avulso",
          slotId: s("ad-1"),
          src: "https://img/u.png",
          typeId: null,
        }),
      ],
      types: [],
    });
    const html = renderToStaticMarkup(
      createElement(SiteRenderer, { path: "/", site })
    );
    const zero = slotHtml(html, "ad-0");
    expect(
      zero.match(/class="sb-ad-item[^"]*"[^>]*data-sec="4"/g)?.length
    ).toBe(3);
    expect(zero).toMatch(
      /<span aria-hidden="true" class="sb-ad-bar">(<i><\/i>){3}<\/span>/
    );
    // O enquadramento de cada imagem do slide (passo 2 do modal) vai junto: aqui a 2ª encostada embaixo, com zoom.
    expect(zero).toMatch(
      /object-position:50% 100%;transform:scale\(1\.5\)[^"]*"[^>]*src="https:\/\/img\/s2\.png"|src="https:\/\/img\/s2\.png"[^>]*object-position:50% 100%/
    );
    const one = slotHtml(html, "ad-1");
    expect(one).toContain("u.png");
    expect(one).not.toContain("sb-ad-bar");
  });

  test("cada imagem do slide tem o seu link e o seu nome; a gravada antes, sem link, fica com o do anúncio", () => {
    const { home, site } = portal();
    const slot = `page:${home}|ad-0:banner`;
    const m: AdManager = {
      ads: [
        ad({
          extra: [
            { link: "https://coop", name: "Coop", src: "https://img/coop.png" },
            { link: "", src: "https://img/sem.png" },
            { src: "https://img/antiga.png" },
          ],
          id: "A",
          link: "https://rim",
          mode: "avulso",
          name: "Topo da home",
          slideName: "Hospital do RIM",
          slotId: slot,
          src: "https://img/rim.png",
          typeId: null,
        }),
      ],
      types: [],
    };
    // Gravado e lido de volta: os links e nomes de cada imagem ficam.
    const back = adManagerOf({ adManager: serializeAdManager(m) });
    if (!back) throw new Error("não leu");
    const a = back.ads[0];
    expect(a && adSlides(a).map(x => [x.name, x.link])).toEqual([
      ["Hospital do RIM", "https://rim"],
      ["Coop", "https://coop"],
      [undefined, ""],
      [undefined, "https://rim"],
    ]);
    expect(slotMedia(back, slot).items.map(i => [i.name, i.link])).toEqual([
      ["Hospital do RIM", "https://rim"],
      ["Coop", "https://coop"],
      ["Topo da home", ""],
      ["Topo da home", "https://rim"],
    ]);
    // No site: links diferentes, cada imagem dentro do seu link (a sem link, sem).
    site.theme.adManager = serializeAdManager(back);
    const zero = slotHtml(
      renderToStaticMarkup(createElement(SiteRenderer, { path: "/", site })),
      "ad-0"
    );
    expect(zero).toMatch(/<a [^>]*href="https:\/\/rim"[^>]*>[\s\S]*?rim\.png/);
    expect(zero).toMatch(
      /<a [^>]*href="https:\/\/coop"[^>]*>[\s\S]*?coop\.png/
    );
    expect(zero).toMatch(
      /<div class="sb-ad-item sb-ad-a"[^>]*><img[^>]*sem\.png/
    );
  });
});

describe("excluir tipo de espaço", () => {
  const m: AdManager = {
    ads: [
      {
        id: "a1",
        link: "",
        mode: "grupo",
        name: "CDL",
        pages: [],
        pagesMode: "all",
        slotId: null,
        src: "/x.png",
        typeId: "t6",
      },
    ],
    types: [
      {
        format: "texto",
        id: "t6",
        name: "Tipo 6",
        slots: [postSlotId("postInline")],
      },
      { format: "texto", id: "t7", name: "Tipo 7", slots: [] },
    ],
  } as unknown as AdManager;

  test("tipo sem anúncio sai; os outros ficam iguais", () => {
    expect(adsOfType(m, "t7")).toBe(0);
    const out = removeAdType(m, "t7");
    expect(out?.types.map(t => t.id)).toEqual(["t6"]);
    expect(out?.ads).toBe(m.ads);
  });

  test("tipo com anúncio (ou que não existe) não sai", () => {
    expect(adsOfType(m, "t6")).toBe(1);
    expect(removeAdType(m, "t6")).toBeNull();
    expect(removeAdType(m, "nao-existe")).toBeNull();
  });
});

describe("coluna lateral do feed completa a altura com anúncios", () => {
  test("espaços extras (4º, 5º…) usam o tipo da 1ª lateral da coluna; os além da escolha ficam marcados", () => {
    const { home, site } = portal();
    const page = site.pages.find(p => p.id === home);
    if (!page) throw new Error("home");
    page.blocks = [
      { id: "nf", props: { limit: 8, skip: 0 }, type: "newsFeed" },
    ];
    const s = (spot: string) => `page:${home}|nf:${spot}`;
    const m: AdManager = {
      ads: [
        ad({ format: "lateral", id: "L1", src: "https://img/lat-um.png" }),
        ad({ format: "lateral", id: "L2", src: "https://img/lat-dois.png" }),
      ],
      types: [
        { format: "lateral", id: "T1", name: "Tipo 1", slots: [s("side")] },
      ],
    };
    site.theme = {
      ...site.theme,
      adManager: serializeAdManager(m),
      adsSide: "2",
    };
    // fora da coluna (sem tipo, sem coluna) continua vazio; o 4º e o 2º herdam o tipo da 1ª
    expect(slotAds(m, s("side4")).rotation.map(a => a.id)).toEqual([
      "L1",
      "L2",
    ]);
    expect(slotAds(m, s("side2")).type?.id).toBe("T1");
    expect(slotAds(m, `page:${home}|outro:banner`).type).toBeNull();

    const html = renderToStaticMarkup(
      createElement(SiteRenderer, { path: "/", site })
    );
    const boxes = html.split('class="sb-news-sidead"').length - 1;
    expect(boxes).toBe(SIDE_FIT_MAX);
    // escolhidos: 2; os outros só aparecem se couberem ao lado das notícias
    expect(html.match(/class="sb-news-sidead" data-extra=""/g)?.length).toBe(
      SIDE_FIT_MAX - 2
    );
    const fourth = html.slice(html.indexOf(`data-ad-slot="${s("side4")}"`));
    expect(fourth.slice(0, 2000)).toContain("lat-");
  });
});

describe("espaços livres: lugares vazios do template que recebem anúncio", () => {
  /** Home do portal com os blocos dados e um tipo de lateral (com 2 anúncios) na coluna do 1º feed. */
  function setup(blocks: Site["pages"][number]["blocks"], adsSide = "1") {
    const { home, site } = portal();
    const page = site.pages.find(p => p.id === home);
    if (!page) throw new Error("home");
    page.blocks = blocks;
    const s = (spot: string) => `page:${home}|${spot}`;
    const m: AdManager = {
      ads: [
        ad({
          format: "faixa",
          id: "F1",
          src: "https://img/faixa.png",
          typeId: "TF",
        }),
        ad({ format: "lateral", id: "L1", src: "https://img/lat-um.png" }),
        ad({ format: "lateral", id: "L2", src: "https://img/lat-dois.png" }),
        ad({
          format: "quadrado",
          id: "Q1",
          src: "https://img/quad.png",
          typeId: "TQ",
        }),
      ],
      types: [
        {
          format: "faixa",
          id: "TF",
          name: "Tipo F",
          slots: [s("ad-0:banner")],
        },
        { format: "lateral", id: "T1", name: "Tipo 1", slots: [s("nf:side")] },
        // quadrado só em outra página: não vale aqui
        {
          format: "quadrado",
          id: "TQ",
          name: "Tipo Q",
          slots: ["page:outra|x:free"],
        },
      ],
    };
    site.theme = { ...site.theme, adManager: serializeAdManager(m), adsSide };
    return { home, m, s, site };
  }
  const COL = ["lateral", "quadrado"] as const;

  test("sem tipo, mostra os anúncios do formato que já aparecem na página; o extra da coluna segue o 1º", () => {
    const { m, s } = setup([]);
    const free = slotAds(m, s("nf2:free"), null, COL);
    expect(free.auto).toBe(true);
    expect(free.format).toBe("lateral");
    expect(free.rotation.map(a => a.id)).toEqual(["L1", "L2"]);
    // só quadrado: o tipo de quadrado não tem espaço nesta página → vazio
    expect(slotAds(m, s("sv:free"), null, ["quadrado"]).rotation).toEqual([]);
    // aceita a lateral (portal em 300 × 250): entra
    expect(slotAds(m, s("sv:free"), null, ["quadrado", "lateral"]).format).toBe(
      "lateral"
    );
    // espaço comum (não livre) sem tipo continua vazio
    expect(slotAds(m, s("outro:side"), null, COL).rotation).toEqual([]);
    // a coluna livre com o 1º num tipo: os de baixo seguem o tipo dele
    const own: AdManager = {
      ...m,
      types: [
        ...m.types,
        { format: "quadrado", id: "TQ2", name: "Q2", slots: [s("nf2:free")] },
      ],
    };
    expect(slotAds(own, s("nf2:free3"), null, COL).type?.id).toBe("TQ2");
    expect(slotAds(own, s("nf2:free3"), null, COL).format).toBe("quadrado");
  });

  test("a conversão dos anúncios antigos não põe espaço livre em tipo nenhum", () => {
    const { site } = setup([]);
    const slots: AdSlot[] = [
      {
        format: "lateral",
        id: "page:h|a:side",
        legacyKey: "side",
        name: "L",
        place: "page:h",
        where: "",
      },
      {
        accepts: ["lateral", "quadrado"],
        format: "lateral",
        id: "page:h|b:free",
        legacyKey: "side",
        name: "L2",
        place: "page:h",
        where: "",
      },
    ];
    const out = migrateAds(site, slots);
    expect(out.types.flatMap(t => t.slots)).toEqual(["page:h|a:side"]);
  });

  test("no site: coluna livre ao lado do feed sem “mais lidas”, quadrado dos vídeos, vitrine e faixa de jogos", () => {
    const { site } = setup(
      [
        { id: "ad-0", props: { size: "banner" }, type: "adSlot" },
        { id: "nf", props: { limit: 3, skip: 0 }, type: "newsFeed" },
        { id: "sj", props: { auto: "yes" }, type: "scoreStrip" },
        // 3º cartão da vitrine excluído no editor (oculto): a célula dele fica vazia
        {
          elStyles: { "1.3": { display: "none" } },
          id: "mo",
          props: { categorySlug: "" },
          type: "mosaic",
        },
        { id: "sv", props: { title: "Vídeos curtos" }, type: "shortVideos" },
        {
          id: "nf2",
          props: { limit: 6, showSide: "no", skip: 3 },
          type: "newsFeed",
        },
      ],
      "3"
    );
    const sv = site.pages[0]?.blocks.find(b => b.id === "sv");
    if (sv)
      sv.props.items = [{ image: "https://img/v.png", title: "V", url: "#" }];
    const html = renderToStaticMarkup(
      createElement(SiteRenderer, { path: "/", site })
    );
    const at = (spot: string) => {
      const i = html.indexOf(
        `data-ad-slot="page:${site.pages[0]?.id}|${spot}"`
      );
      return i < 0 ? "" : html.slice(html.lastIndexOf("<div", i), i + 1500);
    };
    // coluna livre: até 12 espaços, só o 1º "escolhido" (os outros, se couberem); com a lateral
    expect(at("nf2:free")).toContain("lat-");
    expect(at("nf2:free")).toContain('data-ad-accepts="lateral quadrado"');
    expect(html.match(/data-ad-slot="[^"]*nf2:free\d*"/g)?.length).toBe(
      SIDE_FIT_MAX
    );
    // vídeos curtos e vitrine: quadrado (a lateral em 300 × 250 entra)
    expect(at("sv:free")).toContain("sb-ad sb-ad-square");
    expect(at("sv:free")).toContain("lat-");
    expect(at("mo:free")).toContain("sb-ad sb-ad-square");
    expect(html).not.toContain("mo:free2");
    // faixa de jogos sem jogos: a faixa larga, depois do aviso
    expect(at("sj:free")).toContain("faixa.png");
    expect(at("sj:free")).toContain("sb-ad sb-ad-banner");
  });

  test("retângulo na lateral: onde só cabe o quadrado fica vazio (e o site não ganha caixa nenhuma)", () => {
    const { site } = setup(
      [
        { id: "nf", props: { limit: 3, skip: 0 }, type: "newsFeed" },
        { id: "sv", props: { title: "Vídeos curtos" }, type: "shortVideos" },
      ],
      "1"
    );
    const sv = site.pages[0]?.blocks.find(b => b.id === "sv");
    if (sv)
      sv.props.items = [{ image: "https://img/v.png", title: "V", url: "#" }];
    const html = renderToStaticMarkup(
      createElement(SiteRenderer, { path: "/", site })
    );
    expect(html).not.toContain("sv:free");
    expect(html).not.toContain('class="sb-container sb-shorts sb-shorts-ad"');
    // no editor o espaço aparece vazio, para escolher
    const edit = renderToStaticMarkup(
      createElement(SiteRenderer, { mode: "edit", path: "/", site })
    );
    expect(edit).toContain("sv:free");
  });

  test("espaço da coluna da direita troca entre quadrado e retângulo grande (theme.adsShapes); onde só cabe o quadrado, não", () => {
    const { s, site } = setup(
      [
        { id: "nf", props: { limit: 3, skip: 0 }, type: "newsFeed" },
        { id: "sv", props: { title: "Vídeos curtos" }, type: "shortVideos" },
      ],
      "2"
    );
    const sv = site.pages[0]?.blocks.find(b => b.id === "sv");
    if (sv)
      sv.props.items = [{ image: "https://img/v.png", title: "V", url: "#" }];
    const draw = (theme: Record<string, string>) => {
      const html = renderToStaticMarkup(
        createElement(SiteRenderer, {
          mode: "edit",
          path: "/",
          site: { ...site, theme },
        })
      );
      return (spot: string) => {
        const i = html.indexOf(`data-ad-slot="${s(spot)}"`);
        return i < 0 ? "" : html.slice(html.lastIndexOf("<div", i), i);
      };
    };
    // coluna em 2 quadrados: cada espaço é um quadrado que pode virar retângulo
    const before = draw(site.theme);
    expect(before("nf:side2")).toContain('data-ad-shape="quadrado"');
    expect(before("nf:side2")).not.toContain("sb-ad-tall");
    // ao lado dos vídeos curtos só cabe o quadrado: sem troca
    expect(before("sv:free")).toContain("sb-ad sb-ad-square");
    expect(before("sv:free")).not.toContain("data-ad-shape");

    // o 2º vira retângulo grande (o lugar de dois quadrados); os outros continuam quadrados
    const tall = draw({
      ...site.theme,
      adsShapes: withAdShape(site.theme, s("nf:side2"), "retangulo"),
    });
    expect(tall("nf:side2")).toContain('class="sb-ad sb-ad-side sb-ad-tall"');
    expect(tall("nf:side2")).toContain('data-ad-shape="retangulo"');
    expect(tall("nf:side3")).toContain('data-ad-shape="quadrado"');

    // coluna em retângulo (adsSide 1): o espaço pode virar quadrado
    const rect = { ...site.theme, adsSide: "1" };
    expect(draw(rect)("nf:side3")).toContain('data-ad-shape="retangulo"');
    const sq = draw({
      ...rect,
      adsShapes: withAdShape(rect, s("nf:side3"), "quadrado"),
    });
    expect(sq("nf:side3")).toContain('class="sb-ad sb-ad-square"');
    expect(sq("nf:side3")).toContain('data-ad-shape="quadrado"');
  });

  test("formas guardadas: JSON estragado ou valor estranho não quebram, e o tamanho de cada forma", () => {
    expect(adShapes({ adsShapes: "{" })).toEqual({});
    expect(
      adShapes({ adsShapes: '{"a":"retangulo","b":"circulo","c":"quadrado"}' })
    ).toEqual({ a: "retangulo", c: "quadrado" });
    expect(
      JSON.parse(
        withAdShape({ adsShapes: '{"a":"retangulo"}' }, "a", "quadrado")
      )
    ).toEqual({ a: "quadrado" });
    const theme = { adsSide: "2", variant: "portal" };
    expect(spotShapeSize(theme, "quadrado")).toEqual({ h: 300, w: 300 });
    expect(spotShapeSize({ ...theme, adsSide: "3" }, "quadrado")).toEqual({
      h: 250,
      w: 300,
    });
    expect(spotShapeSize(theme, "retangulo")).toEqual({ h: 600, w: 300 });
  });

  test("coluna que continua ao lado dos blocos de baixo (sideFlow): ela desce até o fim da direita vazia, sem espaço livre por cima", () => {
    const { site } = setup(
      [
        {
          id: "nf",
          props: { limit: 3, sideFlow: "yes", skip: 0 },
          type: "newsFeed",
        },
        { id: "sv", props: { title: "Vídeos curtos" }, type: "shortVideos" },
        {
          id: "nf2",
          props: { limit: 6, showSide: "no", skip: 3 },
          type: "newsFeed",
        },
      ],
      "3"
    );
    const sv = site.pages[0]?.blocks.find(b => b.id === "sv");
    if (sv)
      sv.props.items = [{ image: "https://img/v.png", title: "V", url: "#" }];
    const edit = renderToStaticMarkup(
      createElement(SiteRenderer, { mode: "edit", path: "/", site })
    );
    // nada de espaço livre na direita dos blocos de baixo (a coluna de cima passa ali)
    expect(edit).not.toContain("sv:free");
    expect(edit).not.toMatch(/nf2:free\d*"/);
    // a coluna de cima tem todos os espaços que podem caber (o script mede a altura) …
    expect(edit).toMatch(
      /class="sb-news-sidecol"[^>]*data-fit=""[^>]*data-flow=""/
    );
    expect(edit.match(/data-ad-slot="[^"]*\|nf:side\d*"/g)?.length).toBe(
      SIDE_FIT_MAX
    );
    // … e os blocos de baixo marcam até onde a direita fica vazia
    expect(edit).toMatch(
      /<section class="sb-container sb-shorts" data-side-free=""/
    );
    expect(edit).toMatch(
      /class="sb-news-feed" data-repeat-list="" data-side-free=""/
    );
    // a faixa larga do fim fica no feed de baixo, não no da coluna que continua
    expect(edit).not.toContain("nf:freebanner");
    expect(edit).toContain("nf2:freebanner");
    // sem anúncios ligados, nada muda
    const off = { ...site, theme: { ...site.theme, ads: "off" } };
    const offHtml = renderToStaticMarkup(
      createElement(SiteRenderer, { mode: "edit", path: "/", site: off })
    );
    expect(offHtml).not.toContain("data-side-free");
  });

  test("faixas “No meio do texto” entre as notícias (a cada 4) e faixa larga no fim da lista", () => {
    const { home, m, site } = setup([
      {
        id: "nf2",
        props: { limit: 9, showSide: "no", skip: 0 },
        type: "newsFeed",
      },
    ]);
    const edit = renderToStaticMarkup(
      createElement(SiteRenderer, { mode: "edit", path: "/", site })
    );
    // depois da 4ª e da 8ª notícia (não depois da última), dentro da linha, no formato "No meio do texto"
    const strips = edit.match(/data-ad-slot="[^"]*nf2:freetext\d*"/g) ?? [];
    expect(strips).toEqual([
      `data-ad-slot="page:${home}|nf2:freetext"`,
      `data-ad-slot="page:${home}|nf2:freetext2"`,
    ]);
    const at = (spot: string) => {
      const i = edit.indexOf(`data-ad-slot="page:${home}|${spot}"`);
      return edit.slice(edit.lastIndexOf("<div", i), i + 600);
    };
    expect(at("nf2:freetext")).toContain('data-ad-format="texto"');
    expect(at("nf2:freetext")).toContain("sb-ad sb-ad-banner");
    expect(edit).toContain("No meio do texto — sem anúncio");
    expect(isFreeSlot(`page:${home}|nf2:freetext2`)).toBe(true);
    expect(isFreeSlot(`page:${home}|nf2:freebanner`)).toBe(true);
    // a faixa larga do fim mostra sozinha os anúncios de faixa da página
    expect(at("nf2:freebanner")).toContain("faixa.png");
    // no site, a faixa do meio só aparece com anúncio "No meio do texto" nela
    const view = renderToStaticMarkup(
      createElement(SiteRenderer, { path: "/", site })
    );
    expect(view).not.toContain("freetext");
    expect(view).toContain("nf2:freebanner");
    const withText: AdManager = {
      ...m,
      ads: [
        ...m.ads,
        ad({
          format: "texto",
          id: "TX",
          mode: "avulso",
          slotId: `page:${home}|nf2:freetext2`,
          src: "https://img/texto.png",
          typeId: null,
        }),
      ],
    };
    site.theme = { ...site.theme, adManager: serializeAdManager(withText) };
    const view2 = renderToStaticMarkup(
      createElement(SiteRenderer, { path: "/", site })
    );
    expect(view2).toContain("texto.png");
    expect(view2).not.toContain(`nf2:freetext"`);
  });

  test("o script que estica a coluna é JavaScript válido (no site e no editor)", () => {
    expect(() => new Function(FLOW_FIT_JS)).not.toThrow();
    expect(FX_RUNTIME).toContain("window.sbFlowFit=function");
    expect(() => new Function(FX_RUNTIME)).not.toThrow();
  });

  test("quadrado posto numa lateral da coluna: o espaço vira quadrado", () => {
    const { home, m, site } = setup([
      { id: "nf", props: { limit: 8, skip: 0 }, type: "newsFeed" },
    ]);
    const fixed: AdManager = {
      ...m,
      ads: [
        ...m.ads,
        ad({
          format: "quadrado",
          id: "QX",
          mode: "avulso",
          slotId: `page:${home}|nf:side2`,
          src: "https://img/quad-avulso.png",
          typeId: null,
        }),
      ],
    };
    site.theme = { ...site.theme, adManager: serializeAdManager(fixed) };
    const html = renderToStaticMarkup(
      createElement(SiteRenderer, { path: "/", site })
    );
    const i = html.indexOf(`data-ad-slot="page:${home}|nf:side2"`);
    const box = html.slice(html.lastIndexOf("<div", i), i + 400);
    expect(box).toContain("sb-ad sb-ad-square");
    expect(box).toContain('data-ad-format="lateral"');
  });
});
