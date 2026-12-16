import {
  isAdminTemplate,
  isWordpressTemplate,
  peekTemplate,
  type Site,
  thumbnailHash,
} from "@repo/site-builder";
import { renderThumbnailDocument } from "@repo/site-builder/static";
import { hasSession } from "@/lib/auth";
import {
  canUseWordpressTemplates,
  getBuilderUser,
} from "@/lib/site-builder/access";
import { getTemplateOverrides } from "@/lib/site-builder/templates";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/** HTML já gerado por versão do site (o site da versão publicada fica em cache em `getTemplateOverrides`). */
const rendered = new WeakMap<Site, string>();

const notFound = () => new Response("Não encontrado.", { status: 404 });

/**
 * Miniatura ao vivo de um template, numa página à parte, para o `<iframe>` da galeria (`LiveThumb`): só para template
 * editado pelo modo Dev (os outros têm imagem pré-gerada). `?v=` é o `thumbnailHash` do site: com ele certo, o navegador
 * guarda a página para sempre; versão nova do template, endereço novo. Mesmas regras de quem vê o template na galeria.
 */
export async function GET(
  request: Request,
  { params }: { params: Promise<{ templateId: string }> }
) {
  if (!(await hasSession())) return notFound();
  const user = await getBuilderUser();
  const { templateId } = await params;
  const template = peekTemplate(templateId);
  if (!(user && template)) return notFound();
  if (isAdminTemplate(templateId) && !user.isAdmin) return notFound();
  if (
    isWordpressTemplate(templateId) &&
    !(await canUseWordpressTemplates(user))
  )
    return notFound();
  const site = (await getTemplateOverrides())[templateId] ?? template.site;
  let html = rendered.get(site);
  if (html === undefined) {
    html = await renderThumbnailDocument(site);
    rendered.set(site, html);
  }
  const fresh =
    new URL(request.url).searchParams.get("v") === thumbnailHash(site);
  return new Response(html, {
    headers: {
      "Cache-Control": fresh
        ? "private, max-age=31536000, immutable"
        : "private, no-cache",
      // Nenhum script roda na miniatura (o iframe também vem com `sandbox` sem `allow-scripts`).
      "Content-Security-Policy": "script-src 'none'; frame-ancestors 'self'",
      "Content-Type": "text/html; charset=utf-8",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
