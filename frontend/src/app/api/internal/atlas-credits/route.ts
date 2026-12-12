import { NextResponse } from "next/server";
import { atlasCreditsConfigOrNull } from "@/lib/site-builder/ai/config";
import { runAtlasCreditsRenewals } from "@/lib/site-builder/ai/renewal";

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
 * Atlas Créditos: cobrança recorrente, no cartão, das assinaturas pagas do Criador com IA. Roda pelo agendador
 * interno (`internal-scheduler.ts`) e aceita chamada manual com o mesmo `Bearer` das outras rotas internas.
 */
export async function POST(req: Request) {
  if (!ensureAuthorized(req))
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  // Sem configuração não dá para entregar os créditos da renovação: não falha o agendador, só registra.
  if (!atlasCreditsConfigOrNull())
    return NextResponse.json({ processed: 0, skipped: "sem configuração" });
  const results = await runAtlasCreditsRenewals();
  return NextResponse.json({ processed: results.length, results });
}
