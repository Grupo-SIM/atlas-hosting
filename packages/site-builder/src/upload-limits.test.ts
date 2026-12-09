import { describe, expect, test } from "bun:test";
import { adSizeOfKey, adSpec } from "./blocks/ads.js";
import {
  formatSize,
  imageFormatError,
  isHeicFile,
  mediaKindOf,
  UPLOAD_LIMIT_MB,
  uploadLimitBytes,
  uploadSizeError,
} from "./upload-limits.js";

describe("limites de upload", () => {
  test("dentro do limite não dá erro; acima dá, com os dois números", () => {
    expect(
      uploadSizeError({ size: uploadLimitBytes("image") }, "image")
    ).toBeNull();
    const msg = uploadSizeError({ size: 12.4 * 1024 * 1024 }, "image");
    expect(msg).toContain("12,4 MB");
    expect(msg).toContain(`${UPLOAD_LIMIT_MB.image} MB`);
  });

  test("vídeo e fonte têm limite próprio", () => {
    expect(uploadSizeError({ size: 20 * 1024 * 1024 }, "video")).toBeNull();
    expect(uploadSizeError({ size: 20 * 1024 * 1024 }, "image")).not.toBeNull();
    expect(uploadSizeError({ size: 4 * 1024 * 1024 }, "font")).not.toBeNull();
  });

  test("formatSize", () => {
    expect(formatSize(340 * 1024)).toBe("340 KB");
    expect(formatSize(1.5 * 1024 * 1024)).toBe("1,5 MB");
  });
});

describe("adSpec", () => {
  const base = {};
  test("faixa larga: 970×150, e 728×90 nos temas compactos", () => {
    expect(adSpec("banner", base)).toMatchObject({ h: 150, w: 970 });
    expect(adSpec("banner", { variant: "holofote" })).toMatchObject({
      h: 90,
      w: 728,
    });
    expect(adSpec("banner", { variant: "zyrion" })).toMatchObject({
      h: 90,
      w: 728,
    });
  });

  test("coluna lateral muda com a quantidade de anúncios", () => {
    expect(adSpec("side", base, 1)).toMatchObject({ h: 600, w: 300 });
    expect(adSpec("side", base, 2)).toMatchObject({ h: 300, w: 300 });
    expect(adSpec("side", base, 3)).toMatchObject({ h: 250, w: 300 });
    expect(adSpec("side", base, 3).note).toContain("3 anúncios");
  });

  test("quadrado é 300×250 e o número do espaço define o formato", () => {
    expect(adSpec("square", base)).toMatchObject({ h: 250, w: 300 });
    expect(adSizeOfKey("banner")).toBe("banner");
    expect(adSizeOfKey("side2")).toBe("side");
  });
});

describe("nomes dos anúncios", () => {
  test("o topo e a lateral direita têm nomes que não se confundem (sem numeração corrida)", async () => {
    const { AD_KEYS, AD_NAMES, AD_TITLES, SIDE_COUNT_OPTIONS } = await import(
      "./blocks/ads.js"
    );
    expect(AD_NAMES.banner).toContain("Topo");
    for (const k of ["side", "side2", "side3"] as const) {
      expect(AD_NAMES[k]).toContain("Lateral direita");
    }
    // Ninguém mais lê "Espaço 1/2/3/4": o 1 (topo) e o 2 (lateral) pareciam vizinhos.
    const texts = [
      ...AD_KEYS.map(k => AD_NAMES[k]),
      ...AD_KEYS.map(k => AD_TITLES[k]),
      ...SIDE_COUNT_OPTIONS.map(o => o.label),
    ];
    for (const t of texts)
      expect(t).not.toMatch(/Espaços? (publicitários? )?\d/);
    // A quantidade se ajusta à altura da página: a escolha agora é a forma dos anúncios da coluna.
    expect(SIDE_COUNT_OPTIONS.map(o => o.label)).toEqual([
      "Retângulo · 300 × 600",
      "Quadrado grande · 300 × 300",
      "Quadrado · 300 × 250",
    ]);
  });
});

describe("tipo do arquivo escolhido", () => {
  test("pelo tipo que o navegador informa", () => {
    expect(mediaKindOf({ name: "a.bin", type: "image/png" })).toBe("image");
    expect(mediaKindOf({ name: "a.bin", type: "video/mp4" })).toBe("video");
  });

  test("tipo vazio (acontece com .svg em alguns computadores): vale a extensão", () => {
    expect(mediaKindOf({ name: "logo.SVG", type: "" })).toBe("image");
    expect(mediaKindOf({ name: "tela.mov", type: "" })).toBe("video");
    expect(mediaKindOf({ name: "foto.jpeg" })).toBe("image");
  });

  test("outros arquivos não são mídia", () => {
    expect(mediaKindOf({ name: "doc.pdf", type: "application/pdf" })).toBe(
      null
    );
    expect(mediaKindOf({ name: "semextensao", type: "" })).toBe(null);
  });

  test("formatos de imagem que o editor não converte", () => {
    expect(imageFormatError({ name: "a.tiff", type: "image/tiff" })).toContain(
      "não é aceito"
    );
    expect(imageFormatError({ name: "a.bmp", type: "" })).not.toBeNull();
    expect(imageFormatError({ name: "logo.svg", type: "image/svg+xml" })).toBe(
      null
    );
    expect(imageFormatError({ name: "a.webp", type: "image/webp" })).toBe(null);
    expect(imageFormatError({ name: "anim.gif", type: "image/gif" })).toBe(
      null
    );
  });

  test("HEIC do iPhone é aceita (o servidor converte) e é imagem mesmo sem tipo", () => {
    expect(imageFormatError({ name: "IMG_1.HEIC", type: "image/heic" })).toBe(
      null
    );
    expect(mediaKindOf({ name: "IMG_1.HEIC", type: "" })).toBe("image");
    expect(isHeicFile({ name: "IMG_1.HEIC", type: "" })).toBe(true);
    expect(isHeicFile({ name: "foto", type: "image/heif" })).toBe(true);
    expect(isHeicFile({ name: "foto.jpg", type: "image/jpeg" })).toBe(false);
  });
});
