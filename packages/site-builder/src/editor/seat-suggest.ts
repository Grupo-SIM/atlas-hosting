import type { Seat } from "../model/seat.js";
import { contrastOf, contrastText } from "../model/style.js";
import { ownText, visualKids } from "./dom-tree.js";
import { parseCssColor } from "./live-colors.js";

/**
 * Sugestão do lugar de um item solto no tablet e no celular. O computador diz **junto do quê** ele foi posto
 * (`readNeighbors`, no canvas); a prévia do aparelho, já com o bloco no layout dele, diz **onde cabe** (`seatOptions`):
 * cada lugar é aplicado de verdade e medido, e só fica se o item não cobrir nenhum texto, botão ou foto.
 */

/** Item do bloco junto do qual o solto está no computador, do mais provável para o menos. */
export interface Neighbor {
  /** `over`: canto e largura do solto, em % do item que está embaixo dele. */
  box?: { w: number; x: number; y: number };
  path: string;
  side: Seat["side"];
}

export interface SeatOption {
  /** Esconder o item neste aparelho. */
  hide?: boolean;
  key: string;
  label: string;
  seat?: Seat;
  /** Alinhamento das letras de onde ele encostou, para a caixa de texto acompanhar. */
  text?: "center" | "left";
}

interface Box {
  bottom: number;
  left: number;
  right: number;
  top: number;
}

const LEAF = "a,button,img,video,iframe,canvas,input,textarea,select";
const MEDIA = "img,video,iframe,canvas";

const overX = (a: Box, b: Box) =>
  Math.min(a.right, b.right) - Math.max(a.left, b.left);
const overY = (a: Box, b: Box) =>
  Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top);

const onScreen = (el: HTMLElement) => {
  const r = el.getBoundingClientRect();
  return (
    r.width > 3 &&
    r.height > 3 &&
    el.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true })
  );
};

/** Conteúdo que se lê ou se clica no bloco (textos, botões, fotos), sem os itens soltos. */
export function leaves(root: HTMLElement): HTMLElement[] {
  const out: HTMLElement[] = [];
  const walk = (el: HTMLElement) => {
    for (const k of visualKids(el)) {
      if (k.classList.contains("sb-free")) continue;
      if (!onScreen(k)) {
        // Caixa sem tamanho próprio (`display:contents`): os filhos dela aparecem.
        const d = getComputedStyle(k).display;
        if (d !== "none") walk(k);
        continue;
      }
      // Caixa com foto de fundo: é uma foto quando não tem texto dentro; com texto, o que conta é o que está nela.
      const own =
        k.getAttribute("style")?.includes("background-image") &&
        !k.textContent?.trim();
      if (!(k instanceof HTMLElement)) {
        // Desenho: só conta quando é grande (o ícone vem junto do texto ou do botão dele; a onda do rodapé, não).
        const q = (k as Element).getBoundingClientRect();
        if (q.height > 40 || q.width > 120) out.push(k);
      } else if (k.matches(LEAF) || ownText(k) || own) out.push(k);
      else walk(k);
    }
  };
  walk(root);
  return out;
}

export const pathIn = (el: Element, host: Element): string => {
  const parts: number[] = [];
  for (let c: Element | null = el; c && c !== host; c = c.parentElement)
    parts.unshift(
      Array.prototype.indexOf.call(c.parentElement?.children ?? [], c) + 1
    );
  return parts.join(".");
};

const elementIn = (host: HTMLElement, path: string): HTMLElement | null => {
  let el: Element | null = host;
  for (const n of path.split(".")) el = el?.children[Number(n) - 1] ?? null;
  return el instanceof HTMLElement ? el : null;
};

/** Sobe enquanto a caixa de fora ainda cumpre `ok` (a coluna inteira, e não só a última linha dela). */
const climb = (
  el: HTMLElement,
  host: HTMLElement,
  ok: (b: Box) => boolean
): HTMLElement => {
  let cur = el;
  while (
    cur.parentElement &&
    cur.parentElement !== host &&
    ok(cur.parentElement.getBoundingClientRect())
  )
    cur = cur.parentElement;
  return cur;
};

