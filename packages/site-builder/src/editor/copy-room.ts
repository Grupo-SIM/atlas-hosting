import { DUP_GAP } from "./duplicate.js";

/**
 * Onde a cópia de um item entra sem cobrir nada, medido na tela. A ordem é a de quem espera ver a cópia perto do
 * original: logo embaixo dele (o que vem depois desce), num lugar já vazio encostado nele, ou embaixo da caixa em que
 * ele está. Cada tentativa é aplicada, medida e desfeita: vale o que a tela mostrou, não a conta — num destaque de
 * altura fixa com o conteúdo centralizado, por exemplo, abrir espaço move o original também.
 */

export interface Box {
  bottom: number;
  left: number;
  right: number;
  top: number;
}

export interface CopyRoom {
  /** Quanto o bloco cresceu (px do CSS). */
  add: number;
  /** Altura do bloco com o espaço aberto (px da tela). */
  hostAfter: number;
  /** Quanto a cópia fica do original de antes, na tela. */
  dx: number;
  dy: number;
  /** Item que ganha a margem de baixo e o valor dela; sem ele, o lugar já estava vazio. */
  margin?: { path: string; px: number };
}

export const overlaps = (a: Box, b: Box, slack = 2): boolean =>
  a.left < b.right - slack &&
  a.right > b.left + slack &&
  a.top < b.bottom - slack &&
  a.bottom > b.top + slack;

export const shifted = (b: Box, dx: number, dy: number): Box => ({
  bottom: b.bottom + dy,
  left: b.left + dx,
  right: b.right + dx,
  top: b.top + dy,
});

const union = (boxes: Box[]): Box => ({
  bottom: Math.max(...boxes.map(b => b.bottom)),
  left: Math.min(...boxes.map(b => b.left)),
  right: Math.max(...boxes.map(b => b.right)),
  top: Math.min(...boxes.map(b => b.top)),
});

/** Caixa do item; a de um item solto com o conteúdo preso por cima (logo do cabeçalho) tem altura zero: vale o conteúdo. */
export function boxOf(el: Element): Box {
  const r = el.getBoundingClientRect();
  if (r.width > 1 && r.height > 1) return r;
  const kids = Array.from(el.children)
    .filter(c => !SKIP.has(c.tagName) && getComputedStyle(c).display !== "none")
    .map(boxOf)
    .filter(b => b.right - b.left > 1 && b.bottom - b.top > 1);
  return kids.length ? union(kids) : r;
}

/**
 * O que se vê do item, de lado a lado: a caixa de um título vai até o fim da coluna, mas o texto pode acabar antes de
 * uma foto que invade essa coluna. Com fundo ou borda, vale a caixa.
 */
function inkOf(el: HTMLElement): Box {
  const r = boxOf(el);
  if (el.matches(MEDIA) || hasPaint(el)) return r;
  const seen = visibleContent(el, [], EMPTY).flatMap(c => c.box() ?? []);
  if (!seen.length) return r;
  const ink = union(seen);
  return {
    bottom: r.bottom,
    left: Math.max(r.left, ink.left),
    right: Math.min(r.right, ink.right),
    top: r.top,
  };
}

const EMPTY: Box = { bottom: 1e9, left: -1e9, right: 1e9, top: -1e9 };

const area = (b: Box) =>
  Math.max(0, b.right - b.left) * Math.max(0, b.bottom - b.top);
const meet = (a: Box, b: Box): Box => ({
  bottom: Math.min(a.bottom, b.bottom),
  left: Math.max(a.left, b.left),
  right: Math.min(a.right, b.right),
  top: Math.max(a.top, b.top),
});

const MEDIA = "img,video,iframe,canvas,svg,input,select,textarea";
const SKIP = new Set(["LINK", "NOSCRIPT", "SCRIPT", "STYLE", "TEMPLATE"]);

/** Pinta uma caixa à mostra (botão, cartão pequeno): conta como conteúdo mesmo sem texto próprio. */
const isButton = (el: Element) => el.matches("a,button") && hasPaint(el);
const hasPaint = (el: Element) => {
  const cs = getComputedStyle(el);
  return (
    cs.backgroundImage !== "none" ||
    !/^(transparent|rgba\(.*, 0\))$/.test(cs.backgroundColor) ||
    (Number.parseFloat(cs.borderTopWidth) > 0 && cs.borderTopStyle !== "none")
  );
};

