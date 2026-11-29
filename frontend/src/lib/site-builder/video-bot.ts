import "server-only";
import {
  botKinds,
  type ChannelVideo,
  type ChannelVideoKind,
  isYouTubeChannelId,
  readVideoBot,
  readVideoChannel,
  runVideoBot,
  type Site,
  siteSchema,
} from "@repo/site-builder";
import { and, eq, isNull, sql } from "drizzle-orm";
import { db } from "@/lib/db";
import { pgBuilderPublication, pgBuilderSite, pgUser } from "@/lib/db/schema";
import { getAtlasHostingConfig } from "./config";
import { runPublish } from "./runPublish";
import { fetchChannelVideos } from "./youtube";

/** Quantos sites com robô uma passada confere (o agendador roda de novo em 30 min). */
const SITES_PER_RUN = 300;

export interface VideoBotReport {
  /** Notícias criadas em todos os sites. */
  added: number;
  errors: { error: string; siteId: string }[];
  republished: number;
  sites: number;
}

/** Republica o site no endereço atual, se ele está no ar (mesmo caminho da Produção de Conteúdo). */
async function republish(siteId: string, ownerId: string): Promise<string | null> {
  const publication = await db.query.pgBuilderPublication.findFirst({
    where: eq(pgBuilderPublication.siteId, siteId),
  });
  if (publication?.status !== "published") return null;
  const owner = await db.query.pgUser.findFirst({
    columns: { id: true, organizationId: true },
    where: eq(pgUser.id, ownerId),
  });
  if (!owner) return "dono do site não encontrado";
  const { baseDomain } = getAtlasHostingConfig();
  const label =
    publication.kind === "subdomain" && baseDomain
      ? publication.domain.replace(`.${baseDomain}`, "")
      : undefined;
  const pub = await runPublish(
    { id: owner.id, organizationId: owner.organizationId },
    {
      domain: publication.domain,
      kind: publication.kind,
      label,
      siteId,
      target: publication.target,
      vpsNodeId: publication.vpsNodeId ?? undefined,
    },
    { skipHostingCheck: true }
  );
  return pub.ok ? null : pub.error;
}

/** Uma passada do robô num site: busca os vídeos novos, cria as notícias e republica se alguma saiu publicada. */
async function runOne(
  siteId: string,
  content: Site
): Promise<{ added: number; republished: boolean }> {
  const bot = readVideoBot(content.theme);
  const kinds = botKinds(bot);
  const channel = readVideoChannel(content.theme).id;
  if (!kinds.length || !isYouTubeChannelId(channel))
    return { added: 0, republished: false };

  // Só a primeira página de cada lista: os vídeos novos estão nela (a passada é a cada 30 min).
  const videos: Partial<Record<ChannelVideoKind, ChannelVideo[]>> = {};
  for (const kind of kinds)
    videos[kind] = (await fetchChannelVideos(channel, kind)).items;

  const saved = await db.transaction(async tx => {
    // Relê com trava: o editor ou a Produção de Conteúdo podem ter salvo enquanto o YouTube respondia.
    const [row] = await tx
      .select({
        blockedAt: pgBuilderSite.exclusivityBlockedAt,
        content: pgBuilderSite.content,
        userId: pgBuilderSite.userId,
      })
      .from(pgBuilderSite)
      .where(eq(pgBuilderSite.id, siteId))
      .for("update")
      .limit(1);
    if (!row || row.blockedAt) return null;
    const result = runVideoBot(row.content, videos);
    if (!result.added.length) return null;
    const valid = siteSchema.safeParse(result.site);
    if (!valid.success)
      throw new Error("as notícias deixariam o site inválido; nada foi salvo");
    await tx
      .update(pgBuilderSite)
      .set({ content: valid.data, updatedAt: new Date() })
      .where(eq(pgBuilderSite.id, siteId));
    return { added: result.added, userId: row.userId };
  });
  if (!saved) return { added: 0, republished: false };

  console.info(
    `[robô de vídeos] ${siteId}: ${saved.added.length} notícia(s) — ${saved.added.map(a => a.title).join(" | ")}`
  );
  // Rascunho não aparece no site: só republica quando alguma saiu publicada.
  if (!saved.added.some(a => a.status === "published"))
    return { added: saved.added.length, republished: false };
  const error = await republish(siteId, saved.userId);
  if (error)
    console.error(`[robô de vídeos] ${siteId}: notícias salvas, mas a republicação falhou: ${error}`);
  return { added: saved.added.length, republished: !error };
}

/**
 * Passada do robô de vídeos em todos os sites com regra (botão "Vídeos" → "Automático"). Roda pelo agendador interno
 * a cada 30 min. Um site com erro (canal fora do ar, cota da API) não impede os outros.
 */
export async function runVideoBots(): Promise<VideoBotReport> {
  const rows = await db
    .select({ content: pgBuilderSite.content, id: pgBuilderSite.id })
    .from(pgBuilderSite)
    .where(
      and(
        isNull(pgBuilderSite.exclusivityBlockedAt),
        sql`${pgBuilderSite.content} -> 'theme' ->> 'videoBot' like '%"on":true%'`
      )
    )
    .limit(SITES_PER_RUN);

  const report: VideoBotReport = { added: 0, errors: [], republished: 0, sites: 0 };
  for (const row of rows) {
    report.sites++;
    try {
      const r = await runOne(row.id, row.content);
      report.added += r.added;
      if (r.republished) report.republished++;
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      console.error(`[robô de vídeos] ${row.id}: ${message}`);
      report.errors.push({ error: message, siteId: row.id });
    }
  }
  return report;
}
