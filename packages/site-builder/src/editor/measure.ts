/**
 * Tamanho exato de um item em px do site (os mesmos px do CSS do template), para a etiqueta "L × A" embaixo da
 * moldura de seleção. Não depende do zoom do canvas nem de rotação: vem do tamanho de layout do elemento.
 */

/** O mínimo do estilo calculado que a medida usa. */
export interface SizeStyle {
  borderBottomWidth: string;
  borderLeftWidth: string;
  borderRightWidth: string;
  borderTopWidth: string;
  boxSizing: string;
  display: string;
  height: string;
  paddingBottom: string;
  paddingLeft: string;
  paddingRight: string;
  paddingTop: string;
  width: string;
}

export interface Size {
  height: number;
  width: number;
}

const px = (v: string) => Number.parseFloat(v) || 0;

/**
 * Largura e altura da caixa inteira (com padding e borda), em px do site.
 *
 * - Caixa comum: o `width`/`height` calculado (já em px do próprio elemento, sem o zoom do canvas e sem rotação),
 *   somando padding e borda quando o `box-sizing` é `content-box`. Multiplicado por `ownZoom`, o `zoom` que o
 *   próprio item (ou algo em volta dele dentro do site) tem.
 * - Texto em linha, SVG e o que não tem `width` em px: a caixa da tela (`rect`) dividida por `screenZoom`, a escala
 *   total entre o site e a tela (o zoom do canvas vezes o do item).
 */
export function exactSize(
  cs: SizeStyle,
  rect: Size,
  ownZoom: number,
  screenZoom: number
): Size {
  const w = Number.parseFloat(cs.width);
  const h = Number.parseFloat(cs.height);
  const inline = cs.display === "inline" || cs.display === "contents";
  if (!inline && cs.width.endsWith("px") && cs.height.endsWith("px")) {
    const box = cs.boxSizing === "border-box";
    const width =
      w +
      (box
        ? 0
        : px(cs.paddingLeft) +
          px(cs.paddingRight) +
          px(cs.borderLeftWidth) +
          px(cs.borderRightWidth));
    const height =
      h +
      (box
        ? 0
        : px(cs.paddingTop) +
          px(cs.paddingBottom) +
          px(cs.borderTopWidth) +
          px(cs.borderBottomWidth));
    return { height: height * ownZoom, width: width * ownZoom };
  }
  const z = screenZoom > 0 ? screenZoom : 1;
  return { height: rect.height / z, width: rect.width / z };
}

/** "440 × 147,8 px": inteiro quando é inteiro, senão uma casa decimal (vírgula, como no resto do painel). */
export function formatSize(size: Size): string {
  const f = (n: number) =>
    (Math.round(n * 10) / 10).toLocaleString("pt-BR", {
      maximumFractionDigits: 1,
    });
  return `${f(size.width)} × ${f(size.height)} px`;
}

export interface Box {
  bottom: number;
  left: number;
  right: number;
  top: number;
}

/**
 * O que fica logo acima de `target` (a linha tracejada "N px" da seleção, como no Figma): entre `others` (caixas de
 * tela do que se vê no bloco), o de baixo mais alto que termina acima do topo do item e cruza com ele na horizontal.
 * Sem nenhum, a borda de cima da seção (`floor`). `x`: onde a linha passa — o meio do trecho em comum.
 */
export function gapAbove(
  target: Box,
  others: Box[],
  floor: Box
): { from: number; x: number } {
  let best: Box | null = null;
  for (const o of others) {
    if (o.bottom > target.top + 0.5) continue;
    if (Math.min(o.right, target.right) - Math.max(o.left, target.left) <= 0)
      continue;
    if (!best || o.bottom > best.bottom) best = o;
  }
  const over = best ?? floor;
  const left = Math.max(over.left, target.left);
  const right = Math.min(over.right, target.right);
  return {
    from: best ? best.bottom : floor.top,
    x: right > left ? (left + right) / 2 : (target.left + target.right) / 2,
  };
}

/** "144 px" (px do site, arredondado). */
export const formatGap = (px: number) =>
  `${Math.round(px).toLocaleString("pt-BR")} px`;
