import type {
  PresenceConfig,
  PresenceCursor,
  PresenceEvent,
  PresenceView,
} from "@repo/site-builder/editor";

const URL_BASE = "/api/site-builder/presence";
/** Canal recusado (sem acesso, sessão expirou): tenta de novo depois deste tempo. */
const RETRY_MS = 60_000;

type Wire = PresenceEvent | { id: string; t: "hello"; token: string };

/**
 * Cursores ao vivo do editor (`template:<id>` ou `site:<uuid>`): canal SSE para receber, POST para mandar a posição.
 * Desligado pelo admin master, o canal fica aberto e só recebe `off`; ao ligar, os cursores aparecem sem recarregar.
 */
export function presenceConfig(room: string): PresenceConfig {
  return {
    connect(onEvent) {
      let source: EventSource | null = null;
      let conn: { id: string; token: string } | null = null;
      let retry: ReturnType<typeof setTimeout> | undefined;
      let closed = false;
      // Uma mensagem por vez no fio: chegando outra antes de a anterior voltar, só a mais nova de cada tipo vai.
      let busy = false;
      let queued: { c: PresenceCursor | null } | null = null;
      let queuedView: { v: PresenceView | null } | null = null;

      const post = (body: object) =>
        fetch(URL_BASE, {
          body: JSON.stringify(body),
          headers: { "Content-Type": "application/json" },
          keepalive: true,
          method: "POST",
        });

      const flush = () => {
        if (busy || !conn) return;
        const body = queued ?? queuedView;
        if (!body) return;
        if (body === queued) queued = null;
        else queuedView = null;
        busy = true;
        post({ ...body, ...conn })
          .catch(() => undefined)
          .finally(() => {
            busy = false;
            flush();
          });
      };

      const open = () => {
        if (closed) return;
        const es = new EventSource(
          `${URL_BASE}?room=${encodeURIComponent(room)}`
        );
        source = es;
        es.onmessage = e => {
          let event: Wire;
          try {
            event = JSON.parse(e.data) as Wire;
          } catch {
            return;
          }
          if (event.t === "hello") {
            conn = { id: event.id, token: event.token };
            return;
          }
          onEvent(event);
        };
        es.onerror = () => {
          // Caiu no meio: o navegador reconecta sozinho (com uma conexão nova). Recusado: espera e tenta de novo.
          conn = null;
          onEvent({ t: "off" });
          if (es.readyState === EventSource.CLOSED && !closed)
            retry = setTimeout(open, RETRY_MS);
        };
      };
      open();

      return {
        close() {
          closed = true;
          clearTimeout(retry);
          source?.close();
          if (conn) void post({ bye: true, ...conn }).catch(() => undefined);
          conn = null;
        },
        move(cursor) {
          if (!conn) return;
          queued = { c: cursor };
          flush();
        },
        view(view) {
          if (!conn) return;
          queuedView = { v: view };
          flush();
        },
      };
    },
  };
}