/** O que se vê no bloco: textos (só as linhas, não a caixa), fotos, vídeos, campos e botões, cortados pelas caixas. */
function visibleContent(node: HTMLElement, skip: HTMLElement[], start: Box) {
  const out: {
    box: () => Box | null;
    free: boolean;
    /** O original está dentro dele (texto de um botão). */
    holds?: boolean;
    media?: boolean;
  }[] = [];
  const clip = (el: Element, r: Box = el.getBoundingClientRect()) => {
    let b = r;
    for (let a = el.parentElement; a && a !== node; a = a.parentElement)
      if (getComputedStyle(a).overflowX !== "visible")
        b = meet(b, a.getBoundingClientRect());
    return b.right - b.left > 3 && b.bottom - b.top > 3 ? b : null;
  };
  const walk = (el: Element, free: boolean, back: boolean) => {
    if (SKIP.has(el.tagName) || skip.includes(el as HTMLElement)) return;
    const cs = getComputedStyle(el);
    if (
      cs.display === "none" ||
      cs.position === "fixed" ||
      Number(cs.opacity) < 0.05
    )
      return;
    // Camada por trás (ou por cima) do original inteiro, como um mosaico de fotos de fundo: a cópia também fica nela.
    // Só as fotos dela deixam de contar; texto e botão, nunca.
    const r = el.getBoundingClientRect();
    const around =
      r.left <= start.left &&
      r.right >= start.right &&
      r.top <= start.top &&
      r.bottom >= start.bottom;
    const layer =
      back ||
      (cs.position === "absolute" && !skip.some(s => el.contains(s)) && around);
    const loose = free || el.classList.contains("sb-free");
    // Letreiro ou fileira que rola: o que está dentro anda, então vale a janela inteira. A seção que só corta um
    // enfeite que passa da borda, e que está em volta de um item solto, não é letreiro: vale o que há dentro dela.
    if (
      !around &&
      cs.overflowX !== "visible" &&
      el.scrollWidth > el.clientWidth + 8 &&
      !skip.some(s => el.contains(s))
    ) {
      out.push({ box: () => clip(el), free: loose });
      return;
    }
    const clipped = (r: Box) => clip(el, r);
    if (cs.visibility !== "hidden") {
      if (el.matches(MEDIA) || isButton(el)) {
        const media = /^(CANVAS|IMG|SVG|VIDEO)$/i.test(el.tagName);
        if (layer && media) return;
        out.push({
          box: () => clipped(el.getBoundingClientRect()),
          free: loose,
          holds: skip.some(s => el.contains(s)),
          media,
        });
        return;
      }
      for (const t of Array.from(el.childNodes)) {
        if (t.nodeType !== 3 || !t.textContent?.trim()) continue;
        const range = document.createRange();
        range.selectNodeContents(t);
        out.push({
          box: () => clipped(range.getBoundingClientRect()),
          free: loose,
        });
      }
    }
    for (const c of Array.from(el.children)) walk(c, loose, layer);
  };
  for (const c of Array.from(node.children)) walk(c, false, false);
  return out;
}

/**
 * Até onde a cópia pode descer: a base do bloco ou, se ele não corta o que passa, o começo do próximo. A margem do
 * último item de um bloco sem espaço interno sai por baixo dele: quem desce é o bloco seguinte, e o vão fica livre.
 */
function floorOf(node: HTMLElement, host: Box): number {
  for (const a of [node, node.firstElementChild])
    if (a && getComputedStyle(a).overflowY !== "visible") return host.bottom;
  for (
    let a: Element | null = node;
    a && !a.classList.contains("sbe-frame");
    a = a.parentElement
  ) {
    for (let n = a.nextElementSibling; n; n = n.nextElementSibling) {
      const r = n.getBoundingClientRect();
      if (SKIP.has(n.tagName) || r.height < 1) continue;
      if (/^(absolute|fixed)$/.test(getComputedStyle(n).position)) continue;
      return Math.max(host.bottom, r.top);
    }
  }
  return host.bottom;
}

