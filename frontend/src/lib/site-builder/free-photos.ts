import type { StockPhoto, StockSource } from "@repo/site-builder/editor";
import { knownTerms, mainWords, plain } from "./photo-terms";

/**
 * Fotos grátis da aba Mídia, sem chave nem conta: o Wikimedia Commons, que guarda também muitas fotos do Unsplash, do
 * Pixabay e do Pexels em domínio livre. Só entram as que dispensam crédito (CC0 e domínio público).
 *
 * A busca sai do **navegador** de quem edita: assim o limite do Commons (200 pedidos por minuto) é de cada pessoa. Pelo
 * servidor seria um só para todo mundo, e bem menor.
 */
export const FREE_PHOTOS: StockSource = {
  by: "Wikimedia Commons",
  copy: true,
  id: "livres",
  label: "Fotos grátis",
  url: "https://commons.wikimedia.org",
};

const COMMONS = "https://commons.wikimedia.org/w/api.php";
const WIKIDATA = "https://www.wikidata.org/w/api.php";
const PER_SEARCH = 30;
const PAGE_MAX = 10;
/** O Commons pede no máximo 3 pedidos ao mesmo tempo: dois termos nos bancos de fotos e um nas demais. */
const MAX_TERMS = 2;
const TIMEOUT_MS = 15_000;
const CACHE_MAX = 100;
/** Tamanhos que o Commons entrega prontos (outros são recusados). */
const THUMB = 330;
const WIDTH = 1920;

/** Fora da lista, pelo título e pelas categorias. Excluir dentro da busca (`-nude`) a deixaria uns 5 s mais lenta. */
const UNSAFE =
  /\b(nud(e|es|ity|ism|ist|ists)|naked|topless|erotic\w*|genital\w*|penis\w*|vulvas?|breasts|fetish\w*|bdsm|lingerie|porno\w*|sexual (acts?|intercourse|positions?)|sex (acts?|toys?))\b/i;
const PHOTO = "filemime:image/jpeg haslicense:unrestricted";
/** As que vieram dos bancos de fotos: as mais bonitas. */
const fromStock = (term: string) =>
  `${term} hastemplate:Unsplash|Pixabay|Pexels ${PHOTO}`;
/** As demais em CC0, tiradas com câmera (P4082): fora desenhos, pinturas e documentos escaneados. */
const fromPeople = (term: string) =>
  `${term} haswbstatement:P275=Q6938433 haswbstatement:P4082 filew:>1200 -hastemplate:Artwork ${PHOTO}`;
/** Sem busca: um pouco de cada. */
const SHOWCASE = ["workspace", "coffee", "landscape"];

class TooMany extends Error {}

