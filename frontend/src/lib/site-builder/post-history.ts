import { and, desc, eq, gte, inArray, ne } from "drizzle-orm";
import { db } from "@/lib/db";
import {
  pgBuilderPostEvent,
  pgBuilderPublication,
  pgBuilderSite,
  pgUser,
} from "@/lib/db/schema";
import type {
  HistoryEvent,
  HistoryPeriod,
  HistorySite,
  PostHistory,
} from "./post-history-shared";

export * from "./post-history-shared";

/** Tela Admin → Histórico dos posts (`builder_post_events`), já pronta para o navegador (horário de Brasília). */

const TZ = "America/Sao_Paulo";
const LIMIT = 3000;

const fmt = (options: Intl.DateTimeFormatOptions) =>
  new Intl.DateTimeFormat("pt-BR", { timeZone: TZ, ...options });
const dayFmt = fmt({ day: "2-digit", month: "2-digit", year: "numeric" });
const timeFmt = fmt({
  hour: "2-digit",
  hour12: false,
  minute: "2-digit",
  second: "2-digit",
});
const weekdayFmt = fmt({ weekday: "long" });

/** Início do período: "hoje" é desde a meia-noite de Brasília. */
export function periodStart(period: HistoryPeriod, now = new Date()): Date {
  if (period === "7d") return new Date(now.getTime() - 7 * 86_400_000);
  if (period === "30d") return new Date(now.getTime() - 30 * 86_400_000);
  const [d, m, y] = dayFmt.format(now).split("/").map(Number);
  // Brasília não tem horário de verão desde 2019: meia-noite local = 03:00 UTC.
  return new Date(Date.UTC(y ?? 1970, (m ?? 1) - 1, d ?? 1, 3));
}

function roleOf(
  detail: Record<string, unknown>,
  userId: string | null,
  ownerId: string | undefined
): string {
  if (detail.subconta) return "Subconta";
  if (detail.admin) return "Admin";
  if (userId && userId === ownerId) return "Conta principal";
  return userId ? "Outra conta" : "Conta removida";
}

interface SiteRow extends HistorySite {
  ownerId: string;
}

/**
 * Sites que a pessoa vê no histórico: o dono, todos os dele (mesmo sem registro ainda); o admin (`ownerId`
 * ausente), todos os que têm algum registro. Vem com o domínio publicado quando houver.
 */
export async function listHistorySites(ownerId?: string): Promise<SiteRow[]> {
  let filter = ownerId ? eq(pgBuilderSite.userId, ownerId) : undefined;
  if (!ownerId) {
    const withEvents = await db
      .selectDistinct({ siteId: pgBuilderPostEvent.siteId })
      .from(pgBuilderPostEvent);
    if (withEvents.length === 0) return [];
    filter = inArray(
      pgBuilderSite.id,
      withEvents.map(r => r.siteId)
    );
  }
  const rows = await db
    .select({
      domain: pgBuilderPublication.domain,
      id: pgBuilderSite.id,
      name: pgBuilderSite.name,
      userId: pgBuilderSite.userId,
    })
    .from(pgBuilderSite)
    .leftJoin(
      pgBuilderPublication,
      eq(pgBuilderPublication.siteId, pgBuilderSite.id)
    )
    .where(filter);
  return rows
    .map(s => ({
      id: s.id,
      label: s.domain ? `${s.name} · ${s.domain}` : s.name,
      ownerId: s.userId,
    }))
    .sort((a, b) => a.label.localeCompare(b.label, "pt-BR"));
}

export async function loadPostHistory(input: {
  period: HistoryPeriod;
  siteId: string | null;
  sites: SiteRow[];
}): Promise<PostHistory> {
  const since = periodStart(input.period);
  const owners = new Map(input.sites.map(s => [s.id, s.ownerId]));
  const sites = input.sites.map(({ id, label }) => ({ id, label }));

  const where = [
    gte(pgBuilderPostEvent.createdAt, since),
    // "Mantido" é diagnóstico da proteção do salvamento: fica no banco, fora desta tela.
    ne(pgBuilderPostEvent.action, "mantido"),
  ];
  // Nunca fora dos sites da lista (que já é só o que a pessoa pode ver): "Todos os sites" é a lista inteira.
  const allowed = input.sites.map(x => x.id);
  if (input.siteId && !allowed.includes(input.siteId))
    throw new Error("Site fora do histórico desta conta.");
  if (allowed.length === 0)
    return { current: [], events: [], sites, truncated: false };
  where.push(
    input.siteId
      ? eq(pgBuilderPostEvent.siteId, input.siteId)
      : inArray(pgBuilderPostEvent.siteId, allowed)
  );
  const rows = await db
    .select({
      action: pgBuilderPostEvent.action,
      createdAt: pgBuilderPostEvent.createdAt,
      detail: pgBuilderPostEvent.detail,
      email: pgUser.email,
      id: pgBuilderPostEvent.id,
      name: pgUser.name,
      postId: pgBuilderPostEvent.postId,
      siteId: pgBuilderPostEvent.siteId,
      slug: pgBuilderPostEvent.slug,
      title: pgBuilderPostEvent.title,
      userId: pgBuilderPostEvent.userId,
    })
    .from(pgBuilderPostEvent)
    .leftJoin(pgUser, eq(pgUser.id, pgBuilderPostEvent.userId))
    .where(and(...where))
    .orderBy(desc(pgBuilderPostEvent.createdAt))
    .limit(LIMIT + 1);

  const events = rows.slice(0, LIMIT).map((r): HistoryEvent => {
    const detail = r.detail ?? {};
    return {
      action: r.action,
      at: r.createdAt.toISOString(),
      day: dayFmt.format(r.createdAt),
      detail,
      id: r.id,
      postId: r.postId,
      siteId: r.siteId,
      slug: r.slug,
      time: timeFmt.format(r.createdAt),
      title: r.title,
      user: {
        email: r.email ?? "",
        key: r.userId ?? "-",
        name: r.name?.trim() || r.email?.split("@")[0] || "Conta removida",
        role: roleOf(detail, r.userId, owners.get(r.siteId)),
      },
      weekday: weekdayFmt.format(r.createdAt),
    };
  });

  let current: PostHistory["current"] = [];
  if (input.siteId) {
    const [site] = await db
      .select({ content: pgBuilderSite.content })
      .from(pgBuilderSite)
      .where(eq(pgBuilderSite.id, input.siteId));
    current = (site?.content.posts ?? []).map(p => ({
      slug: p.slug,
      title: p.title,
    }));
  }

  return { current, events, sites, truncated: rows.length > LIMIT };
}
