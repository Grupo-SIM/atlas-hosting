import { describe, expect, test } from "bun:test";
import { createElement } from "react";
import { prerender } from "react-dom/static";
import type { Site } from "../model/index.js";
import { SiteRenderer } from "../renderer/SiteRenderer.js";
import { getTemplate } from "../templates/index.js";

/** Portal com a antiga "imagem de fundo do destaque" gravada na Manchete e um post novo (o mais recente). */
const portal = (cover: string | null): Site => {
  const site = getTemplate("portal-noticias")?.site as Site;
  const front = site.pages
    .flatMap(p => p.blocks)
    .find(b => b.type === "newsFront");
  if (front) front.props.leadImage = "https://exemplo.com/antiga.jpg";
  site.posts.unshift({
    blocks: [],
    categoryId: site.categories[0]?.id ?? null,
    coverImage: cover,
    excerpt: "Resumo do post novo.",
    id: "novo",
    publishedAt: "2099-01-01",
    slug: "post-novo",
    status: "published",
    title: "Post novo",
  });
  return site;
};

const lead = async (site: Site) => {
  const { prelude } = await prerender(
    createElement(SiteRenderer, { path: "/", site, skipFxRuntime: true })
  );
  const html = await new Response(prelude).text();
  const start = html.indexOf("sb-news-lead");
  return html.slice(start, html.indexOf("sb-news-photos", start));
};

describe("destaque da Manchete", () => {
  test("post novo sem capa não herda a imagem antiga do destaque", async () => {
    const out = await lead(portal(null));
    expect(out).toContain("Post novo");
    expect(out).not.toContain("antiga.jpg");
    expect(out).not.toContain("sb-news-lead-img");
  });

  test("com capa, o destaque mostra a capa do próprio post", async () => {
    const out = await lead(portal("https://exemplo.com/capa-nova.jpg"));
    expect(out).toContain("capa-nova.jpg");
    expect(out).not.toContain("antiga.jpg");
  });

  test("foto pequena: a Manchete pula o post e ele vira o primeiro card da lista", async () => {
    const site = portal("https://exemplo.com/capa-nova.jpg");
    const novo = site.posts.find(p => p.id === "novo");
    if (novo) novo.layout = "small";
    const { prelude } = await prerender(
      createElement(SiteRenderer, { path: "/", site, skipFxRuntime: true })
    );
    const html = await new Response(prelude).text();
    const front = html.slice(html.indexOf("sb-news-front"), html.indexOf("sb-news-feedwrap"));
    expect(front).not.toContain("Post novo");
    const feed = html.slice(html.indexOf("sb-news-feed"));
    const firstRow = feed.slice(feed.indexOf("sb-news-row"), feed.indexOf("</article>"));
    expect(firstRow).toContain("Post novo");
  });

  test("embaixo do destaque: o resumo do próprio post e links só da mesma categoria", async () => {
    const site = portal(null);
    const out = await lead(site);
    expect(out).toContain("Resumo do post novo.");
    const cat = site.categories[0]?.id;
    const links = [...out.matchAll(/<li><a href="\/([^/"]+)\/">/g)].map(m => m[1]);
    for (const slug of links)
      expect(site.posts.find(p => p.slug === slug)?.categoryId).toBe(cat ?? null);
  });

  test("nenhum post some da home: os que a Manchete não mostrou abrem a lista", async () => {
    const site = portal("https://exemplo.com/capa.jpg");
    const { prelude } = await prerender(
      createElement(SiteRenderer, { path: "/", site, skipFxRuntime: true })
    );
    const html = (await new Response(prelude).text())
      .replace(/&amp;/g, "&")
      .replace(/&quot;/g, '"')
      .replace(/&#x27;/g, "'");
    const ordered = [...site.posts]
      .filter(p => p.status === "published")
      .sort((a, b) => (b.publishedAt ?? "").localeCompare(a.publishedAt ?? ""));
    // Os 6 mais recentes aparecem em algum lugar da home (Manchete ou primeira lista).
    for (const post of ordered.slice(0, 6)) expect(html).toContain(post.title);
  });

  test("foto pequena da mesma categoria do destaque não vira link dele: vai para a lista", async () => {
    const site = portal("https://exemplo.com/capa.jpg");
    const novo = site.posts.find(p => p.id === "novo");
    if (!novo) throw new Error("sem post");
    novo.layout = "small";
    // O destaque passa a ser outro post da mesma categoria do novo.
    const leadPost = site.posts.find(p => p.id !== "novo" && p.status === "published");
    if (leadPost) {
      leadPost.publishedAt = "2098-01-01";
      leadPost.categoryId = novo.categoryId;
    }
    const out = await lead(site);
    expect(out).not.toContain("Post novo");
    const { prelude } = await prerender(
      createElement(SiteRenderer, { path: "/", site, skipFxRuntime: true })
    );
    const html = await new Response(prelude).text();
    const feed = html.slice(html.indexOf("sb-news-feed"));
    const firstRow = feed.slice(feed.indexOf("sb-news-row"), feed.indexOf("</article>"));
    expect(firstRow).toContain("Post novo");
  });
});

