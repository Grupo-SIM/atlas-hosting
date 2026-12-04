import type { PostsSync } from "@repo/site-builder";
import { saveSite } from "@/app/(auth)/criador-de-sites/actions";
import { hasSession } from "@/lib/auth";
import {
  badRequest,
  forbiddenOrigin,
  isSameOrigin,
  sessionExpired,
} from "@/lib/site-builder/editor-route";

export const dynamic = "force-dynamic";

const ids = (v: unknown): string[] | null =>
  Array.isArray(v) && v.every(x => typeof x === "string") ? v : null;

/** Editor de antes da mesclagem por post não manda `sync`: o servidor só não apaga nada que já está no banco. */
function readSync(v: unknown): PostsSync | undefined {
  if (!v || typeof v !== "object") return undefined;
  const { alterados, conhecidos } = v as Record<string, unknown>;
  const a = ids(alterados);
  const c = ids(conhecidos);
  return a && c ? { alterados: a, conhecidos: c } : undefined;
}

/**
 * Salvamento do editor de sites. Mesma regra de `saveSite` (dono ou admin liberado; conteúdo consertado e validado),
 * mas num endereço que não muda a cada deploy, e sessão expirada vira aviso em vez de levar para o login.
 */
export async function POST(
  request: Request,
  { params }: { params: Promise<{ siteId: string }> }
) {
  if (!isSameOrigin(request.headers)) return forbiddenOrigin();
  if (!(await hasSession())) return sessionExpired();
  const { siteId } = await params;
  let body: { content?: unknown; sync?: unknown };
  try {
    body = await request.json();
  } catch {
    return badRequest("Pedido inválido.");
  }
  const result = await saveSite(siteId, body.content, readSync(body.sync));
  return Response.json(result);
}
