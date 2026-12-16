import { getTemplate } from "@repo/site-builder";
import { getRealUser, hasSession } from "@/lib/auth";
import { getBuilderUser, getTemplateEditor } from "@/lib/site-builder/access";
import { resolveSiteActor } from "@/lib/site-builder/delegation";
import {
  badRequest,
  forbiddenOrigin,
  isSameOrigin,
  sessionExpired,
} from "@/lib/site-builder/editor-route";
import { presenceName, readLiveCursors } from "@/lib/site-builder/live-cursors";
import {
  type PresenceWire,
  presenceHub,
  sanitizeCursor,
  sanitizeView,
} from "@/lib/site-builder/presence-hub";
import { mayEditTemplate } from "@/lib/site-builder/wordpress-access";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/** Mantém o canal vivo atrás de proxies (e descobre conexões mortas). */
const PING_MS = 20_000;
/** Reconecta de tempos em tempos para reconferir o acesso (alguém removido do site deixa de ver os cursores). */
const MAX_LIFE_MS = 30 * 60_000;

/** `template:<id>` ou `site:<uuid>`: só quem pode abrir aquele editor entra na sala. */
async function canJoin(room: string): Promise<boolean> {
  const [kind, id = ""] = room.split(/:(.*)/s);
  if (kind === "template") {
    const user = getTemplate(id) ? await getTemplateEditor() : null;
    return Boolean(user && mayEditTemplate(user, id));
  }
  if (kind === "site") {
    const user = await getBuilderUser();
    return Boolean(user && (await resolveSiteActor(user, id)));
  }
  return false;
}

/**
 * Canal dos cursores ao vivo (Server-Sent Events): um por editor aberto. Manda `hello` (id e chave para o POST), o
 * estado (`on` com quem está na sala, ou `off`) e depois as entradas, saídas e posições. Fica aberto mesmo desligado:
 * quando o admin master liga, os cursores aparecem sem recarregar a página.
 */
export async function GET(request: Request) {
  if (request.headers.get("sec-fetch-site") === "cross-site")
    return forbiddenOrigin();
  if (!(await hasSession())) return sessionExpired();
  const room = new URL(request.url).searchParams.get("room") ?? "";
  if (room.length > 200) return badRequest("Pedido inválido.");
  let allowed = false;
  try {
    allowed = await canJoin(room);
  } catch {
    // `getBuilderUser` redireciona contas sem organização: aqui vira só "sem acesso".
  }
  if (!allowed) return forbiddenOrigin();
  const real = await getRealUser();
  presenceHub.setSettings(await readLiveCursors());

  const encoder = new TextEncoder();
  let cleanup = () => {};
  const stream = new ReadableStream<Uint8Array>({
    cancel() {
      cleanup();
    },
    start(controller) {
      let closed = false;
      const write = (chunk: string) => {
        if (closed) return;
        try {
          controller.enqueue(encoder.encode(chunk));
        } catch {
          cleanup();
        }
      };
      const { id } = presenceHub.join({
        name: presenceName(real),
        room,
        send: (event: PresenceWire) =>
          write(`data: ${JSON.stringify(event)}\n\n`),
        user: { email: real.email, id: real.id, isAdmin: real.isAdmin },
      });
      const ping = setInterval(() => write(": ping\n\n"), PING_MS);
      const life = setTimeout(() => {
        cleanup();
        try {
          controller.close();
        } catch {
          // Já fechado pelo navegador.
        }
      }, MAX_LIFE_MS);
      cleanup = () => {
        if (closed) return;
        closed = true;
        clearInterval(ping);
        clearTimeout(life);
        presenceHub.leave(id);
      };
      request.signal.addEventListener("abort", () => cleanup());
      write("retry: 3000\n\n");
    },
  });

  return new Response(stream, {
    headers: {
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
      "Content-Encoding": "none",
      "Content-Type": "text/event-stream; charset=utf-8",
      "X-Accel-Buffering": "no",
    },
  });
}

/**
 * Posição do cursor (`c`, ou `null` quando saiu do site), o que a pessoa está vendo (`v`: centro da tela e item
 * selecionado) ou saída (`bye`). Sem banco: vale a chave que o canal deu. `410` quando a conexão não existe mais (o
 * editor espera o canal reconectar).
 */
export async function POST(request: Request) {
  if (!isSameOrigin(request.headers)) return forbiddenOrigin();
  let body: Record<string, unknown>;
  try {
    body = await request.json();
  } catch {
    return badRequest("Pedido inválido.");
  }
  const { id, token } = body;
  if (typeof id !== "string" || typeof token !== "string")
    return badRequest("Pedido inválido.");
  if (body.bye === true) {
    presenceHub.leave(id, token);
    return new Response(null, { status: 204 });
  }
  const ok =
    "v" in body
      ? presenceHub.look(
          id,
          token,
          body.v === null ? null : sanitizeView(body.v)
        )
      : presenceHub.move(
          id,
          token,
          body.c === null ? null : sanitizeCursor(body.c)
        );
  return new Response(null, { status: ok ? 204 : 410 });
}
