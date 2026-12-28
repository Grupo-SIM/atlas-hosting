import { describe, expect, test } from "bun:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { guardAdSpaces, keepAdSpaces } from "../model/ad-access.js";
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

describe("espaço de anúncio do admin master", () => {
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

describe("só o admin master coloca", () => {
  const withBlock = (block: Block) => {
    const site = base();
    place(site, block);
    return site;
  };

  test("espaço novo sai, em qualquer nível, e o resto fica", () => {
    const before = base();
    const next = structuredClone(before);
    const host = home(next).blocks[0] as Block;
    host.children = [ad({}, "dentro")];
    host.props = { ...host.props, extra: "ok" };
    home(next).blocks.push(ad({}, "fora"), {
      id: "antigo",
      props: {},
      type: "adSlot",
    });
    const res = guardAdSpaces(before, next);
    expect(res.dropped.sort()).toEqual(["antigo", "dentro", "fora"]);
    expect(home(res.site).blocks[0]?.props.extra).toBe("ok");
    expect(home(res.site).blocks.length).toBe(home(before).blocks.length);
  });

  test("sem espaço novo, devolve o mesmo site", () => {
    const before = withBlock(ad({}));
    const next = { ...before, name: "Outro" };
    expect(guardAdSpaces(before, next).site).toBe(next);
  });

  test("a configuração do espaço é a do master; mudar de lugar pode", () => {
    const before = withBlock(ad({ count: "1" }));
    const next = structuredClone(before);
    const { blocks } = home(next);
    const moved = blocks.pop() as Block;
    moved.props = { count: "2", grow: "yes" };
    blocks.unshift(moved);
    const res = guardAdSpaces(before, next);
    expect(home(res.site).blocks[0]?.id).toBe("ads");
    expect(home(res.site).blocks[0]?.props).toEqual({ count: "1" });
  });

  test("excluir, salvar e desfazer traz o espaço de volta", () => {
    const first = withBlock(ad({}));
    const without = structuredClone(first);
    home(without).blocks.pop();
    const saved = keepAdSpaces(first, without).site;
    const back = keepAdSpaces(saved, first);
    expect(back.dropped).toEqual([]);
    expect(home(back.site).blocks.at(-1)?.id).toBe("ads");
    expect(back.site.theme.adsGone).toBeUndefined();
  });
});
