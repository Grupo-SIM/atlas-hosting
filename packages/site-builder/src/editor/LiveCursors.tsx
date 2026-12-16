import {
  type CSSProperties,
  type RefObject,
  useEffect,
  useRef,
  useState,
} from "react";
import type {
  PresenceActivity,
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
/** Texto maior que isto não vai inteiro (os outros veem só "está escrevendo…", sem o texto ao vivo). */
export const TYPING_TEXT_MAX = 4000;
/** A pessoa parou de escrever: o texto dela fica na minha tela até a versão salva chegar, no máximo isto. */
const LIVE_TEXT_HOLD_MS = 15_000;
/** Quanto tempo o bloco que outra pessoa acabou de mudar fica destacado na minha tela. */
const FLASH_MS = 2600;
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

/**
 * Texto que outra pessoa está escrevendo, no lugar, no meu canvas (como no Google Docs). Não passa pelo React e não
 * põe nada na página: só troca o valor dos nós de texto que já estão lá (o React continua dono deles, e os caminhos
 * `nth-child` do editor não mudam). O cursor dela é desenhado por cima, na camada das molduras. Na limpeza, cada nó
 * que o React não atualizou volta ao valor original.
 */
interface LiveText {
  /** O React mexeu no elemento (chegou a versão salva, ou foi redesenhado): sai na hora. */
  dirty: boolean;
  el: Element;
  /** Nó de texto criado aqui (campo vazio): sai na limpeza. */
  extra: Text | null;
  /** Onde fica o texto dela (o primeiro nó de texto do campo). */
  head: Text;
  key: string;
  /** Vê o que o React muda no elemento (o que eu mesmo escrevo é descartado com `takeRecords`). */
  mo: MutationObserver;
  nodes: { n: Text; orig: string; set: string }[];
  /** Posição do cursor dela dentro de `head`. */
  o: number;
  /** Nós de texto que o React atualizou: ficam como ele deixou. */
  react: Set<Node>;
  /** Parou de escrever: espera a versão salva chegar até este instante. */
  until: number | null;
}

function textNodesOf(el: Element): Text[] {
  const out: Text[] = [];
  const w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
  for (let n = w.nextNode(); n; n = w.nextNode()) out.push(n as Text);
  return out;
}

/** O React mexeu no texto depois que escrevi nele (chegou a versão salva, ou o bloco foi redesenhado). */
const touched = (lt: LiveText) => lt.dirty || !lt.el.isConnected;

function clearLiveText(lt: LiveText) {
  for (const r of lt.mo.takeRecords()) lt.react.add(r.target);
  lt.mo.disconnect();
  // Só volta ao original o que o React não atualizou (o que ele atualizou já está certo).
  for (const x of lt.nodes)
    if (!lt.react.has(x.n) && x.n.isConnected && x.n.nodeValue === x.set)
      x.n.nodeValue = x.orig;
  lt.extra?.remove();
}

/** Escreve no elemento `el` o texto da outra pessoa; o cursor dela fica na posição `at`. */
function writeLiveText(
  prev: LiveText | null,
  el: Element,
  text: string,
  at: number
): LiveText | null {
  const key = `${at}|${text}`;
  let lt = prev && prev.el === el && !touched(prev) ? prev : null;
  if (prev && !lt) clearLiveText(prev);
  if (!lt) {
    const nodes = textNodesOf(el).map(n => {
      const v = n.nodeValue ?? "";
      return { n, orig: v, set: v };
    });
    let extra: Text | null = null;
    // Campo vazio: um nó de texto solto no fim (texto não entra em `children`, os caminhos não mudam).
    if (!nodes.length) {
      extra = document.createTextNode("");
      el.append(extra);
    }
    const head = nodes[0]?.n ?? extra;
    if (!head) return null;
    const made: LiveText = {
      dirty: false,
      el,
      extra,
      head,
      key: "",
      mo: new MutationObserver(records => {
        made.dirty = true;
        for (const r of records) made.react.add(r.target);
      }),
      nodes,
      o: 0,
      react: new Set(),
      until: null,
    };
    made.mo.observe(el, {
      characterData: true,
      childList: true,
      subtree: true,
    });
    lt = made;
  }
  lt.until = null;
  if (lt.key === key) return lt;
  lt.head.nodeValue = text;
  for (const x of lt.nodes) {
    if (x.n !== lt.head) x.n.nodeValue = "";
    x.set = x.n.nodeValue ?? "";
  }
  lt.o = Math.max(0, Math.min(at, text.length));
  lt.key = key;
  // O que acabei de escrever não conta como mudança do React.
  lt.mo.takeRecords();
  return lt;
}

/** Onde desenhar o cursor dela: o ponto `o` do texto (ou o começo do campo, se não tiver tamanho). */
function caretRect(lt: LiveText): DOMRect | null {
  const range = document.createRange();
  try {
    range.setStart(lt.head, Math.min(lt.o, lt.head.length));
  } catch {
    return null;
  }
  range.collapse(true);
  const r = range.getClientRects()[0] ?? range.getBoundingClientRect();
  if (r && r.height > 0) return r;
  // Bem no começo de uma linha o retângulo vazio pode vir zerado: usa a letra seguinte (ou a anterior).
  const len = lt.head.length;
  if (len) {
    const i = Math.min(lt.o, len - 1);
    range.setStart(lt.head, i);
    range.setEnd(lt.head, i + 1);
    const g = range.getClientRects()[0];
    if (g) return new DOMRect(lt.o > i ? g.right : g.left, g.top, 0, g.height);
  }
  const b = lt.el.getBoundingClientRect();
  return b.height > 0
    ? new DOMRect(b.left, b.top, 0, Math.min(b.height, 24))
    : null;
}

interface Live {
  /** Moldura e balão do que a pessoa está fazendo agora (escrevendo, trocando imagem). */
  actEl: HTMLDivElement | null;
  /** O cursor de texto dela, desenhado por cima do texto que ela está escrevendo. */
  caretEl: HTMLDivElement | null;
  /** O que o balão mostra agora (para não redesenhar o texto a cada quadro). */
  actKey: string;
  /** Bloco do último ponto (para não procurar no DOM a cada quadro). */
  anchor: { el: Element; id: string } | null;
  color: string;
  /** O texto que ela está escrevendo, no lugar (ver `LiveText`). */
  liveText: LiveText | null;
  /** Cliquei no texto que ela está escrevendo: não escrevo nele por um instante (o meu clique pode virar edição). */
  holdEl: { el: Element; until: number } | null;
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

/** O caminho `nth-child` de `el` dentro de `block` (vazio = o bloco), o inverso de `itemIn`; `null` se não está nele. */
export function pathOf(block: Element, el: Element): string | null {
  const steps: number[] = [];
  let at: Element | null = el;
  while (at && at !== block) {
    const parent: Element | null = at.parentElement;
    if (!parent) return null;
    steps.unshift([...parent.children].indexOf(at) + 1);
    at = parent;
  }
  return at === block && steps.length <= 40 ? steps.join(".") : null;
}

/** O que mostrar no balão de quem está fazendo algo: o que faz e, escrevendo, o fim do texto até aqui. */
export function activityLabel(a: PresenceActivity): {
  state: string;
  text: string;
} {
  if (a.k === "image") return { state: "está trocando a imagem", text: "" };
  const t = (a.t ?? "").replace(/\s+/g, " ").trim();
  return {
    state: a.del ? "está apagando…" : "está escrevendo…",
    text: t.length > 140 ? `…${t.slice(-140)}` : t,
  };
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
  activity,
  canvasRef,
  changed,
  device,
  focus,
  follow,
  onFollowEnd,
  onGo,
  onPeerSaved,
  onPeers,
  path,
  presence,
  savedRev,
  selection,
  zoom,
}: {
  /** O que estou fazendo além de escrever (que o próprio componente percebe): trocando uma imagem. */
  activity?: PresenceActivity | null;
  canvasRef: RefObject<HTMLDivElement | null>;
  /**
   * Chegou o que outra pessoa salvou (`n` muda a cada vez): os blocos de `paths` (ids do caminho de cada mudança, de
   * fora para dentro) piscam na cor de quem salvou a versão `rev`.
   */
  changed?: { n: number; paths: string[][]; rev: string } | null;
  device: PresenceDevice;
  /** "Ir até": leva a minha tela uma vez até onde a pessoa está (`n` muda a cada pedido). */
  focus?: { id: string; n: number } | null;
  /** Pessoa que estou seguindo: a minha tela acompanha a dela. */
  follow?: string | null;
  /** Parei de seguir: mexi na tela, apertei Esc ou a pessoa saiu. */
  onFollowEnd?: () => void;
  /** Abrir a página e o aparelho em que a pessoa está. */
  onGo?: (path: string, device: PresenceDevice) => void;
  /** Outra pessoa salvou a versão `rev`: buscar já, sem esperar a próxima busca. */
  onPeerSaved?: (rev: string) => void;
  /** Quem está no editor (muda quando alguém entra, sai, troca de página ou de item). */
  onPeers?: (peers: PeerInfo[]) => void;
  path: string;
  presence: PresenceConfig;
  /** A última versão que eu salvei, para os outros buscarem na hora. */
  savedRev?: string;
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
  /** Camada dos destaques (fora do que o React desenha: os destaques entram e saem por conta própria). */
  const flashRef = useRef<HTMLDivElement>(null);
  const view = useRef({ activity, device, path, savedRev, selection, zoom });
  view.current = { activity, device, path, savedRev, selection, zoom };
  const calls = useRef({ onFollowEnd, onGo, onPeerSaved, onPeers });
  calls.current = { onFollowEnd, onGo, onPeerSaved, onPeers };
  /** O texto que estou escrevendo agora no canvas (o componente percebe sozinho, pelo `input` do texto editável). */
  const typing = useRef<PresenceActivity | null>(null);
  /** Destaques dos blocos que outra pessoa acabou de mudar (posicionados a cada quadro, somem sozinhos). */
  const flashes = useRef<
    { boxes: { box: HTMLDivElement; el: Element }[]; until: number }[]
  >([]);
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
      actEl: null,
      actKey: "",
      anchor: null,
      caretEl: null,
      color: p.color,
      cursor: p.cursor ?? null,
      el: null,
      holdEl: null,
      liveText: null,
      name: p.name,
      selEl: null,
      shown: null,
      view: p.view ?? null,
      viewAnchor: null,
    });
    const connection = presence.connect(event => {
      if (event.t === "on") {
        for (const p of peers.current.values())
          if (p.liveText) clearLiveText(p.liveText);
        peers.current = new Map(event.peers.map(p => [p.id, live(p)]));
        setOn(true);
        sync();
        resend.current();
        resendView.current();
      } else if (event.t === "off") {
        for (const p of peers.current.values())
          if (p.liveText) clearLiveText(p.liveText);
        peers.current = new Map();
        setOn(false);
        sync();
      } else if (event.t === "join") {
        peers.current.set(event.peer.id, live(event.peer));
        sync();
        resend.current();
        resendView.current();
      } else if (event.t === "leave") {
        const gone = peers.current.get(event.id);
        if (gone?.liveText) clearLiveText(gone.liveText);
        peers.current.delete(event.id);
        sync();
      } else if (event.t === "view") {
        const p = peers.current.get(event.id);
        if (p) {
          // Salvou uma versão nova: quem edita junto busca já (a mudança aparece em menos de 1 s).
          const r = event.v?.r;
          if (r && r !== p.view?.r) calls.current.onPeerSaved?.(r);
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
      for (const p of peers.current.values())
        if (p.liveText) {
          clearLiveText(p.liveText);
          p.liveText = null;
        }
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
      const {
        activity: act,
        device: d,
        path: p,
        savedRev: r,
        selection: s,
        zoom: z,
      } = view.current;
      // Com a aba escondida continua valendo o último lugar: a pessoa segue naquela página (dá para ir até lá).
      const c = canvas ? viewAt(canvas, z, p, d) : null;
      const a = typing.current ?? act ?? null;
      const v: PresenceView | null = c
        ? { a, c, s: s ?? null, ...(r ? { r } : {}) }
        : null;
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

  // Escrevendo no canvas: manda o texto a cada letra (espaçado como o resto), e para quando o texto perde o foco.
  useEffect(() => {
    if (!on) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    let lastLen = 0;
    /** O texto editável em que estou escrevendo (para acompanhar o cursor quando ele anda sem digitar). */
    let current: HTMLElement | null = null;
    const read = (el: HTMLElement): PresenceActivity | null => {
      const frame = frameOf(canvas);
      const block = el.closest<HTMLElement>("[data-block-id]");
      if (!(frame && block && frame.contains(block) && block.dataset.blockId))
        return null;
      const e = pathOf(block, el);
      if (e === null) return null;
      // O texto cru (o mesmo que os outros têm nos nós de texto) e onde está o meu cursor nele.
      const t = el.textContent ?? "";
      const del = t.length < lastLen;
      lastLen = t.length;
      let o = t.length;
      const sel = getSelection();
      if (sel?.focusNode && el.contains(sel.focusNode)) {
        const r = document.createRange();
        r.selectNodeContents(el);
        r.setEnd(sel.focusNode, sel.focusOffset);
        o = r.toString().length;
      }
      return {
        b: block.dataset.blockId,
        e,
        k: "typing",
        ...(t.length <= TYPING_TEXT_MAX ? { o, t } : {}),
        ...(del ? { del: true } : {}),
      };
    };
    const host = (t: EventTarget | null) =>
      t instanceof HTMLElement && t.isContentEditable
        ? (t.closest<HTMLElement>("[contenteditable]") ?? t)
        : null;
    const onFocus = (e: FocusEvent) => {
      const el = host(e.target);
      if (!el) return;
      lastLen = (el.textContent ?? "").length;
      current = el;
      typing.current = read(el);
      resendView.current();
    };
    const onInput = (e: Event) => {
      const el = host(e.target);
      if (!el) return;
      current = el;
      typing.current = read(el);
      resendView.current();
    };
    // O cursor andou (setas, clique no meio do texto) sem digitar: os outros veem o cursor no lugar novo.
    const onSelection = () => {
      if (!(current && typing.current && current.isConnected)) return;
      const next = read(current);
      if (next?.o === typing.current.o) return;
      typing.current = next;
      resendView.current();
    };
    // O editor desliga o texto editável no próprio blur (antes de este evento chegar aqui): confere logo depois se o
    // foco ainda está num texto do canvas; se não, parei de escrever.
    let check: ReturnType<typeof setTimeout> | undefined;
    const onBlur = () => {
      if (!typing.current) return;
      clearTimeout(check);
      check = setTimeout(() => {
        const a = document.activeElement;
        if (
          a instanceof HTMLElement &&
          a.isContentEditable &&
          canvas.contains(a)
        )
          return;
        typing.current = null;
        current = null;
        resendView.current();
      }, 0);
    };
    // Clicar no texto que outra pessoa está escrevendo: tira o texto dela dali antes (o meu clique pode começar uma
    // edição, e o texto não salvo dela e o cursor não podem entrar no que eu salvo).
    const onPress = (e: PointerEvent) => {
      const target = e.target as Node;
      for (const p of peers.current.values()) {
        const lt = p.liveText;
        if (!lt?.el.contains(target)) continue;
        clearLiveText(lt);
        p.liveText = null;
        p.holdEl = { el: lt.el, until: performance.now() + 1500 };
      }
    };
    canvas.addEventListener("focusin", onFocus);
    canvas.addEventListener("input", onInput, true);
    canvas.addEventListener("focusout", onBlur);
    canvas.addEventListener("pointerdown", onPress, true);
    document.addEventListener("selectionchange", onSelection);
    return () => {
      canvas.removeEventListener("focusin", onFocus);
      canvas.removeEventListener("input", onInput, true);
      canvas.removeEventListener("focusout", onBlur);
      canvas.removeEventListener("pointerdown", onPress, true);
      document.removeEventListener("selectionchange", onSelection);
      clearTimeout(check);
      typing.current = null;
    };
  }, [on, canvasRef]);

  // Trocou de página, de aparelho, de zoom ou de item: o mesmo ponteiro (e o centro da tela) cai em outro lugar.
  // Trocar imagem e salvar uma versão nova também vão na hora.
  const selKey = selection
    ? `${selection.b}:${selection.e}:${selection.n}`
    : "";
  const actKey = activity ? `${activity.k}:${activity.b}:${activity.e}` : "";
  useEffect(() => {
    resend.current();
    resendView.current();
  }, [path, device, zoom, selKey, actKey, savedRev]);

  // Chegou o que outra pessoa salvou: pisca o bloco de cada mudança (o mais de dentro que está na tela), na cor dela.
  useEffect(() => {
    if (!changed) return;
    const frame = frameOf(canvasRef.current);
    const layer = flashRef.current;
    if (!(frame && layer)) return;
    const by = [...peers.current.values()].find(p => p.view?.r === changed.rev);
    const els = new Set<Element>();
    for (const ids of changed.paths)
      for (let i = ids.length - 1; i >= 0; i--) {
        const el = frame.querySelector(
          `[data-block-id="${CSS.escape(ids[i] ?? "")}"]`
        );
        if (el) {
          els.add(el);
          break;
        }
      }
    if (!els.size) return;
    const boxes = [...els].slice(0, 12).map((el, i) => {
      const box = document.createElement("div");
      box.className = "sbe-peer-flash";
      box.style.setProperty("--c", by?.color ?? "#6b7280");
      if (i === 0) {
        const tag = document.createElement("span");
        tag.textContent = `${by?.name ?? "Outra pessoa"} alterou`;
        box.append(tag);
      }
      layer.append(box);
      return { box, el };
    });
    flashes.current.push({ boxes, until: performance.now() + FLASH_MS });
  }, [changed?.n]);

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
      // O que cada um está fazendo agora: moldura no item e o balão com o nome, o que faz e o texto até aqui.
      for (const live of peers.current.values()) {
        const v = live.view;
        const a = v?.a && v.c.p === p && v.c.d === d ? v.a : null;
        const item = a ? itemIn(frame, a.b, a.e) : null;
        // O texto dela, no lugar, com o cursor dela — menos onde eu estou escrevendo ou acabei de clicar.
        const mineNow =
          item &&
          ((item instanceof HTMLElement && item.isContentEditable) ||
            item.contains(document.activeElement) ||
            (live.holdEl?.el === item && now < live.holdEl.until));
        // Um campo, uma pessoa: se outra já está escrevendo ali, fica só a moldura.
        const taken =
          item &&
          [...peers.current.values()].some(
            o => o !== live && o.liveText?.el === item
          );
        if (
          a?.k === "typing" &&
          typeof a.t === "string" &&
          item &&
          !mineNow &&
          !taken
        )
          live.liveText = writeLiveText(
            live.liveText,
            item,
            a.t,
            a.o ?? a.t.length
          );
        else if (live.liveText) {
          const lt = live.liveText;
          // Parou: o texto dela fica até a versão salva chegar (o React mexe no texto) ou o tempo acabar.
          if (lt.until === null) lt.until = now + LIVE_TEXT_HOLD_MS;
          const elsewhere = !!a && item !== lt.el;
          const mine =
            (lt.el instanceof HTMLElement && lt.el.isContentEditable) ||
            lt.el.contains(document.activeElement);
          if (elsewhere || mine || now > lt.until) {
            clearLiveText(lt);
            live.liveText = null;
          }
        }
        if (live.liveText && touched(live.liveText)) {
          clearLiveText(live.liveText);
          live.liveText = null;
        }
        // O cursor dela, só enquanto está escrevendo (parou, o texto fica e o cursor some).
        const caret = live.caretEl;
        if (caret) {
          const lt = live.liveText;
          const cr2 = lt && lt.until === null ? caretRect(lt) : null;
          if (cr2) {
            caret.style.display = "block";
            caret.style.transform = `translate(${cr2.left - cr.left - 1}px,${cr2.top - cr.top}px)`;
            caret.style.height = `${cr2.height}px`;
            caret.dataset.below = cr2.top - cr.top < 24 ? "1" : "";
          } else caret.style.display = "none";
        }
        const box = live.actEl;
        if (!box) continue;
        const r = item?.getBoundingClientRect();
        if (!(a && r && r.width > 0 && r.height > 0)) {
          box.style.display = "none";
          continue;
        }
        // Escrevendo com o texto no lugar: só a moldura fina (o cursor com o nome já diz quem é).
        box.dataset.live = live.liveText ? "1" : "";
        const label = activityLabel(a);
        const key = `${label.state}|${label.text}`;
        if (key !== live.actKey) {
          live.actKey = key;
          const tag = box.firstElementChild;
          const who = tag?.children[0];
          const txt = tag?.children[1];
          if (who) who.textContent = `${live.name} ${label.state}`;
          if (txt instanceof HTMLElement) {
            txt.textContent = label.text;
            txt.style.display = label.text ? "" : "none";
          }
        }
        box.style.display = "block";
        box.dataset.below = r.top - cr.top < 60 ? "1" : "";
        box.style.transform = `translate(${r.left - cr.left}px,${r.top - cr.top}px)`;
        box.style.width = `${r.width}px`;
        box.style.height = `${r.height}px`;
      }
      // Blocos que outra pessoa acabou de mudar (somem sozinhos).
      flashes.current = flashes.current.filter(f => {
        if (now > f.until) {
          for (const { box } of f.boxes) box.remove();
          return false;
        }
        for (const { box, el } of f.boxes) {
          const r = el.isConnected ? el.getBoundingClientRect() : null;
          if (!(r && r.width > 0)) {
            box.style.display = "none";
            continue;
          }
          box.style.display = "block";
          box.style.transform = `translate(${r.left - cr.left}px,${r.top - cr.top}px)`;
          box.style.width = `${r.width}px`;
          box.style.height = `${r.height}px`;
        }
        return true;
      });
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
          <div className="sbe-peer-flashes" ref={flashRef} />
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
          {list.map(p => (
            <div
              className="sbe-peer-act"
              key={`act-${p.id}`}
              ref={el => {
                const live = peers.current.get(p.id);
                if (live) {
                  live.actEl = el;
                  live.actKey = "";
                }
              }}
              style={{ "--c": p.color } as CSSProperties}
            >
              <div className="sbe-peer-act-tag">
                <b />
                <span />
              </div>
            </div>
          ))}
          {list.map(p => (
            <div
              className="sbe-peer-caret"
              key={`caret-${p.id}`}
              ref={el => {
                const live = peers.current.get(p.id);
                if (live) live.caretEl = el;
              }}
              style={{ "--c": p.color } as CSSProperties}
            >
              <span>{p.name}</span>
            </div>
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
