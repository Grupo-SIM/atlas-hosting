import { describe, expect, test } from "bun:test";
import { createElement } from "react";
import { prerender } from "react-dom/static";
import { globalAds, postAdMedia } from "../blocks/ads.js";
import { type ChannelVideo, linkVideo } from "../blocks/channel-videos.js";
import type { Site } from "../model/index.js";
import { siteSchema } from "../model/schema.js";
import { SiteRenderer } from "../renderer/SiteRenderer.js";
import { getTemplate } from "../templates/index.js";
import { findBlock } from "./tree.js";
import { descriptionText, placeVideo, videoPlaceOptions, videoUsage } from "./video-places.js";

const portal = () => getTemplate("portal-noticias")?.site as Site;

const video: ChannelVideo = {
  description: "Primeiro parágrafo.\r\n\r\n\r\nSegundo parágrafo.",
  image: "https://i.ytimg.com/vi/dQw4w9WgXcQ/maxresdefault.jpg",
  kind: "videos",
  platform: "YouTube",
  publishedAt: "2026-11-28T10:00:00+00:00",
  title: "Entrevista com o prefeito",
  url: "https://www.youtube.com/watch?v=dQw4w9WgXcQ",
  vertical: false,
};

describe("onde o vídeo pode entrar", () => {
  test("portal: abas de post, blocos Vídeos curtos e anúncios (das páginas e de dentro dos posts)", () => {
    const o = videoPlaceOptions(portal());
    expect(o.front).toBe(true);
    expect(o.posts.some(p => p.value.startsWith("cat:"))).toBe(true);
    expect(o.shorts.length).toBeGreaterThan(0);
    expect(o.ads.map(a => a.value)).toEqual([
      "banner",
      "side",
      "side2",
      "side3",
      "postSide",
      "postInline",
    ]);
  });
});

describe("colocar o vídeo", () => {
  test("post em destaque: título, capa do vídeo, vídeo e descrição no texto; o post vai para o topo", () => {
    const site = portal();
    const target = videoPlaceOptions(site).posts[0]?.value ?? "";
    const res = placeVideo(site, video, [
      { kind: "post", layout: "full", status: "published", target, withText: true },
    ]);
    const post = res.site.posts[0];
    expect(post?.title).toBe("Entrevista com o prefeito");
    expect(post?.coverImage).toBe(video.image);
    expect(post?.layout).toBeUndefined();
    expect(post?.status).toBe("published");
    const body = JSON.stringify(post?.blocks);
    expect(body).toContain(video.url);
    expect(body).toContain("Primeiro parágrafo.\\n\\nSegundo parágrafo.");
    expect(res.postPath).toBe(`/${post?.slug}/`);
    expect(siteSchema.safeParse(res.site).success).toBe(true);
  });

  test("post na lista e em rascunho, sem a descrição", () => {
    const site = portal();
    const target = videoPlaceOptions(site).posts[0]?.value ?? "";
    const res = placeVideo(site, video, [
      { kind: "post", layout: "small", status: "draft", target, withText: false },
    ]);
    const post = res.site.posts[0];
    expect(post?.layout).toBe("small");
    expect(post?.status).toBe("draft");
    expect(JSON.stringify(post?.blocks)).not.toContain("Primeiro parágrafo");
  });

  test("vários lugares de uma vez: Vídeos curtos (em primeiro) e anúncios (depois dos que já estão)", () => {
    const site = portal();
    const short = videoPlaceOptions(site).shorts.find(s => !s.auto);
    if (!short) throw new Error("sem Vídeos curtos");
    const before = globalAds(site.theme).banner.items.length;
    const res = placeVideo(site, { ...video, vertical: true }, [
      { blockId: short.value, kind: "short" },
      { kind: "ad", slot: "banner" },
      { kind: "ad", slot: "postInline" },
    ]);
    const items = findBlock(res.site, short.value)?.props.items as { video: string; image: string }[];
    expect(items[0]?.video).toBe(video.url);
    expect(items[0]?.image).toBe("https://i.ytimg.com/vi/dQw4w9WgXcQ/oardefault.jpg");
    const banner = globalAds(res.site.theme).banner.items;
    expect(banner.length).toBe(before + 1);
    expect(banner.at(-1)?.src).toBe(video.url);
    expect(postAdMedia(res.site.theme).postInline.items.at(-1)?.src).toBe(video.url);
    expect(res.done).toHaveLength(3);
    expect(siteSchema.safeParse(res.site).success).toBe(true);
  });

  test("avisa onde o vídeo já está (o mesmo vídeo em outro formato de link conta)", () => {
    const site = portal();
    const target = videoPlaceOptions(site).posts[0]?.value ?? "";
    expect(videoUsage(site, video.url)).toEqual([]);
    const res = placeVideo(site, video, [
      { kind: "post", layout: "full", status: "published", target, withText: false },
      { kind: "ad", slot: "side" },
    ]);
    const usage = videoUsage(res.site, "https://youtu.be/dQw4w9WgXcQ");
    expect(usage.some(u => u.includes("Entrevista com o prefeito"))).toBe(true);
    expect(usage.some(u => u.startsWith("Anúncio"))).toBe(true);
  });

  test("lugar que não existe mais é pulado, sem quebrar o resto", () => {
    const res = placeVideo(portal(), video, [
      { blockId: "nao-existe", kind: "short" },
      { kind: "ad", slot: "banner" },
    ]);
    expect(res.skipped).toHaveLength(1);
    expect(res.done).toHaveLength(1);
  });

  test("link de outra plataforma vira post com o player dela", () => {
    const site = portal();
    const reel = linkVideo("https://www.instagram.com/reel/Cabc123/");
    if (!reel) throw new Error("link não reconhecido");
    const target = videoPlaceOptions(site).posts[0]?.value ?? "";
    const res = placeVideo(site, { ...reel, title: "Bastidores" }, [
      { kind: "post", layout: "full", status: "published", target, withText: false },
    ]);
    expect(res.site.posts[0]?.title).toBe("Bastidores");
    expect(JSON.stringify(res.site.posts[0]?.blocks)).toContain("instagram.com/reel/Cabc123");
  });
});

