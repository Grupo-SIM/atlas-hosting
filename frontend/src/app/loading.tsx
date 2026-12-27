"use client";

import { usePathname } from "next/navigation";
import { AtlasLoader } from "@/components/ui/atlas-loader";

/** Primeira abertura de qualquer página: a logo se desenhando. No Criador com IA, branca e já com o tema da conversa. */
export default function Loading() {
  const ai = usePathname()?.startsWith("/criador-de-sites/novo/ia");
  return (
    <main
      className={`flex min-h-dvh w-full items-center justify-center ${ai ? "bg-background text-foreground" : "bg-atlas-dark-1"}`}
      data-ai-chat={ai || undefined}
      data-app-shell={ai || undefined}
    >
      <AtlasLoader mono={ai} />
    </main>
  );
}
