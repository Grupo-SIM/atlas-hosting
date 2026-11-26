import { LayoutTemplate } from "lucide-react";
import { Frame } from "../components/Frame";

const bar = "rounded-full bg-[color:var(--sbx-fill-b)]";

/**
 * Carregamento da galeria de templates: a mesma moldura, título, busca, filtros e grade de cartões da página,
 * com blocos pulsando no lugar das miniaturas (em vez do esqueleto da landing, que não tem nada a ver com o painel).
 */
export default function Loading() {
  return (
    <Frame
      closeHref="/criador-de-sites"
      crumbs={[
        { href: "/criador-de-sites", label: "Sites" },
        { label: "Novo site" },
      ]}
      icon={<LayoutTemplate className="size-[15px]" />}
      step={1}
    >
      <div
        aria-busy="true"
        aria-label="Carregando os templates"
        className="flex-1 overflow-hidden px-5 pt-9 pb-20 md:px-10"
        role="status"
      >
        <div className="flex flex-col gap-6">
          <div className="flex flex-col gap-1.5">
            <h1 className="font-medium text-[28px] tracking-[-0.02em]">
              Escolha um ponto de partida
            </h1>
            <p className="text-[color:var(--sbx-mute)] text-sm">
              Tudo pode ser alterado depois, direto no editor.
            </p>
          </div>

          <div className="flex animate-pulse flex-wrap items-center gap-2.5">
            <div className="h-10 min-w-60 flex-1 rounded-full border border-[color:var(--sbx-line)] bg-[color:var(--sbx-card)]" />
            <div className="flex flex-wrap gap-1.5">
              {[64, 52, 72, 60, 84].map(w => (
                <div className={`h-9 ${bar}`} key={w} style={{ width: w }} />
              ))}
            </div>
          </div>

          <div className="grid grid-cols-[repeat(auto-fill,minmax(280px,1fr))] gap-[18px]">
            {Array.from({ length: 9 }, (_, i) => (
              <div
                className="flex animate-pulse flex-col overflow-hidden rounded-[14px] border border-[color:var(--sbx-line-b)] bg-[color:var(--sbx-card)]"
                // biome-ignore lint/suspicious/noArrayIndexKey: cartões fixos de carregamento
                key={i}
                style={{ animationDelay: `${(i % 3) * 120}ms` }}
              >
                <div className="aspect-[4/3] border-[color:var(--sbx-line-soft)] border-b bg-[color:var(--sbx-bg-alt2)]" />
                <div className="flex flex-col gap-2.5 px-4 py-3.5">
                  <div className={`h-4 w-2/5 ${bar}`} />
                  <div className="flex gap-1.5">
                    <div className={`h-5 w-14 ${bar}`} />
                    <div className={`h-5 w-16 ${bar}`} />
                  </div>
                  <div className="flex gap-2 pt-1.5">
                    <div className="h-9 w-36 rounded-full bg-[#d6f34a]/40" />
                    <div className={`h-9 w-28 ${bar}`} />
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </Frame>
  );
}
