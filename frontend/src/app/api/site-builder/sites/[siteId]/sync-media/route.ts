import { hasSession } from "@/lib/auth";
import { FORBIDDEN_MESSAGE, getBuilderUser } from "@/lib/site-builder/access";
import {
  forbiddenOrigin,
  isSameOrigin,
  sessionExpired,
} from "@/lib/site-builder/editor-route";
import { libraryOwner } from "@/lib/site-builder/media-owner";
import { syncMediaResponse } from "@/lib/site-builder/sync-media";

export const dynamic = "force-dynamic";
export const maxDuration = 120;

/**
 * "Sincronizar fotos" do editor: baixa as imagens de outros sites (ex.: o WordPress antigo) e guarda no Storj, na
 * biblioteca do dono do site. Devolve o novo link de cada uma (ou o motivo de não ter baixado); quem troca os links
 * no site é o editor, como uma alteração normal (salva sozinha e o Ctrl+Z desfaz).
 */
export async function POST(
  request: Request,
  { params }: { params: Promise<{ siteId: string }> }
) {
  if (!isSameOrigin(request.headers)) return forbiddenOrigin();
  if (!(await hasSession())) return sessionExpired();
  const user = await getBuilderUser();
  if (!user) return Response.json({ error: FORBIDDEN_MESSAGE, ok: false });
  const { siteId } = await params;
  // Dono do site ou usuário da conta com permissão de editar (visualizador não envia arquivos).
  const owner = await libraryOwner(user, siteId);
  if (!owner.ok) return Response.json(owner);
  return syncMediaResponse(request, owner.ownerId, { siteId });
}
