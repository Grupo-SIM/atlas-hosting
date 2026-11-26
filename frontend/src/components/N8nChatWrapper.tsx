"use client";
import dynamic from "next/dynamic";
import { usePathname } from "next/navigation";

const N8nChatBubble = dynamic(
  () => import("./N8nChatBubble").then(m => m.N8nChatBubble),
  { ssr: false }
);

/** Pré-visualização de site (template ou alteração em revisão): o site ocupa a tela, sem o chat do Atlas por cima. */
const SITE_PREVIEW =
  /^\/criador-de-sites\/(preview\/|aprovacoes\/[^/]+\/previa(\/|$))/;

export function N8nChatWrapper() {
  const pathname = usePathname() ?? "";
  if (SITE_PREVIEW.test(pathname)) return null;
  return <N8nChatBubble />;
}
