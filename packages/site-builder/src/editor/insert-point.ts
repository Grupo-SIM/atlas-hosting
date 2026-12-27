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

/**
 * Soltar na divisa da página com o cabeçalho ou o rodapé (logo abaixo do último bloco do cabeçalho, ou logo acima do
 * primeiro do rodapé) entra **na página**, no começo ou no fim: na tela é o mesmo lugar, mas dentro do cabeçalho ou do
 * rodapé o elemento apareceria em todas as páginas. Nos outros pontos deles, o destino não muda. `null` = a página está
 * vazia (quem chama põe nela).
 */
export function keepOnPage(
  target: { id: string; place: "after" | "before" },
  roots: { footer: BlockBox[]; header: BlockBox[]; page: BlockBox[] }
): { id: string; place: "after" | "before" } | null {
  const shown = (list: BlockBox[]) => list.filter(b => b.bottom > b.top);
  const page = shown(roots.page);
  if (target.place === "before" && shown(roots.footer)[0]?.id === target.id) {
    const last = page[page.length - 1];
    return last ? { id: last.id, place: "after" } : null;
  }
  const header = shown(roots.header);
  if (target.place === "after" && header[header.length - 1]?.id === target.id) {
    const first = page[0];
    return first ? { id: first.id, place: "before" } : null;
  }
  return target;
}
