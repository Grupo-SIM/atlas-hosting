import { NextResponse } from "next/server";
import { runEmailProJobs } from "@/lib/email-pro/service";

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
 * E-mail profissional (Purelymail): entregas que esperam DNS, renovação, carência, suspensão, pedidos abandonados e
 * alerta de saldo. Roda pelo agendador interno (`internal-scheduler.ts`) e aceita chamada manual com o mesmo
 * `Bearer` das outras rotas internas.
 */
export async function POST(req: Request) {
  if (!ensureAuthorized(req))
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const results = await runEmailProJobs();
  return NextResponse.json({ processed: results.length, results });
}
