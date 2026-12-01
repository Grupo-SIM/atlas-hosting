import { loadWidgets, widgetsQuery } from "@/lib/site-builder/widgets";

export const dynamic = "force-dynamic";

/**
 * Dados do bloco "Economia, agenda e horóscopo" (público: os sites ficam em outros domínios e o editor também usa).
 * `GET ?sign=aries&leagues=bra.1,eng.1` → `{ economia, agenda, horoscopo, at }`, com cache das APIs públicas.
 */
const CORS = {
  "Access-Control-Allow-Methods": "GET, OPTIONS",
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Max-Age": "86400",
};

export function OPTIONS() {
  return new Response(null, { headers: CORS, status: 204 });
}

export async function GET(request: Request) {
  const query = widgetsQuery(new URL(request.url).searchParams);
  const data = await loadWidgets(query);
  return Response.json(data, {
    headers: { ...CORS, "Cache-Control": "public, max-age=60" },
  });
}
