import { describe, expect, test } from "bun:test";
import {
  containFit,
  coverCrop,
  isShareImageKey,
  logoBackground,
  parseFocus,
  shareImageFor,
  storjKeyOf,
} from "./share-image";

const URL_OK =
  "https://link.storjshare.io/s/jabc123/atlas/site-builder/9f1c-capa.webp?wrap=0";

describe("imagem da prévia do link", () => {
  test("só chaves de imagem do Criador de Sites", () => {
    expect(isShareImageKey("site-builder/abc.webp")).toBe(true);
    expect(isShareImageKey("site-builder/library/u/1-a-foto.webp")).toBe(true);
    expect(isShareImageKey("site-builder/../segredo.webp")).toBe(false);
    expect(isShareImageKey("profile/abc.webp")).toBe(false);
    expect(isShareImageKey("site-builder/video.mp4")).toBe(false);
    expect(isShareImageKey("site-builder//x.webp")).toBe(false);
  });

  test("chave da URL pública do Storj, só do nosso bucket", () => {
    expect(storjKeyOf(URL_OK, "atlas")).toBe("site-builder/9f1c-capa.webp");
    expect(storjKeyOf(URL_OK, "outro")).toBeNull();
    expect(storjKeyOf(URL_OK, undefined)).toBeNull();
    expect(
      storjKeyOf("https://evil.com/s/j/atlas/site-builder/a.webp", "atlas")
    ).toBeNull();
    expect(storjKeyOf("não é url", "atlas")).toBeNull();
  });

  test("rota do Atlas com o ponto do recorte; outras imagens ficam como estão", () => {
    const fn = shareImageFor("https://atlas.app/", "atlas");
    expect(fn?.(URL_OK, { x: 20, y: 80 })).toEqual({
      height: 630,
      url: "https://atlas.app/api/site-builder/share-image?k=site-builder%2F9f1c-capa.webp&f=020%2C080",
      width: 1200,
    });
    expect(fn?.(URL_OK, null)?.url).not.toContain("f=");
    expect(fn?.("https://i.ytimg.com/vi/x/hqdefault.jpg", null)).toBeNull();
    expect(fn?.(URL_OK, null, "icon")).toEqual({
      height: 630,
      url: "https://atlas.app/api/site-builder/share-image?k=site-builder%2F9f1c-capa.webp&m=icon",
      width: 630,
    });
    expect(shareImageFor(undefined, "atlas")).toBeUndefined();
    expect(shareImageFor("atlas.app", "atlas")).toBeUndefined();
  });

  test("ponto e corte como object-fit: cover", () => {
    expect(parseFocus("020,080")).toEqual({ x: 20, y: 80 });
    expect(parseFocus("lixo")).toEqual({ x: 50, y: 50 });
    // Foto em pé 1000×2000: escala 1.2 → 1200×2400, sobra 1770 na altura.
    expect(coverCrop(1000, 2000, { x: 50, y: 0 })).toEqual({
      left: 0,
      resize: { height: 2400, width: 1200 },
      top: 0,
    });
    expect(coverCrop(1000, 2000, { x: 50, y: 100 }).top).toBe(1770);
    // Panorâmica 4000×1000: altura manda (0.63) → 2520×630.
    const wide = coverCrop(4000, 1000, { x: 50, y: 50 });
    expect(wide.resize).toEqual({ height: 630, width: 2520 });
    expect(wide.left).toBe(660);
  });

  test("logo inteiro e centralizado, com respiro", () => {
    // 1600×297 em 1200×630: largura manda (912/1600 = 0.57) → 912×169.
    expect(containFit(1600, 297, { height: 630, width: 1200 })).toEqual({
      height: 169,
      left: 144,
      top: 231,
      width: 912,
    });
    expect(containFit(1080, 1080, { height: 630, width: 630 })).toEqual({
      height: 479,
      left: 76,
      top: 76,
      width: 479,
    });
  });

  test("fundo escuro para logo claro, branco para logo escuro", () => {
    const px = (r: number, g: number, b: number, a: number) =>
      Uint8Array.from([r, g, b, a]);
    const join = (...p: Uint8Array[]) =>
      Uint8Array.from(p.flatMap(x => [...x]));
    expect(logoBackground(join(px(255, 255, 255, 255), px(0, 0, 0, 0)))).toBe(
      "#111111"
    );
    expect(logoBackground(join(px(20, 20, 20, 255), px(0, 0, 0, 0)))).toBe(
      "#ffffff"
    );
    expect(logoBackground(px(0, 0, 0, 0))).toBe("#ffffff");
  });
});
