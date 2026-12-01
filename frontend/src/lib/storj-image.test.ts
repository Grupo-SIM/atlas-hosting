import { describe, expect, test } from "bun:test";
import sharp from "sharp";
import { prepareSiteImage } from "@/lib/storj";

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
});