/** De que o item solto está perto no computador: em cima de quê, embaixo de quê, ao lado de que coluna. */
export function readNeighbors(
  host: HTMLElement,
  wrap: HTMLElement
): Neighbor[] {
  const me = wrap.getBoundingClientRect();
  const slack = Math.max(6, me.height * 0.35);
  // Enfeite (onda, traço, camada de cor) não é vizinho de ninguém.
  const list = leaves(host)
    .filter(el => el.matches(MEDIA) || el.textContent?.trim())
    .map(el => ({ el, r: el.getBoundingClientRect() }));
  const out: Neighbor[] = [];
  const add = (at: HTMLElement, side: Seat["side"], box?: Neighbor["box"]) => {
    // Botões lado a lado são um conjunto: o item não entra no meio deles.
    let el = at;
    for (
      let p = el.parentElement;
      p && p !== host && el.closest("a,button") && buttonsOnly(p);
      p = p.parentElement
    )
      el = p;
    const path = pathIn(el, host);
    if (path && !out.some(n => n.path === path && n.side === side))
      out.push({ box, path, side });
  };

  const mx = me.left + me.width / 2;
  const my = me.top + me.height / 2;
  const under = list.find(
    ({ el, r }) =>
      el.matches(MEDIA) &&
      mx > r.left &&
      mx < r.right &&
      my > r.top &&
      my < r.bottom &&
      me.width * me.height < r.width * r.height * 0.7
  );
  if (under)
    add(under.el, "over", {
      w: (me.width / under.r.width) * 100,
      x: ((me.left - under.r.left) / under.r.width) * 100,
      y: ((me.top - under.r.top) / under.r.height) * 100,
    });

  const column = list.filter(
    ({ r }) => overX(r, me) > Math.min(r.width, me.width) * 0.25
  );
  const above = column
    .filter(({ r }) => r.bottom <= me.top + Math.min(slack, r.height * 0.5))
    .sort((a, b) => b.r.bottom - a.r.bottom)[0];
  const below = column
    .filter(({ r }) => r.top >= me.bottom - Math.min(slack, r.height * 0.5))
    .sort((a, b) => a.r.top - b.r.top)[0];
  const addAbove = () => {
    if (above)
      add(
        climb(above.el, host, b => b.bottom <= me.top + slack),
        "after"
      );
  };
  const addBelow = () => {
    if (below)
      add(
        climb(below.el, host, b => b.top >= me.bottom - slack),
        "before"
      );
  };
  // Em cima de um texto, um botão ou da beira de uma foto (na tela larga dá para sobrepor): fica logo depois dele, ou
  // antes se está mais no alto. O texto vale mais que a foto.
  const area = (x: (typeof list)[number]) =>
    overX(x.r, me) * overY(x.r, me) * (x.el.matches(MEDIA) ? 0.05 : 1);
  const hit = list
    .filter(
      ({ el, r }) => el !== under?.el && overX(r, me) > 2 && overY(r, me) > 2
    )
    .sort((a, b) => area(b) - area(a))[0];
  if (hit)
    add(
      hit.el,
      my < hit.r.top + hit.r.height / 2 - 1 && me.top < hit.r.top
        ? "before"
        : "after"
    );
  // Encostado no de baixo e longe do de cima (um selo logo acima do título): é com o de baixo que ele anda.
  if (
    above &&
    below &&
    Math.max(0, below.r.top - me.bottom) * 2 <
      Math.max(0, me.top - above.r.bottom)
  ) {
    addBelow();
    addAbove();
  } else {
    addAbove();
    addBelow();
  }

  // Ao lado de uma coluna: no aparelho estreito vem depois dela (se está à direita) ou antes (à esquerda).
  const beside = list
    .filter(({ r }) => overY(r, me) > 0 && overX(r, me) <= 4)
    .sort(
      (a, b) =>
        Math.max(me.left - a.r.right, a.r.left - me.right) -
        Math.max(me.left - b.r.right, b.r.left - me.right)
    )[0];
  if (beside) {
    const right = beside.r.right <= me.left + 4;
    add(
      climb(beside.el, host, b =>
        right ? b.right <= me.left + 4 : b.left >= me.right - 4
      ),
      right ? "after" : "before"
    );
  }
  return out;
}

/** Caixa que só tem botões ou links, dois ou mais. */
const buttonsOnly = (box: HTMLElement): boolean => {
  const kids = visualKids(box).filter(k => !k.classList.contains("sb-free"));
  return (
    kids.length > 1 &&
    kids.every(k => k.matches("a,button") || k.querySelector("a,button")) &&
    !leaves(box).some(k => !k.closest("a,button"))
  );
};

