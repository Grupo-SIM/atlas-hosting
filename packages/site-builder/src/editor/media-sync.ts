import type { Site } from "../model/index.js";

/**
 * "Sincronizar fotos": acha no site as imagens que estão em outro servidor (ex.: o WordPress de onde o site veio, que
 * vai sair do ar) para o Atlas baixar e guardar no Storj, e troca os links pelos novos. Procura em todo o conteúdo do
 * site (blocos, tema, páginas e o HTML dos posts), não só nos campos de imagem.
 */

/** Resultado de uma foto no servidor: o novo link no Storj, ou o motivo de não ter baixado. */
export interface MediaSyncResult {
  error?: string;
  newUrl?: string;
  url: string;
}

/** Link http(s) que termina numa extensão de imagem (com `?query` opcional), dentro de texto, HTML ou JSON. */
const IMAGE_URL =
  /https?:\/\/[^\s"'<>()\\]+?\.(?:jpe?g|png|gif|webp|avif|svg|bmp|ico|heic|heif)(?:\?[^\s"'<>()\\]*)?(?=[\s"'<>()\\,]|$)/gi;

/** Servidores do próprio Atlas: o Storj e os domínios do Atlas (as fotos já estão com a gente). */
const OWN_HOSTS = [/(^|\.)storjshare\.io$/i, /(^|\.)atlashosting\.com\.br$/i];

export function isOwnMediaUrl(url: string): boolean {
  try {
    const { hostname } = new URL(url);
    return OWN_HOSTS.some(re => re.test(hostname));
  } catch {
    return true;
  }
}

/** Links das imagens do site que estão fora do Atlas, sem repetir, na ordem em que aparecem. */
export function externalImageUrls(
  site: Site,
  isOwn: (url: string) => boolean = isOwnMediaUrl
): string[] {
  const found = JSON.stringify(site).match(IMAGE_URL) ?? [];
  return [...new Set(found)].filter(url => !isOwn(url));
}

/**
 * Troca cada link antigo pelo novo em todo o site (os que não estão no mapa ficam como estão). Sem nenhum link do mapa
 * no site, devolve o próprio `site`.
 */
export function replaceMediaUrls(
  site: Site,
  map: Readonly<Record<string, string>>
): Site {
  let changed = false;
  const json = JSON.stringify(site).replace(IMAGE_URL, url => {
    const next = map[url];
    if (!next) return url;
    changed = true;
    // O novo link vai dentro de uma string JSON: escapa o que precisar (aspas, barras invertidas).
    return JSON.stringify(next).slice(1, -1);
  });
  return changed ? (JSON.parse(json) as Site) : site;
}
