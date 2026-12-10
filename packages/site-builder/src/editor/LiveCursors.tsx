import {
  type CSSProperties,
  type RefObject,
  useEffect,
  useRef,
  useState,
} from "react";
import type {
  PresenceConfig,
  PresenceCursor,
  PresenceDevice,
  PresencePeer,
} from "./types.js";

/** Intervalo mínimo entre duas posições enviadas (~14 por segundo). */
const SEND_MS = 70;
/** Dois cursores a menos que isto (px na tela) se encostaram: palma. */
export const CLAP_TOUCH_PX = 26;
/** Precisam se afastar mais que isto antes de bater de novo. */
const CLAP_APART_PX = 70;
const CLAP_COOLDOWN_MS = 2500;

interface Live {
  /** Bloco do último ponto (para não procurar no DOM a cada quadro). */
  anchor: { el: Element; id: string } | null;
  color: string;
  cursor: PresenceCursor | null;
  el: HTMLDivElement | null;
  name: string;
  /** Posição desenhada, em px do site (o movimento é suavizado entre uma posição e outra). */
  shown: { x: number; y: number } | null;
}

const frameOf = (canvas: HTMLElement | null) =>
  canvas?.querySelector<HTMLElement>(":scope > .sbe-frame") ?? null;

const inside = (r: DOMRect, x: number, y: number) =>
  x >= r.left && x <= r.right && y >= r.top && y <= r.bottom;

/** Onde cai, na minha tela, o cursor de outra pessoa; `null` se não está na mesma página (ou o bloco sumiu). */
function locate(
  frame: HTMLElement,
  fr: DOMRect,
  zoom: number,
  live: Live,
  path: string,
  device: PresenceDevice
): { x: number; y: number } | null {
  const c = live.cursor;
  if (!c || c.p !== path) return null;
  if (c.b) {
    let el = live.anchor?.id === c.b ? live.anchor.el : null;
    if (!el?.isConnected) {
      el = frame.querySelector(`[data-block-id="${CSS.escape(c.b)}"]`);
      live.anchor = el ? { el, id: c.b } : null;
    }
    if (el) {
      const r = el.getBoundingClientRect();
      if (r.width > 0 && r.height > 0)
        return {
          x: r.left + (c.fx ?? 0) * r.width,
          y: r.top + (c.fy ?? 0) * r.height,
        };
    }
  }
  // Fora de bloco, só vale a coordenada crua no mesmo aparelho (larguras diferentes mudam tudo de lugar).
  if (c.d !== device) return null;
  return { x: fr.left + c.x * zoom, y: fr.top + c.y * zoom };
}

/** Onde está o meu cursor, para mandar: preso ao bloco embaixo dele. `null` fora do site. */
export function cursorAt(
  canvas: HTMLElement,
  x: number,
  y: number,
  zoom: number,
  path: string,
  device: PresenceDevice
): PresenceCursor | null {
  const frame = frameOf(canvas);
  if (!frame) return null;
  const fr = frame.getBoundingClientRect();
  if (!(inside(canvas.getBoundingClientRect(), x, y) && inside(fr, x, y)))
    return null;
  const c: PresenceCursor = {
    d: device,
    p: path,
    x: (x - fr.left) / zoom,
    y: (y - fr.top) / zoom,
  };
  // O que está embaixo do cursor no site (a barra de opções e as molduras do editor ficam por cima).
  const hit = document.elementsFromPoint(x, y).find(el => frame.contains(el));
  const block = hit?.closest<HTMLElement>("[data-block-id]");
  if (block && frame.contains(block) && block.dataset.blockId) {
    const r = block.getBoundingClientRect();
    if (r.width > 0 && r.height > 0) {
      c.b = block.dataset.blockId;
      c.fx = (x - r.left) / r.width;
      c.fy = (y - r.top) / r.height;
    }
  }
  return c;
}

