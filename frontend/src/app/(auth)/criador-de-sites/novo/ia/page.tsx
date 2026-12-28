import { and, eq } from "drizzle-orm";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { pgBuilderSite } from "@/lib/db/schema";
import { requireBuilderUser } from "@/lib/site-builder/access";
import { listAiChats, loadAiMessages } from "@/lib/site-builder/ai/chats";
import { atlasCreditsConfigOrNull } from "@/lib/site-builder/ai/config";
import { canUseAiBuilder } from "@/lib/site-builder/ai/gate";
import { loadPublishSetup } from "@/lib/site-builder/publish-setup";
import { getAiBuilderAccess, startFreeAiBuilder } from "../../ai-actions";
import AiSiteCreator from "../components/AiSiteCreator";
import AiSubscriptionGate from "../components/AiSubscriptionGate";

export const metadata: Metadata = { title: "Criar com IA - Atlas Hosting" };

export default async function CreateWithAiPage({
  searchParams,
}: {
  searchParams: Promise<{ siteId?: string; planos?: string }>;
}) {
  const user = await requireBuilderUser();
  // Hoje liberado a todos (ver `canUseAiBuilder`); se voltar a restringir, os demais veem 404.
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
  let access = await getAiBuilderAccess();
  // Sem plano, entra direto na conversa pelo Free; a tela de planos só abre quando pedida (`?planos=1`).
  if (!access.active && planos !== "1") {
    await startFreeAiBuilder();
    access = await getAiBuilderAccess();
  }
  const gate = (
    <AiSubscriptionGate
      backHref={
        access.active ? "/criador-de-sites/novo/ia" : "/criador-de-sites/novo"
      }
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
  const [messages, { publication, setup }] = await Promise.all([
    loadAiMessages(site.id),
    loadPublishSetup(site.id, {
      id: user.id,
      organizationId: user.organization?.id,
    }),
  ]);
  return (
    <AiSiteCreator
      chats={chats}
      credits={access.credits}
      initialMessages={messages}
      initialSite={site.content}
      // O formulário do nome e o chat são o mesmo componente: sem a chave, o estado "sem site" sobrevive à troca de URL.
      key={site.id}
      publish={{
        askPassword: publication?.target === "user_vps",
        domain: publication?.domain ?? null,
        setup,
      }}
      siteId={site.id}
      topups={config.topups}
    />
  );
}
