import {
  isMetricKey,
  isMetricPeriod,
  METRIC_PERIODS,
  type MetricKey,
  type MetricPeriod,
  type MetricsLive,
  type SiteMetrics,
} from "@repo/site-builder";
import { and, desc, eq, gte, sql } from "drizzle-orm";
import { db } from "@/lib/db";
import {
  pgBuilderPostView,
  pgBuilderPublication,
  pgBuilderSite,
} from "@/lib/db/schema";

/**
 * Métricas dos posts dos sites publicados (blocos "Mais lidos"). O site avisa cada visita (`recordPostView`) e
 * pede o ranking (`rankPosts`) pela rota pública `/api/site-builder/metrics`; a publicação e o editor leem o
 * ranking com `siteMetrics`. Só a contagem por post e dia — nada de dado de quem visitou.
 */

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const isSiteId = (v: string) => UUID_RE.test(v);

/** Dia de hoje em São Paulo (`AAAA-MM-DD`): o "Hoje" do bloco vira junto com o dia de quem lê. */
const today = () =>
  new Date().toLocaleDateString("en-CA", { timeZone: "America/Sao_Paulo" });

/** Primeiro dia do período (`all` = sem limite). "Hoje" = só hoje; "7 dias" = hoje e os 6 anteriores. */
function sinceOf(period: MetricPeriod): string | null {
  if (period === "all") return null;
  const d = new Date(`${today()}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() - (Number(period) - 1));
  return d.toISOString().slice(0, 10);
}

// ——— Índice dos posts publicados de cada site (em memória, 5 min) ———

export interface IndexedPost {
  category: string;
  categoryId: string | null;
  id: string;
  image: string;
  publishedAt: string;
  title: string;
  url: string;
}

interface SiteIndex {
  /** Do mais novo para o mais antigo. */
  latest: IndexedPost[];
  posts: Map<string, IndexedPost>;
}

const INDEX_TTL = 5 * 60_000;
const indexCache = new Map<string, { at: number; value: SiteIndex | null }>();

/** Posts publicados de um site que está no ar (`null` = site fora do ar ou inexistente). */
async function siteIndex(siteId: string): Promise<SiteIndex | null> {
  const hit = indexCache.get(siteId);
  if (hit && Date.now() - hit.at < INDEX_TTL) return hit.value;
  const [row] = await db
    .select({ content: pgBuilderSite.content })
    .from(pgBuilderSite)
    .innerJoin(
      pgBuilderPublication,
      eq(pgBuilderPublication.siteId, pgBuilderSite.id)
    )
    .where(
      and(
        eq(pgBuilderSite.id, siteId),
        eq(pgBuilderPublication.status, "published")
      )
    )
    .limit(1);
  let value: SiteIndex | null = null;
  if (row) {
    const site = row.content;
    const categories = new Map(site.categories.map(c => [c.id, c.name]));
    const latest = site.posts
      .filter(p => p.status === "published")
      .sort((a, b) => (b.publishedAt ?? "").localeCompare(a.publishedAt ?? ""))
      .map(p => ({
        category: (p.categoryId && categories.get(p.categoryId)) || "",
        categoryId: p.categoryId,
        id: p.id,
        image: p.coverImage ?? "",
        publishedAt: p.publishedAt ?? "",
        title: p.title,
        url: `/${p.slug}/`,
      }));
    value = { latest, posts: new Map(latest.map(p => [p.id, p])) };
  }
  if (indexCache.size > 2000) indexCache.clear();
  indexCache.set(siteId, { at: Date.now(), value });
  return value;
}

// ——— Contagem ———

/** Mesma visita repetida (IP + post) em 30 min não conta de novo — o site já evita por sessão; isto segura abuso. */
const DEDUPE_MS = 30 * 60_000;
const recent = new Map<string, number>();
/** No máximo 120 avisos por minuto do mesmo IP. */
const perIp = new Map<string, { n: number; start: number }>();

function allowed(ip: string, key: string): boolean {
  const now = Date.now();
  if (recent.size > 100_000) recent.clear();
  if (perIp.size > 50_000) perIp.clear();
  const last = recent.get(key);
  if (last && now - last < DEDUPE_MS) return false;
  const bucket = perIp.get(ip);
  if (!bucket || now - bucket.start > 60_000) perIp.set(ip, { n: 1, start: now });
  else if (++bucket.n > 120) return false;
  recent.set(key, now);
  return true;
}

/**
 * Conta uma visita do post. Ignora site fora do ar, post que não está publicado nele e repetição do mesmo IP.
 * Devolve se contou.
 */
export async function recordPostView(
  siteId: string,
  postId: string,
  ip: string
): Promise<boolean> {
  if (!isSiteId(siteId) || !postId || postId.length > 120) return false;
  const index = await siteIndex(siteId);
  if (!index?.posts.has(postId)) return false;
  if (!allowed(ip || "?", `${ip}|${siteId}|${postId}`)) return false;
  await db
    .insert(pgBuilderPostView)
    .values({ day: today(), postId, siteId, views: 1 })
    .onConflictDoUpdate({
      set: { views: sql`${pgBuilderPostView.views} + 1` },
      target: [
        pgBuilderPostView.siteId,
        pgBuilderPostView.postId,
        pgBuilderPostView.day,
      ],
    });
  return true;
}

// ——— Ranking ———

/** Ids dos posts mais vistos no período, do primeiro para o último. */
async function topIds(
  siteId: string,
  metric: MetricKey,
  period: MetricPeriod,
  limit: number
): Promise<string[]> {
  // Só existe "views" por enquanto; uma métrica nova ganha a consulta dela aqui.
  if (metric !== "views") return [];
  const since = sinceOf(period);
  const total = sql<number>`sum(${pgBuilderPostView.views})`;
  const rows = await db
    .select({ postId: pgBuilderPostView.postId })
    .from(pgBuilderPostView)
    .where(
      since
        ? and(
            eq(pgBuilderPostView.siteId, siteId),
            gte(pgBuilderPostView.day, since)
          )
        : eq(pgBuilderPostView.siteId, siteId)
    )
    .groupBy(pgBuilderPostView.postId)
    .orderBy(desc(total))
    .limit(limit);
  return rows.map(r => r.postId);
}

/**
 * Ranking para a lista do site: os posts publicados na ordem da métrica (só da categoria `categoryId`, se vier),
 * completados com os mais recentes. `null` = site fora do ar.
 */
export async function rankPosts(
  siteId: string,
  metric: string,
  period: string,
  limit: number,
  categoryId?: string
): Promise<IndexedPost[] | null> {
  if (!(isSiteId(siteId) && isMetricKey(metric) && isMetricPeriod(period)))
    return null;
  const index = await siteIndex(siteId);
  if (!index) return null;
  const n = Math.min(20, Math.max(1, Math.trunc(limit) || 5));
  const fits = (p: IndexedPost) => !categoryId || p.categoryId === categoryId;
  // Pede a mais: alguns ids podem ser de posts que saíram do ar ou de outra categoria.
  const ids = await topIds(siteId, metric, period, categoryId ? 200 : n * 3);
  const ranked = ids.flatMap(id => {
    const post = index.posts.get(id);
    return post && fits(post) ? [post] : [];
  });
  const seen = new Set(ranked.map(p => p.id));
  return [
    ...ranked,
    ...index.latest.filter(p => fits(p) && !seen.has(p.id)),
  ].slice(0, n);
}

/**
 * Ranking de todas as métricas e períodos (até 20 posts cada), para a publicação sair ordenada e o editor mostrar
 * a ordem real. Sem tabela ainda (migration não aplicada) ou sem visitas, devolve vazio — os blocos usam os mais
 * recentes.
 */
export async function siteMetrics(siteId: string): Promise<SiteMetrics> {
  if (!isSiteId(siteId)) return {};
  try {
    const entries = await Promise.all(
      METRIC_PERIODS.map(
        async p => [p.value, await topIds(siteId, "views", p.value, 20)] as const
      )
    );
    return { views: Object.fromEntries(entries) };
  } catch (error) {
    console.error("[métricas] não deu para ler o ranking", error);
    return {};
  }
}

/**
 * Para onde o site publicado avisa as visitas e busca o ranking: a rota pública do Atlas (`PUBLIC_URL`). Sem
 * `PUBLIC_URL`, o site sai só com o ranking do momento da publicação.
 */
export function metricsLive(siteId: string): MetricsLive | undefined {
  const base = process.env.PUBLIC_URL?.trim().replace(/\/+$/, "");
  if (!(base && /^https?:\/\//.test(base) && isSiteId(siteId))) return undefined;
  return { endpoint: `${base}/api/site-builder/metrics`, siteId };
}

/** IP de quem chamou (o primeiro do `x-forwarded-for`, que o proxy preenche). */
export function clientIp(headers: Headers): string {
  return (
    headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    headers.get("x-real-ip")?.trim() ||
    ""
  );
}
