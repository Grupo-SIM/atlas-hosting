import { prerender } from "react-dom/static";
import type { Site } from "../model/index.js";
import { SiteRenderer } from "../renderer/SiteRenderer.js";
import { thumbnailSite } from "../renderer/thumbnail.js";

/** Miniatura parada: sem animação nem transição (o mesmo de `.sb-thumb-static` no `globals.css` do app). */
const STILL_CSS =
  "html,body{margin:0;overflow:hidden}*,*::before,*::after{transition:none!important;animation-duration:.001s!important;animation-delay:0s!important;animation-iteration-count:1!important}";

/**
 * Página HTML só com a miniatura de um site (o topo da página inicial, `thumbnailSite`), sem nenhum script: a galeria
 * a mostra num `<iframe sandbox loading="lazy">`. Assim a miniatura de um template editado não pesa a página da galeria
 * (antes o site inteiro ia no HTML e o React ainda o repetia e o hidratava, e os botões demoravam a responder): ela só é
 * baixada quando o cartão aparece na tela, e o navegador a guarda.
 */
export async function renderThumbnailDocument(site: Site): Promise<string> {
  const { prelude } = await prerender(
    <html lang="pt-BR">
      <head>
        <meta charSet="utf-8" />
        <style>{STILL_CSS}</style>
      </head>
      <body style={{ background: site.theme.bg ?? "#030712" }}>
        <SiteRenderer
          path="/"
          site={thumbnailSite(site)}
          skipFxRuntime
          thumbnail
        />
      </body>
    </html>
  );
  return `<!DOCTYPE html>${(await new Response(prelude).text()).replace(/^<!DOCTYPE html>/i, "")}`;
}
