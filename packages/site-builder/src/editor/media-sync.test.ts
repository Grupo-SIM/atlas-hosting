import { describe, expect, test } from "bun:test";
import type { Site } from "../model/index.js";
import {
  externalImageUrls,
  isOwnMediaUrl,
  replaceMediaUrls,
} from "./media-sync.js";

const WP = "https://blog.antigo.com/wp-content/uploads/2024/05";
const STORJ = "https://link.storjshare.io/s/abc/bucket/foto.webp?wrap=0";

const site = {
  header: [{ props: { logo: `${WP}/logo.png` }, type: "image" }],
  posts: [
    {
      content: `<p>Oi</p><img src="${WP}/capa-300x200.jpg" srcset="${WP}/capa-300x200.jpg 300w, ${WP}/capa.jpg 1200w">`,
    },
  ],
  theme: {
    bg: "#fff",
    bgImage: `url(${WP}/fundo.webp?ver=2)`,
    favicon: STORJ,
  },
  video: "https://exemplo.com/video.mp4",
} as unknown as Site;

describe("externalImageUrls", () => {
  test("acha as imagens fora do Atlas em todo o site (blocos, tema e HTML dos posts), sem repetir", () => {
    expect(externalImageUrls(site)).toEqual([
      `${WP}/logo.png`,
      `${WP}/capa-300x200.jpg`,
      `${WP}/capa.jpg`,
      `${WP}/fundo.webp?ver=2`,
    ]);
  });

  test("ignora o que já está no Storj ou no Atlas", () => {
    expect(isOwnMediaUrl(STORJ)).toBe(true);
    expect(isOwnMediaUrl("https://x.sites.atlashosting.com.br/a.png")).toBe(
      true
    );
    expect(isOwnMediaUrl(`${WP}/logo.png`)).toBe(false);
  });

  test("nome com dois pontos (foto.jpg.webp) sai inteiro", () => {
    const s = { a: "https://x.com/foto.jpg.webp" } as unknown as Site;
    expect(externalImageUrls(s)).toEqual(["https://x.com/foto.jpg.webp"]);
  });
});

describe("replaceMediaUrls", () => {
  test("troca todas as ocorrências e mantém o resto", () => {
    const next = replaceMediaUrls(site, {
      [`${WP}/capa-300x200.jpg`]: "https://link.storjshare.io/s/k/b/1.webp",
      [`${WP}/logo.png`]: "https://link.storjshare.io/s/k/b/2.webp",
    });
    const json = JSON.stringify(next);
    expect(json).not.toContain(`${WP}/capa-300x200.jpg`);
    expect(json).not.toContain(`${WP}/logo.png`);
    expect(json.match(/1\.webp/g)).toHaveLength(2);
    expect(json).toContain(`${WP}/capa.jpg`);
    expect(externalImageUrls(next)).toEqual([
      `${WP}/capa.jpg`,
      `${WP}/fundo.webp?ver=2`,
    ]);
  });

  test("sem nenhum link do mapa, devolve o próprio site", () => {
    expect(
      replaceMediaUrls(site, {
        "https://outro.com/x.png": "https://y.com/z.png",
      })
    ).toBe(site);
  });
});
