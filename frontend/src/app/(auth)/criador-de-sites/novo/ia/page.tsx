import { and, eq } from "drizzle-orm";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { pgBuilderSite } from "@/lib/db/schema";
import { requireBuilderUser } from "@/lib/site-builder/access";
import { listAiChats, loadAiMessages } from "@/lib/site-builder/ai/chats";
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
  const access = await getAiBuilderAccess();
  const gate = (
    <AiSubscriptionGate
      current={access.paid}
      freeDaily={config.freeDaily}
      freeMonthlyMax={config.freeMonthlyMax}
      plans={config.plans}
      planValidityMonths={config.planValidityMonths}
    />
  );
  if (planos === "1") return gate;
  if (!access.active) return gate;
  const chats = await listAiChats(user.id);
  if (!siteId)
    return (
      <AiSiteCreator
        chats={chats}
        credits={access.credits}
        freeToday={access.freeToday}
        topups={config.topups}
      />
    );
  if (!/^[\da-f-]{36}$/i.test(siteId)) notFound();
  const site = await db.query.pgBuilderSite.findFirst({
    where: and(eq(pgBuilderSite.id, siteId), eq(pgBuilderSite.userId, user.id)),
  });
  if (!site) notFound();
  return (
    <AiSiteCreator
      chats={chats}
      credits={access.credits}
      initialMessages={await loadAiMessages(site.id)}
      initialSite={site.content}
      // O formulário do nome e o chat são o mesmo componente: sem a chave, o estado "sem site" sobrevive à troca de URL.
      key={site.id}
      siteId={site.id}
      topups={config.topups}
    />
  );
}
