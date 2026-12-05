import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getRealUser } from "@/lib/auth";
import {
  HISTORY_PERIODS,
  type HistoryPeriod,
  listHistorySites,
  loadPostHistory,
} from "@/lib/site-builder/post-history";
import { PostHistoryView } from "./PostHistoryView";

export const metadata: Metadata = {
  title: "Histórico dos posts - Admin",
};
export const dynamic = "force-dynamic";

/**
 * Admin → Histórico dos posts: quem criou, excluiu, renomeou ou publicou cada post do Criador de Sites
 * (`builder_post_events`). Só admin completo — mostra conteúdo e e-mails de todos os sites.
 */
export default async function PostHistoryPage({
  searchParams,
}: {
  searchParams: Promise<{ periodo?: string; site?: string }>;
}) {
  const admin = await getRealUser();
  if (admin.isAdmin !== true) redirect("/home");

  const params = await searchParams;
  const period: HistoryPeriod =
    HISTORY_PERIODS.find(p => p.value === params.periodo)?.value ?? "hoje";
  // Sem site na URL: o primeiro com registros; "todos" mostra todos os sites juntos.
  const sites = await listHistorySites();
  const siteId =
    params.site === "todos"
      ? null
      : (sites.find(s => s.id === params.site)?.id ?? sites[0]?.id ?? null);
  const history = await loadPostHistory({ period, siteId, sites });

  return <PostHistoryView history={history} period={period} siteId={siteId} />;
}
