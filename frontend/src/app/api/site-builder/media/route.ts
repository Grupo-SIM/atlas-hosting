import { hasSession } from "@/lib/auth";
import { getBuilderUser } from "@/lib/site-builder/access";
import {
  badRequest,
  forbiddenOrigin,
  isSameOrigin,
  sessionExpired,
} from "@/lib/site-builder/editor-route";
import { libraryPrefix, ownsKey } from "@/lib/site-builder/media-library";
import { libraryItem, libraryOwner } from "@/lib/site-builder/media-owner";
import { listFiles, removeFile } from "@/lib/storj";

export const dynamic = "force-dynamic";

/** Quem está pedindo e de quem é a biblioteca (do dono do site em `site`, ou da própria conta). */
async function owner(siteId: unknown) {
  if (!(await hasSession())) return { response: sessionExpired() };
  const user = await getBuilderUser();
  if (!user)
    return {
      response: Response.json(
        { error: "Sem acesso ao Criador de Sites.", ok: false },
        { status: 403 }
      ),
    };
  const found = await libraryOwner(user, siteId);
  if (!found.ok) return { response: Response.json(found, { status: 404 }) };
  return { ownerId: found.ownerId };
}

/** Biblioteca da conta: imagens e vídeos enviados, do mais novo para o mais antigo. */
export async function GET(request: Request) {
  const site = new URL(request.url).searchParams.get("site");
  const who = await owner(site);
  if ("response" in who) return who.response;
  try {
    const files = await listFiles(libraryPrefix(who.ownerId));
    const items = files
      .map(f => libraryItem(f.key, f.size))
      .filter(i => i !== null)
      .sort((a, b) => b.at.localeCompare(a.at));
    return Response.json({ items, ok: true });
  } catch (error) {
    console.error("Erro ao listar a biblioteca do Criador de Sites:", error);
    return Response.json(
      { error: "Não foi possível abrir suas mídias agora.", ok: false },
      { status: 502 }
    );
  }
}

/** Exclui um arquivo da biblioteca (só da pasta da própria conta). */
export async function DELETE(request: Request) {
  if (!isSameOrigin(request.headers)) return forbiddenOrigin();
  let body: { key?: unknown; site?: unknown };
  try {
    body = await request.json();
  } catch {
    return badRequest("Pedido inválido.");
  }
  const who = await owner(body.site);
  if ("response" in who) return who.response;
  if (!(typeof body.key === "string" && ownsKey(who.ownerId, body.key)))
    return badRequest("Arquivo não encontrado na sua biblioteca.");
  try {
    await removeFile(body.key);
    return Response.json({ ok: true });
  } catch (error) {
    console.error("Erro ao excluir mídia do Criador de Sites:", error);
    return Response.json(
      { error: "Não foi possível excluir agora. Tente de novo.", ok: false },
      { status: 502 }
    );
  }
}
