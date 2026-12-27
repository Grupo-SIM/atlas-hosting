import type { Metadata } from "next";
import { redirect } from "next/navigation";
import AiSiteCreator from "@/app/(auth)/criador-de-sites/novo/components/AiSiteCreator";
import { checkIsAuthenticated } from "@/lib/auth";
import { AI_CREATOR_HREF } from "@/lib/site-builder/ai/pending-prompt";

export const metadata: Metadata = {
  description: "Descreva sua ideia e veja a IA criar o seu site.",
  title: "Criar site com IA - Atlas Hosting",
};

export const dynamic = "force-dynamic";

/** Criador com IA para visitantes, em tela cheia (sem sidebar nem topo): escreve o pedido sem conta; ao enviar, entra ou se cadastra e continua na conversa. */
export default async function PublicAiCreatorPage() {
  if (await checkIsAuthenticated()) redirect(AI_CREATOR_HREF);
  return (
    <div className="min-h-dvh bg-background" data-app-shell>
      <AiSiteCreator guest topups={[]} />
    </div>
  );
}
