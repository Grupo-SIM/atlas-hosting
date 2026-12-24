import { mapDevicePaths } from "../model/device.js";
import type { Block, MenuItem } from "../model/index.js";
import { cleanPlace, type Place } from "../model/place.js";
import type { BlockStyle } from "../model/style.js";
import { cropBlock, cropPaths } from "./save-element.js";

/**
 * Duplicar qualquer coisa do canvas. O que está selecionado decide o que a cópia é:
 * - o bloco inteiro: uma cópia do bloco logo abaixo (`duplicateBlock`);
 * - um item de uma lista do bloco (card, link, ícone) ou um trecho dele: o item inteiro, na lista, logo depois;
 * - um card de post (lista que vem dos posts): o post, logo abaixo dele;
 * - um link do menu do site: o item do menu, logo depois;
 * - qualquer outra parte do modelo (um título, uma foto, um botão, um quadro): uma cópia solta dentro do mesmo
 *   bloco, que dá para arrastar para qualquer lugar e editar como o original. No computador ela entra logo embaixo
 *   do original (`DUP_GAP`) e o que vem depois desce para abrir o espaço (`Block.reserve`); arrastada, o espaço fecha.
 */

/** Quanto a cópia solta (ou de um item solto) fica deslocada do original, em px, para as duas aparecerem. */
export const DUP_OFFSET = 16;

/** Espacinho entre o original e a cópia que entra logo embaixo dele, em px. */
export const DUP_GAP = 16;

/** Do estilo do bloco, só o que chega aos itens por herança (letra e cor): fundo, espaçamento e altura ficam com a seção. */
const INHERITED = [
  "color",
  "fontFamily",
  "fontSize",
  "fontStyle",
  "fontWeight",
  "textAlign",
  "textShadow",
  "textTransform",
] as const;

/**
 * Cópia de uma parte do bloco (`keep`, caminho do elemento) para entrar solta: o próprio bloco, com tudo o que foi
 * customizado, mas só aquela parte à mostra — as outras ficam ocultas (`display: none`) e as caixas em volta dela
 * (seção, colunas, cartão) deixam de existir na tela (`display: contents`), então a parte ocupa a caixa do item
 * solto sem herdar o espaçamento nem a grade de onde estava. Classes e herança (fonte, cor) continuam, então ela
 * fica com a cara do original. `all` são os caminhos de todos os elementos do bloco na tela; `look` são ajustes
 * medidos na tela (proporção de uma foto, altura de um quadro, posição). `mute`: há texto solto em volta dela
 * (`besideText`), que não é elemento e só some com a letra em zero.
 */
export function cutoutBlock(
  block: Block,
  keep: string,
  all: string[],
  look: BlockStyle = {},
  mute = false
): Block {
  const copy = cropBlock(block, cropPaths(all, [keep]));
  // Os itens soltos do original ficam com ele; grupos e posição de item solto não valem para a cópia.
  const kids = copy.children?.filter(c => !c.place);
  copy.children = kids?.length ? kids : undefined;
  copy.groups = undefined;
  copy.hidden = undefined;
  copy.place = undefined;
  const styles = { ...(copy.elStyles ?? {}) };
  const parts = keep.split(".");
  const around = new Set<string>();
  for (let i = 1; i < parts.length; i++) {
    const p = parts.slice(0, i).join(".");
    around.add(p);
    styles[p] = {
      ...(styles[p] ?? {}),
      display: "contents",
      ...(mute ? { fontSize: "0px", lineHeight: "0" } : {}),
    };
  }
  // As caixas em volta deixam de existir em todo aparelho: ajuste delas por aparelho não vale mais.
  copy.byDevice = mapDevicePaths(copy.byDevice, p =>
    around.has(p) ? null : p
  );
  if (!copy.byDevice) delete copy.byDevice;
  // O deslocamento do original (`translate`) não vem: a posição da cópia é a do item solto.
  const { translate: _t, ...own } = styles[keep] ?? {};
  styles[keep] = { ...own, margin: 0, ...look } as Record<
    string,
    string | number
  >;
  copy.elStyles = styles;
  // O espaço interno da seção (do tema) não vem: a caixa da cópia é do tamanho dela.
  const style: BlockStyle = { padding: 0 };
  for (const k of INHERITED) {
    const v = copy.style?.[k];
    if (v !== undefined) style[k] = v;
  }
  copy.style = style;
  return copy;
}

const MEDIA_TAGS = new Set([
  "CANVAS",
  "IFRAME",
  "IMG",
  "PICTURE",
  "SVG",
  "VIDEO",
]);

/** Foto ou ícone ao lado de um texto solto na mesma caixa (a foto do depoimento e o nome): a cópia é só da foto. */
export function besideText(el: Element, top: Element): boolean {
  if (!MEDIA_TAGS.has(el.tagName.toUpperCase())) return false;
  for (let a = el.parentElement; a && a !== top; a = a.parentElement)
    for (const n of Array.from(a.childNodes))
      if (n.nodeType === 3 && n.textContent?.trim()) return true;
  return false;
}

const flat = (e: Element) => (e.textContent ?? "").replace(/\s+/g, " ").trim();

