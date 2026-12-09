import { latestTemplateDraft } from "@/app/(auth)/criador-de-sites/template-actions";
import { hasSession } from "@/lib/auth";
import {
  badRequest,
  forbiddenOrigin,
  isSameOrigin,
  sessionExpired,
} from "@/lib/site-builder/editor-route";

export const dynamic = "force-dynamic";

/**
 * O editor do template (modo Dev) pergunta se outra pessoa salvou depois da versão `rev` dele: responde a versão de
 * agora e, se mudou, o site, que o editor junta com o que tem.
 */
export async function POST(
  request: Request,
  { params }: { params: Promise<{ templateId: string }> }
) {
  if (!isSameOrigin(request.headers)) return forbiddenOrigin();
  if (!(await hasSession())) return sessionExpired();
  const { templateId } = await params;
  let body: { rev?: unknown };
  try {
    body = await request.json();
  } catch {
    return badRequest("Pedido inválido.");
  }
  if (typeof body.rev !== "string") return badRequest("Pedido inválido.");
  return Response.json(await latestTemplateDraft(templateId, body.rev));
}
