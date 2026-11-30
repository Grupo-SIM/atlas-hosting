/** Retângulo vertical de um bloco na tela (px), na ordem da página. */
export interface BlockBox {
  bottom: number;
  id: string;
  top: number;
}

/**
 * Onde entra um bloco novo a partir de um ponto (altura `y`, px de tela):
 * - `drop` (soltar arrastando): sobre um bloco, encaixa acima dele na metade de cima e abaixo na de baixo;
 * - `click` (clique na página antes de escolher o elemento): sobre um bloco, entra logo abaixo dele.
 * Fora de um bloco (num espaço entre eles), entra antes do primeiro bloco cujo meio está abaixo do ponto, ou depois do
 * último. `null` = a página não tem blocos (quem chama põe no fim).
 */
export function pointTarget(
  blocks: BlockBox[],
  y: number,
  mode: "click" | "drop",
  hit?: BlockBox
): { id: string; place: "after" | "before" } | null {
  const mid = (b: BlockBox) => (b.top + b.bottom) / 2;
  if (hit) {
    if (mode === "click") return { id: hit.id, place: "after" };
    return { id: hit.id, place: y < mid(hit) ? "before" : "after" };
  }
  const shown = blocks.filter(b => b.bottom > b.top);
  const next = shown.find(b => mid(b) > y);
  if (next) return { id: next.id, place: "before" };
  const last = shown[shown.length - 1];
  return last ? { id: last.id, place: "after" } : null;
}
