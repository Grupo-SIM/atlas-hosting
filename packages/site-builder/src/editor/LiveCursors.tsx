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
  PresenceSelection,
  PresenceView,
} from "./types.js";

/** Intervalo mínimo entre duas posições enviadas (~14 por segundo). */
const SEND_MS = 70;
/** O mesmo para o que estou vendo (rolar a tela, trocar de item). */
const VIEW_MS = 150;
/** "Ir até" espera a página e o aparelho da pessoa abrirem no máximo isto. */
const FOCUS_WAIT_MS = 4000;
/** Dois cursores a menos que isto (px na tela) se encostaram: palma. */
export const CLAP_TOUCH_PX = 26;
/** Precisam se afastar mais que isto antes de bater de novo. */
const CLAP_APART_PX = 70;
const CLAP_COOLDOWN_MS = 2500;
/**
 * Seguindo: o cursor da pessoa pode andar até esta fração da tela a partir do centro (para cada lado) sem mexer a minha;
 * passou disso, a minha tela anda junto. Assim ela acompanha o cursor sem tremer a cada movimento pequeno.
 */
export const FOLLOW_ZONE = 0.15;

/** Quanto `d` passa da folga `zone` (para os dois lados); 0 dentro dela. */
export const beyond = (d: number, zone: number) =>
  d > zone ? d - zone : d < -zone ? d + zone : 0;

interface Live {
  /** Bloco do último ponto (para não procurar no DOM a cada quadro). */
  anchor: { el: Element; id: string } | null;
  color: string;
  cursor: PresenceCursor | null;
  el: HTMLDivElement | null;
  name: string;
  /** Moldura do item que a pessoa selecionou. */
  selEl: HTMLDivElement | null;
  /** Posição desenhada, em px do site (o movimento é suavizado entre uma posição e outra). */
  shown: { x: number; y: number } | null;
  view: PresenceView | null;
  /** Bloco do centro da tela dela (como `anchor`). */
  viewAnchor: { el: Element; id: string } | null;
}

/** Quem está no editor, para a lista de pessoas: onde está (página e aparelho do centro da tela) e o item selecionado. */
export interface PeerInfo {
  color: string;
  device?: PresenceDevice;
  id: string;
  /** Nome do item selecionado (ex.: "título · Olá"). */
  item?: string;
  name: string;
  path?: string;
}

const infoOf = (id: string, p: Live): PeerInfo => ({
  color: p.color,
  device: p.view?.c.d,
  id,
  item: p.view?.s?.n || undefined,
  name: p.name,
  path: p.view?.c.p,
});

const frameOf = (canvas: HTMLElement | null) =>
  canvas?.querySelector<HTMLElement>(":scope > .sbe-frame") ?? null;

const inside = (r: DOMRect, x: number, y: number) =>
  x >= r.left && x <= r.right && y >= r.top && y <= r.bottom;

