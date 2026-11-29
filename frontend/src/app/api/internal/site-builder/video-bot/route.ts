import { NextResponse } from "next/server";
import { runVideoBots } from "@/lib/site-builder/video-bot";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

function ensureAuthorized(req: Request): boolean {
  const token = (req.headers.get("authorization") || "")
    .replace(/^Bearer\s+/i, "")
    .trim();
  return (
    !!token &&
    [
      process.env.CRON_SECRET,
      process.env.API_MACHINE_INTERNAL_TOKEN,
      process.env.INTERNAL_SERVICE_TOKEN,
    ]
      .filter(Boolean)
      .includes(token)
  );
}

export async function GET(req: Request) {
  return POST(req);
}

/**
 * Robô de vídeos do Criador de Sites: confere o canal do YouTube dos sites com regra ligada (botão "Vídeos" →
 * "Automático"), cria as notícias dos vídeos novos e republica quando alguma sai publicada. Roda pelo agendador
 * interno a cada 30 min e aceita chamada manual com o `Bearer` das rotas internas.
 */
export async function POST(req: Request) {
  if (!ensureAuthorized(req))
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const report = await runVideoBots();
  return NextResponse.json({ ok: true, report });
}
