import { redirect } from "next/navigation";
import type { ReactNode } from "react";
import { getUser } from "@/lib/auth";

export const dynamic = "force-dynamic";

/**
 * Pré-visualizações de site (template e alteração em revisão): abrem em outra aba, na tela inteira, sem o menu e a
 * barra do painel do Atlas — o site aparece como o visitante vai ver. Quem não entrou vai para o login; cada
 * página confere o acesso ao Criador de Sites.
 */
export default async function SitePreviewLayout({
  children,
}: {
  children: ReactNode;
}) {
  const user = await getUser();
  if (!user) redirect("/login");
  return children;
}
