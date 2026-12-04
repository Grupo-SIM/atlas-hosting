import sharp from "sharp";
import {
  containFit,
  coverCrop,
  isShareImageKey,
  logoBackground,
  parseFocus,
  SHARE_ICON_SIZE,
  SHARE_IMAGE_SIZE,
} from "@/lib/site-builder/share-image";
import { getObjectBytes } from "@/lib/storj";

export const dynamic = "force-dynamic";

/** Maior arquivo lido do bucket (as imagens do Criador de Sites ficam bem abaixo disto). */
const MAX_BYTES = 15 * 1024 * 1024;

/**
 * Imagem da prévia do link dos sites publicados (`og:image`), pública: o WhatsApp, o Facebook e o Telegram buscam
 * daqui. `GET ?k=<chave no bucket>&f=<x,y do recorte>` → JPEG 1200×630; `&m=icon` (favicon) → 630×630. Imagem com
 * transparência (logo) e favicon saem inteiros, centralizados, sobre branco ou escuro conforme o logo — recortados
 * e sobre branco, um logo claro vira só um pedaço colorido. Só lê imagens do Criador de Sites
 * (`isShareImageKey`), direto do bucket — nunca uma URL de fora. A chave é única por envio, então o cache é longo.
 */
export async function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  const key = params.get("k") ?? "";
  if (!isShareImageKey(key)) return new Response(null, { status: 404 });
  const input = await getObjectBytes(key, MAX_BYTES);
  if (!input) return new Response(null, { status: 404 });
  try {
    // GIF: o primeiro quadro. `rotate()` aplica o EXIF (foto de celular em pé).
    const { data, info } = await sharp(input, { limitInputPixels: 60_000_000 })
      .rotate()
      .ensureAlpha()
      .raw()
      .toBuffer({ resolveWithObject: true });
    const raw = {
      raw: { channels: 4 as const, height: info.height, width: info.width },
    };
    const icon = params.get("m") === "icon";
    let transparent = false;
    for (let i = 3; i < data.length; i += 4) {
      if ((data[i] ?? 255) < 250) {
        transparent = true;
        break;
      }
    }
    let out: Buffer;
    if (icon || transparent) {
      const box = icon ? SHARE_ICON_SIZE : SHARE_IMAGE_SIZE;
      const background = transparent ? logoBackground(data) : "#ffffff";
      const fit = containFit(info.width, info.height, box);
      const logo = await sharp(data, raw)
        .resize(fit.width, fit.height)
        .png()
        .toBuffer();
      out = await sharp({
        create: { ...box, background, channels: 3 },
      })
        .composite([{ input: logo, left: fit.left, top: fit.top }])
        .jpeg({ mozjpeg: true, quality: 85 })
        .toBuffer();
    } else {
      const crop = coverCrop(
        info.width,
        info.height,
        parseFocus(params.get("f"))
      );
      out = await sharp(data, raw)
        .flatten({ background: "#ffffff" })
        .resize(crop.resize)
        .extract({ left: crop.left, top: crop.top, ...SHARE_IMAGE_SIZE })
        .jpeg({ mozjpeg: true, quality: 80 })
        .toBuffer();
    }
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
