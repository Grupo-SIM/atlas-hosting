import { showsOwnBox } from "./free-move.js";
import { isDrawnIcon } from "./icon-el.js";

export interface ElementNode {
  children: ElementNode[];
  label: string;
  path: string;
}

const NAMES: Record<string, string> = {
  A: "link",
  BUTTON: "botão",
  H1: "título",
  H2: "título",
  H3: "título",
  H4: "título",
  H5: "título",
  H6: "título",
  IFRAME: "vídeo",
  IMG: "imagem",
  INPUT: "campo",
  LABEL: "texto",
  NAV: "menu",
  P: "texto",
  SPAN: "texto",
  SVG: "ícone",
  TEXTAREA: "campo",
  UL: "lista",
  VIDEO: "vídeo",
};

/** Elementos que valem como um item só, sem descer ao que há dentro. */
const ATOMIC = new Set([
  "A",
  "BUTTON",
  "H1",
  "H2",
  "H3",
  "H4",
  "H5",
  "H6",
  "IFRAME",
  "IMG",
  "INPUT",
  "LABEL",
  "P",
  "SVG",
  "TEXTAREA",
  "VIDEO",
]);

/** Tags que são conteúdo (texto, link, mídia, campo): nunca são "só uma caixa". */
export const CONTENT_TAGS =
  "a,button,img,video,iframe,svg,picture,canvas,input,textarea,select,label,h1,h2,h3,h4,h5,h6,p,li,figure";

/** O elemento tem texto próprio (não só dentro dos filhos)? */
export const ownText = (x: Element) =>
  Array.from(x.childNodes).some(
    n => n.nodeType === Node.TEXT_NODE && (n.textContent ?? "").trim()
  );

/** Filhos que contam na tela (sem `<style>`, `<script>` e `<link>`). */
export const visualKids = (x: Element) =>
  Array.from(x.children).filter(
    c => !["LINK", "SCRIPT", "STYLE"].includes(c.tagName)
  ) as HTMLElement[];

/** Caixa sem significado próprio (sem texto, não é conteúdo nem bloco), que pode só embrulhar outra coisa. */
export const isBox = (x: Element) =>
  !(x.matches(CONTENT_TAGS) || ownText(x) || x.hasAttribute("data-block-id"));

/**
 * O vídeo (iframe ou `<video>`) que o elemento é, ou que ele só embrulha (caixas de um filho só, sem texto: a moldura,
 * a coluna do vídeo). Na tela é um item só, chamado "vídeo".
 */
export function wrappedVideo(el: Element): HTMLElement | null {
  let cur: Element = el;
  for (let i = 0; i < 8; i++) {
    if (cur.matches("iframe,video")) return cur as HTMLElement;
    const kids = visualKids(cur);
    const kid = kids[0];
    if (kids.length !== 1 || !kid || !isBox(cur)) return null;
    cur = kid;
  }
  return null;
}

export const elementName = (el: Element) =>
  // Animação Lottie (no editor, parada num quadro): um item só, com o SVG do player dentro.
  el.hasAttribute("data-sb-lottie")
    ? "animação"
    : (NAMES[el.tagName.toUpperCase()] ??
      (wrappedVideo(el) ? "vídeo" : isDrawnIcon(el) ? "ícone" : "área"));

export function elementLabel(el: Element): string {
  const text = (el.textContent ?? "").replace(/\s+/g, " ").trim().slice(0, 24);
  return `${elementName(el)}${text ? ` · ${text}` : ""}`;
}

/**
 * Árvore de itens editáveis dentro de um bloco renderizado. Contêineres sem significado próprio
 * (um `div` com um filho só, por exemplo) são pulados; blocos filhos ficam de fora, pois já
 * aparecem na árvore de blocos. O caminho é o mesmo `nth-child` usado em `elStyles`.
 *
 * `keep`: o caminho do item selecionado, que **sempre** ganha a própria linha — o canvas seleciona caixas que a
 * árvore pularia (a moldura de um filho só em volta da foto, o texto de dentro de um card que é link no 2º clique),
 * e sem isso nada ficava marcado nas Camadas.
 */
export function elementTree(block: HTMLElement, keep = ""): ElementNode[] {
  /** `keep` está dentro de `path` (mais fundo)? */
  const holds = (path: string) => Boolean(keep) && keep.startsWith(`${path}.`);
  // Na ordem que aparece: a troca de lugar (setinhas, arrasto) grava o CSS `order`, e a lista tem de seguir a tela.
  const shown = (parent: Element) =>
    Array.from(parent.children)
      .map((el, i) => ({
        el,
        i,
        o:
          Number.parseInt(
            parent.ownerDocument.defaultView?.getComputedStyle(el).order ?? "0",
            10
          ) || 0,
      }))
      .sort((a, b) => a.o - b.o || a.i - b.i);
  const walk = (parent: Element, prefix: number[]): ElementNode[] => {
    const out: ElementNode[] = [];
    shown(parent).forEach(({ el, i }) => {
      const tag = el.tagName.toUpperCase();
      if (tag === "STYLE" || tag === "SCRIPT" || tag === "LINK") return;
      if (el.hasAttribute("data-block-id")) return;
      const at = [...prefix, i + 1];
      const path = at.join(".");
      const atomic =
        ATOMIC.has(tag) ||
        el.hasAttribute("data-sb-lottie") ||
        (el.children.length === 0 && (el.textContent ?? "").trim() !== "");
      if (atomic && !holds(path)) {
        out.push({ children: [], label: elementLabel(el), path });
        return;
      }
      const kids = walk(el, at);
      // Caixa que se vê (fundo, borda ou sombra) é um item na tela — o canvas a seleciona sozinha — mesmo com um
      // filho só (a moldura azul em volta da foto) ou vazia (uma forma): linha própria.
      const box = el as HTMLElement;
      const visible =
        kids.length <= 1 &&
        !el.classList.contains("sb-free") &&
        !wrappedVideo(el) &&
        box.getBoundingClientRect().width > 1 &&
        box.getBoundingClientRect().height > 1 &&
        showsOwnBox(
          (el.ownerDocument.defaultView ?? window).getComputedStyle(box)
        );
      if (visible) {
        out.push({
          children: kids,
          label: kids.length ? elementName(el) : "forma",
          path,
        });
        return;
      }
      // O item selecionado, ou um item que tem o selecionado dentro dele (link que é card): linha própria.
      if (keep === path || atomic) {
        out.push({
          children: kids,
          label: atomic ? elementLabel(el) : elementName(el),
          path,
        });
        return;
      }
      // Caixa que só embrulha um vídeo (a moldura, a coluna): no canvas o clique pega a caixa de fora (o vídeo e ela
      // são um item só), então a camada aponta para ela.
      const only = kids.length === 1 ? kids[0] : undefined;
      if (
        only &&
        only.children.length === 0 &&
        visualKids(el).length === 1 &&
        isBox(el) &&
        !el.classList.contains("sb-free") &&
        !holds(path) &&
        wrappedVideo(el)
      ) {
        out.push({ ...only, path });
        return;
      }
      if (kids.length > 1) {
        out.push({ children: kids, label: elementName(el), path });
      } else {
        out.push(...kids);
      }
    });
    return out;
  };
  return walk(block, []);
}