/** Onde cai, na minha tela, o cursor de outra pessoa; `null` se não está na mesma página (ou o bloco sumiu). */
function locate(
  frame: HTMLElement,
  fr: DOMRect,
  zoom: number,
  live: Pick<Live, "anchor" | "cursor">,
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

/** O centro da área visível do canvas, para mandar (preso ao bloco, como o cursor). `null` sem o site na tela. */
function viewAt(
  canvas: HTMLElement,
  zoom: number,
  path: string,
  device: PresenceDevice
): PresenceCursor | null {
  const frame = frameOf(canvas);
  if (!frame) return null;
  const cr = canvas.getBoundingClientRect();
  const fr = frame.getBoundingClientRect();
  // Página mais curta ou mais estreita que a tela: o ponto do site mais perto do centro.
  const clamp = (v: number, a: number, b: number) =>
    Math.min(Math.max(v, a + 1), Math.max(a + 1, b - 1));
  const x = clamp(
    cr.left + cr.width / 2,
    Math.max(fr.left, cr.left),
    Math.min(fr.right, cr.right)
  );
  const y = clamp(
    cr.top + cr.height / 2,
    Math.max(fr.top, cr.top),
    Math.min(fr.bottom, cr.bottom)
  );
  return cursorAt(canvas, x, y, zoom, path, device);
}

/** O elemento `e` (caminho `nth-child`, vazio = o bloco) do bloco `b` no meu canvas. */
function itemIn(frame: HTMLElement, b: string, e: string): Element | null {
  let el: Element | null = frame.querySelector(
    `[data-block-id="${CSS.escape(b)}"]`
  );
  if (e) for (const n of e.split(".")) el = el?.children[Number(n) - 1] ?? null;
  return el;
}

/**
 * Cursores ao vivo (como no Figma): o de cada pessoa que edita junto, com a cor e o nome dela, só na mesma página, e
 * a moldura do item que ela selecionou. Quando dois cursores se encostam, aparece uma palma. Também manda o que eu
 * estou vendo e o item selecionado, e faz o "Ir até" (leva a minha tela até a pessoa uma vez) e o "Seguir" (a minha
 * tela acompanha a dela até eu mexer nela). Quem liga é o admin master; desligado, nada aparece nem é enviado.
 */
export function LiveCursors({
  canvasRef,
  device,
  focus,
  follow,
  onFollowEnd,
  onGo,
  onPeers,
  path,
  presence,
  selection,
  zoom,
}: {
  canvasRef: RefObject<HTMLDivElement | null>;
  device: PresenceDevice;
  /** "Ir até": leva a minha tela uma vez até onde a pessoa está (`n` muda a cada pedido). */
  focus?: { id: string; n: number } | null;
  /** Pessoa que estou seguindo: a minha tela acompanha a dela. */
  follow?: string | null;
  /** Parei de seguir: mexi na tela, apertei Esc ou a pessoa saiu. */
  onFollowEnd?: () => void;
  /** Abrir a página e o aparelho em que a pessoa está. */
  onGo?: (path: string, device: PresenceDevice) => void;
  /** Quem está no editor (muda quando alguém entra, sai, troca de página ou de item). */
  onPeers?: (peers: PeerInfo[]) => void;
  path: string;
  presence: PresenceConfig;
  /** O item que eu selecionei, para os outros verem onde estou mexendo. */
  selection?: PresenceSelection | null;
  zoom: number;
}) {
  const [on, setOn] = useState(false);
  const [list, setList] = useState<PresencePeer[]>([]);
  const peers = useRef(new Map<string, Live>());
  const link = useRef<ReturnType<PresenceConfig["connect"]> | null>(null);
  const clapsRef = useRef<HTMLDivElement>(null);
  const selsRef = useRef<HTMLDivElement>(null);
  const view = useRef({ device, path, selection, zoom });
  view.current = { device, path, selection, zoom };
  const calls = useRef({ onFollowEnd, onGo, onPeers });
  calls.current = { onFollowEnd, onGo, onPeers };
  const followRef = useRef(follow ?? null);
  followRef.current = follow ?? null;
  /** "Ir até" em andamento: até quando espera a página da pessoa abrir. */
  const focusing = useRef<{ id: string; until: number } | null>(null);
  /** Página e aparelho que já pedi para abrir (não pedir de novo a cada quadro). */
  const asked = useRef("");
  /** Meu ponteiro na tela (`null` fora da janela). */
  const pointer = useRef<{ x: number; y: number } | null>(null);
  const resend = useRef<() => void>(() => {});
  const resendView = useRef<() => void>(() => {});

  useEffect(() => {
    let told = "";
    const tell = () => {
      const info = [...peers.current].map(([id, p]) => infoOf(id, p));
      const key = JSON.stringify(info);
      if (key === told) return;
      told = key;
      calls.current.onPeers?.(info);
    };
    const sync = () => {
      setList(
        [...peers.current].map(([id, p]) => ({
          color: p.color,
          id,
          name: p.name,
        }))
      );
      tell();
      const f = followRef.current;
      if (f && !peers.current.has(f)) calls.current.onFollowEnd?.();
    };
    const live = (p: PresencePeer): Live => ({
      anchor: null,
      color: p.color,
      cursor: p.cursor ?? null,
      el: null,
      name: p.name,
      selEl: null,
      shown: null,
      view: p.view ?? null,
      viewAnchor: null,
    });
    const connection = presence.connect(event => {
      if (event.t === "on") {
        peers.current = new Map(event.peers.map(p => [p.id, live(p)]));
        setOn(true);
        sync();
        resend.current();
        resendView.current();
      } else if (event.t === "off") {
        peers.current = new Map();
        setOn(false);
        sync();
      } else if (event.t === "join") {
        peers.current.set(event.peer.id, live(event.peer));
        sync();
        resend.current();
        resendView.current();
      } else if (event.t === "leave") {
        peers.current.delete(event.id);
        sync();
      } else if (event.t === "view") {
        const p = peers.current.get(event.id);
        if (p) {
          p.view = event.v;
          tell();
        }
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

  // Mandar o que estou vendo (o centro da tela) e o item selecionado: ao rolar, ao mudar o tamanho da janela, ao
  // trocar de página, aparelho, zoom ou item.
  useEffect(() => {
    if (!on) return;
    const canvas = canvasRef.current;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let last = 0;
    let sent = "";
    const send = (force = false) => {
      timer = undefined;
      last = performance.now();
      const { device: d, path: p, selection: s, zoom: z } = view.current;
      // Com a aba escondida continua valendo o último lugar: a pessoa segue naquela página (dá para ir até lá).
      const c = canvas ? viewAt(canvas, z, p, d) : null;
      const v: PresenceView | null = c ? { c, s: s ?? null } : null;
      const key = JSON.stringify(v);
      if (key === sent && !force) return;
      sent = key;
      link.current?.view?.(v);
    };
    const schedule = () => {
      if (timer) return;
      timer = setTimeout(
        send,
        Math.max(0, VIEW_MS - (performance.now() - last))
      );
    };
    resendView.current = () => {
      clearTimeout(timer);
      send(true);
    };
    window.addEventListener("resize", schedule);
    canvas?.addEventListener("scroll", schedule, { passive: true });
    schedule();
    return () => {
      clearTimeout(timer);
      resendView.current = () => {};
      window.removeEventListener("resize", schedule);
      canvas?.removeEventListener("scroll", schedule);
      link.current?.view?.(null);
    };
  }, [on, canvasRef]);

  // Trocou de página, de aparelho, de zoom ou de item: o mesmo ponteiro (e o centro da tela) cai em outro lugar.
  const selKey = selection
    ? `${selection.b}:${selection.e}:${selection.n}`
    : "";
  useEffect(() => {
    resend.current();
    resendView.current();
  }, [path, device, zoom, selKey]);

  // "Ir até": a cada pedido, leva a minha tela até a pessoa (abrindo a página e o aparelho dela, se preciso).
  useEffect(() => {
    if (!focus) return;
    asked.current = "";
    focusing.current = {
      id: focus.id,
      until: performance.now() + FOCUS_WAIT_MS,
    };
  }, [focus]);

  // Seguindo: rolar a tela, clicar ou Esc para de seguir, como no Figma. O zoom (Ctrl + roda, pinça) não para: dá para
  // chegar perto do cursor da pessoa e continuar acompanhando.
  useEffect(() => {
    if (!follow) return;
    asked.current = "";
    const canvas = canvasRef.current;
    const stop = () => calls.current.onFollowEnd?.();
    const wheel = (e: WheelEvent) => {
      if (!e.ctrlKey) stop();
    };
    const touch = (e: TouchEvent) => {
      if (e.touches.length < 2) stop();
    };
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape") stop();
    };
    canvas?.addEventListener("wheel", wheel, { passive: true });
    canvas?.addEventListener("pointerdown", stop);
    canvas?.addEventListener("touchstart", touch, { passive: true });
    window.addEventListener("keydown", key);
    return () => {
      canvas?.removeEventListener("wheel", wheel);
      canvas?.removeEventListener("pointerdown", stop);
      canvas?.removeEventListener("touchstart", touch);
      window.removeEventListener("keydown", key);
    };
  }, [follow, canvasRef]);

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
      const now = performance.now();
      // Leva o centro da tela da pessoa (ou o cursor dela) para o centro da minha. Outra página ou aparelho: abre o
      // dela primeiro (uma vez) e espera o canvas redesenhar. `jump`: de uma vez (Ir até); senão, acompanhando.
      // `zone`: folga em volta do centro (fração da tela) em que o ponto pode andar sem mexer a minha tela.
      const aim = (
        to: PresenceCursor,
        anchor: Pick<Live, "anchor" | "cursor">,
        jump: boolean,
        zone = 0
      ): boolean => {
        if (to.p !== p || to.d !== d) {
          const want = `${to.p}|${to.d}`;
          if (asked.current !== want) {
            asked.current = want;
            calls.current.onGo?.(to.p, to.d);
          }
          return false;
        }
        const at = locate(frame, fr, z, anchor, p, d);
        if (!at) return false;
        const dx = beyond(at.x - (cr.left + cr.width / 2), cr.width * zone);
        const dy = beyond(at.y - (cr.top + cr.height / 2), cr.height * zone);
        if (jump)
          canvas.scrollTo({
            behavior: "smooth",
            left: canvas.scrollLeft + dx,
            top: canvas.scrollTop + dy,
          });
        else if (Math.abs(dx) > 1 || Math.abs(dy) > 1) {
          canvas.scrollLeft += dx * 0.25;
          canvas.scrollTop += dy * 0.25;
        }
        return true;
      };
      const followed = followRef.current
        ? peers.current.get(followRef.current)
        : undefined;
      // Seguindo: o cursor da pessoa, enquanto ele está no site (na página e no aparelho que ela vê) — a minha tela anda
      // com ele, também com zoom. Cursor fora do site (nos painéis): o centro da tela dela. No meio de um zoom meu, espera
      // (o zoom já está mexendo na rolagem).
      const cur = followed?.cursor;
      const seen = followed?.view?.c;
      if (
        followed &&
        cur &&
        (!seen || (cur.p === seen.p && cur.d === seen.d))
      ) {
        if (!canvas.closest(".sbe-zooming"))
          aim(cur, followed, false, FOLLOW_ZONE);
      } else if (followed?.view) {
        const target = { anchor: followed.viewAnchor, cursor: followed.view.c };
        aim(followed.view.c, target, false);
        followed.viewAnchor = target.anchor;
      }
      const going = focusing.current;
      if (going) {
        const live = peers.current.get(going.id);
        // O cursor, se está na página que ela vê; senão o centro da tela dela.
        const to =
          live?.cursor && live.view && live.cursor.p === live.view.c.p
            ? { anchor: live.anchor, cursor: live.cursor }
            : live?.view
              ? { anchor: live.viewAnchor, cursor: live.view.c }
              : null;
        if (!to?.cursor || now > going.until) focusing.current = null;
        else if (aim(to.cursor, to, true)) focusing.current = null;
      }
      // Moldura do item que cada um selecionou, na mesma página e no mesmo aparelho (cortada na área do canvas).
      const sels = selsRef.current;
      if (sels) {
        sels.style.left = `${cr.left}px`;
        sels.style.top = `${cr.top}px`;
        sels.style.width = `${cr.width}px`;
        sels.style.height = `${cr.height}px`;
        // Seguindo: a borda da tela na cor da pessoa (como no Figma).
        sels.style.boxShadow = followed
          ? `inset 0 0 0 3px ${followed.color}`
          : "";
      }
      for (const live of peers.current.values()) {
        const box = live.selEl;
        if (!box) continue;
        const v = live.view;
        const item =
          v?.s && v.c.p === p && v.c.d === d
            ? itemIn(frame, v.s.b, v.s.e)
            : null;
        const r = item?.getBoundingClientRect();
        if (!(r && r.width > 0 && r.height > 0)) {
          box.style.display = "none";
          continue;
        }
        box.style.display = "block";
        box.style.transform = `translate(${r.left - cr.left}px,${r.top - cr.top}px)`;
        box.style.width = `${r.width}px`;
        box.style.height = `${r.height}px`;
      }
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
        <div aria-hidden="true" className="sbe-peer-sels" ref={selsRef}>
          {list.map(p => (
            <div
              className="sbe-peer-sel"
              key={p.id}
              ref={el => {
                const live = peers.current.get(p.id);
                if (live) live.selEl = el;
              }}
              style={{ "--c": p.color } as CSSProperties}
            />
          ))}
        </div>
      ) : null}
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
