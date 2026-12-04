import type { CoverFocus } from "@repo/site-builder/static";

/**
 * Imagem da prévia do link dos sites publicados (WhatsApp, Facebook, Telegram…). As capas ficam no Storj em WebP e
 * com o tamanho do upload; o WhatsApp nem sempre mostra WebP e corta imagem fora de 1.91:1. A rota
 * `/api/site-builder/share-image` entrega um JPEG 1200×630 com o ponto do recorte, lido direto do bucket (só
 * imagens do Criador de Sites).
 */
export const SHARE_IMAGE_SIZE = { height: 630, width: 1200 } as const;

/** Favicon na prévia (`m=icon`): quadrado — o WhatsApp mostra como miniatura ao lado do título. */
export const SHARE_ICON_SIZE = { height: 630, width: 630 } as const;

/** Chaves que a rota aceita: imagens do Criador de Sites (envios e biblioteca), sem subir de pasta. */
const KEY =
  /^site-builder\/[a-z0-9][a-z0-9/._-]*\.(?:webp|jpe?g|png|gif|avif)$/i;

export const isShareImageKey = (key: string): boolean =>
  KEY.test(key) && !key.includes("..") && !key.includes("//");

/**
 * Chave no bucket de uma URL pública do Storj (`https://link.storjshare.io/s/<acesso>/<bucket>/<chave>?wrap=0`),
 * só do nosso bucket; `null` para qualquer outra imagem.
 */
export function storjKeyOf(
  src: string,
  bucket: string | undefined
): string | null {
  if (!bucket) return null;
  let url: URL;
  try {
    url = new URL(src);
  } catch {
    return null;
  }
  if (url.hostname !== "link.storjshare.io") return null;
  const [kind, , urlBucket, ...rest] = url.pathname.split("/").filter(Boolean);
  if (!(kind === "s" || kind === "raw") || urlBucket !== bucket) return null;
  let key: string;
  try {
    key = rest.map(decodeURIComponent).join("/");
  } catch {
    return null;
  }
  return isShareImageKey(key) ? key : null;
}

const pad = (n: number) =>
  String(Math.round(Math.min(100, Math.max(0, n)))).padStart(3, "0");

/** `f=030,060` da rota ↔ ponto da capa (0–100 em cada eixo). Inválido ou ausente = centro. */
export function parseFocus(value: string | null): CoverFocus {
  const m = value?.match(/^(\d{1,3}),(\d{1,3})$/);
  if (!m) return { x: 50, y: 50 };
  return { x: Math.min(100, Number(m[1])), y: Math.min(100, Number(m[2])) };
}

/**
 * Para o `exportSiteToStatic`: a imagem do nosso bucket vira a rota do Atlas (`base` = `PUBLIC_URL`); outras
 * (miniatura do YouTube, imagem de outro site) ficam como estão.
 */
export function shareImageFor(
  base: string | undefined,
  bucket: string | undefined
):
  | ((
      src: string,
      focus: CoverFocus | null,
      kind?: "icon"
    ) => { height: number; url: string; width: number } | null)
  | undefined {
  const root = base?.trim().replace(/\/+$/, "");
  if (!(root && /^https?:\/\//.test(root))) return undefined;
  return (src, focus, kind) => {
    const key = storjKeyOf(src, bucket);
    if (!key) return null;
    const params = new URLSearchParams({ k: key });
    if (focus) params.set("f", `${pad(focus.x)},${pad(focus.y)}`);
    if (kind === "icon") params.set("m", "icon");
    return {
      ...(kind === "icon" ? SHARE_ICON_SIZE : SHARE_IMAGE_SIZE),
      url: `${root}/api/site-builder/share-image?${params}`,
    };
  };
}

/**
 * Logo (imagem com transparência ou o favicon) na prévia: inteiro e centralizado com margem, em vez de recortado.
 * `scale` é a escala que cabe em `box` com 12% de respiro em cada lado.
 */
export function containFit(
  width: number,
  height: number,
  box: { height: number; width: number }
): { height: number; left: number; top: number; width: number } {
  const scale = Math.min(
    (box.width * 0.76) / width,
    (box.height * 0.76) / height
  );
  const w = Math.max(1, Math.round(width * scale));
  const h = Math.max(1, Math.round(height * scale));
  return {
    height: h,
    left: Math.round((box.width - w) / 2),
    top: Math.round((box.height - h) / 2),
    width: w,
  };
}

/**
 * Fundo atrás do logo transparente: branco, ou quase preto se o logo é claro (texto branco some no branco — o caso
 * de logos feitos para cabeçalho escuro). Luminância média dos pixels visíveis, pesada pela opacidade (RGBA cru).
 */
export function logoBackground(rgba: Uint8Array | Buffer): string {
  let sum = 0;
  let weight = 0;
  for (let i = 0; i + 3 < rgba.length; i += 4) {
    const a = (rgba[i + 3] ?? 0) / 255;
    if (a === 0) continue;
    const lum =
      0.2126 * (rgba[i] ?? 0) +
      0.7152 * (rgba[i + 1] ?? 0) +
      0.0722 * (rgba[i + 2] ?? 0);
    sum += lum * a;
    weight += a;
  }
  return weight > 0 && sum / weight > 170 ? "#111111" : "#ffffff";
}

/**
 * Corte 1200×630 que cobre a área toda, com o ponto escolhido (como `object-fit: cover` + `object-position`): a
 * imagem é escalada para cobrir e a janela anda `ponto%` da sobra em cada eixo.
 */
export function coverCrop(
  width: number,
  height: number,
  focus: CoverFocus
): { left: number; resize: { height: number; width: number }; top: number } {
  const { height: H, width: W } = SHARE_IMAGE_SIZE;
  const scale = Math.max(W / width, H / height);
  const rw = Math.max(W, Math.round(width * scale));
  const rh = Math.max(H, Math.round(height * scale));
  return {
    left: Math.round(((rw - W) * focus.x) / 100),
    resize: { height: rh, width: rw },
    top: Math.round(((rh - H) * focus.y) / 100),
  };
}
