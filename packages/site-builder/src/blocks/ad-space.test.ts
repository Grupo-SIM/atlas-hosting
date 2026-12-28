import { describe, expect, test } from "bun:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import type { Block, Site } from "../model/index.js";
import { SiteRenderer } from "../renderer/SiteRenderer.js";
import { getTemplate } from "../templates/index.js";

const ad = (props: Record<string, unknown>, id = "ads"): Block => ({
  id,
  props,
  type: "adSpace",
});
const base = (): Site => {
  const site = structuredClone(getTemplate("margem")?.site) as Site;
  site.theme.ads = "on";
  return site;
};
const home = (site: Site) =>
  site.pages.find(p => p.slug === "") as Site["pages"][number];
const place = (site: Site, block: Block) => {
  home(site).blocks.push(block);
  return `page:${home(site).id}|${block.id}`;
};
const html = (site: Site, mode: "edit" | "view" = "view") =>
  renderToStaticMarkup(
    createElement(SiteRenderer, { basePath: "", mode, path: "/", site })
  );
const manager = (slot: string, format: string) =>
  JSON.stringify({
    ads: [
      {
        active: true,
        format,
        id: "a1",
        link: "https://loja.com",
        mode: "grupo",
        name: "Loja",
        pages: [],
        pagesMode: "all",
        slotId: null,
        src: "https://cdn.com/a.jpg",
        typeId: "t1",
      },
    ],
    types: [{ format, id: "t1", name: "Tipo 1", slots: [slot] }],
    v: 1,
  });
const count = (s: string, what: string) => s.split(what).length - 1;

describe("espaço de anúncio da aba Elementos", () => {
  test("vazio: aparece no editor e não aparece no site", () => {
    const site = base();
    place(site, ad({ count: "2" }));
    expect(count(html(site, "edit"), 'class="sb-adspace-i"')).toBe(2);
    expect(html(site)).not.toContain('class="sb-adspace');
  });

  test("os dois quadrados mostram o anúncio do 1º; juntos, viram um retângulo só", () => {
    const site = base();
    const slot = place(site, ad({ count: "2" }));
    site.theme.adManager = manager(`${slot}:free`, "quadrado");
    expect(count(html(site), "sb-ad sb-ad-square")).toBe(2);
    site.theme.adsShapes = JSON.stringify({ [`${slot}:free`]: "retangulo" });
    const joined = html(site);
    expect(count(joined, 'class="sb-adspace-i"')).toBe(1);
    expect(joined).toContain("sb-ad-tall");
  });

  test("crescer: os outros quadrados entram na parte que completa a altura", () => {
    const site = base();
    const slot = place(site, ad({ count: "2", grow: "yes" }));
    site.theme.adManager = manager(`${slot}:free`, "quadrado");
    const out = html(site);
    expect(count(out, 'class="sb-adspace-i"')).toBe(12);
    expect(
      count(
        out.slice(0, out.indexOf('class="sb-adspace-more"')),
        'class="sb-adspace-i"'
      )
    ).toBe(2);
  });

  test("no meio do texto: vai com o parágrafo escolhido, e no automático repete", () => {
    const site = base();
    const block = {
      ...ad({ at: "1.1", auto: "yes", every: 2, kind: "text", max: 4 }),
      place: { w: 100, x: 0, y: 60 },
    };
    const host = home(site).blocks[0] as Block;
    host.children = [...(host.children ?? []), block];
    const out = html(site, "edit");
    expect(count(out, 'class="sb-adflow-i"')).toBe(4);
    expect(out).toContain("sb-free-flow");
    expect(out).toContain(
      "&quot;desktop&quot;:{&quot;align&quot;:&quot;center&quot;,&quot;at&quot;:&quot;1.1&quot;"
    );
    expect(out).toContain("&quot;every&quot;:2");
  });
});
