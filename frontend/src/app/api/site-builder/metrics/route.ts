import {
  clientIp,
  rankPosts,
  recordPostView,
} from "@/lib/site-builder/metrics";

export const dynamic = "force-dynamic";

/**
 * Métricas dos sites publicados (público: os sites ficam em outros domínios).
 * - `POST` `{ site, post }` (texto JSON, mandado pelo `sendBeacon` do site): conta uma visita do post.
 * - `GET ?site=&metric=views&days=7&limit=5&cat=`: o ranking atual para os blocos "Mais lidos".
 */
const CORS = {
  "Access-Control-Allow-Headers": "Content-Type",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Max-Age": "86400",
};

const BOT_RE =
  /bot|crawl|spider|slurp|preview|lighthouse|headless|facebookexternalhit|whatsapp/i;

export function OPTIONS() {
  return new Response(null, { headers: CORS, status: 204 });
}

export async function POST(request: Request) {
  const done = () => new Response(null, { headers: CORS, status: 204 });
  if (BOT_RE.test(request.headers.get("user-agent") ?? "")) return done();
  let body: unknown;
  try {
    const text = await request.text();
    if (text.length > 1000) return done();
    body = JSON.parse(text);
  } catch {
    return done();
  }
  const { post, site } = (body ?? {}) as { post?: unknown; site?: unknown };
  if (typeof site !== "string" || typeof post !== "string") return done();
  try {
    await recordPostView(site, post, clientIp(request.headers));
  } catch (error) {
    // Sem a tabela (migration ainda não aplicada) ou banco fora: o site não pode quebrar por causa da contagem.
    console.error("[métricas] não deu para contar a visita", error);
  }
  return done();
}

export async function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  const posts = await rankPosts(
    params.get("site") ?? "",
    params.get("metric") ?? "views",
    params.get("days") ?? "7",
    Number(params.get("limit") ?? 5),
    params.get("cat") || undefined
  ).catch(error => {
    console.error("[métricas] não deu para montar o ranking", error);
    return null;
  });
  if (!posts)
    return Response.json(
      { ok: false },
      { headers: { ...CORS, "Cache-Control": "no-store" }, status: 404 }
    );
  return Response.json(
    {
      ok: true,
      posts: posts.map(p => ({
        category: p.category,
        id: p.id,
        image: p.image,
        title: p.title,
        url: p.url,
      })),
    },
    {
      headers: {
        ...CORS,
        // Ranking muda devagar: o navegador e o proxy guardam por alguns minutos.
        "Cache-Control": "public, max-age=120, s-maxage=300",
      },
    }
  );
}