describe("anúncio com vídeo de plataforma", () => {
  test("YouTube no anúncio vira player de fundo (mudo, em laço), não imagem quebrada", async () => {
    let site = portal();
    site = { ...site, theme: { ...site.theme, ads: "on" } };
    site = placeVideo(site, video, [{ kind: "ad", slot: "banner" }]).site;
    const { prelude } = await prerender(
      createElement(SiteRenderer, { path: "/", site, skipFxRuntime: true })
    );
    const html = await new Response(prelude).text();
    expect(html).toContain("sb-ad-embed fill");
    expect(html).toContain("youtube-nocookie.com/embed/dQw4w9WgXcQ?autoplay=1&amp;mute=1&amp;loop=1");
    expect(html).not.toContain('<img alt="" class="sb-ad-item on" loading="lazy" src="https://www.youtube.com/watch');
  });
});

test("descrição: quebras de linha limpas e corte em parágrafo quando é longa", () => {
  expect(descriptionText("a\r\nb\n\n\n\nc")).toBe("a\nb\n\nc");
  const long = Array.from({ length: 60 }, (_, i) => `Parágrafo ${i} ${"x".repeat(90)}`).join("\n\n");
  const out = descriptionText(long);
  expect(out.length).toBeLessThanOrEqual(4001);
  expect(out.endsWith("…")).toBe(true);
});

describe("GIF pelo botão Vídeos", () => {
  const gifUrl = "https://cdn.exemplo.com/site-builder/library/x/anim.gif";

  test("link de GIF é aceito e ele mesmo é a capa", () => {
    const g = linkVideo(gifUrl);
    expect(g?.platform).toBe("GIF animado");
    expect(g?.image).toBe(gifUrl);
  });

  test("post: o GIF vira a capa (não um vídeo); Vídeos curtos: imagem do cartão; anúncio: a mídia", () => {
    const site = portal();
    const target = videoPlaceOptions(site).posts[0]?.value ?? "";
    const short = videoPlaceOptions(site).shorts.find(s => !s.auto);
    if (!short) throw new Error("sem Vídeos curtos");
    const g = { ...(linkVideo(gifUrl) as ChannelVideo), title: "Promoção" };
    const res = placeVideo(site, g, [
      {
        kind: "post",
        layout: "full",
        status: "published",
        target,
        withText: false,
      },
      { blockId: short.value, kind: "short" },
      { kind: "ad", slot: "banner" },
    ]);
    const post = res.site.posts[0];
    expect(post?.coverImage).toBe(gifUrl);
    const items = findBlock(res.site, short.value)?.props.items as {
      video: string;
      image: string;
    }[];
    expect(items[0]?.image).toBe(gifUrl);
    expect(items[0]?.video).toBe("");
    expect(globalAds(res.site.theme).banner.items.at(-1)?.src).toBe(gifUrl);
    expect(siteSchema.safeParse(res.site).success).toBe(true);
  });

  test("Vídeos curtos com GIF no campo do vídeo: o cartão mostra o GIF, sem botão de play", async () => {
    const site = portal();
    const short = videoPlaceOptions(site).shorts.find(s => !s.auto);
    if (!short) throw new Error("sem Vídeos curtos");
    const block = findBlock(site, short.value);
    if (!block) throw new Error("sem bloco");
    block.props.items = [
      { duration: "", image: "", title: "G", url: "", video: gifUrl },
    ];
    // Este bloco fica no modelo das páginas de categoria.
    const path = `/category/${site.categories[0]?.slug}/`;
    const { prelude } = await prerender(
      createElement(SiteRenderer, { mode: "view", path, site })
    );
    const html = await new Response(prelude).text();
    const card = html.slice(
      html.indexOf(`src="${gifUrl}"`) - 400,
      html.indexOf(`src="${gifUrl}"`) + 300
    );
    expect(card).toContain("sb-short");
    expect(card).not.toContain("sb-short-play");
  });
});
