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
    excerpt: "",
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
});
