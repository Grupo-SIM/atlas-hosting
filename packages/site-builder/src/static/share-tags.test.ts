import { describe, expect, test } from "bun:test";
import type { Site } from "../model/index.js";
import { getTemplate } from "../templates/index.js";
import { exportSiteToStatic } from "./exportStatic.js";

const head = (html: string) => html.slice(0, html.indexOf("</head>"));
const meta = (html: string, key: string) =>
  head(html).match(
    new RegExp(`<meta (?:property|name)="${key}" content="([^"]*)">`)
  )?.[1];

function portal(): Site {
  const site = getTemplate("portal-noticias")?.site as Site;
  const [first, second] = site.posts;
  if (!(first && second)) throw new Error("template sem posts");
  first.coverImage =
    "https://cdn.exemplo/s/g/b/site-builder/capa.webp?wrap=0#sbf=020,080";
  first.excerpt = "";
  first.title = "Chuva forte & alagamentos";
  first.blocks = [
    {
      children: [],
      id: "t1",
      props: {
        text: "## Subtítulo\nA **Defesa Civil** emitiu alerta.\nOutro.",
      },
      type: "text",
    },
  ];
  second.coverImage = null;
  second.blocks = [
    {
      id: "v1",
      props: { description: "", media: "https://youtu.be/dQw4w9WgXcQ" },
      type: "postItem",
    },
  ];
  site.theme.shareImage = "/logo-redes.png";
  return site;
}

describe("prévia do link (Open Graph)", () => {
  test("post: título, primeiro parágrafo, capa na versão para redes com o ponto do recorte", async () => {
    const site = portal();
    const post = site.posts[0] as Site["posts"][number];
    const calls: unknown[] = [];
    const files = await exportSiteToStatic(site, {
      shareImage: (src, focus) => {
        calls.push([src, focus]);
        return src.includes("site-builder/")
          ? {
              height: 630,
              url: `https://atlas/img?src=${encodeURIComponent(src)}`,
              width: 1200,
            }
          : null;
      },
      siteUrl: "https://portal.com.br/",
    });
    const html =
      files.find(f => f.path === `${post.slug}/index.html`)?.content ?? "";
    expect(meta(html, "og:type")).toBe("article");
    expect(meta(html, "og:title")).toBe("Chuva forte &amp; alagamentos");
    expect(meta(html, "og:description")).toBe("A Defesa Civil emitiu alerta.");
    expect(meta(html, "description")).toBe("A Defesa Civil emitiu alerta.");
    expect(meta(html, "og:url")).toBe(`https://portal.com.br/${post.slug}/`);
    expect(meta(html, "og:image")).toBe(
      `https://atlas/img?src=${encodeURIComponent("https://cdn.exemplo/s/g/b/site-builder/capa.webp?wrap=0")}`
    );
    expect(meta(html, "og:image:width")).toBe("1200");
    expect(meta(html, "og:image:height")).toBe("630");
    expect(meta(html, "twitter:card")).toBe("summary_large_image");
    expect(calls).toContainEqual([
      "https://cdn.exemplo/s/g/b/site-builder/capa.webp?wrap=0",
      { x: 20, y: 80 },
    ]);
  });

  test("post de vídeo sem capa: miniatura do YouTube; páginas: imagem do tema com o domínio", async () => {
    const site = portal();
    const video = site.posts[1] as Site["posts"][number];
    const files = await exportSiteToStatic(site, {
      siteUrl: "https://portal.com.br",
    });
    const post =
      files.find(f => f.path === `${video.slug}/index.html`)?.content ?? "";
    expect(meta(post, "og:image")).toBe(
      "https://i.ytimg.com/vi/dQw4w9WgXcQ/hqdefault.jpg"
    );
    expect(meta(post, "og:image:width")).toBeUndefined();

    const home = files.find(f => f.path === "index.html")?.content ?? "";
    expect(meta(home, "og:type")).toBe("website");
    expect(meta(home, "og:title")).toBe(site.name);
    expect(meta(home, "og:url")).toBe("https://portal.com.br/");
    expect(meta(home, "og:image")).toBe("https://portal.com.br/logo-redes.png");

    const notFound = files.find(f => f.path === "404.html")?.content ?? "";
    expect(meta(notFound, "og:url")).toBeUndefined();
  });

  test("sem domínio nem imagem: sem og:url, cartão pequeno", async () => {
    const site = portal();
    site.theme.shareImage = "";
    const files = await exportSiteToStatic(site);
    const home = files.find(f => f.path === "index.html")?.content ?? "";
    expect(meta(home, "og:url")).toBeUndefined();
    expect(meta(home, "og:image")).toBeUndefined();
    expect(meta(home, "twitter:card")).toBe("summary");
    expect(meta(home, "og:site_name")).toBe(site.name);
  });

  test("sem imagem ao compartilhar: o favicon, inteiro, em cartão pequeno", async () => {
    const site = portal();
    site.theme.shareImage = "";
    site.theme.favicon = "https://cdn.exemplo/s/g/b/site-builder/icone.webp";
    const calls: unknown[] = [];
    const files = await exportSiteToStatic(site, {
      shareImage: (src, focus, kind) => {
        calls.push([src, focus, kind]);
        return { height: 630, url: "https://atlas/icone.jpg", width: 630 };
      },
      siteUrl: "https://portal.com.br",
    });
    const home = files.find(f => f.path === "index.html")?.content ?? "";
    expect(meta(home, "og:image")).toBe("https://atlas/icone.jpg");
    expect(meta(home, "og:image:width")).toBe("630");
    expect(meta(home, "twitter:card")).toBe("summary");
    expect(calls).toContainEqual([site.theme.favicon, null, "icon"]);
  });
});
