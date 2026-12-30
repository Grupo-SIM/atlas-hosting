import { createHash } from "node:crypto";
import sharp from "sharp";
import type { StaticSiteFile } from "./deploySite";
import { storjKeyOf } from "./share-image";

/**
 * Fotos pequenas nítidas no site publicado (círculos de colunistas e categorias, foto do Colunista). A foto enviada tem
 * até 1600 px e aparece em 80: o navegador reduz tudo de uma vez e, em tela comum de computador, ela sai serrilhada.
 * Aqui, ao publicar, cada `<img data-sb-px="80">` do nosso bucket ganha versões já reduzidas no tamanho certo para cada
 * tipo de tela, gravadas junto do site (`_sb/foto-…`). Se algo falhar, fica a foto original.
 */

/** Telas comuns, com zoom do Windows (125% e 150%) e de alta definição. */
const DENSITIES = [1, 1.25, 1.5, 2, 3];
const MAX_BYTES = 15 * 1024 * 1024;
const CONCURRENCY = 4;
const CACHE_MAX = 200;

interface SmallPhoto {
  body: Buffer;
  /** Lado menor: é ele que preenche o círculo. */
  side: number;
}
interface SmallSet {
  original: number;
  photos: SmallPhoto[];
}

/** As versões de uma foto; `null` se não vale a pena (já é pequena, animada) ou não dá para ler. */
export async function smallPhotos(
  input: Buffer,
  px: number
): Promise<SmallSet | null> {
  const meta = await sharp(input).metadata();
  const original = Math.min(meta.width ?? 0, meta.height ?? 0);
  if ((meta.pages ?? 1) > 1) return null;
  const sides = DENSITIES.map(d => Math.round(px * d)).filter(
    s => s < original
  );
  if (sides.length === 0) return null;
  const photos = await Promise.all(
    sides.map(async side => ({
      body: await sharp(input, { limitInputPixels: 60_000_000 })
        .rotate()
        .resize({ fit: "outside", height: side, width: side })
        // Reduzir amacia um pouco: devolve o contorno, sem exagero.
        .sharpen({ m1: 0.4, m2: 1, sigma: 0.5 })
        .webp({ quality: 90, smartSubsample: true })
        .toBuffer(),
      side,
    }))
  );
  return { original, photos };
}

const TAG = /<img\b[^>]*\bdata-sb-px="(\d{2,3})"[^>]*>/g;
const srcOf = (tag: string) =>
  /\ssrc="([^"]+)"/.exec(tag)?.[1]?.replaceAll("&amp;", "&") ?? "";

/** Cada envio tem chave única: publicar de novo não refaz as versões. */
const cache = new Map<string, SmallSet | null>();

async function smallSetOf(
  key: string,
  px: number,
  read: (key: string, maxBytes: number) => Promise<Buffer | null>
): Promise<SmallSet | null> {
  const id = `${px}|${key}`;
  const hit = cache.get(id);
  if (hit !== undefined) return hit;
  try {
    const input = await read(key, MAX_BYTES);
    // Falha de leitura pode ser passageira: não fica guardada.
    if (!input) return null;
    const set = await smallPhotos(input, px);
    cache.set(id, set);
    const oldest = cache.keys().next().value;
    if (cache.size > CACHE_MAX && oldest) cache.delete(oldest);
    return set;
  } catch (error) {
    console.error("[publicar] foto pequena não gerada:", key, error);
    return null;
  }
}

/** Os arquivos do site com as fotos pequenas trocadas e as versões delas no fim. */
export async function withSmallPhotos(
  files: StaticSiteFile[],
  bucket: string | undefined,
  read: (key: string, maxBytes: number) => Promise<Buffer | null>
): Promise<StaticSiteFile[]> {
  const wanted = new Map<string, { key: string; px: number }>();
  for (const { content } of files) {
    if (typeof content !== "string") continue;
    for (const [tag, size] of content.matchAll(TAG)) {
      const key = storjKeyOf(srcOf(tag), bucket);
      const px = Number(size);
      if (key) wanted.set(`${px}|${key}`, { key, px });
    }
  }
  if (wanted.size === 0) return files;

  const extra: StaticSiteFile[] = [];
  const srcset = new Map<string, { original: number; text: string }>();
  const queue = [...wanted];
  const worker = async () => {
    for (let job = queue.shift(); job; job = queue.shift()) {
      const [id, { key, px }] = job;
      const set = await smallSetOf(key, px, read);
      if (!set) continue;
      const name = createHash("sha256").update(key).digest("hex").slice(0, 16);
      const list = set.photos.map(({ body, side }) => {
        const path = `_sb/foto-${name}-${side}.webp`;
        if (!extra.some(f => f.path === path))
          extra.push({ content: body, path });
        return `/${path} ${side}w`;
      });
      srcset.set(id, { original: set.original, text: list.join(", ") });
    }
  };
  await Promise.all(Array.from({ length: CONCURRENCY }, worker));

  const out = files.map(file =>
    typeof file.content === "string" && file.content.includes("data-sb-px=")
      ? {
          ...file,
          content: file.content.replace(TAG, (tag, size: string) => {
            const src = srcOf(tag);
            const set = srcset.get(`${size}|${storjKeyOf(src, bucket)}`);
            if (!set) return tag;
            // `auto`: o navegador usa o tamanho em que a foto está de fato (a pessoa pode ter aumentado o círculo);
            // por isso a original continua na lista.
            const all = `${set.text}, ${src.replaceAll("&", "&amp;")} ${set.original}w`;
            return tag.replace(
              /\ssrc="/,
              () => ` sizes="auto, ${size}px" srcset="${all}" src="`
            );
          }),
        }
      : file
  );
  return [...out, ...extra];
}