const RESERVED = /absolute|fixed|sticky/;

/** Um de vários no mesmo lugar, com os outros escondidos (o slide da vez): some quando o próximo entra. */
const turns = (el: HTMLElement): boolean =>
  visualKids(el.parentElement ?? el).some(
    k =>
      k !== el &&
      k.tagName === el.tagName &&
      k.classList[0] === el.classList[0] &&
      !k.classList.contains("sb-free") &&
      !k.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true })
  );

/**
 * O item, ou a caixa em volta dele, que dá para abrir espaço embaixo ou em cima neste aparelho: à vista, no fluxo e
 * sozinho na linha (dentro de uma grade de cartões, a margem abriria só uma coluna).
 */
export function settle(
  el: HTMLElement | null,
  host: HTMLElement
): HTMLElement | null {
  let from = el;
  for (let a = el; a && a !== host; a = a.parentElement)
    if (turns(a)) from = a.parentElement;
  for (let cur = from; cur && cur !== host; cur = cur.parentElement) {
    const p = cur.parentElement;
    if (!p) return null;
    const s = getComputedStyle(cur);
    const r = cur.getBoundingClientRect();
    if (
      r.height < 3 ||
      s.display === "contents" ||
      s.display.startsWith("inline") ||
      RESERVED.test(s.position) ||
      p.closest("a,button")
    )
      continue;
    const row = visualKids(p).some(k => {
      if (k === cur || k.classList.contains("sb-free") || !onScreen(k))
        return false;
      if (RESERVED.test(getComputedStyle(k).position)) return false;
      const q = k.getBoundingClientRect();
      return overY(q, r) > Math.min(q.height, r.height) * 0.3;
    });
    if (!row || p === host) return cur;
  }
  return null;
}

/** Pares de conteúdo do bloco um por cima do outro (o que o template já tem assim não conta como estrago). */
const clashes = (boxes: Box[]): number => {
  let n = 0;
  for (let i = 0; i < boxes.length; i++)
    for (let j = i + 1; j < boxes.length; j++) {
      const a = boxes[i] as Box;
      const b = boxes[j] as Box;
      if (overX(a, b) > 3 && overY(a, b) > 3) n++;
    }
  return n;
};

const hexOf = (css: string) => {
  const c = parseCssColor(css);
  return c && c.alpha > 0.4 ? c.hex : undefined;
};

/** O fundo por baixo do item naquele lugar: uma cor, ou `photo` (foto ou degradê). */
function backdrop(wrap: HTMLElement, from: HTMLElement): string | "photo" {
  const r = wrap.getBoundingClientRect();
  const look = (el: Element) => {
    const s = getComputedStyle(el);
    if (el.matches(MEDIA) || s.backgroundImage.includes("(")) return "photo";
    return hexOf(s.backgroundColor);
  };
  for (let el: HTMLElement | null = from; el; el = el.parentElement) {
    // Camada de fundo: um filho fora do fluxo que cobre o lugar (ou a foto dentro dela).
    for (const k of visualKids(el).reverse()) {
      if (k === wrap || k.contains(from) || !onScreen(k)) continue;
      if (!RESERVED.test(getComputedStyle(k).position)) continue;
      for (const layer of [k, ...k.querySelectorAll<HTMLElement>(MEDIA)]) {
        const q = layer.getBoundingClientRect();
        if (overX(q, r) < r.width * 0.8 || overY(q, r) < r.height * 0.8)
          continue;
        const found = look(layer);
        if (found) return found;
      }
    }
    const own = look(el);
    if (own) return own;
    if (el.classList.contains("sb")) break;
  }
  return "#ffffff";
}

const CLIPS = /hidden|clip|auto|scroll/;

/** Quanto do item aparece (0 a 1): o resto está cortado por uma caixa em volta dele. */
function shownPart(el: HTMLElement, page: HTMLElement): number {
  const r = el.getBoundingClientRect();
  let top = r.top;
  let bottom = r.bottom;
  for (let p = el.parentElement; p && p !== page; p = p.parentElement) {
    if (!CLIPS.test(getComputedStyle(p).overflowY)) continue;
    const q = p.getBoundingClientRect();
    top = Math.max(top, q.top);
    bottom = Math.min(bottom, q.bottom);
  }
  return r.height ? Math.max(0, bottom - top) / r.height : 1;
}