async function call(
  base: string,
  params: Record<string, string>
): Promise<Record<string, unknown>> {
  const query = new URLSearchParams({
    format: "json",
    formatversion: "2",
    maxage: "3600",
    origin: "*",
    smaxage: "3600",
    ...params,
  });
  const res = await fetch(`${base}?${query}`, {
    credentials: "omit",
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  if (res.status === 429) throw new TooMany();
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const body = (await res.json()) as Record<string, unknown>;
  if (body.error) throw new Error(JSON.stringify(body.error).slice(0, 200));
  return body;
}

/** Endereço de arquivo do Commons, sem os parâmetros de contagem; `null` se for de outro lugar. */
function fileUrl(raw: unknown): string | null {
  try {
    const url = new URL(String(raw));
    if (url.protocol !== "https:" || !/\.wikimedia\.org$/.test(url.hostname))
      return null;
    return `${url.origin}${url.pathname}`;
  } catch {
    return null;
  }
}

/** "File:Woman drinking coffee-1149148 1920 (Unsplash).jpg" → "Woman drinking coffee". */
const cleanTitle = (raw: unknown) =>
  String(raw ?? "")
    .replace(/^File:/, "")
    .replace(/\.\w+$/, "")
    .replace(
      /\((?:unsplash|pixabay|pexels)[^)]*\)|[-\s]*\b(?:unsplash|pixabay|pexels)\b/gi,
      ""
    )
    .replace(/[_\s]+/g, " ")
    // Números do arquivo no banco de origem, medidas e datas do fim do nome.
    .replace(/([-\s(]+(g?[\da-f]{7,}|\d{3,}|\d{4}-\d\d-\d\d)\)?)+\s*$/i, "")
    .trim() || "Foto grátis";

export function parseCommons(body: unknown): {
  items: StockPhoto[];
  more: boolean;
} {
  const data = (body ?? {}) as {
    continue?: { gsroffset?: unknown };
    query?: { pages?: unknown };
  };
  const pages = Array.isArray(data.query?.pages) ? [...data.query.pages] : [];
  pages.sort((a, b) => Number(a?.index ?? 0) - Number(b?.index ?? 0));
  const items = pages.flatMap((p): StockPhoto[] => {
    const info = p?.imageinfo?.[0];
    const full = fileUrl(info?.url);
    const thumb = fileUrl(info?.thumburl);
    if (!(full && thumb && p.pageid)) return [];
    const about = [p, ...(Array.isArray(p.categories) ? p.categories : [])];
    if (about.some(x => UNSAFE.test(String(x?.title ?? "")))) return [];
    const big = thumb.replace(`/${THUMB}px-`, `/${WIDTH}px-`);
    return [
      {
        authorUrl: fileUrl(info.descriptionurl) ?? FREE_PHOTOS.url,
        id: String(p.pageid),
        thumb,
        title: cleanTitle(p.title),
        // A original pode ter 20 MB: acima da largura do site, vai a versão reduzida.
        url: Number(info.width) > WIDTH && big !== thumb ? big : full,
      },
    ];
  });
  return { items, more: data.continue?.gsroffset !== undefined };
}

const searchCommons = async (search: string, page: number) =>
  parseCommons(
    await call(COMMONS, {
      action: "query",
      cllimit: "max",
      generator: "search",
      gsrlimit: String(PER_SEARCH),
      gsrnamespace: "6",
      gsroffset: String((page - 1) * PER_SEARCH),
      gsrsearch: search,
      iiprop: "url|size",
      iiurlwidth: String(THUMB),
      prop: "imageinfo|categories",
    })
  );

/** Nome em inglês pelo Wikidata; o próprio texto se ele não conhecer. */
export async function translate(text: string): Promise<string> {
  try {
    const body = await call(WIKIDATA, {
      action: "wbsearchentities",
      language: "pt",
      limit: "5",
      search: text,
      type: "item",
      uselang: "en",
    });
    const list = Array.isArray(body.search) ? body.search : [];
    const labels = list.map(x => String(x?.label ?? "")).filter(Boolean);
    // Em inglês, coisa comum vem em minúscula; com maiúscula é lugar, pessoa ou título.
    return plain(labels.find(l => /^\p{Ll}/u.test(l)) ?? labels[0] ?? text);
  } catch (error) {
    if (error instanceof TooMany) throw error;
    return plain(text);
  }
}

/** Os termos em inglês da busca, o mais certeiro primeiro. */
export async function photoTerms(query: string): Promise<string[]> {
  const known = knownTerms(query);
  if (known) return known;
  const words = mainWords(query);
  if (words.length < 2) return [await translate(words[0] ?? query)];
  const each = await Promise.all(
    words.map(async w => knownTerms(w)?.[0] ?? (await translate(w)))
  );
  // "mulher no computador": as duas coisas juntas e, depois, a primeira.
  return [...new Set([each.join(" "), ...each])].slice(0, MAX_TERMS);
}

/** Uma de cada lista por vez. */
const interleave = <T>(lists: T[][]): T[] =>
  Array.from({ length: Math.max(0, ...lists.map(l => l.length)) }, (_, i) =>
    lists.flatMap(l => l.slice(i, i + 1))
  ).flat();

async function load(query: string, page: number) {
  const terms = query ? await photoTerms(query) : SHOWCASE;
  const searches = terms.map(fromStock);
  if (query) searches.push(fromPeople(terms[0] ?? query));
  const done = await Promise.allSettled(
    searches.map(s => searchCommons(s, page))
  );
  const ok = done.flatMap(r => (r.status === "fulfilled" ? [r.value] : []));
  if (ok.length === 0) throw (done[0] as PromiseRejectedResult).reason;
  const lists = ok.map(r => r.items);
  const seen = new Set<string>();
  return {
    items: (query ? lists.flat() : interleave(lists)).filter(
      p => !seen.has(p.id) && seen.add(p.id)
    ),
    more: page < PAGE_MAX && ok.some(r => r.more),
  };
}

const cache = new Map<string, ReturnType<typeof load>>();

/** Uma página de fotos. Lança `Error` com a mensagem para a pessoa. */
export async function searchFreePhotos(rawQuery: string, page: number) {
  const query = rawQuery.replace(/\s+/g, " ").trim();
  const key = `${page}|${query.toLowerCase()}`;
  const next = cache.get(key) ?? load(plain(query) ? query : "", page);
  cache.set(key, next);
  const oldest = cache.keys().next().value;
  if (cache.size > CACHE_MAX && oldest) cache.delete(oldest);
  try {
    return await next;
  } catch (error) {
    cache.delete(key);
    console.error("[fotos] Commons:", error);
    throw new Error(
      error instanceof TooMany
        ? "Muitas buscas seguidas. Espere um minuto e tente de novo."
        : "As fotos grátis não responderam agora. Tente de novo."
    );
  }
}
