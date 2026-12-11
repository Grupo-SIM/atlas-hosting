import { describe, expect, test } from "bun:test";
import {
  browserShrinks,
  SHRINK_SOURCE_MB,
  UPLOAD_LIMIT_MB,
  uploadSizeError,
} from "./upload-limits.js";
import {
  needsShrink,
  SHRINK_WIDTH,
  shrinkImage,
  shrinkSize,
  shrunkName,
} from "./upload-shrink.js";

const MB = 1024 * 1024;

describe("foto reduzida antes de enviar", () => {
  test("só JPEG, PNG e WebP (pelo tipo ou, sem tipo, pela extensão)", () => {
    expect(browserShrinks({ type: "image/jpeg" })).toBe(true);
    expect(browserShrinks({ type: "image/png" })).toBe(true);
    expect(browserShrinks({ type: "image/webp" })).toBe(true);
    expect(browserShrinks({ type: "image/gif" })).toBe(false);
    expect(browserShrinks({ type: "image/svg+xml" })).toBe(false);
    expect(browserShrinks({ type: "image/heic" })).toBe(false);
    expect(browserShrinks({ name: "foto.JPG", type: "" })).toBe(true);
    expect(browserShrinks({ name: "foto.heic", type: "" })).toBe(false);
  });

  test("largura até 1600px, mesma proporção; estreita fica como está", () => {
    expect(shrinkSize(4000, 3000)).toEqual({ h: 1200, w: SHRINK_WIDTH });
    expect(shrinkSize(3024, 4032)).toEqual({ h: 2133, w: 1600 });
    expect(shrinkSize(1200, 800)).toEqual({ h: 800, w: 1200 });
  });

  test("regrava se larga demais ou pesada", () => {
    expect(needsShrink({ h: 3000, w: 4000 }, 500 * 1024)).toBe(true);
    expect(needsShrink({ h: 900, w: 1200 }, 3 * MB)).toBe(true);
    expect(needsShrink({ h: 900, w: 1200 }, 900 * 1024)).toBe(false);
  });

  test("nome com a extensão do formato novo", () => {
    expect(shrunkName("IMG_1234.jpeg", "image/jpeg")).toBe("IMG_1234.jpg");
    expect(shrunkName("print.png", "image/webp")).toBe("print.webp");
    expect(shrunkName("logo.webp", "image/png")).toBe("logo.png");
    expect(shrunkName(".png", "image/webp")).toBe("imagem.webp");
  });

  test("foto grande passa do limite do servidor: o editor aceita, porque sobe reduzida", () => {
    const foto = { name: "foto.jpg", size: 14 * MB, type: "image/jpeg" };
    expect(uploadSizeError(foto, "image")).toBeNull();
    const gif = { name: "a.gif", size: 14 * MB, type: "image/gif" };
    expect(uploadSizeError(gif, "image")).toContain(
      `${UPLOAD_LIMIT_MB.image} MB`
    );
    const enorme = { name: "f.png", size: 60 * MB, type: "image/png" };
    expect(uploadSizeError(enorme, "image")).toContain(
      `${SHRINK_SOURCE_MB} MB`
    );
  });

  test("fora do navegador (ou arquivo leve), devolve o mesmo arquivo", async () => {
    const leve = new File([new Uint8Array(10)], "a.jpg", {
      type: "image/jpeg",
    });
    expect(await shrinkImage(leve)).toBe(leve);
    const gif = new File([new Uint8Array(600 * 1024)], "a.gif", {
      type: "image/gif",
    });
    expect(await shrinkImage(gif)).toBe(gif);
  });
});
