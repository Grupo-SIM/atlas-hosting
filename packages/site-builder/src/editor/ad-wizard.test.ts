import { describe, expect, test } from "bun:test";
import { globalAds, postAdMedia } from "../blocks/ads.js";
import type { Site } from "../model/index.js";
import {
  listAds,
  nameAd,
  nextAdName,
  removeAd,
  renameFixedSlots,
  saveWizardAd,
  type WizardAd,
} from "./ad-wizard.js";

const site = (adsConfig = "{}"): Site =>
  ({
    categories: [],
    id: "s",
    menu: [],
    name: "Site",
    pages: [
      { blocks: [], id: "home", slug: "", title: "Início" },
      { blocks: [], id: "pol", slug: "politica", title: "Política" },
    ],
    posts: [],
    theme: { adsConfig, variant: "portal" },
  }) as unknown as Site;

const ad = (over: Partial<WizardAd> = {}): WizardAd => ({
  all: false,
  assign: { "page:home": "banner" },
  link: "https://loja.com",
  name: "Anúncio 1",
  position: "banner",
  src: "https://img/a.png",
  ...over,
});

const withConfig = (s: Site, adsConfig: string): Site => ({
  ...s,
  theme: { ...s.theme, adsConfig },
});

describe("assistente de anúncios", () => {
  test("anúncio numa página: mídia na posição, com a página, o link e o nome", () => {
    const cfg = saveWizardAd(site(), ad());
    expect(globalAds({ adsConfig: cfg }).banner.items).toEqual([
      {
        link: "https://loja.com",
        name: "Anúncio 1",
        pages: ["page:home"],
        src: "https://img/a.png",
      },
    ]);
  });

  test("todas as páginas sem troca: lista de páginas vazia (vale para as novas)", () => {
    const cfg = saveWizardAd(
      site(),
      ad({ all: true, assign: { "page:home": "banner", "page:pol": "banner" } })
    );
    expect(globalAds({ adsConfig: cfg }).banner.items[0]?.pages).toEqual([]);
  });

  test("trocou a posição numa página: uma mídia em cada posição, com as páginas dela", () => {
    const cfg = saveWizardAd(
      site(),
      ad({
        all: true,
        assign: { "page:home": "side", "page:pol": "side2" },
        position: "side",
      })
    );
    const g = globalAds({ adsConfig: cfg });
    expect(g.side.items[0]?.pages).toEqual(["page:home"]);
    expect(g.side2.items[0]?.pages).toEqual(["page:pol"]);
  });

  test("dentro do post: vai para as mídias dos posts e não mexe nas do topo", () => {
    const first = saveWizardAd(site(), ad());
    const cfg = saveWizardAd(
      withConfig(site(), first),
      ad({ name: "Anúncio 2", position: "postInline" })
    );
    expect(postAdMedia({ adsConfig: cfg }).postInline.items).toHaveLength(1);
    expect(globalAds({ adsConfig: cfg }).banner.items).toHaveLength(1);
  });

  test("lista, próximo nome, editar e remover", () => {
    let s = withConfig(site(), saveWizardAd(site(), ad()));
    expect(nextAdName(s)).toBe("Anúncio 2");
    // Editar (mesmo nome): troca a mídia antiga em vez de somar outra.
    s = withConfig(s, saveWizardAd(s, ad({ src: "https://img/b.png" })));
    const list = listAds(s);
    expect(list).toHaveLength(1);
    expect(list[0]?.parts[0]?.item.src).toBe("https://img/b.png");
    s = withConfig(s, removeAd(s, list[0] as never));
    expect(listAds(s)).toHaveLength(0);
  });
});

describe("banner por página", () => {
  test("uma página com banner próprio: duas mídias, cada uma com as suas páginas", () => {
    const cfg = saveWizardAd(
      site(),
      ad({
        all: true,
        assign: { "page:home": "banner", "page:pol": "banner" },
        media: { "page:pol": { src: "https://img/pol.png" } },
      })
    );
    const items = globalAds({ adsConfig: cfg }).banner.items;
    expect(items.map(i => [i.src, i.pages])).toEqual([
      ["https://img/a.png", ["page:home"]],
      ["https://img/pol.png", ["page:pol"]],
    ]);
    // O mesmo anúncio na lista, com as duas mídias.
    const list = listAds(withConfig(site(), cfg));
    expect(list).toHaveLength(1);
    expect(list[0]?.parts).toHaveLength(2);
  });
});

describe("anúncio antigo, sem nome", () => {
  const legacy = () =>
    withConfig(
      site(),
      JSON.stringify({
        banner: {
          items: [{ link: "", pages: [], src: "https://img/velho.png" }],
          link: "",
          seconds: 6,
        },
      })
    );

  test("Dar número: a mesma mídia ganha o nome, sem duplicar", () => {
    const s = legacy();
    const entry = listAds(s)[0];
    expect(entry?.name).toBe("Sem nome · Topo");
    const named = withConfig(s, nameAd(s, entry as never, "Anúncio 1"));
    expect(globalAds(named.theme).banner.items).toEqual([
      { link: "", name: "Anúncio 1", pages: [], src: "https://img/velho.png" },
    ]);
  });

  test("renomear: os espaços fixados no nome antigo passam para o novo", () => {
    const s = {
      ...site(),
      categoryLayout: [],
      footer: [],
      header: [],
      postLayout: [],
    } as Site;
    const slot = (id: string, adName: string) => ({
      children: [],
      id,
      props: { adName },
      type: "adSlot",
    });
    s.pages[0]?.blocks.push(slot("a", "Anúncio 2") as never);
    s.pages[1]?.blocks.push(
      slot("b", "Anúncio 2") as never,
      slot("c", "Anúncio 1") as never
    );
    const out = renameFixedSlots(s, "Anúncio 2", "Black Friday");
    const names = out.pages.flatMap(p => p.blocks.map(b => b.props.adName));
    expect(names).toEqual(["Black Friday", "Black Friday", "Anúncio 1"]);
    expect(renameFixedSlots(s, "Anúncio 2", "Anúncio 2")).toBe(s);
  });
});
