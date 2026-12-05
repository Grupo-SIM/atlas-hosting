import { History } from "lucide-react";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { requireBuilderUser } from "@/lib/site-builder/access";
import { isSubaccount } from "@/lib/site-builder/members";
import {
  HISTORY_PERIODS,
  type HistoryPeriod,
  listHistorySites,
  loadPostHistory,
} from "@/lib/site-builder/post-history";
import { Frame } from "../components/Frame";
import { PostHistoryView } from "./PostHistoryView";

export const metadata: Metadata = {
  title: "Histórico dos posts - Criador de Sites",
};
export const dynamic = "force-dynamic";

/**
 * Histórico dos posts (`builder_post_events`): quem criou, excluiu, renomeou ou publicou cada post. O dono vê os
 * próprios sites; o admin, todos os que têm registro. Subconta "só posts" não vê (mostra e-mails das outras contas).
 */
export default async function PostHistoryPage({
  searchParams,
}: {
  searchParams: Promise<{ periodo?: string; site?: string }>;
}) {
  const user = await requireBuilderUser();
  if (await isSubaccount(user.id)) redirect("/criador-de-sites");

  const params = await searchParams;
  const period: HistoryPeriod =
    HISTORY_PERIODS.find(p => p.value === params.periodo)?.value ?? "hoje";
  const sites = await listHistorySites(
    user.isAdmin === true ? undefined : user.id
  );
  // Sem site na URL: o primeiro da lista; "todos" junta todos os sites da conta.
  const siteId =
    params.site === "todos"
      ? null
      : (sites.find(s => s.id === params.site)?.id ?? sites[0]?.id ?? null);
  const history = await loadPostHistory({ period, siteId, sites });

  return (
    <Frame
      crumbs={[
        { href: "/criador-de-sites", label: "Sites" },
        { label: "Histórico dos posts" },
      ]}
      icon={<History className="size-[15px]" />}
    >
      {sites.length === 0 ? (
        <div className="p-10 text-center text-[color:var(--sbx-mute)] text-sm">
          Você ainda não tem sites. O histórico aparece quando houver posts
          criados ou publicados.
        </div>
      ) : (
        <PostHistoryView history={history} period={period} siteId={siteId} />
      )}
    </Frame>
  );
}
