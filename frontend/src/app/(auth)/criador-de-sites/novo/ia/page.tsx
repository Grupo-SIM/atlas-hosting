import { and, eq } from "drizzle-orm";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { pgBuilderSite } from "@/lib/db/schema";
import { requireBuilderUser } from "@/lib/site-builder/access";
import { atlasCreditsConfigOrNull } from "@/lib/site-builder/ai/config";
import { canUseAiBuilder } from "@/lib/site-builder/ai/gate";
import { getAiBuilderAccess } from "../../ai-actions";
import AiSiteCreator from "../components/AiSiteCreator";
import AiSubscriptionGate from "../components/AiSubscriptionGate";

export const metadata: Metadata = { title: "Criar com IA - Atlas Hosting" };

export default async function CreateWithAiPage({
  searchParams,
}: {
  searchParams: Promise<{ siteId?: string; planos?: string }>;
}) {
  const user = await requireBuilderUser();
  // Em teste: só o admin master; os demais veem 404, como se a rota não existisse.
  if (!canUseAiBuilder(user)) notFound();
  const { siteId, planos } = await searchParams;
  const config = atlasCreditsConfigOrNull();
  if (!config)
    return (
      <main className="flex min-h-screen items-center justify-center bg-[#111110] p-6 text-center text-white/70">
        O Criador com IA está indisponível no momento. Tente novamente mais
        tarde.
      </main>
    );
  const gate = (
    <AiSubscriptionGate
      freeDaily={config.freeDaily}
      freeMonthlyMax={config.freeMonthlyMax}
      plans={config.plans}
      planValidityMonths={config.planValidityMonths}
    />
  );
  if (planos === "1") return gate;
  const access = await getAiBuilderAccess();
  if (!access.active) return gate;
  const plansLink = (
    <nav className="bg-[#111110] px-6 py-2 text-right text-sm text-white">
      <Link className="underline" href="/criador-de-sites/novo/ia?planos=1">
        Ver planos e créditos
      </Link>
    </nav>
  );
  if (!siteId)
    return (
      <>
        {plansLink}
        <AiSiteCreator credits={access.credits} topups={config.topups} />
      </>
    );
  const site = await db.query.pgBuilderSite.findFirst({
    where: and(eq(pgBuilderSite.id, siteId), eq(pgBuilderSite.userId, user.id)),
  });
  if (!site) notFound();
  return (
    <>
      {plansLink}
      <AiSiteCreator
        credits={access.credits}
        initialSite={site.content}
        siteId={site.id}
        topups={config.topups}
      />
    </>
  );
}
