import { publishTemplateDraft } from "@/app/(auth)/criador-de-sites/template-actions";
import { hasSession } from "@/lib/auth";
import {
  forbiddenOrigin,
  isSameOrigin,
  sessionExpired,
} from "@/lib/site-builder/editor-route";

export const dynamic = "force-dynamic";

/**
 * "Publicar no template" (modo Dev) num endereço fixo: pela server action, o editor aberto desde antes de um deploy
 * recebia "Failed to find Server Action" e o rascunho não era publicado.
 */
export async function POST(
  request: Request,
  { params }: { params: Promise<{ templateId: string }> }
) {
  if (!isSameOrigin(request.headers)) return forbiddenOrigin();
  if (!(await hasSession())) return sessionExpired();
  const { templateId } = await params;
  return Response.json(await publishTemplateDraft(templateId));
}
