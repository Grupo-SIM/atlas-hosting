import { notFound } from "next/navigation";
import type { ReactNode } from "react";
import { requireClientArea } from "@/lib/permissions/client";

export const dynamic = "force-dynamic";

/**
 * Tela desativada por enquanto: a rota responde "página não encontrada" e o item do menu está comentado em
 * `components/layouts/navigation.ts`. Para reativar, troque para `true` e descomente o item.
 */
const ENABLED = false;

/** Mesma área do painel do cliente que o e-mail do Plesk ("E-mail"): conta de equipe só entra se ela foi liberada. */
export default async function Layout({ children }: { children: ReactNode }) {
  if (!ENABLED) notFound();
  await requireClientArea("client_email");
  return children;
}
