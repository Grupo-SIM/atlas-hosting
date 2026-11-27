import { describe, expect, test } from "bun:test";
import { createElement } from "react";
import { prerender } from "react-dom/static";
import type { Block, Site } from "../model/index.js";
import { SiteRenderer } from "../renderer/SiteRenderer.js";
import { getTemplate } from "../templates/index.js";
import { findBlock, pinToBlock } from "./tree.js";

const withImage = (): { host: Block; site: Site } => {
  const site = getTemplate("portal-noticias")?.site as Site;
  const home = site.pages.find(p => p.slug === "");
  if (!home) throw new Error("sem home");
  const host = home.blocks[1] as Block;
  // Imagem da página arrastada no computador: deslocamento só na tela larga.
  home.blocks.splice(2, 0, {
    elStyles: { "1.1": { translate: "0px -400px", width: "80%" } },
    id: "img-1",
    props: { src: "https://exemplo.com/foto.jpg" },
    style: { translate: "10px -380px" },
    type: "image",
  });
  return { host, site };
};

const html = async (site: Site) => {
  const { prelude } = await prerender(
    createElement(SiteRenderer, { path: "/", site, skipFxRuntime: true })
  );
  return new Response(prelude).text();
};

describe("imagem presa ao bloco", () => {
  test("sai da lista da página e vira item solto do bloco, sem o deslocamento antigo", () => {
    const { host, site } = withImage();
    const next = pinToBlock(site, "img-1", host.id, { w: 40, x: 5, y: 10 });
    const home = next.pages.find(p => p.slug === "");
    expect(home?.blocks.some(b => b.id === "img-1")).toBe(false);
    const item = findBlock(next, "img-1");
    expect(item?.place).toEqual({ w: 40, x: 5, y: 10 });
    expect(item?.style).toBeUndefined();
    expect(item?.elStyles).toEqual({ "1.1": { width: "80%" } });
    expect(findBlock(next, host.id)?.children?.at(-1)?.id).toBe("img-1");
  });

  test("na metade de cima, o celular mostra antes do conteúdo; na de baixo, depois", async () => {
    const { host, site } = withImage();
    const top = await html(pinToBlock(site, "img-1", host.id, { w: 40, x: 5, y: 10 }));
    expect(top).toContain("sb-has-free sb-free-first");
    expect(top).toContain('class="sb-free sb-free-top"');
    const bottom = await html(
      pinToBlock(site, "img-1", host.id, { w: 40, x: 5, y: 70 })
    );
    expect(bottom).not.toContain("sb-free-first");
    expect(bottom).toContain('class="sb-free"');
  });

  test("não prende em si mesma nem num bloco que não existe", () => {
    const { site } = withImage();
    expect(pinToBlock(site, "img-1", "img-1", { w: 40, x: 5, y: 10 })).toBe(site);
    expect(pinToBlock(site, "img-1", "nao-existe", { w: 40, x: 5, y: 10 })).toBe(
      site
    );
  });
});