/** O efeito de passar o mouse: um item (ou cartão) que cresce até 15% ou sobe um pouquinho, sem girar. */
export function isHoverLift(transform: string): boolean {
  const m = /^matrix\(([^)]+)\)$/.exec(transform)?.[1]?.split(",").map(Number);
  if (m?.length !== 6) return false;
  const [a = 1, b = 0, c = 0, d = 1, x = 0, y = 0] = m;
  return (
    b === 0 &&
    c === 0 &&
    a === d &&
    a >= 1 &&
    a <= 1.15 &&
    !x &&
    Math.abs(y) <= 12
  );
}

/**
 * Põe os itens em repouso para medir: quem duplica está com o mouse em cima, e um botão que cresce no `:hover` sairia
 * medido maior (ou no meio da animação, e aí nenhum espaço servia). Devolve a função que desfaz.
 */
export function calmHover(els: HTMLElement[], node: HTMLElement): () => void {
  const undo: (() => void)[] = [];
  const seen = new Set<HTMLElement>();
  for (const el of els)
    for (
      let a: HTMLElement | null = el;
      a && a !== node && !seen.has(a);
      a = a.parentElement
    ) {
      const at = a;
      seen.add(at);
      const keep = at.getAttribute("style");
      at.style.setProperty("transition", "none", "important");
      if (at.matches(":hover")) {
        const cs = getComputedStyle(at);
        if (isHoverLift(cs.transform))
          at.style.setProperty("transform", "none", "important");
        if (Number(cs.scale) > 1 && Number(cs.scale) <= 1.15)
          at.style.setProperty("scale", "none", "important");
      }
      undo.push(() =>
        keep === null
          ? at.removeAttribute("style")
          : at.setAttribute("style", keep)
      );
    }
  return () => {
    for (const f of undo.reverse()) f();
  };
}

/**
 * `els`: os itens copiados, todos do bloco `node`. `pathOf`: caminho de um elemento no bloco. `opened`: para um item
 * solto, o item do bloco que já abriu espaço para ele (`Block.reserve`) e pode abrir mais. `null`: nenhum lugar livre.
 */
