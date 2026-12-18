import { FitSite } from "../../components/FitSite";

/**
 * Miniatura ao vivo de um template editado pelo modo Dev (sem imagem pré-gerada): página à parte
 * (`/api/site-builder/templates/<id>/thumb`) num `<iframe>` sem scripts, baixada só quando o cartão chega perto da tela
 * e guardada pelo navegador (`?v=` muda com o template). Antes o site ia inteiro no HTML da galeria e o React ainda o
 * repetia e hidratava: quanto mais templates publicados, mais a galeria demorava a abrir e a responder aos cliques.
 * Desenhado em 1280×960 (o cartão é 4:3) e reduzido à largura do cartão (`FitSite`).
 */
export function LiveThumb({
  name,
  templateId,
  version,
}: {
  name: string;
  templateId: string;
  version: string;
}) {
  return (
    <div className="absolute inset-0 overflow-hidden">
      <FitSite>
        <iframe
          className="block border-0"
          height={960}
          loading="lazy"
          // Sem scripts (só a mesma origem, para as fontes enviadas carregarem); os cliques ficam com o cartão (`FitSite`).
          sandbox="allow-same-origin"
          src={`/api/site-builder/templates/${encodeURIComponent(templateId)}/thumb?v=${version}`}
          tabIndex={-1}
          title={`Prévia do template ${name}`}
          width={1280}
        />
      </FitSite>
    </div>
  );
}
