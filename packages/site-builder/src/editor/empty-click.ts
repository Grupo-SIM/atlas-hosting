/**
 * Clique num lugar vazio fora da página e do painel da direita (barra lateral esquerda, barra do Atlas) tira a seleção — como no Canva/Figma. Só
 * no vazio de verdade: clicar num controle (campo, botão, lista, switch…) ou num texto mantém a seleção, senão mexer
 * no painel da direita perderia o que está sendo editado.
 */

/** Controles: o clique neles (ou dentro deles) nunca desmarca. */
const CONTROLS =
  'a,button,input,textarea,select,option,label,summary,[role="button"],[role="switch"],[role="tab"],[role="menuitem"],[role="option"],[role="slider"],[contenteditable="true"],[tabindex]:not([tabindex="-1"])';

/**
 * Áreas que agem sobre a seleção (painel da direita, barra flutuante, setas, seletor de cor, modais, menus) e alças
 * de arrastar. O painel da direita conta inteiro: clicar no vazio dele não fecha o item aberto — só clicar fora dele.
 */
const KEEP =
  '.sbe-right,.sbq-bar,.sbe-movebar,.sbe-photo,.sbe-framebar,.sbp-pop,.sbe-layer,.sbe-item-menu,.sbe-resizer,.sbe-ai-grip,[role="dialog"],[role="menu"],[role="listbox"]';

/** Mídia e desenho: não são "vazio". */
const MEDIA = "img,svg,video,canvas,iframe,picture,hr";

/** O elemento tem texto próprio (não só filhos com texto)? Clique num rótulo ou numa dica não é vazio. */
const ownText = (el: Element) =>
  Array.from(el.childNodes).some(
    n => n.nodeType === Node.TEXT_NODE && (n.textContent ?? "").trim() !== ""
  );

/**
 * O clique caiu num lugar vazio fora da página? `canvas` é a área da página (lá o próprio editor decide). Clique na
 * barra de rolagem de um painel (fora da área do conteúdo) não conta.
 */
export function isEmptyClick(
  target: EventTarget | null,
  canvas: Element | null,
  point?: { offsetX: number; offsetY: number }
): boolean {
  if (!(target instanceof Element)) return false;
  if (canvas?.contains(target)) return false;
  if (target.closest(CONTROLS) || target.closest(KEEP)) return false;
  if (target.closest(MEDIA)) return false;
  if (ownText(target)) return false;
  if (
    point &&
    target instanceof HTMLElement &&
    (point.offsetX > target.clientWidth || point.offsetY > target.clientHeight)
  )
    return false;
  return true;
}
