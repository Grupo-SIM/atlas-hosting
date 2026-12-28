import { addDays } from "date-fns";
import { and, inArray, lte } from "drizzle-orm";
import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { pgBuilderHostingSubscription, pgLog } from "@/lib/db/schema";
import { REMINDER_LEAD_DAYS } from "@/lib/server/site-hosting/policy";
import {
  chargeSiteHostingCycle,
  remindSiteHosting,
} from "@/lib/server/site-hosting/renewal";
import { hasComplimentaryAtlasHosting } from "@/lib/site-builder/access";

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
 * Hospedagem de sites na VM do Atlas: aviso 3 dias antes, cobrança mensal no
 * cartão da assinatura e suspensão de quem passou da carência. Roda pelo agendador interno (`internal-scheduler.ts`) e
 * aceita chamada manual com o mesmo `Bearer` das outras rotas internas.
 */
export async function POST(req: Request) {
  if (!ensureAuthorized(req))
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  // Hospedagem liberada de graça para todos: ninguém é cobrado nem suspenso.
  if (hasComplimentaryAtlasHosting())
    return NextResponse.json({ processed: 0, results: [] });

  const now = new Date();
  const endOfToday = new Date(
    `${now.toLocaleDateString("en-CA", { timeZone: "America/Recife" })}T23:59:59.999-03:00`
  );

  const subscriptions = await db.query.pgBuilderHostingSubscription.findMany({
    where: and(
      inArray(pgBuilderHostingSubscription.status, ["active", "past_due"]),
      lte(
        pgBuilderHostingSubscription.nextChargeDate,
        addDays(endOfToday, REMINDER_LEAD_DAYS)
      )
    ),
  });

  const results: { id: string; status: string }[] = [];
  for (const sub of subscriptions) {
    try {
      const due = sub.nextChargeDate.getTime() <= endOfToday.getTime();
      const status = due
        ? await chargeSiteHostingCycle(sub.id, now)
        : await remindSiteHosting(sub);
      results.push({ id: sub.id, status });
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      await db.insert(pgLog).values({
        description: `Assinatura de hospedagem ${sub.id}: ${message}`,
        severity: "danger",
        title: "Falha operacional na renovação da hospedagem de site",
        type: "hosting",
        userId: sub.userId,
      });
      results.push({ id: sub.id, status: "error" });
    }
  }

  return NextResponse.json({ processed: results.length, results });
}
