import { republishSite } from "@/app/(auth)/criador-de-sites/publish-actions";
import { hasSession } from "@/lib/auth";
import {
  badRequest,
  forbiddenOrigin,
  isSameOrigin,
  sessionExpired,
} from "@/lib/site-builder/editor-route";

export const dynamic = "force-dynamic";

/**
 * "Publicar agora" do editor (e a publicação do post criado ou salvo). Mesma regra de `republishSite`, mas num endereço
 * que não muda a cada deploy: pela server action, o editor aberto antes de uma atualização recebia "Failed to find
 * Server Action" e o post ficava salvo, mas fora do ar ("página não encontrada").
 */
export async function POST(
  request: Request,
  { params }: { params: Promise<{ siteId: string }> }
) {
  if (!isSameOrigin(request.headers)) return forbiddenOrigin();
  if (!(await hasSession())) return sessionExpired();
  const { siteId } = await params;
  let body: { password?: unknown };
  try {
    body = await request.json();
  } catch {
    return badRequest("Pedido inválido.");
  }
  const password =
    typeof body.password === "string" && body.password
      ? body.password
      : undefined;
  const result = await republishSite({ password, siteId });
  return Response.json(result);
}
