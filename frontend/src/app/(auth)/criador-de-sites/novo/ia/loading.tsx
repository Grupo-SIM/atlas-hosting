import { AtlasLoader } from "@/components/ui/atlas-loader";

/** Abrindo o Criador com IA ou uma conversa: a logo em branco, já com o tema da conversa (`data-ai-chat`). */
export default function Loading() {
  return (
    <main
      className="flex h-[calc(100dvh-4rem)] items-center justify-center text-foreground"
      data-ai-chat
    >
      <AtlasLoader label="Abrindo o Criador com IA" mono />
    </main>
  );
}
