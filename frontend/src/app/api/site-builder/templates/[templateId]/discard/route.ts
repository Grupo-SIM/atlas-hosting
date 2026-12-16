import { discardTemplateDraft } from "@/app/(auth)/criador-de-sites/template-actions";
import { hasSession } from "@/lib/auth";
import {
  forbiddenOrigin,
  isSameOrigin,
  sessionExpired,
} from "@/lib/site-builder/editor-route";

export const dynamic = "force-dynamic";

/** "Descartar rascunho" (modo Dev) num endereço fixo, como salvar e publicar: funciona com o editor aberto desde antes de um deploy. */
export async function POST(
  request: Request,
  { params }: { params: Promise<{ templateId: string }> }
) {
  if (!isSameOrigin(request.headers)) return forbiddenOrigin();
  if (!(await hasSession())) return sessionExpired();
  const { templateId } = await params;
  return Response.json(await discardTemplateDraft(templateId));
}
