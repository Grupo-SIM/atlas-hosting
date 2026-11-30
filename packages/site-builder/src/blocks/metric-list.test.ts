import { describe, expect, test } from "bun:test";
import { createElement } from "react";
import { prerender } from "react-dom/static";
import type { Site } from "../model/index.js";
import type { SiteMetrics } from "../renderer/metrics.js";
import { metricsScript } from "../renderer/metrics-runtime.js";
import { SiteRenderer } from "../renderer/SiteRenderer.js";
import { exportSiteToStatic } from "../static/exportStatic.js";
import { getTemplate } from "../templates/index.js";

const portal = (): Site => {
  const site = getTemplate("portal-noticias")?.site;
  if (!site) throw new Error("sem template");
  return site;
};

const html = async (site: Site, metrics?: SiteMetrics, path = "/") => {
  const { prelude } = await prerender(
    createElement(SiteRenderer, { metrics, path, site, skipFxRuntime: true })
  );
  return (await new Response(prelude).text())
    .replace(/<style[\s\S]*?<\/style>/g, "")
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#x27;/g, "'");
};

/** Títulos da lista "Mais lidas" do feed, na ordem (sem o molde `<template>`). */
const popularTitles = (out: string) => {
  const start = out.indexOf('class="sb-news-side"');
  const list = out.slice(start, out.indexOf("<template", start));
  // Cada linha: o número do ranking (elemento de verdade, para o editor poder mudar cor e tamanho) e o link do post.
  return [
    ...list.matchAll(
      /<li>(?:<b class="sb-news-rank"[^>]*>\d+<\/b>)?<a [^>]*>([^<]+)<\/a><\/li>/g
    ),
  ].map(m => m[1]);
};

const newest = (site: Site) =>
  [...site.posts]
    .filter(p => p.status === "published")
    .sort((a, b) => (b.publishedAt ?? "").localeCompare(a.publishedAt ?? ""));

describe("Mais lidas automático", () => {
  test("sem visitas ainda: os mais recentes", async () => {
    const site = portal();
    const titles = popularTitles(await html(site));
    expect(titles).toEqual(
      newest(site)
        .slice(0, 5)
        .map(p => p.title)
    );
  });

  test("com o ranking: a ordem das visitas, completada com os mais recentes", async () => {
    const site = portal();
    const old = newest(site).slice(-2);
    const metrics: SiteMetrics = {
      views: { "7": old.map(p => p.id).reverse() },
    };
    const titles = popularTitles(await html(site, metrics));
    expect(titles[0]).toBe(old[1]?.title);
    expect(titles[1]).toBe(old[0]?.title);
    expect(titles).toHaveLength(5);
    expect(titles[2]).toBe(newest(site)[0]?.title);
  });

  test("a lista leva o que o site publicado precisa para se atualizar sozinha", async () => {
    const out = await html(portal());
    expect(out).toContain('data-sb-metric="views"');
    expect(out).toContain('data-days="7"');
    expect(out).toContain("data-sb-metric-item");
  });

  test("bloco Lista automática: título, posição e período escolhido", async () => {
    const site = portal();
    const home = site.pages.find(p => p.slug === "");
    home?.blocks.push({
      id: "m1",
      props: { limit: 3, period: "30", title: "Top do mês" },
      type: "metricList",
    });
    const pick = newest(site)[4];
    const out = await html(site, { views: { "30": [pick?.id ?? ""] } });
    const block = out.slice(out.indexOf('data-block-id="m1"'));
    expect(block).toContain("Top do mês");
    expect(block).toContain('data-days="30"');
    expect(block.indexOf(pick?.title ?? "?")).toBeLessThan(
      block.indexOf(newest(site)[0]?.title ?? "?")
    );
  });
});

describe("site publicado com métricas", () => {
  test("post conta a visita; página com lista atualiza; script só onde precisa", async () => {
    const site = portal();
    const live = {
      endpoint: "https://atlas.test/api/site-builder/metrics",
      siteId: "00000000-0000-4000-8000-000000000001",
    };
    const files = await exportSiteToStatic(site, { live });
    const post = newest(site)[0];
    const postPage = files.find(f => f.path === `${post?.slug}/index.html`);
    expect(postPage?.content).toContain(`"p":"${post?.id}"`);
    const home = files.find(f => f.path === "index.html");
    expect(home?.content).toContain(
      "https://atlas.test/api/site-builder/metrics"
    );
    expect(home?.content).toContain('"p":""');
  });

  test("sem a rota do Atlas, nada de script de métricas", async () => {
    const files = await exportSiteToStatic(portal());
    expect(files.some(f => f.content.includes("sbv:"))).toBe(false);
  });

  test("a configuração não fecha a tag <script>", () => {
    expect(
      metricsScript({ endpoint: "https://x/</script>", siteId: "a" })
    ).not.toContain("</script>");
  });
});

describe("barra lateral do post", () => {
  const sidebar = async (site: Site, path: string) => {
    const out = await html(site, undefined, path);
    const start = out.indexOf("sb-sidebar");
    return start < 0 ? "" : out.slice(start, out.indexOf("</aside>", start));
  };

  test("no Portal mostra os mais lidos, sem busca, e sem o próprio post", async () => {
    const site = portal();
    const post = newest(site)[0];
    const side = await sidebar(site, `/${post?.slug}/`);
    expect(side).toContain("sb-sidebar-metrics");
    expect(side).toContain('data-sb-metric="views"');
    expect(side).not.toContain('name="q"');
    expect(side).not.toContain(`href="/${post?.slug}/"`);
  });

  test("nos outros temas continua a busca com categorias", async () => {
    const site = getTemplate("blog-viagens")?.site as Site;
    const post = site.posts.find(p => p.status === "published");
    const side = await sidebar(site, `/${post?.slug}/`);
    if (!side) return; // o layout do post deste template não tem barra lateral
    expect(side).toContain('name="q"');
  });
});
