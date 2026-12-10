import type { MediaSyncResult } from "@repo/site-builder/editor";
import { badRequest } from "@/lib/site-builder/editor-route";
import { importRemoteImage } from "@/lib/site-builder/media-import";

/** Fotos por pedido (o editor manda em lotes e mostra o progresso). */
const MAX_URLS = 10;
/** Downloads ao mesmo tempo dentro de um pedido. */
const PARALLEL = 3;

/** Motivo legível de uma foto não ter baixado. */
function failureReason(error: unknown): string {
  const message = error instanceof Error ? error.message : "";
  if (error instanceof Error && error.name === "TimeoutError")
    return "demorou demais para responder";
  if (/ENOTFOUND|EAI_AGAIN/.test(message)) return "o site não existe mais";
  if (/fetch failed|ECONNREFUSED|ECONNRESET|certificate/i.test(message))
    return "não foi possível conectar ao site";
  return message || "não foi possível baixar";
}

/**
 * Corpo das rotas "Sincronizar fotos" (editor de site e de template): lê `{ urls }`, baixa cada foto para o Storj na
 * biblioteca de `ownerId` e devolve o novo link de cada uma (ou o motivo de não ter baixado).
 */
export async function syncMediaResponse(
  request: Request,
  ownerId: string,
  context: Record<string, string>
): Promise<Response> {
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
        results[index] = { newUrl: await importRemoteImage(url, ownerId), url };
      } catch (error) {
        const reason = failureReason(error);
        console.warn("[SYNC-MEDIA] Falha ao baixar foto", {
          ...context,
          motivo: reason,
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
