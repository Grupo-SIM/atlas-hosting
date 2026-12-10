import { describe, expect, test } from "bun:test";
import {
  inlineVideoEmbed,
  isYouTubeChannelId,
  latestVideoEmbed,
  parseMediaSource,
  parseYouTubeVideoId,
  playerRatio,
  popupVideoEmbed,
  verticalFrameStyle,
  videoEmbed,
} from "./youtube.js";

const CHANNEL = "UCm-de8S3fpyO_7pxOPQOtOQ";

describe("parseYouTubeVideoId", () => {
  test("aceita ID puro e os formatos de link", () => {
    for (const input of [
      "dQw4w9WgXcQ",
      "https://www.youtube.com/watch?v=dQw4w9WgXcQ&t=10s",
      "youtube.com/watch?v=dQw4w9WgXcQ",
      "https://youtu.be/dQw4w9WgXcQ?si=abc",
      "https://www.youtube.com/shorts/dQw4w9WgXcQ",
      "https://www.youtube.com/embed/dQw4w9WgXcQ",
      "https://www.youtube.com/live/dQw4w9WgXcQ",
    ])
      expect(parseYouTubeVideoId(input)).toBe("dQw4w9WgXcQ");
  });

  test("recusa outros hosts, lixo e tentativa de injeção", () => {
    for (const input of [
      "",
      "https://evil.com/watch?v=dQw4w9WgXcQ",
      "https://www.youtube.com/watch?v=curto",
      'dQw4w9WgXcQ"onload="x',
      "javascript:alert(1)",
    ])
      expect(parseYouTubeVideoId(input)).toBeNull();
  });
});

describe("embeds", () => {
  test("último vídeo usa a playlist de uploads do canal", () => {
    expect(isYouTubeChannelId(CHANNEL)).toBe(true);
    expect(latestVideoEmbed(CHANNEL)).toBe(
      "https://www.youtube-nocookie.com/embed/videoseries?list=UUm-de8S3fpyO_7pxOPQOtOQ"
    );
  });

  test("ID de canal inválido não gera embed", () => {
    expect(latestVideoEmbed("UCcurto")).toBeNull();
    expect(latestVideoEmbed(`${CHANNEL}"><script>`)).toBeNull();
  });

  test("vídeo específico", () => {
    expect(videoEmbed("https://youtu.be/dQw4w9WgXcQ")).toBe(
      "https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ"
    );
    expect(videoEmbed("nada")).toBeNull();
  });
});

describe("parseMediaSource", () => {
  test("Instagram, TikTok, X, Facebook, YouTube e arquivo de vídeo", () => {
    expect(
      parseMediaSource("https://www.instagram.com/reel/Cabc123/?igsh=x")
    ).toMatchObject({
      kind: "embed",
      src: "https://www.instagram.com/reel/Cabc123/embed/",
    });
    expect(
      parseMediaSource("https://www.instagram.com/p/Cabc123/")
    ).toMatchObject({ ratio: "4/5" });
    expect(
      parseMediaSource("https://www.tiktok.com/@a/video/7123456789")
    ).toMatchObject({ src: "https://www.tiktok.com/player/v1/7123456789" });
    expect(parseMediaSource("https://x.com/a/status/123")).toMatchObject({
      title: "X",
    });
    expect(
      parseMediaSource("https://www.facebook.com/a/videos/123")
    ).toMatchObject({ title: "Facebook" });
    expect(parseMediaSource("https://youtu.be/dQw4w9WgXcQ")).toMatchObject({
      title: "YouTube",
    });
    expect(parseMediaSource("/up/a.mp4")).toEqual({
      kind: "file",
      src: "/up/a.mp4",
    });
  });
  test("imagem comum e perfis não viram player", () => {
    expect(parseMediaSource("https://images.unsplash.com/photo-1")).toBeNull();
    expect(parseMediaSource("https://www.instagram.com/usuario/")).toBeNull();
    expect(parseMediaSource("")).toBeNull();
  });
});

describe("vídeo de qualquer rede nos blocos", () => {
  test("popup e página aceitam YouTube, Vimeo, TikTok, Instagram e Facebook", () => {
    expect(popupVideoEmbed("https://youtu.be/dQw4w9WgXcQ")).toBe(
      "https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ"
    );
    expect(popupVideoEmbed("https://vimeo.com/76979871")).toBe(
      "https://player.vimeo.com/video/76979871"
    );
    expect(popupVideoEmbed("https://www.tiktok.com/@a/video/7123456789")).toBe(
      "https://www.tiktok.com/player/v1/7123456789"
    );
    expect(popupVideoEmbed("https://www.instagram.com/reel/Cabc123/")).toBe(
      "https://www.instagram.com/reel/Cabc123/embed/"
    );
    expect(popupVideoEmbed("https://www.facebook.com/a/videos/123")).toContain(
      "facebook.com/plugins/video.php"
    );
    expect(inlineVideoEmbed("https://www.tiktok.com/@a/video/7123456789")).toBe(
      "https://www.tiktok.com/player/v1/7123456789"
    );
  });

  test("X, perfis e links comuns continuam só como link", () => {
    expect(popupVideoEmbed("https://x.com/a/status/123")).toBeNull();
    expect(popupVideoEmbed("https://www.instagram.com/usuario/")).toBeNull();
    expect(popupVideoEmbed("https://exemplo.com/video")).toBeNull();
    expect(popupVideoEmbed("  ")).toBeNull();
  });

  test("vídeo em pé ganha moldura em pé; deitado fica com a do bloco", () => {
    expect(playerRatio("https://www.tiktok.com/@a/video/7123456789")).toBe(
      "9/16"
    );
    expect(playerRatio("https://www.youtube.com/shorts/dQw4w9WgXcQ")).toBe(
      "9/16"
    );
    expect(playerRatio("https://www.instagram.com/reel/Cabc123/")).toBe("9/19");
    expect(playerRatio("https://www.instagram.com/p/Cabc123/")).toBe("2/3");
    expect(playerRatio("https://youtu.be/dQw4w9WgXcQ")).toBeNull();
    expect(playerRatio("https://www.facebook.com/a/videos/123")).toBeNull();
    expect(
      verticalFrameStyle("https://www.tiktok.com/@a/video/7123456789")
    ).toEqual({ aspectRatio: "9/16", marginInline: "auto", maxWidth: "420px" });
    expect(verticalFrameStyle("https://youtu.be/dQw4w9WgXcQ")).toBeUndefined();
  });
});
