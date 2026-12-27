import { LayoutTemplate } from "lucide-react";
import { AtlasLoader } from "@/components/ui/atlas-loader";
import { Frame } from "../components/Frame";

/** Carregamento da galeria de templates: a moldura e o título da página, com a logo se desenhando no lugar da grade. */
export default function Loading() {
  return (
    <Frame
      back
      closeHref="/criador-de-sites"
      crumbs={[
        { href: "/criador-de-sites", label: "Sites" },
        { label: "Novo site" },
      ]}
      icon={<LayoutTemplate className="size-[15px]" />}
      step={1}
    >
      <div className="flex flex-1 flex-col px-5 pt-9 pb-20 md:px-10">
        <div className="flex flex-col gap-1.5">
          <h1 className="font-medium text-[28px] tracking-[-0.02em]">
            Escolha um ponto de partida
          </h1>
          <p className="text-[color:var(--sbx-mute)] text-sm">
            Tudo pode ser alterado depois, direto no editor.
          </p>
        </div>
        <div className="flex flex-1 items-center justify-center py-16">
          <AtlasLoader label="Carregando os templates" />
        </div>
      </div>
    </Frame>
  );
}
