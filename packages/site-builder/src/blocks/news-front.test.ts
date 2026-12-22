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
  // O atributo do cartão: o nome da classe sozinho também aparece antes, no CSS do site.
  const start = html.indexOf('class="sb-news-lead');
  return html.slice(start, html.indexOf('class="sb-news-photos', start));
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
    const front = html.slice(
      html.indexOf("sb-news-front"),
      html.indexOf("sb-news-feedwrap")
    );
    expect(front).not.toContain("Post novo");
    const feed = html.slice(html.indexOf("sb-news-feed"));
    const firstRow = feed.slice(
      feed.indexOf("sb-news-row"),
      feed.indexOf("</article>")
    );
    expect(firstRow).toContain("Post novo");
  });

  test("destaque só com o título (sem a descrição) e links só da mesma categoria", async () => {
    const site = portal(null);
    const out = await lead(site);
    expect(out).toContain("Post novo");
    expect(out).not.toContain("Resumo do post novo.");
    const cat = site.categories[0]?.id;
    const links = [...out.matchAll(/<li><a href="\/([^/"]+)\/">/g)].map(
      m => m[1]
    );
    for (const slug of links)
      expect(site.posts.find(p => p.slug === slug)?.categoryId).toBe(
        cat ?? null
      );
  });

  test("categoria, título e o 3º lugar ficam na mesma posição com ou sem capa (ajustes gravados por posição)", async () => {
    const kids = (out: string) => {
      const order = [
        out.indexOf('class="sb-news-kicker"'),
        out.indexOf('class="sb-news-lead-title"'),
        out.indexOf('class="sb-news-lead-excerpt"'),
      ];
      expect(order.every(n => n > 0)).toBe(true);
      expect([...order].sort((a, b) => a - b)).toEqual(order);
      return order;
    };
    const plain = await lead(portal(null));
    kids(plain);
    expect(plain).not.toContain("<img");
    const withCover = await lead(portal("https://exemplo.com/capa-nova.jpg"));
    const [, , slot] = kids(withCover);
    // A capa vem depois do texto e dos links (fundo do cartão), então não empurra as posições.
    expect(withCover.indexOf("<img")).toBeGreaterThan(slot ?? 0);
    expect(withCover.indexOf("<img")).toBeGreaterThan(
      withCover.lastIndexOf("</li>")
    );
    expect(withCover).toMatch(/class="sb-news-lead-excerpt" hidden=""><\/p>/);
  });

  test("Vitrine 1+2: nenhum cartão mostra a descrição do post", async () => {
    const site = portal("https://exemplo.com/capa-nova.jpg");
    const { prelude } = await prerender(
      createElement(SiteRenderer, {
        path: "/esporte",
        site,
        skipFxRuntime: true,
      })
    );
    const html = await new Response(prelude).text();
    const start = html.indexOf("sb-mosaic");
    expect(start).toBeGreaterThan(0);
    const mosaic = html.slice(start, html.indexOf("</section>", start));
    expect(mosaic).toContain("<strong>");
    expect(mosaic).not.toContain("<small>");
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
    const leadPost = site.posts.find(
      p => p.id !== "novo" && p.status === "published"
    );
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
    const firstRow = feed.slice(
      feed.indexOf("sb-news-row"),
      feed.indexOf("</article>")
    );
    expect(firstRow).toContain("Post novo");
  });
});