export function findCopyRoom(
  node: HTMLElement,
  els: HTMLElement[],
  {
    opened,
    pathOf,
    zoom,
  }: {
    opened?: HTMLElement | null;
    pathOf: (el: HTMLElement) => string;
    zoom: number;
  }
): CopyRoom | null {
  if (!els.length) return null;
  const floating = els.every(e => e.classList.contains("sb-free"));
  const gap = DUP_GAP * zoom;
  const rects = () => union(els.map(boxOf));
  const start = rects();
  // O item solto guarda a posição em px quando o bloco cresce; medido no meio da conta, ele estaria fora do lugar.
  const host0 = node.getBoundingClientRect();
  // Com o bloco crescendo a página pode rolar sozinha: o que é medido uma vez só acompanha o topo do bloco.
  const slid = (b: Box) =>
    shifted(b, 0, node.getBoundingClientRect().top - host0.top);
  const group = () => (floating ? slid(start) : rects());
  const height = start.bottom - start.top;
  const width = start.right - start.left;
  if (!(height > 0 && width > 0)) return null;
  const content = visibleContent(node, els, start);
  // O que já estava atrás (ou por cima) do original não impede: é o fundo dele, ou um enfeite. Só enquanto continua
  // nele: a legenda presa na base da caixa desce com ela, e aí cairia na cópia.
  const covers = (b: Box, el: Box) =>
    area(meet(b, el)) > 0.15 * Math.min(area(b), area(el));
  // Texto e botão só ficam de fora quando são o fundo do original inteiro: um botão que pega um canto da foto continua
  // sendo obstáculo.
  const behind = (b: Box) => area(meet(b, start)) > 0.95 * area(start);
  const parts = content.map(c => {
    const b = c.box();
    const still = Boolean(
      b &&
        overlaps(b, start, 1) &&
        covers(b, start) &&
        (c.media || c.holds || behind(b))
    );
    // Item solto fica no mesmo lugar em px quando o bloco cresce (`keepFreeInPlace`).
    return { ...c, fixed: c.free ? b : undefined, still };
  });
  const freeBoxes = parts.flatMap(c => (c.fixed && !c.still ? [c.fixed] : []));
  const boxesNow = (orig: Box, media = true) => [
    ...freeBoxes.map(slid),
    ...parts.flatMap(c => {
      if (c.fixed !== undefined || (c.media && !media)) return [];
      const b = c.box();
      return !b || (c.still && covers(b, orig)) ? [] : [b];
    }),
  ];
  // Conteúdo centralizado desce quando o bloco cresce: não pode parar embaixo de um item solto, que fica onde está.
  const loose = floating ? [...freeBoxes, ...els.map(boxOf)] : freeBoxes;
  const flowOnLoose = () =>
    parts.map(c => {
      const b = c.fixed === undefined ? c.box() : null;
      return Boolean(b && loose.some(l => overlaps(b, slid(l))));
    });
  const already = flowOnLoose();
  const slidesUnder = () =>
    loose.length > 0 && flowOnLoose().some((on, i) => on && !already[i]);
  const ink = union(els.map(inkOf));
  /** A parte da cópia que se vê, com a caixa dela em `at`. */
  const seen = (at: Box): Box => ({
    ...at,
    left: at.left + inset.left,
    right: at.right + inset.right,
  });
  const inset = { left: ink.left - start.left, right: ink.right - start.right };
  const fits = (at: Box, host: Box, boxes: Box[]) =>
    at.top >= host.top - 1 &&
    at.bottom <= floorOf(node, host) + 1 &&
    at.left >= Math.min(host.left, start.left) - 1 &&
    at.right <= Math.max(host.right, start.right) + 1 &&
    !boxes.some(b => overlaps(seen(at), b));

  /**
   * Margem de baixo em `target`, medida: `under` = a cópia vai embaixo dele, e não do próprio item. `least`: a cópia vai
   * para o primeiro lugar livre mais abaixo, e abre só o que faltar para ela caber.
   */
  const tryMargin = (
    target: HTMLElement,
    under: boolean,
    least = false
  ): CopyRoom | null => {
    const path = pathOf(target);
    if (!path) return null;
    const keep = target.getAttribute("style");
    // Transição da margem (botões com `transition: all`): a medida sairia do começo da animação.
    target.style.setProperty("transition", "none", "important");
    let found: CopyRoom | null = null;
    const base = Number.parseFloat(getComputedStyle(target).marginBottom) || 0;
    // A margem pode abrir menos que o pedido (junta com a do vizinho; no conteúdo centralizado, metade sobe): pede de
    // novo, com a folga que faltou.
    let px = Math.max(0, base) + (least ? 0 : height / zoom + DUP_GAP);
    for (let turn = 0; turn < (least ? 14 : 8) && !found; turn++) {
      target.style.setProperty("margin-bottom", `${px}px`, "important");
      const now = group();
      const host = node.getBoundingClientRect();
      // Cartão que estica na linha: a margem come a altura dele em vez de abrir espaço.
      if (
        Math.abs(now.bottom - now.top - height) > 2 ||
        Math.abs(now.right - now.left - width) > 2
      )
        break;
      // Conteúdo centralizado num bloco baixo: o original sobe até sair por cima.
      if (target.getBoundingClientRect().top < host.top - 1) break;
      const boxes = boxesNow(now);
      const from = under ? target.getBoundingClientRect().bottom : now.bottom;
      let at = shifted(now, 0, from - now.top + gap);
      // Outra cópia já ocupa o lugar: a nova vai embaixo dela.
      for (let i = 0; i < 4; i++) {
        const hit = freeBoxes.map(slid).filter(b => overlaps(seen(at), b));
        if (!hit.length) break;
        at = shifted(at, 0, Math.max(...hit.map(b => b.bottom)) + gap - at.top);
      }
      // Item solto que está em cima do conteúdo (cópia que entrou acima do título): desce até o primeiro lugar livre.
      for (let i = 0; least && i < 8; i++) {
        const hit = boxes.filter(b => overlaps(seen(at), b));
        if (!hit.length) break;
        at = shifted(at, 0, Math.max(...hit.map(b => b.bottom)) + gap - at.top);
      }
      if (slidesUnder()) break;
      if (fits(at, host, boxes))
        found = {
          add: Math.max(0, host.height - host0.height) / zoom,
          dx: at.left - start.left,
          dy: at.top - host.top - (start.top - host0.top),
          hostAfter: host.height,
          // Já cabia sem abrir nada.
          ...(least && turn === 0 ? {} : { margin: { path, px } }),
        };
      else {
        const hit = boxes.filter(b => overlaps(seen(at), b));
        const short = Math.max(
          at.bottom - floorOf(node, host),
          ...hit.map(b => at.bottom - b.top)
        );
        if (short <= 0 || (!least && short > height + gap * 3)) break;
        px += short / zoom + 1;
      }
    }
    if (keep === null) target.removeAttribute("style");
    else target.setAttribute("style", keep);
    return found;
  };

  const last = els.reduce((a, b) =>
    b.getBoundingClientRect().bottom > a.getBoundingClientRect().bottom ? b : a
  );
  const around: HTMLElement[] = [];
  for (
    let a: HTMLElement | null = last;
    a && a !== node && around.length < 12;
    a = a.parentElement
  )
    around.push(a);

  if (opened && node.contains(opened)) {
    const room = tryMargin(opened, false);
    if (room) return room;
  }
  // 1. Logo embaixo: a margem no item, ou na caixa que termina junto com ele (link em linha, botão dentro de um <p>).
  for (const a of floating ? [] : around) {
    if (a.getBoundingClientRect().bottom > start.bottom + 24 * zoom) break;
    const room = tryMargin(a, false);
    if (room) return room;
  }
  // 2. Lugar que já está vazio, encostado no original.
  // Aqui o original fica onde está: também não pode ser coberto.
  const now = [...boxesNow(start), ink];
  for (const [dx, dy] of [
    [0, height + gap],
    [width + gap, 0],
    [-(width + gap), 0],
    [0, -(height + gap)],
  ] as const)
    if (fits(shifted(start, dx, dy), host0, now))
      return { add: 0, dx, dy, hostAfter: host0.height };
  // 3. Embaixo da caixa em volta (o cartão, a coluna, a linha), da menor para a maior.
  for (const a of floating ? [] : around.slice(1)) {
    const room = tryMargin(a, true);
    if (room) return room;
  }
  // Item solto sem espaço aberto por ele (ou que não abre mais): quem cresce é o fim do bloco, e a cópia vai embaixo dele.
  if (floating)
    for (const a of lowest(node)) {
      const room = tryMargin(a, false, true);
      if (room) return room;
    }
  // 4. O lugar vazio mais perto, em qualquer ponto do bloco (a logo no meio de um cabeçalho cheio). Bloco todo coberto
  // de fotos: por cima de uma foto, mas nunca de um texto ou botão.
  return (
    nearest(start, host0, now, fits, zoom) ??
    nearest(start, host0, [...boxesNow(start, false), ink], fits, zoom)
  );
}

