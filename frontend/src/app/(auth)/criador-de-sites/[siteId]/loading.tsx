import { LayoutTemplate, Loader2 } from "lucide-react";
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
      <div
        aria-busy="true"
        aria-live="polite"
        className="flex flex-1 flex-col items-center justify-center gap-3 px-5 py-16 text-[color:var(--sbx-mute)] text-sm"
        role="status"
      >
        <Loader2 className="size-6 animate-spin" />
        Carregando o site…
      </div>
    </Frame>
  );
}
