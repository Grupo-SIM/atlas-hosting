import { describe, expect, test } from "bun:test";
import { createElement } from "react";
import { prerender } from "react-dom/static";
import type { Site } from "../model/index.js";
import { SiteRenderer } from "../renderer/SiteRenderer.js";
import { getTemplate } from "../templates/index.js";
import { adSpotConfig, adSpotId, adSpots, withAdSpot } from "./ads.js";

/** Portal com anúncios ligados e um anúncio geral (o antigo, igual em todas as páginas) na faixa. */
function portal(general: string[] = []): Site {
  const site = structuredClone(getTemplate("portal-noticias")?.site as Site);
  site.theme.ads = "on";
  site.theme.adsConfig = JSON.stringify({
    banner: { items: general.map(src => ({ src })), link: "", seconds: 6 },
  });
  return site;
}

/** HTML da página; `edit` = como no editor, onde o espaço vazio também aparece (para escolher a mídia). */
async function render(
  site: Site,
  path: string,
  mode: "edit" | "view" = "view"
): Promise<string> {
  const { prelude } = await prerender(
    createElement(SiteRenderer, { mode, path, site, skipFxRuntime: true })
  );
  return (await new Response(prelude).text()).replace(
    /<style[\s\S]*?<\/style>/g,
    ""
  );
}

const spotsIn = (html: string) =>
  [...html.matchAll(/data-ad-spot="([^"]+)"/g)].map(m =>
    (m[1] ?? "").replaceAll("&amp;", "&")
  );

const setSpot = (site: Site, id: string, src: string) => {
  site.theme.adsConfig = withAdSpot(site.theme, id, {
    items: src ? [{ src }] : [],
    link: "",
    seconds: 6,
  });
};

describe("espaços de anúncio independentes", () => {
  test("cada faixa de cada página tem o seu id (página + bloco + posição)", async () => {
    const site = portal();
    const home = site.pages.find(p => p.slug === "") as Site["pages"][number];
    const lifestyle = site.pages.find(
      p => p.slug === "lifestyle"
    ) as Site["pages"][number];
    const homeSpots = spotsIn(await render(site, "/", "edit"));
    expect(homeSpots.length).toBeGreaterThan(0);
    expect(homeSpots.every(id => id.startsWith(`page:${home.id}|`))).toBe(true);
    // Lifestyle tem duas faixas largas: dois espaços diferentes.
    const life = spotsIn(await render(site, "/lifestyle/", "edit"));
    const banners = life.filter(id => id.endsWith(":banner"));
    expect(banners.length).toBe(2);
    expect(new Set(banners).size).toBe(2);
    expect(life.every(id => id.startsWith(`page:${lifestyle.id}|`))).toBe(true);
  });

  test("mídia de um espaço só aparece nele; os outros não mudam", async () => {
    const site = portal();
    const [first, second] = spotsIn(
      await render(site, "/lifestyle/", "edit")
    ).filter(id => id.endsWith(":banner"));
    setSpot(site, first as string, "https://ex.com/so-o-primeiro.jpg");
    setSpot(site, second as string, "https://ex.com/so-o-segundo.jpg");
    const life = await render(site, "/lifestyle/");
    expect(life).toContain("https://ex.com/so-o-primeiro.jpg");
    expect(life).toContain("https://ex.com/so-o-segundo.jpg");
    const home = await render(site, "/");
    expect(home).not.toContain("so-o-primeiro");
    expect(home).not.toContain("so-o-segundo");
  });

  test("cada categoria tem os seus espaços (o mesmo bloco do modelo, lugares diferentes)", async () => {
    const site = portal();
    const [a, b] = site.categories;
    if (!(a && b)) throw new Error("template sem categorias");
    const inA = spotsIn(await render(site, `/category/${a.slug}/`, "edit"));
    const inB = spotsIn(await render(site, `/category/${b.slug}/`, "edit"));
    expect(inA[0]).toStartWith(`category:${a.id}|`);
    expect(inB[0]).toStartWith(`category:${b.id}|`);
    setSpot(site, inA[0] as string, "https://ex.com/categoria-a.jpg");
    expect(await render(site, `/category/${a.slug}/`)).toContain(
      "categoria-a.jpg"
    );
    expect(await render(site, `/category/${b.slug}/`)).not.toContain(
      "categoria-a.jpg"
    );
  });

  test("espaço sem configurar mostra o anúncio geral; configurado vazio, some", async () => {
    const site = portal(["https://ex.com/geral.jpg"]);
    const [spot] = spotsIn(await render(site, "/esporte/", "edit"));
    expect(await render(site, "/esporte/")).toContain("geral.jpg");
    expect(adSpotConfig(site, spot as string, "banner").from).toBe("general");
    setSpot(site, spot as string, "");
    expect(adSpotConfig(site, spot as string, "banner").from).toBe("spot");
    const html = await render(site, "/esporte/");
    expect(html).not.toContain("geral.jpg");
    // As outras páginas continuam com o geral até alguém mudar.
    expect(await render(site, "/")).toContain("geral.jpg");
  });

  test("anúncio fixo (Anúncio N) no bloco Anúncio; mídia própria do espaço vale por cima", async () => {
    const site = portal();
    site.theme.adsConfig = JSON.stringify({
      banner: {
        items: [
          { name: "Anúncio 1", src: "https://ex.com/a1.jpg" },
          { name: "Anúncio 2", src: "https://ex.com/a2.jpg" },
        ],
        link: "",
        seconds: 6,
      },
    });
    const home = site.pages.find(p => p.slug === "") as Site["pages"][number];
    const slot = home.blocks.find(b => b.type === "adSlot");
    if (!slot) throw new Error("home sem bloco Anúncio");
    slot.props.adName = "Anúncio 2";
    const spot = spotsIn(await render(site, "/", "edit")).find(id =>
      id.includes(`|${slot.id}:`)
    ) as string;
    let html = await render(site, "/");
    expect(html).toContain("a2.jpg");
    expect(html.slice(0, html.indexOf("a2.jpg"))).not.toContain("a1.jpg");
    expect(
      adSpotConfig(site, spot, "banner", {
        adName: "Anúncio 2",
        items: [],
        link: "",
        seconds: 6,
      }).items.map(i => i.src)
    ).toEqual(["https://ex.com/a2.jpg"]);
    setSpot(site, spot, "https://ex.com/so-aqui.jpg");
    html = await render(site, "/");
    expect(html).toContain("so-aqui.jpg");
    expect(Object.keys(adSpots(site.theme))).toEqual([spot]);
  });

  test("id do espaço", () => {
    expect(adSpotId("page:p1", "b2", "side2")).toBe("page:p1|b2:side2");
  });
});
