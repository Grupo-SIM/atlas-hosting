import { describe, expect, test } from "bun:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { visiblePosts } from "../../blocks/helpers.js";
import { FX_RUNTIME } from "../../renderer/fx-runtime.js";
import { SiteRenderer } from "../../renderer/SiteRenderer.js";
import {
  getTemplate,
  isAdminTemplate,
  listAdminTemplates,
  listTemplates,
  listWordpressTemplates,
} from "../index.js";

describe("template spyhacker", () => {
  test("fica fora da lista comum e entra só na de admin", () => {
    const comuns = [...listTemplates(), ...listWordpressTemplates()];
    expect(comuns.map(t => t.id)).not.toContain("spyhacker");
    expect(listAdminTemplates().map(t => t.id)).toContain("spyhacker");
  });

  test("continua resolvido para sites já criados", () => {
    expect(isAdminTemplate("spyhacker")).toBe(true);
    expect(getTemplate("spyhacker")?.id).toBe("spyhacker");
  });

  test("seletor de categoria leva à página da categoria (home, categoria e post)", () => {
    const site = getTemplate("spyhacker")!.site;
    const post = visiblePosts(site, "view")[0]!;
    for (const path of [
      "/",
      "/category/inteligencia-artificial/",
      `/${post.slug}/`,
    ]) {
      const html = renderToStaticMarkup(
        createElement(SiteRenderer, { path, site, skipFxRuntime: true })
      );
      expect(html, path).toMatch(
        /<option data-href="[^"]*\/category\/inteligencia-artificial\/"/
      );
    }
    expect(FX_RUNTIME).toContain(".sb-mag-cats select,.sb-sidebar .sb-select");
  });
});
