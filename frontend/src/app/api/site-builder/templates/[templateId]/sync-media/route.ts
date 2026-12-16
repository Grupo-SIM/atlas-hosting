import { getTemplate } from "@repo/site-builder";
import { hasSession } from "@/lib/auth";
import {
  FORBIDDEN_MESSAGE,
  getTemplateEditor,
} from "@/lib/site-builder/access";
import {
  forbiddenOrigin,
  isSameOrigin,
  sessionExpired,
} from "@/lib/site-builder/editor-route";
import { syncMediaResponse } from "@/lib/site-builder/sync-media";
import { mayEditTemplate } from "@/lib/site-builder/wordpress-access";

export const dynamic = "force-dynamic";
export const maxDuration = 120;

/**
 * "Sincronizar fotos" no editor de templates (modo Dev): como a do site, mas só para quem edita templates; as fotos
 * vão para a biblioteca de quem está editando (a mesma que o envio de imagens do template usa).
 */
export async function POST(
  request: Request,
  { params }: { params: Promise<{ templateId: string }> }
) {
  if (!isSameOrigin(request.headers)) return forbiddenOrigin();
  if (!(await hasSession())) return sessionExpired();
  const user = await getTemplateEditor();
  const { templateId } = await params;
  if (!(user && mayEditTemplate(user, templateId)))
    return Response.json({ error: FORBIDDEN_MESSAGE, ok: false });
  if (!getTemplate(templateId))
    return Response.json({ error: "Template não encontrado.", ok: false });
  return syncMediaResponse(request, user.id, { templateId });
}
