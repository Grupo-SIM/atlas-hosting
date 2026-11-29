import { isChannelVideoKind } from "@repo/site-builder";
import { hasSession } from "@/lib/auth";
import { sessionExpired } from "@/lib/site-builder/editor-route";
import { fetchChannelVideos, fetchVideoInfo } from "@/lib/site-builder/youtube";

export const dynamic = "force-dynamic";

/**
 * Botão "Vídeos" do editor:
 * - `?channel=UC…&kind=videos|shorts|lives[&page=…]` — uma página daquela lista do canal do YouTube;
 * - `?url=<link do vídeo>` — título, capa e descrição que a plataforma informar.
 */
export async function GET(request: Request) {
  if (!(await hasSession())) return sessionExpired();
  const params = new URL(request.url).searchParams;
  try {
    const url = params.get("url");
    if (url) return Response.json({ info: await fetchVideoInfo(url), ok: true });
    const kind = params.get("kind") ?? "videos";
    if (!isChannelVideoKind(kind))
      return Response.json({ error: "Lista de vídeos inválida.", ok: false });
    const page = await fetchChannelVideos(
      params.get("channel") ?? "",
      kind,
      params.get("page") || undefined
    );
    return Response.json({ ...page, ok: true });
  } catch (error) {
    return Response.json({
      error:
        error instanceof Error ? error.message : "Não deu para buscar os vídeos.",
      ok: false,
    });
  }
}
