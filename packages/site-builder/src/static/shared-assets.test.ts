import { describe, expect, test } from "bun:test";
import type { Site } from "../model/index.js";
import { FX_RUNTIME } from "../renderer/fx-runtime.js";
import { NAV_RUNTIME } from "../renderer/nav-runtime.js";
import { siteBaseCss } from "../renderer/SiteRenderer.js";
import {
  getTemplate,
  listAdminTemplates,
  listTemplates,
} from "../templates/index.js";
import { exportSiteToStatic } from "./exportStatic.js";

const ids = [...listTemplates(), ...listAdminTemplates()].map(t => t.id);

/** O HTML de cada página sem o que muda entre os dois jeitos (CSS base e script dos efeitos). */
function inlineWithout(html: string, css: string): string {
  return html
    .replace(`<style>${css}</style>`, "")
    .replace(`<script>${FX_RUNTIME};window.sbFx()</script>`, "<fx>");
}
function sharedWithout(html: string, cssHref: string, fxHref: string): string {
  return html
    .replace(`<link rel="stylesheet" href="${cssHref}" data-sb-css>`, "")
    .replace(
      `<script src="${fxHref}"></script><script>window.sbFx()</script>`,
      "<fx>"
    );
}

describe("publicação com CSS e efeitos em arquivos à parte", () => {
  test("cada template: mesmo HTML, só sem o CSS base e o script repetidos em cada página", async () => {
    expect(ids.length).toBeGreaterThan(20);
    for (const id of ids) {
      const site = getTemplate(id)?.site as Site;
      const css = siteBaseCss(site);
      const inline = await exportSiteToStatic(site);
      const shared = await exportSiteToStatic(site, { sharedAssets: true });
      const cssFile = shared.find(f => /^_sb\/site-\w+\.css$/.test(f.path));
      const fxFile = shared.find(f => /^_sb\/fx-\w+\.js$/.test(f.path));
      expect(cssFile?.content, id).toBe(css);
      expect(fxFile?.content, id).toBe(FX_RUNTIME);
      const pages = shared.filter(f => f.path.endsWith(".html"));
      expect(
        pages.map(f => f.path),
        id
      ).toEqual(inline.map(f => f.path));
      for (const [i, page] of pages.entries()) {
        const before = inline[i]?.content ?? "";
        // O CSS base estava inteiro dentro da página; agora não está mais.
        expect(before.includes(`<style>${css}</style>`), id).toBe(true);
        expect(page.content.includes(css), id).toBe(false);
        expect(
          sharedWithout(page.content, `/${cssFile?.path}`, `/${fxFile?.path}`),
          `${id} ${page.path}`
        ).toBe(inlineWithout(before, css));
      }
    }
  }, 120_000);

  test("o link do CSS fica no <head>, depois do estilo do body", async () => {
    const site = getTemplate("portal-noticias")?.site as Site;
    const files = await exportSiteToStatic(site, { sharedAssets: true });
    const home = files.find(f => f.path === "index.html")?.content ?? "";
    const head = home.slice(0, home.indexOf("</head>"));
    expect(head).toMatch(
      /<style>body\{[^}]*\}<\/style><link rel="stylesheet" href="\/_sb\/site-\w+\.css" data-sb-css>$/
    );
    expect(home.length).toBeLessThan(siteBaseCss(site).length);
  });

  test("navegação sem recarregar: CSS diferente entre as páginas recarrega a página inteira", () => {
    expect(NAV_RUNTIME).toContain("link[data-sb-css]");
    expect(NAV_RUNTIME).toContain(
      '(nc&&nc.getAttribute("href"))!==(oc&&oc.getAttribute("href"))'
    );
  });
});
