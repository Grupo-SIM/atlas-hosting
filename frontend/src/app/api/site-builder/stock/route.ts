import { getRealUser, hasSession } from "@/lib/auth";
import { getBuilderUser } from "@/lib/site-builder/access";
import {
  badRequest,
  forbiddenOrigin,
  isSameOrigin,
  sessionExpired,
} from "@/lib/site-builder/editor-route";
import {
  isStockId,
  searchStock,
  stockSources,
  trackUnsplash,
} from "@/lib/site-builder/stock-photos";

export const dynamic = "force-dynamic";

/** Só quem usa o Criador de Sites: as buscas gastam o limite das chaves do Atlas. */
async function denied() {
  if (!(await hasSession())) return sessionExpired();
  if (await getBuilderUser()) return null;
  return Response.json(
    { error: "Sem acesso ao Criador de Sites.", ok: false },
    { status: 403 }
  );
}

/** Sem `source`: os bancos de fotos ligados. Com `source`, `q` e `page`: uma página de fotos. */
export async function GET(request: Request) {
  const no = await denied();
  if (no) return no;
  const params = new URL(request.url).searchParams;
  const source = params.get("source");
  if (source === null) {
    const real = await getRealUser();
    return Response.json({
      ok: true,
      sources: stockSources(real.isAdmin === true),
    });
  }
  if (!isStockId(source)) return badRequest("Banco de fotos inválido.");
  try {
    const page = await searchStock(
      source,
      params.get("q") ?? "",
      Number(params.get("page") ?? 1)
    );
    return Response.json({ ...page, ok: true });
  } catch (error) {
    return Response.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Não foi possível buscar as fotos.",
        ok: false,
      },
      { status: 502 }
    );
  }
}

/** A foto foi para um site: avisa o Unsplash (`track`, que veio na busca). */
export async function POST(request: Request) {
  if (!isSameOrigin(request.headers)) return forbiddenOrigin();
  const no = await denied();
  if (no) return no;
  let body: { track?: unknown };
  try {
    body = await request.json();
  } catch {
    return badRequest("Pedido inválido.");
  }
  await trackUnsplash(body?.track);
  return Response.json({ ok: true });
}
