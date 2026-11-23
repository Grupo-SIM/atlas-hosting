import { hasSession } from "@/lib/auth";
import { sessionExpired } from "@/lib/site-builder/editor-route";
import { fetchYoutubeShorts } from "@/lib/site-builder/youtube";

export const dynamic = "force-dynamic";

/** Últimos Shorts de um canal do YouTube para o bloco "Vídeos curtos" do editor (`?channel=UC…`). */
export async function GET(request: Request) {
  if (!(await hasSession())) return sessionExpired();
  const channel = new URL(request.url).searchParams.get("channel") ?? "";
  try {
    return Response.json({
      items: await fetchYoutubeShorts(channel),
      ok: true,
    });
  } catch (error) {
    return Response.json({
      error:
        error instanceof Error
          ? error.message
          : "Não deu para buscar os vídeos.",
      ok: false,
    });
  }
}
