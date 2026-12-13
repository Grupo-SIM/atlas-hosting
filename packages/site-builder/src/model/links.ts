import { ELEMENT_PATH } from "./style.js";

/**
 * Endereço que um item pode receber como link próprio (`Block.links`): do site (`/…`, `#…`, relativo), de fora
 * (`http(s)://`), e-mail, telefone, SMS ou WhatsApp. `javascript:`, `data:` e afins viram vazio — nunca vão para o site.
 */
export function safeLink(value: unknown): string {
  if (typeof value !== "string") return "";
  // O navegador ignora tab e quebra de linha dentro do endereço ("java\tscript:" funcionaria).
  const v = value
    .replace(/\p{Cc}/gu, "")
    .trim()
    .slice(0, 2000);
  if (!v) return "";
  const scheme = /^([a-z][a-z0-9+.-]*):/i.exec(v)?.[1]?.toLowerCase();
  if (
    scheme &&
    !["http", "https", "mailto", "tel", "sms", "whatsapp"].includes(scheme)
  )
    return "";
  return v;
}

/** Só os links válidos (caminho de elemento + endereço seguro); `undefined` quando não sobra nenhum. */
export function cleanLinks(links: unknown): Record<string, string> | undefined {
  if (!links || typeof links !== "object" || Array.isArray(links))
    return undefined;
  const out: Record<string, string> = {};
  for (const [path, url] of Object.entries(links)) {
    const safe = safeLink(url);
    if (ELEMENT_PATH.test(path) && safe) out[path] = safe;
  }
  return Object.keys(out).length ? out : undefined;
}
