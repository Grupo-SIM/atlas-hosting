import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import path from "node:path";
import sharp from "sharp";
import { processUploadedImage } from "@/lib/image-process";
import { prepareSiteImage } from "@/lib/storj";

const fixture = (name: string) =>
  readFileSync(path.join(import.meta.dir, "__fixtures__", "heic", name));

/** Onde está o vermelho do marcador (nos fixtures ele começa no canto de cima à esquerda). */
async function redCorner(image: Buffer) {
  const { data, info } = await sharp(image)
    .flatten({ background: "#000" })
    .resize(20, 20, { fit: "fill" })
    .raw()
    .toBuffer({ resolveWithObject: true });
  const count: Record<string, number> = { bl: 0, br: 0, tl: 0, tr: 0 };
  for (let y = 0; y < 20; y++)
    for (let x = 0; x < 20; x++) {
      const i = (y * 20 + x) * info.channels;
      if (data[i] > 150 && data[i + 2] < 100)
        count[(y < 10 ? "t" : "b") + (x < 10 ? "l" : "r")]++;
    }
  return Object.entries(count).sort((a, b) => b[1] - a[1])[0]?.[0];
}

const frame = (color: string) =>
  sharp({ create: { background: color, channels: 3, height: 20, width: 20 } })
    .png()
    .toBuffer();

describe("prepareSiteImage (o que vai para o armazenamento)", () => {
  test("GIF animado é gravado como veio, com todos os quadros", async () => {
    const gif = await sharp(
      [await frame("#f00"), await frame("#0f0"), await frame("#00f")],
      { join: { animated: true } } as never
    )
      .gif()
      .toBuffer();
    const r = await prepareSiteImage(gif);
    expect(r.ext).toBe("gif");
    expect(r.contentType).toBe("image/gif");
    expect((await sharp(r.body, { animated: true }).metadata()).pages).toBe(3);
  });

  test("PNG (e JPG, WebP…) vira WebP", async () => {
    const r = await prepareSiteImage(await frame("#f00"));
    expect(r.ext).toBe("webp");
    expect(r.contentType).toBe("image/webp");
    expect((await sharp(r.body).metadata()).format).toBe("webp");
  });

  test("HEIC do iPhone/Mac vira WebP, do jeito que aparece no aparelho", async () => {
    const r = await prepareSiteImage(fixture("marcador.heic"));
    expect(r.ext).toBe("webp");
    const m = await sharp(r.body).metadata();
    expect([m.format, m.width, m.height, m.hasAlpha]).toEqual([
      "webp",
      400,
      300,
      false,
    ]);
    expect(await redCorner(r.body)).toBe("tl");
  });

  test("HEIC com a foto em pé (irot 90°): sai em pé, girada como no iPhone", async () => {
    const r = await prepareSiteImage(fixture("marcador-girado-90.heic"));
    const m = await sharp(r.body).metadata();
    expect([m.width, m.height]).toEqual([300, 400]);
    expect(await redCorner(r.body)).toBe("bl");
  });

  test("HEIC com transparência: continua transparente", async () => {
    const r = await prepareSiteImage(fixture("marcador-transparente.heic"));
    expect((await sharp(r.body).metadata()).hasAlpha).toBe(true);
    const { data } = await sharp(r.body)
      .ensureAlpha()
      .raw()
      .toBuffer({ resolveWithObject: true });
    // Pixel no meio da metade de baixo (transparente na original).
    expect(data[(250 * 400 + 200) * 4 + 3]).toBeLessThan(10);
  });

  test("HEIC cortado no meio: recusa com o motivo (não grava uma imagem com partes cinza)", async () => {
    await expect(
      prepareSiteImage(fixture("marcador-cortado.heic"))
    ).rejects.toThrow("HEIF incompleto");
  });

  test("JPEG do celular em pé ou de cabeça para baixo (rotação no EXIF): sai como aparece no aparelho", async () => {
    // Marcador 40x30: vermelho no canto de cima à esquerda, resto azul.
    const marker = await sharp({
      create: { background: "#1e3cdc", channels: 3, height: 30, width: 40 },
    })
      .composite([{ input: await frame("#e61e1e"), left: 0, top: 0 }])
      .png()
      .toBuffer();
    // EXIF: 3 = girar 180°, 6 = girar 90° horário, 8 = girar 90° anti-horário para mostrar.
    for (const [orientation, size, corner] of [
      [1, [40, 30], "tl"],
      [3, [40, 30], "br"],
      [6, [30, 40], "tr"],
      [8, [30, 40], "bl"],
    ] as const) {
      const jpeg = await sharp(marker)
        .jpeg()
        .withMetadata({ orientation })
        .toBuffer();
      const r = await prepareSiteImage(jpeg);
      const m = await sharp(r.body).metadata();
      expect([m.width, m.height]).toEqual([...size]);
      expect(await redCorner(r.body)).toBe(corner);
    }
  });

  test("foto de perfil usa a mesma leitura (HEIC e foto em pé)", async () => {
    const out = await processUploadedImage(
      fixture("marcador-girado-90.heic"),
      image => image.resize(30, 40).webp()
    );
    expect(await redCorner(out)).toBe("bl");
  });
});
