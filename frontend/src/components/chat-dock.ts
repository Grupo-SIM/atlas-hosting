/**
 * Posição do balão do chat (Atlas IA): solto num ponto da tela ou escondido numa borda (esquerda, direita, em cima
 * ou embaixo), com uma tira visível para trazer de volta. Só contas: o componente aplica e guarda.
 */

export type ChatEdge = "bottom" | "left" | "right" | "top";

export interface ChatDock {
  /** Borda onde está escondido; `null` = solto. */
  edge: ChatEdge | null;
  /** Canto de cima à esquerda do botão (px na tela). Escondido, só vale a coordenada ao longo da borda. */
  x: number;
  y: number;
}

/** Evento que a página dispara quando muda o canto padrão do balão (ex.: a landing, que pede `--atlas-chat-bottom`). */
export const CHAT_PLACE_EVENT = "atlas:chat-place";

/** Quanto do botão continua visível quando está escondido numa borda. */
export const CHAT_PEEK = 22;
/** Margem mínima das bordas quando está solto. */
export const CHAT_MARGIN = 12;
/** Soltar a menos disto de uma borda (ou passando dela) esconde o balão nessa borda. */
export const CHAT_DOCK_DISTANCE = 28;

interface View {
  height: number;
  width: number;
}

const clamp = (v: number, lo: number, hi: number) =>
  Math.min(Math.max(v, lo), Math.max(lo, hi));

/** Posição inicial: canto de baixo à direita; no celular/tablet mais para cima (barras de baixo das telas). */
export function defaultChatDock(
  view: View,
  size: number,
  /** Distância do fundo pedida pela página (ex.: a landing, sem barra inferior); sem ela, o padrão do painel. */
  bottom?: number
): ChatDock {
  const bottomGap = bottom ?? (view.width <= 1024 ? 110 : 20);
  return {
    edge: null,
    x: view.width - size - 20,
    y: view.height - size - bottomGap,
  };
}

/**
 * Onde o balão fica ao soltar: perto (ou além) de uma borda, escondido nela (a mais próxima); senão, solto, dentro
 * da tela.
 */
export function settleChatDock(
  drop: { x: number; y: number },
  view: View,
  size: number
): ChatDock {
  const distances: [ChatEdge, number][] = [
    ["left", drop.x],
    ["right", view.width - (drop.x + size)],
    ["top", drop.y],
    ["bottom", view.height - (drop.y + size)],
  ];
  const [edge, distance] = distances.reduce((a, b) => (b[1] < a[1] ? b : a));
  if (distance < CHAT_DOCK_DISTANCE)
    return fitChatDock({ edge, ...drop }, view, size);
  return fitChatDock({ edge: null, ...drop }, view, size);
}

/** Mantém a posição válida na tela atual (ex.: depois de girar o celular ou redimensionar a janela). */
export function fitChatDock(
  dock: ChatDock,
  view: View,
  size: number
): ChatDock {
  const maxX = view.width - size - CHAT_MARGIN;
  const maxY = view.height - size - CHAT_MARGIN;
  if (!dock.edge)
    return {
      edge: null,
      x: clamp(dock.x, CHAT_MARGIN, maxX),
      y: clamp(dock.y, CHAT_MARGIN, maxY),
    };
  // Escondido: encostado na borda, com a tira `CHAT_PEEK` visível; ao longo da borda, dentro da tela.
  if (dock.edge === "left" || dock.edge === "right")
    return {
      edge: dock.edge,
      x: dock.edge === "left" ? CHAT_PEEK - size : view.width - CHAT_PEEK,
      y: clamp(dock.y, CHAT_MARGIN, maxY),
    };
  return {
    edge: dock.edge,
    x: clamp(dock.x, CHAT_MARGIN, maxX),
    y: dock.edge === "top" ? CHAT_PEEK - size : view.height - CHAT_PEEK,
  };
}

/** Tocar no balão escondido: ele sai da borda e fica inteiro à vista, no mesmo ponto ao longo dela. */
export function revealChatDock(
  dock: ChatDock,
  view: View,
  size: number
): ChatDock {
  if (!dock.edge) return dock;
  const inset = 16;
  const x =
    dock.edge === "left"
      ? inset
      : dock.edge === "right"
        ? view.width - size - inset
        : dock.x;
  const y =
    dock.edge === "top"
      ? inset
      : dock.edge === "bottom"
        ? view.height - size - inset
        : dock.y;
  return fitChatDock({ edge: null, x, y }, view, size);
}

/** Lê o que foi guardado no navegador; qualquer coisa estranha vira `null` (usa a posição padrão). */
export function parseChatDock(raw: string | null): ChatDock | null {
  try {
    const v = JSON.parse(raw ?? "null") as Partial<ChatDock> | null;
    if (!v || typeof v.x !== "number" || typeof v.y !== "number") return null;
    if (!(Number.isFinite(v.x) && Number.isFinite(v.y))) return null;
    const edge =
      v.edge === "left" ||
      v.edge === "right" ||
      v.edge === "top" ||
      v.edge === "bottom"
        ? v.edge
        : null;
    return { edge, x: v.x, y: v.y };
  } catch {
    return null;
  }
}
