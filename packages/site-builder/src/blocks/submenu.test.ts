import { describe, expect, test } from "bun:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { SiteRenderer } from "../renderer/SiteRenderer.js";
import { getTemplate } from "../templates/index.js";

/** Cabeçalhos que leem o menu do site: o item com subitens abre um submenu (`.sb-dd` + `.sb-dd-menu`). */
const HEADERS = [
  "marketing-raiz",
  "seguidores-em-alta",
  "zyrion",
  "fundacao-semente-viva",
  "holofote",
  "igreja-comunidade-viva",
  "pousada-vereda-viva",
  "sorveteria-frescor",
];

const SUBS = [
  { href: "/sub-um/", label: "Sub Um" },
  { href: "https://exemplo.com/", label: "Sub Externo" },
];

function render(id: string, withSubs: boolean) {
  const site = structuredClone(getTemplate(id)?.site);
  if (!site) throw new Error(id);
  const item = site.menu.find(m => !m.dynamic && !m.children?.length);
  if (!item) throw new Error(`${id} sem item de menu`);
  if (withSubs) item.children = SUBS;
  else for (const m of site.menu) delete m.children;
  return {
    html: renderToStaticMarkup(
      createElement(SiteRenderer, { mode: "view", path: "/", site })
    ),
    label: item.label,
  };
}

describe("submenu nos cabeçalhos dos templates", () => {
  for (const id of HEADERS)
    test(id, () => {
      const { html, label } = render(id, true);
      expect(html).toContain('class="sb-dd-menu"');
      expect(html).toContain("Sub Um");
      // o externo abre em nova aba
      expect(html).toMatch(
        /<a href="https:\/\/exemplo\.com\/"[^>]*target="_blank"[^>]*>Sub Externo<\/a>/
      );
      expect(html).toContain(label);
      expect(html).toContain('class="sb-dd"');
      // sem subitens, nada de submenu no HTML (o menu fica como antes; o CSS do submenu está sempre no <style>)
      expect(render(id, false).html).not.toContain('class="sb-dd');
    });

  test("Marketing Raiz: Blogs abre o submenu com os 5 blogs, como no original", () => {
    const site = getTemplate("marketing-raiz")?.site;
    if (!site) throw new Error("marketing-raiz");
    const html = renderToStaticMarkup(
      createElement(SiteRenderer, { mode: "view", path: "/", site })
    );
    const menu = html.match(/<div class="sb-dd-menu">(.*?)<\/div>/)?.[1] ?? "";
    expect(menu.match(/<a /g)?.length).toBe(5);
    expect(menu).toContain("Zyrion Brazil");
  });
});
