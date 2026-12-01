import type { ReactNode } from "react";
import { requireClientArea } from "@/lib/permissions/client";

export const dynamic = "force-dynamic";

/** Mesma área do painel do cliente que o e-mail do Plesk ("E-mail"): conta de equipe só entra se ela foi liberada. */
export default async function Layout({ children }: { children: ReactNode }) {
  await requireClientArea("client_email");
  return children;
}