const quote = (el: HTMLElement): string => {
  const media = el.matches(MEDIA) ? el : null;
  const text = (el.innerText ?? "").replace(/\s+/g, " ").trim();
  if (media || !text)
    return el.matches("video,iframe") || el.querySelector("video,iframe")
      ? "do vídeo"
      : "da foto";
  return `de “${text.length > 24 ? `${text.slice(0, 23).trimEnd()}…` : text}”`;
};

/**
 * Os lugares que servem neste aparelho, o melhor primeiro. `host` e `wrap` são o bloco e o item solto **na prévia do
 * aparelho**; `apply` põe um lugar no item (`null` = tira) e refaz o layout. No fim o item volta a ficar sem lugar.
 */
export function seatOptions({
  apply,
  color,
  host,
  near,
  px,
  text,
  wrap,
}: {
  apply: (seat: Seat | null) => void;
  /** Cor das letras no computador (caixa de texto). */
  color?: string;
  host: HTMLElement;
  near: Neighbor[];
  /** Largura do item no computador (px). */
  px: number;
  /** É texto: ocupa a largura toda. */
  text: boolean;
  wrap: HTMLElement;
}): SeatOption[] {
  apply(null);
  // Os blocos de antes e de depois também contam: há template em que um sobe por cima do outro.
  const page = host.closest<HTMLElement>(".sb") ?? host;
  const flow = visualKids(host).filter(k => !k.classList.contains("sb-free"));
  const first = flow[0];
  const last = flow[flow.length - 1];
  const scale = host.offsetWidth
    ? host.getBoundingClientRect().width / host.offsetWidth
    : 1;
  // Foto ou desenho que já passa por baixo de algum texto é fundo: abrir espaço por cima dele não estraga nada.
  const fixed = leaves(page).map(el => ({ el, r: el.getBoundingClientRect() }));
  const layers = new Set(
    fixed
      .filter(
        ({ el, r }) =>
          (el.matches(MEDIA) || !(el instanceof HTMLElement)) &&
          fixed.some(o => o.el !== el && overX(o.r, r) > 3 && overY(o.r, r) > 3)
      )
      .map(o => o.el)
  );
  const boxes = () =>
    leaves(page)
      .filter(el => !layers.has(el))
      .map(el => el.getBoundingClientRect());
  // Sem o item no fluxo, para comparar só o que o lugar novo mudou.
  const before = clashes(boxes());
  const shown = new Map(leaves(page).map(el => [el, shownPart(el, page)]));

  /** O lugar presta: nada por cima de nada, dentro do bloco. Devolve a altura em que o item ficou. */
  const fits = (seat: Seat): number | null => {
    const at = elementIn(host, seat.at);
    const was = at?.offsetHeight ?? 0;
    apply(seat);
    // Caixa de altura fixa: o espaço aberto espremeu o próprio conteúdo dela.
    if ((at?.offsetHeight ?? 0) < was - 3) return null;
    if (getComputedStyle(wrap).position !== "absolute") return null;
    const r = wrap.getBoundingClientRect();
    const h = host.getBoundingClientRect();
    const slack = 2 * scale;
    if (
      r.height < 2 ||
      r.right > h.right + slack ||
      r.left < h.left - slack ||
      r.top < h.top - slack ||
      r.bottom > h.bottom + slack
    )
      return null;
    const on = seat.side === "over" ? elementIn(host, seat.at) : null;
    const loose = page.querySelectorAll<HTMLElement>(".sb-free");
    const covered = [...leaves(page), ...loose].some(el => {
      if (el === wrap) return false;
      if (on && (el === on || el.contains(on) || on.contains(el))) return false;
      const q = el.getBoundingClientRect();
      return overX(q, r) > 3 * scale && overY(q, r) > 3 * scale;
    });
    if (covered || clashes(boxes()) > before) return null;
    // Caixa que corta o que passa dela (slide de altura fixa): o espaço aberto não pode esconder o que aparecia.
    if (shownPart(wrap, page) < 0.95) return null;
    for (const [el, was] of shown)
      if (shownPart(el, page) < was - 0.15) return null;
    return (r.top - h.top) / scale;
  };

  const lookOf = (el: HTMLElement): "center" | "left" => {
    const lead = leaves(el)[0] ?? el;
    const t = ownText(el) ? el : lead;
    return getComputedStyle(t).textAlign.includes("center") ? "center" : "left";
  };
  /** Com o item já no lugar: a cor de que ele precisa ali, se a dele não se lê. */
  const colorAt = (el: HTMLElement): string | undefined => {
    const letters = text ? wrap.querySelector(".sb-tb>*") : null;
    const mine = letters && hexOf(getComputedStyle(letters).color);
    if (!mine) return undefined;
    const box = el.parentElement ?? host;
    const back = backdrop(wrap, box);
    // A cor que o template usa nos textos dali (os botões têm fundo próprio).
    const lead = leaves(box)
      .filter(t => ownText(t) && !t.closest("a,button"))
      .map(t => hexOf(getComputedStyle(t).color))
      .find(Boolean);
    const reads = (c: string | undefined): c is string =>
      Boolean(
        c &&
          (back === "photo"
            ? contrastOf(c, lead ?? "#ffffff") < 1.8
            : contrastOf(c, back) >= 3)
      );
    if (reads(mine)) return undefined;
    if (reads(color)) return color;
    if (reads(lead)) return lead;
    return back === "photo" ? "#ffffff" : contrastText(back);
  };
  const widthIn = (el: HTMLElement): number => {
    if (text) return 100;
    let p = el.parentElement;
    while (p && p !== host && getComputedStyle(p).display === "contents")
      p = p.parentElement;
    const room = Math.max(60, p?.clientWidth ?? 300);
    const w = (px / room) * 100;
    return w > 78 ? 100 : Math.max(24, Math.round(w));
  };

  const out: (SeatOption & { top: number })[] = [];
  const push = (option: SeatOption, top: number) => {
    // Dois caminhos que dão no mesmo lugar da tela são uma opção só.
    if (
      out.some(
        o =>
          Math.abs(o.top - top) < 10 &&
          o.seat?.side !== "over" &&
          option.seat?.side !== "over"
      )
    )
      return;
    out.push({ ...option, top });
  };

  /** Encosta em `el`; sem caber ali, na caixa em volta dele, até o bloco inteiro. */
  const tryAt = (
    from: HTMLElement | null,
    side: "after" | "before",
    label?: string
  ) => {
    for (
      let el = settle(from, host);
      el;
      el = el.parentElement === host ? null : settle(el.parentElement, host)
    ) {
      const align = lookOf(el);
      const seat: Seat = { align, at: pathIn(el, host), side, w: widthIn(el) };
      const top = fits(seat);
      if (top === null) continue;
      const tone = colorAt(el);
      if (tone) seat.color = tone;
      push(
        {
          key: `${side}:${seat.at}`,
          label:
            label ?? `${side === "after" ? "Abaixo" : "Acima"} ${quote(el)}`,
          seat,
          text: align,
        },
        top
      );
      return;
    }
  };

  for (const n of near) {
    const el = elementIn(host, n.path);
    if (!el) continue;
    // Letra em cima de foto quase nunca se lê no aparelho estreito: vai para junto dela.
    if (n.side !== "over" || text) {
      tryAt(el, n.side === "over" ? "after" : n.side);
      continue;
    }
    if (!(n.box && onScreen(el))) continue;
    const w = Math.round(Math.min(100, Math.max(12, n.box.w)));
    const seat: Seat = {
      align: "left",
      at: n.path,
      side: "over",
      w,
      x: Math.round(Math.min(100 - w, Math.max(0, n.box.x))),
      y: Math.round(Math.min(95, Math.max(0, n.box.y))),
    };
    const top = fits(seat);
    const r = wrap.getBoundingClientRect();
    const q = el.getBoundingClientRect();
    // Grande demais para a foto deste aparelho, ou passando dela: não é mais um selo.
    if (top !== null && r.height < q.height * 0.6 && r.bottom <= q.bottom + 2)
      push({ key: "over", label: `Em cima ${quote(el)}`, seat }, top);
    tryAt(el, "after");
  }
  tryAt(first ?? null, "before", "No começo do bloco");
  tryAt(last ?? null, "after", "No fim do bloco");
  apply(null);
  const list: SeatOption[] = out.slice(0, 5).map(({ top: _t, ...o }) => o);
  // Nenhum serviu: fica como todo item solto sem lugar próprio, fora do conteúdo do bloco.
  if (!list.length)
    list.push({
      key: "flow",
      label: wrap.classList.contains("sb-free-top")
        ? "Antes do bloco"
        : "Depois do bloco",
    });
  return [...list, { hide: true, key: "hide", label: "Esconder" }];
}
