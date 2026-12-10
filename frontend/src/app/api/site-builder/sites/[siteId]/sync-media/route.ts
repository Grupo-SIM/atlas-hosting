import type { MediaSyncResult } from "@repo/site-builder/editor";
import { hasSession } from "@/lib/auth";
import { FORBIDDEN_MESSAGE, getBuilderUser } from "@/lib/site-builder/access";
import {
  badRequest,
  forbiddenOrigin,
  isSameOrigin,
  sessionExpired,
} from "@/lib/site-builder/editor-route";
import { importRemoteImage } from "@/lib/site-builder/media-import";
import { libraryOwner } from "@/lib/site-builder/media-owner";

export const dynamic = "force-dynamic";
export const maxDuration = 120;

/** Fotos por pedido (o editor manda em lotes e mostra o progresso). */
const MAX_URLS = 10;
/** Downloads ao mesmo tempo dentro de um pedido. */
const PARALLEL = 3;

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

  let urls: string[];
  try {
    const body = (await request.json()) as { urls?: unknown };
    if (
      !Array.isArray(body.urls) ||
      !body.urls.length ||
      body.urls.length > MAX_URLS ||
      !body.urls.every(u => typeof u === "string" && /^https?:\/\//i.test(u))
    )
      return badRequest("Lista de fotos inválida.");
    urls = body.urls as string[];
  } catch {
    return badRequest("Pedido inválido.");
  }

  const results: MediaSyncResult[] = new Array(urls.length);
  let next = 0;
  const worker = async () => {
    while (next < urls.length) {
      const index = next++;
      const url = urls[index] as string;
      try {
        results[index] = {
          newUrl: await importRemoteImage(url, owner.ownerId),
          url,
        };
      } catch (error) {
        const message = error instanceof Error ? error.message : "";
        const reason =
          error instanceof Error && error.name === "TimeoutError"
            ? "demorou demais para responder"
            : /ENOTFOUND|EAI_AGAIN/.test(message)
              ? "o site não existe mais"
              : /fetch failed|ECONNREFUSED|ECONNRESET|certificate/i.test(
                    message
                  )
                ? "não foi possível conectar ao site"
                : message || "não foi possível baixar";
        console.warn("[SYNC-MEDIA] Falha ao baixar foto", {
          motivo: reason,
          siteId,
          url,
        });
        results[index] = { error: reason, url };
      }
    }
  };
  await Promise.all(
    Array.from({ length: Math.min(PARALLEL, urls.length) }, worker)
  );
  return Response.json({ ok: true, results });
}
