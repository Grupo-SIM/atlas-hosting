import { saveTemplateDraft } from "@/app/(auth)/criador-de-sites/template-actions";
import { hasSession } from "@/lib/auth";
import {
  badRequest,
  forbiddenOrigin,
  isSameOrigin,
  sessionExpired,
} from "@/lib/site-builder/editor-route";

export const dynamic = "force-dynamic";

/**
 * Salvamento do rascunho de um template (modo Dev), num endereço fixo como o dos sites. `rev`: a versão em que o editor
 * se baseou (outra pessoa salvou depois dela → nada é gravado e volta o rascunho de agora para juntar).
 */
export async function POST(
  request: Request,
  { params }: { params: Promise<{ templateId: string }> }
) {
  if (!isSameOrigin(request.headers)) return forbiddenOrigin();
  if (!(await hasSession())) return sessionExpired();
  const { templateId } = await params;
  let body: { content?: unknown; rev?: unknown };
  try {
    body = await request.json();
  } catch {
    return badRequest("Pedido inválido.");
  }
  const rev = typeof body.rev === "string" ? body.rev : undefined;
  return Response.json(await saveTemplateDraft(templateId, body.content, rev));
}