/**
 * O que copiar quando o item é um trecho em linha de um texto (a palavra em destaque, o link que é o título todo): o
 * texto inteiro, como no Canva. Sozinho, o trecho traria as palavras em volta dele, que não são elementos e não dá
 * para esconder. `top`: o bloco, de onde não sai.
 */
export function textAround(el: HTMLElement, top: HTMLElement): HTMLElement {
  let cur = el;
  while (
    !MEDIA_TAGS.has(cur.tagName.toUpperCase()) &&
    cur.parentElement &&
    cur.parentElement !== top &&
    cur.parentElement.parentElement !== top
  ) {
    const up: HTMLElement = cur.parentElement;
    const amid = Array.from(up.childNodes).some(
      n => n.nodeType === 3 && n.textContent?.trim()
    );
    const inline = getComputedStyle(cur).display === "inline";
    if (!(amid || (inline && flat(cur) && flat(cur) === flat(up)))) break;
    cur = up;
  }
  return cur;
}

/**
 * Ajustes medidos na tela para a cópia solta ficar igual ao original fora da caixa dele: a foto guarda a proporção
 * em que aparece (o corte), um quadro guarda a altura (pode crescer), e o que estava preso por cima de outra coisa
 * (`position: absolute`) volta ao fluxo dentro do item solto.
 */
export function looseLook(el: Element): BlockStyle {
  const view = el.ownerDocument.defaultView;
  if (!view) return {};
  const look: BlockStyle = {};
  const pinned = (e: Element) =>
    /^(absolute|fixed|sticky)$/.test(view.getComputedStyle(e).position);
  if (pinned(el))
    look.position = Array.from(el.querySelectorAll("*")).some(pinned)
      ? "relative"
      : "static";
  const r = el.getBoundingClientRect();
  if (MEDIA_TAGS.has(el.tagName.toUpperCase())) {
    if (r.width > 0 && r.height > 0) {
      look.width = "100%";
      look.height = "auto";
      look.aspectRatio = String(Math.round((r.width / r.height) * 1000) / 1000);
    }
  } else if (el.children.length > 0 && el instanceof view.HTMLElement) {
    // Altura em px do CSS (o canvas pode estar com zoom): só mínima, para o texto editado poder crescer.
    if (el.offsetHeight > 0) look.minHeight = el.offsetHeight;
  }
  // Largura em % da caixa de onde saiu ("70%") encolheria de novo dentro da cópia, que já tem a largura medida.
  if (!MEDIA_TAGS.has(el.tagName.toUpperCase())) {
    look.width = "100%";
    look.maxWidth = "none";
  }
  return look;
}

/**
 * Onde a cópia solta entra: na caixa do original (`rect`, medida na tela) dentro do bloco (`host`), deslocada
 * `DUP_OFFSET` px para a direita e para baixo.
 */
export function loosePlace(
  rect: { height: number; left: number; top: number; width: number },
  host: { height: number; left: number; top: number; width: number },
  offset = DUP_OFFSET
): Place | undefined {
  if (!(host.width > 0 && host.height > 0)) return undefined;
  return cleanPlace({
    w: (rect.width / host.width) * 100,
    x: ((rect.left - host.left + offset) / host.width) * 100,
    y: ((rect.top - host.top + offset) / host.height) * 100,
  });
}

/** Posição de um item solto deslocada `offset` px (a cópia de um item solto não fica em cima dele). */
export function shiftPlace(
  place: Place,
  host: { height: number; width: number },
  offset = DUP_OFFSET
): Place {
  return (
    cleanPlace({
      w: place.w,
      x: place.x + (host.width > 0 ? (offset / host.width) * 100 : 2),
      y: place.y + (host.height > 0 ? (offset / host.height) * 100 : 2),
    }) ?? place
  );
}

const norm = (v: string | undefined) =>
  (v ?? "").replace(/\s+/g, " ").trim().toLowerCase();

/**
 * Cópia do item do menu do site com este nome (o endereço desempata nomes repetidos), logo depois dele — vale
 * para subitens também. `null` se o nome não é de nenhum item.
 */
export function duplicateMenuItem(
  menu: MenuItem[],
  label: string,
  href?: string
): MenuItem[] | null {
  const want = norm(label);
  if (!want) return null;
  const pick = <T extends { href: string; label: string }>(list: T[]) => {
    const byName = list.flatMap((m, i) => (norm(m.label) === want ? [i] : []));
    return byName.find(i => list[i]?.href === href) ?? byName[0];
  };
  const top = pick(menu);
  if (top !== undefined) {
    const next = structuredClone(menu);
    next.splice(top + 1, 0, structuredClone(menu[top] as MenuItem));
    return next;
  }
  for (const [i, m] of menu.entries()) {
    const kids = m.children ?? [];
    const at = pick(kids);
    if (at === undefined || m.dynamic) continue;
    const next = structuredClone(menu);
    const list = [...kids];
    list.splice(at + 1, 0, { ...(kids[at] as (typeof kids)[number]) });
    next[i] = { ...m, children: list };
    return next;
  }
  return null;
}