/**
 * Cursores ao vivo (como no Figma): o de cada pessoa que edita junto, com a cor e o nome dela, só na mesma página.
 * Quando dois cursores se encostam, aparece uma palma. Quem liga é o admin master; desligado, nada aparece nem é
 * enviado.
 */
export function LiveCursors({
  canvasRef,
  device,
  path,
  presence,
  zoom,
}: {
  canvasRef: RefObject<HTMLDivElement | null>;
  device: PresenceDevice;
  path: string;
  presence: PresenceConfig;
  zoom: number;
}) {
  const [on, setOn] = useState(false);
  const [list, setList] = useState<PresencePeer[]>([]);
  const peers = useRef(new Map<string, Live>());
  const link = useRef<ReturnType<PresenceConfig["connect"]> | null>(null);
  const clapsRef = useRef<HTMLDivElement>(null);
  const view = useRef({ device, path, zoom });
  view.current = { device, path, zoom };
  /** Meu ponteiro na tela (`null` fora da janela). */
  const pointer = useRef<{ x: number; y: number } | null>(null);
  const resend = useRef<() => void>(() => {});

  useEffect(() => {
    const sync = () =>
      setList(
        [...peers.current].map(([id, p]) => ({
          color: p.color,
          id,
          name: p.name,
        }))
      );
    const live = (p: PresencePeer): Live => ({
      anchor: null,
      color: p.color,
      cursor: p.cursor ?? null,
      el: null,
      name: p.name,
      shown: null,
    });
    const connection = presence.connect(event => {
      if (event.t === "on") {
        peers.current = new Map(event.peers.map(p => [p.id, live(p)]));
        setOn(true);
        sync();
        resend.current();
      } else if (event.t === "off") {
        peers.current = new Map();
        setOn(false);
        sync();
      } else if (event.t === "join") {
        peers.current.set(event.peer.id, live(event.peer));
        sync();
        resend.current();
      } else if (event.t === "leave") {
        peers.current.delete(event.id);
        sync();
      } else {
        const p = peers.current.get(event.id);
        if (p) p.cursor = event.c;
      }
    });
    link.current = connection;
    return () => {
      connection.close();
      link.current = null;
    };
  }, [presence]);

  // Mandar o meu cursor (ligado): ao mexer o mouse, ao rolar o canvas, ao trocar de página ou de aparelho.
  useEffect(() => {
    if (!on) return;
    const canvas = canvasRef.current;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let last = 0;
    let sent = "";
    const send = (force = false) => {
      timer = undefined;
      last = performance.now();
      const at = pointer.current;
      const { device: d, path: p, zoom: z } = view.current;
      const c =
        at && canvas && !document.hidden
          ? cursorAt(canvas, at.x, at.y, z, p, d)
          : null;
      const key = JSON.stringify(c);
      if (key === sent && !force) return;
      sent = key;
      link.current?.move(c);
    };
    const schedule = () => {
      if (timer) return;
      timer = setTimeout(
        send,
        Math.max(0, SEND_MS - (performance.now() - last))
      );
    };
    resend.current = () => {
      clearTimeout(timer);
      send(true);
    };
    const move = (e: PointerEvent) => {
      if (e.pointerType === "touch") return;
      pointer.current = { x: e.clientX, y: e.clientY };
      schedule();
    };
    const out = (e: MouseEvent) => {
      if (e.relatedTarget) return;
      pointer.current = null;
      schedule();
    };
    window.addEventListener("pointermove", move, { passive: true });
    document.addEventListener("mouseout", out);
    document.addEventListener("visibilitychange", schedule);
    canvas?.addEventListener("scroll", schedule, { passive: true });
    schedule();
    return () => {
      clearTimeout(timer);
      resend.current = () => {};
      window.removeEventListener("pointermove", move);
      document.removeEventListener("mouseout", out);
      document.removeEventListener("visibilitychange", schedule);
      canvas?.removeEventListener("scroll", schedule);
      link.current?.move(null);
    };
  }, [on, canvasRef]);

  // Trocou de página, de aparelho ou de zoom: o mesmo ponteiro cai em outro lugar do site.
  useEffect(() => {
    resend.current();
  }, [path, device, zoom]);

  // Desenha a cada quadro (acompanha rolagem, zoom e o site mudando) e vê quem se encostou.
  useEffect(() => {
    if (!(on && list.length)) return;
    const touching = new Map<string, { at: number; touch: boolean }>();
    const clap = (x: number, y: number) => {
      const layer = clapsRef.current;
      if (!layer) return;
      const el = document.createElement("div");
      el.className = "sbe-clap";
      el.textContent = "👏";
      el.style.left = `${x}px`;
      el.style.top = `${y}px`;
      layer.append(el);
      setTimeout(() => el.remove(), 1000);
    };
    let raf = 0;
    const tick = () => {
      raf = requestAnimationFrame(tick);
      const canvas = canvasRef.current;
      const frame = frameOf(canvas);
      if (!(canvas && frame)) return;
      const cr = canvas.getBoundingClientRect();
      const fr = frame.getBoundingClientRect();
      const { device: d, path: p, zoom: z } = view.current;
      const points: { id: string; x: number; y: number }[] = [];
      for (const [id, live] of peers.current) {
        const el = live.el;
        if (!el) continue;
        const target = locate(frame, fr, z, live, p, d);
        if (!target) {
          live.shown = null;
          el.style.opacity = "0";
          continue;
        }
        const local = {
          x: (target.x - fr.left) / z,
          y: (target.y - fr.top) / z,
        };
        const s = live.shown;
        if (!s || Math.hypot(local.x - s.x, local.y - s.y) > 1200)
          live.shown = local;
        else {
          s.x += (local.x - s.x) * 0.35;
          s.y += (local.y - s.y) * 0.35;
        }
        const x = fr.left + (live.shown?.x ?? local.x) * z;
        const y = fr.top + (live.shown?.y ?? local.y) * z;
        const seen = inside(cr, x, y);
        el.style.opacity = seen ? "1" : "0";
        el.style.transform = `translate(${x}px,${y}px)`;
        if (seen) points.push({ id, x, y });
      }
      const me = pointer.current;
      if (me && inside(cr, me.x, me.y) && inside(fr, me.x, me.y))
        points.push({ id: "", ...me });
      const now = performance.now();
      for (let i = 0; i < points.length; i++)
        for (let j = i + 1; j < points.length; j++) {
          const a = points[i];
          const b = points[j];
          if (!(a && b)) continue;
          const key = a.id < b.id ? `${a.id}|${b.id}` : `${b.id}|${a.id}`;
          const dist = Math.hypot(a.x - b.x, a.y - b.y);
          const st = touching.get(key);
          if (dist < CLAP_TOUCH_PX) {
            if (!st || (!st.touch && now - st.at > CLAP_COOLDOWN_MS)) {
              clap((a.x + b.x) / 2, (a.y + b.y) / 2);
              touching.set(key, { at: now, touch: true });
            } else st.touch = true;
          } else if (st && dist > CLAP_APART_PX) st.touch = false;
        }
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [on, list, canvasRef]);

  return (
    <>
      {on && list.length ? (
        <div aria-hidden="true" className="sbe-cursors">
          {list.map(p => (
            <div
              className="sbe-cursor"
              key={p.id}
              ref={el => {
                const live = peers.current.get(p.id);
                if (live) live.el = el;
              }}
              style={{ "--c": p.color } as CSSProperties}
            >
              <svg
                aria-hidden="true"
                height="20"
                viewBox="0 0 20 20"
                width="20"
              >
                <path d="M3 2v14.5l4-3.8 2.7 6 2.6-1.2-2.7-5.9H15z" />
              </svg>
              <span>{p.name}</span>
            </div>
          ))}
        </div>
      ) : null}
      <div aria-hidden="true" className="sbe-claps" ref={clapsRef} />
    </>
  );
}
