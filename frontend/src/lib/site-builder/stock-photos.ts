import type { StockPhoto, StockSource } from "@repo/site-builder/editor";

/**
 * Bancos de fotos grátis da aba Mídia do editor (Pexels e Unsplash). As chaves ficam só no servidor
 * (`PEXELS_API_KEY`, `UNSPLASH_ACCESS_KEY`); sem a chave, o banco não aparece para os clientes.
 *
 * O Unsplash exige usar a foto pelo endereço dele (nada de copiar para o Storj), avisar quando ela é usada
 * (`trackUnsplash`) e dar o crédito com link. Os limites de busca são da chave, somando todos os usuários: por isso o
 * cache.
 */
type StockId = StockSource["id"];
interface StockPage {
  items: StockPhoto[];
  more: boolean;
}

const PER_PAGE = 30;
const PAGE_MAX = 30;
const QUERY_MAX = 80;
const TIMEOUT_MS = 8000;
const CACHE_MS = 60 * 60 * 1000;
const CACHE_MAX = 400;
/** Largura da foto que vai para o site. */
const WIDTH = 1600;
/** O Unsplash pede a origem nos links de crédito. */
const UTM = "utm_source=atlas_hosting&utm_medium=referral";

const SOURCES: Record<StockId, { env: string; label: string; url: string }> = {
  pexels: {
    env: "PEXELS_API_KEY",
    label: "Pexels",
    url: "https://www.pexels.com",
  },
  unsplash: {
    env: "UNSPLASH_ACCESS_KEY",
    label: "Unsplash",
    url: `https://unsplash.com/?${UTM}`,
  },
};

const keyOf = (id: StockId) => process.env[SOURCES[id].env]?.trim() ?? "";

export const isStockId = (v: unknown): v is StockId =>
  v === "pexels" || v === "unsplash";

/** Os bancos ligados; o admin vê também os que estão sem chave, com o nome dela. */
export function stockSources(admin: boolean): StockSource[] {
  return (Object.keys(SOURCES) as StockId[])
    .map(id => {
      const { env, label, url } = SOURCES[id];
      return keyOf(id)
        ? { id, label, ready: true, url }
        : { id, label, missing: env, ready: false, url };
    })
    .filter(s => s.ready || admin);
}

const text = (v: unknown) => (typeof v === "string" ? v.trim() : "");
const link = (v: unknown, host: RegExp) => {
  try {
    const url = new URL(text(v));
    return url.protocol === "https:" && host.test(url.hostname) ? url : null;
  } catch {
    return null;
  }
};
const PEXELS = /(^|\.)pexels\.com$/;
const UNSPLASH = /(^|\.)unsplash\.com$/;

export function parsePexels(body: unknown): StockPage {
  const data = (body ?? {}) as { next_page?: unknown; photos?: unknown };
  const list = Array.isArray(data.photos) ? data.photos : [];
  const items = list.flatMap((p): StockPhoto[] => {
    const full = link(p?.src?.original, PEXELS);
    const thumb = link(p?.src?.medium, PEXELS);
    if (!(full && thumb && p.id)) return [];
    full.search = `?auto=compress&cs=tinysrgb&w=${WIDTH}`;
    return [
      {
        author: text(p.photographer) || "Pexels",
        authorUrl:
          link(p.photographer_url, PEXELS)?.href ??
          link(p.url, PEXELS)?.href ??
          SOURCES.pexels.url,
        id: String(p.id),
        thumb: thumb.href,
        title: text(p.alt) || "Foto do Pexels",
        url: full.href,
      },
    ];
  });
  return { items, more: Boolean(data.next_page) };
}

/** `body`: a resposta da busca (`{ results, total_pages }`) ou a lista das fotos em alta. */
export function parseUnsplash(body: unknown, page: number): StockPage {
  const data = body as { results?: unknown; total_pages?: unknown };
  const list = Array.isArray(body)
    ? body
    : Array.isArray(data?.results)
      ? data.results
      : [];
  const items = list.flatMap((p): StockPhoto[] => {
    const full = link(p?.urls?.raw, UNSPLASH);
    const thumb = link(p?.urls?.small, UNSPLASH);
    if (!(full && thumb && p.id)) return [];
    // Os outros parâmetros (`ixid`) ficam: é por eles que o Unsplash conta as visualizações do fotógrafo.
    for (const [k, v] of Object.entries({
      auto: "format",
      fit: "max",
      q: "80",
      w: String(WIDTH),
    }))
      full.searchParams.set(k, v);
    const author = link(p.user?.links?.html, UNSPLASH);
    return [
      {
        author: text(p.user?.name) || "Unsplash",
        authorUrl: author
          ? `${author.origin}${author.pathname}?${UTM}`
          : SOURCES.unsplash.url,
        id: String(p.id),
        thumb: thumb.href,
        title:
          text(p.alt_description) ||
          text(p.description).slice(0, 120) ||
          "Foto do Unsplash",
        track: text(p.links?.download_location) || undefined,
        url: full.href,
      },
    ];
  });
  return {
    items,
    more: Array.isArray(body)
      ? list.length >= PER_PAGE
      : page < Number(data?.total_pages ?? 0),
  };
}

