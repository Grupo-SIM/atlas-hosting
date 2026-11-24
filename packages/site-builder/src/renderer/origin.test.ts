import { describe, expect, test } from "bun:test";
import { createElement } from "react";
import { prerender } from "react-dom/static";
import { createBlock } from "../blocks/registry.js";
import type { Site } from "../model/index.js";
import { siteSchema } from "../model/schema.js";
import { getTemplate } from "../templates/index.js";
import { fontStylesheet } from "./fonts.js";
import { originCss, originsOf, SiteRenderer } from "./SiteRenderer.js";

const siteWith = (template: string, origin?: string) => {
  const site = structuredClone(getTemplate(template)?.site as Site);
  const home = site.pages.find(p => p.slug === "");
  if (!home) throw new Error("sem home");
  const block = createBlock("newsFront");
  block.origin = origin;
  home.blocks = [block];
  return site;
};

const html = async (site: Site) => {
  const { prelude } = await prerender(
    createElement(SiteRenderer, { path: "/", site, skipFxRuntime: true })
  );
  return new Response(prelude).text();
};

describe("elemento salvo de outro template (block.origin)", () => {
  test("em outro template, o bloco leva o visual de origem só dentro dele", async () => {
    const site = siteWith("central-marketing", "portal");
    expect(siteSchema.safeParse(site).success).toBe(true);
    expect(originsOf(site)).toEqual(["portal"]);
    const css = originCss(site);
    // Regras do Portal passam a valer só dentro do bloco marcado.
    expect(css).toContain('[data-sb-origin="portal"] .sb-news-lead');
    expect(css).not.toContain(".sb.sb-pt");
    const out = await html(site);
    expect(out).toContain('data-sb-origin="portal"');
    // A página continua sendo do Central (a raiz não vira Portal).
    expect(out).toContain('class="sb sb-ct');
    expect(out).not.toMatch(/class="sb[^"]*sb-pt/);
  });

  test("no próprio template de origem, nada muda", async () => {
    const site = siteWith("portal-noticias", "portal");
    expect(originsOf(site)).toEqual([]);
    expect(originCss(site)).toBe("");
    expect(await html(site)).not.toContain("data-sb-origin");
  });

  test("as fontes fixas do template de origem também vão", () => {
    const site = siteWith("blog-viagens", "sorveteria");
    expect(fontStylesheet(siteWith("blog-viagens")) ?? "").not.toContain(
      "Luckiest"
    );
    expect(fontStylesheet(site, originsOf(site)) ?? "").toContain("Luckiest");
  });

  test("origem inválida é descartada pela validação", () => {
    const site = siteWith("central-marketing", "Portal; x");
    expect(siteSchema.safeParse(site).success).toBe(false);
  });
});
