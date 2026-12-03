import sharp from "sharp";
import {
  coverCrop,
  isShareImageKey,
  parseFocus,
  SHARE_IMAGE_SIZE,
} from "@/lib/site-builder/share-image";
import { getObjectBytes } from "@/lib/storj";

export const dynamic = "force-dynamic";

/** Maior arquivo lido do bucket (as imagens do Criador de Sites ficam bem abaixo disto). */
const MAX_BYTES = 15 * 1024 * 1024;

/**
 * Imagem da prévia do link dos sites publicados (`og:image`), pública: o WhatsApp, o Facebook e o Telegram buscam
 * daqui. `GET ?k=<chave no bucket>&f=<x,y do recorte>` → JPEG 1200×630. Só lê imagens do Criador de Sites
 * (`isShareImageKey`), direto do bucket — nunca uma URL de fora. A chave é única por envio, então o cache é longo.
 */
export async function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  const key = params.get("k") ?? "";
  if (!isShareImageKey(key)) return new Response(null, { status: 404 });
  const input = await getObjectBytes(key, MAX_BYTES);
  if (!input) return new Response(null, { status: 404 });
  try {
    // GIF: o primeiro quadro. `rotate()` aplica o EXIF (foto de celular em pé); fundo branco no lugar da transparência.
    const { data, info } = await sharp(input, { limitInputPixels: 60_000_000 })
      .rotate()
      .flatten({ background: "#ffffff" })
      .raw()
      .toBuffer({ resolveWithObject: true });
    const crop = coverCrop(
      info.width,
      info.height,
      parseFocus(params.get("f"))
    );
    const out = await sharp(data, {
      raw: { channels: info.channels, height: info.height, width: info.width },
    })
      .resize(crop.resize)
      .extract({ left: crop.left, top: crop.top, ...SHARE_IMAGE_SIZE })
      .jpeg({ mozjpeg: true, quality: 80 })
      .toBuffer();
    return new Response(new Uint8Array(out), {
      headers: {
        "access-control-allow-origin": "*",
        "cache-control": "public, max-age=31536000, immutable",
        "content-type": "image/jpeg",
      },
    });
  } catch {
    return new Response(null, { status: 404 });
  }
}