/** Endereço e cabeçalho da busca; sem texto, as fotos em alta do banco. */
export function stockRequest(
  id: StockId,
  query: string,
  page: number,
  key: string
): { headers: Record<string, string>; url: string } {
  const params = new URLSearchParams({
    page: String(page),
    per_page: String(PER_PAGE),
  });
  if (query) params.set("query", query);
  if (id === "pexels") {
    if (query) params.set("locale", "pt-BR");
    return {
      headers: { Authorization: key },
      url: `https://api.pexels.com/v1/${query ? "search" : "curated"}?${params}`,
    };
  }
  if (query) params.set("content_filter", "high");
  return {
    headers: { "Accept-Version": "v1", Authorization: `Client-ID ${key}` },
    url: `https://api.unsplash.com/${query ? "search/photos" : "photos"}?${params}`,
  };
}

const cache = new Map<string, { at: number; page: Promise<StockPage> }>();

async function fetchPage(
  id: StockId,
  query: string,
  page: number
): Promise<StockPage> {
  const { label } = SOURCES[id];
  const { headers, url } = stockRequest(id, query, page, keyOf(id));
  let res: Response;
  try {
    res = await fetch(url, {
      cache: "no-store",
      headers,
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
  } catch (error) {
    console.error(`[fotos] ${label} indisponível:`, error);
    throw new Error(`O ${label} não respondeu agora. Tente de novo.`);
  }
  if (!res.ok) {
    console.error(
      `[fotos] ${label} recusou:`,
      res.status,
      (await res.text().catch(() => "")).slice(0, 200)
    );
    // O Unsplash responde 403 quando o limite da hora acaba.
    throw new Error(
      res.status === 429 || res.status === 403
        ? `O limite de buscas no ${label} acabou por agora. Tente de novo mais tarde.`
        : `O ${label} não respondeu agora. Tente de novo.`
    );
  }
  const body: unknown = await res.json();
  return id === "pexels" ? parsePexels(body) : parseUnsplash(body, page);
}

/** Uma página de fotos. Lança `Error` com a mensagem para a pessoa. */
export async function searchStock(
  id: StockId,
  rawQuery: string,
  rawPage: number
): Promise<StockPage> {
  if (!keyOf(id)) throw new Error(`${SOURCES[id].label} não está ligado.`);
  const query = rawQuery.replace(/\s+/g, " ").trim().slice(0, QUERY_MAX);
  const page = Math.min(PAGE_MAX, Math.max(1, Math.floor(rawPage) || 1));
  const key = `${id}|${page}|${query.toLowerCase()}`;
  const hit = cache.get(key);
  if (hit && Date.now() - hit.at < CACHE_MS) return hit.page;
  const next = fetchPage(id, query, page);
  cache.delete(key);
  cache.set(key, { at: Date.now(), page: next });
  const oldest = cache.keys().next().value;
  if (cache.size > CACHE_MAX && oldest) cache.delete(oldest);
  try {
    const out = await next;
    return page >= PAGE_MAX ? { ...out, more: false } : out;
  } catch (error) {
    // Falha não fica guardada.
    if (cache.get(key)?.page === next) cache.delete(key);
    throw error;
  }
}

/** Só o endereço de aviso do próprio Unsplash: a chave vai junto no pedido. */
export function unsplashTrackUrl(raw: unknown): string | null {
  const url = link(raw, /^api\.unsplash\.com$/);
  return url && /^\/photos\/[\w-]+\/download$/.test(url.pathname)
    ? url.href
    : null;
}

/** Avisa o Unsplash que a foto foi usada num site (regra da API). Falha não atrapalha quem está editando. */
export async function trackUnsplash(raw: unknown): Promise<void> {
  const url = unsplashTrackUrl(raw);
  const key = keyOf("unsplash");
  if (!(url && key)) return;
  try {
    await fetch(url, {
      cache: "no-store",
      headers: { Authorization: `Client-ID ${key}` },
      redirect: "error",
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
  } catch (error) {
    console.error("[fotos] aviso de uso ao Unsplash falhou:", error);
  }
}
