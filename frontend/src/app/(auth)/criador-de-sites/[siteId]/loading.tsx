import { LayoutTemplate } from "lucide-react";
import { AtlasLoader } from "@/components/ui/atlas-loader";
import { Frame } from "../components/Frame";

/**
 * Abrindo o editor ("Editar site", "Editar posts"): aparece no toque, enquanto o servidor monta a página e o
 * navegador baixa o editor. Sem ela, a tela de antes ficava parada até tudo chegar — no celular parecia que o botão
 * não funcionava, e cada toque de novo recomeçava o carregamento.
 */
export default function Loading() {
  return (
    <Frame
      closeHref="/criador-de-sites"
      crumbs={[
        { href: "/criador-de-sites", label: "Sites" },
        { label: "Editor" },
      ]}
      icon={<LayoutTemplate className="size-[15px]" />}
    >
      <div className="flex flex-1 items-center justify-center px-5 py-16">
        <AtlasLoader label="Carregando o site" />
      </div>
    </Frame>
  );
}