/** Do bloco para dentro, o item de cada nível que termina mais embaixo: é a margem dele que faz o bloco crescer. */
function lowest(node: HTMLElement): HTMLElement[] {
  const out: HTMLElement[] = [];
  let at: HTMLElement | undefined = node;
  while (at && out.length < 6) {
    const kids: HTMLElement[] = (
      Array.from(at.children) as HTMLElement[]
    ).filter(
      c =>
        !SKIP.has(c.tagName) &&
        !c.classList.contains("sb-free") &&
        c.getBoundingClientRect().height > 0 &&
        !/^(absolute|fixed)$/.test(getComputedStyle(c).position)
    );
    at = kids.length
      ? kids.reduce((a, b) =>
          b.getBoundingClientRect().bottom > a.getBoundingClientRect().bottom
            ? b
            : a
        )
      : undefined;
    if (at) out.push(at);
  }
  // O bloco em si (primeiro nível) por último: a margem dele some por baixo em vez de abrir espaço dentro.
  return [...out.slice(1), ...out.slice(0, 1)];
}

function nearest(
  start: Box,
  host: Box,
  boxes: Box[],
  fits: (at: Box, host: Box, boxes: Box[]) => boolean,
  zoom: number
): CopyRoom | null {
  const height = start.bottom - start.top;
  const width = start.right - start.left;
  const gap = DUP_GAP * zoom;
  const step = 16 * zoom;
  let best: { d: number; dx: number; dy: number } | null = null;
  for (let y = host.top; y + height <= host.bottom + 1; y += step)
    for (let x = host.left + gap; x + width <= host.right - gap; x += step) {
      const dx = x - start.left;
      const dy = y - start.top;
      const d = Math.hypot(dx, dy);
      if ((!best || d < best.d) && fits(shifted(start, dx, dy), host, boxes))
        best = { d, dx, dy };
    }
  return best
    ? { add: 0, dx: best.dx, dy: best.dy, hostAfter: host.bottom - host.top }
    : null;
}
