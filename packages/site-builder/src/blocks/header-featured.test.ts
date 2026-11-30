import { describe, expect, test } from "bun:test";
import { createElement } from "react";
import { prerender } from "react-dom/static";
import type { Site } from "../model/index.js";
import { SiteRenderer } from "../renderer/SiteRenderer.js";
import { getTemplate } from "../templates/index.js";

const render = async (url: string) => {
  const site = getTemplate("portal-noticias")?.site as Site;
  const header = site.header.find(b => b.type === "header");
  if (!header) throw new Error("sem cabeçalho");
  header.props.featuredUrl = url;
  const { prelude } = await prerender(
    createElement(SiteRenderer, { path: "/", site, skipFxRuntime: true })
  );
  const html = await new Response(prelude).text();
  const start = html.indexOf("sb-subbar");
  return html.slice(start, html.indexOf("</a>", start));
};

describe('"Especial" do cabeçalho do portal', () => {
  test("link para outro site abre em nova aba e o editor sabe qual campo é", async () => {
    const out = await render("https://www.diario.ac.gov.br/");
    expect(out).toContain('href="https://www.diario.ac.gov.br/"');
    expect(out).toContain('target="_blank"');
    expect(out).toContain('data-sb-field="featuredLabel featuredUrl"');
  });

  test("página do próprio site continua na mesma aba", async () => {
    const out = await render("/category/politica/");
    expect(out).not.toContain('target="_blank"');
  });
});
