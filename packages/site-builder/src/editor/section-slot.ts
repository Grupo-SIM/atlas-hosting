/**
 * Encaixe entre seções ao arrastar: segurando a seção (ou o único conteúdo dela) parada na divisa entre duas, o
 * espaço abre ali e, ao soltar, a seção vai para aquele lugar — como as setas ↑↓ fazem. Longe de uma divisa, o
 * arrasto continua livre (sobrepõe). Aqui ficam as contas; o DOM e o tempo parado ficam no editor.
 */

/** Retângulo vertical de uma seção na tela (px), na ordem da página. */
export interface SlotBox {
  bottom: number;
  id: string;
  top: number;
}

/** Uma divisa onde a seção arrastada pode entrar. */
export interface SectionSlot {
  /** Posição na lista das outras seções (0 = antes da primeira; o total = depois da última). */
  index: number;
  /** Onde entra: antes da seção seguinte ou, no fim da página, depois da última. */
  target: { id: string; place: "after" | "before" };
  /** Altura da divisa na tela (px): o meio do vão entre as duas seções. */
  y: number;
  /** Altura do vão entre as duas seções (margens), que também conta como "na divisa". */
  span: number;
}

/** Divisa com o espaço já aberto: a seção seguinte (ou a margem do fim) desceu `gap` px de tela. */
export interface OpenSlot {
  gap: number;
  index: number;
}

/**
 * As divisas entre as outras seções da página, sem a posição que a arrastada já ocupa (soltar ali não muda nada).
 * Com um espaço aberto, a divisa dele fica no meio do espaço.
 */
export function sectionSlots(
  boxes: SlotBox[],
  movingId: string,
  open?: OpenSlot | null
): SectionSlot[] {
  const at = boxes.findIndex(b => b.id === movingId);
  if (at < 0) return [];
  const shown = (b: SlotBox) => b.id !== movingId && b.bottom > b.top;
  const rest = boxes.filter(shown);
  const own = boxes.slice(0, at).filter(shown).length;
  const out: SectionSlot[] = [];
  for (let k = 0; k <= rest.length; k++) {
    if (k === own) continue;
    const next = rest[k];
    const prev = rest[k - 1];
    const ref = next ?? prev;
    if (!ref) continue;
    // Entre duas seções, o meio do vão (margens) entre o pé de uma e o topo da outra; o espaço aberto entra no vão.
    // Na ponta da página (antes da primeira, depois da última), o meio do espaço aberto ali.
    const half = open?.index === k ? open.gap / 2 : 0;
    const span = next && prev ? Math.max(0, next.top - prev.bottom) : 0;
    const y =
      next && prev
        ? prev.bottom + span / 2
        : next
          ? next.top - half
          : ref.bottom + half;
    out.push({
      index: k,
      span,
      target: next
        ? { id: next.id, place: "before" }
        : { id: ref.id, place: "after" },
      y,
    });
  }
  return out;
}

/**
 * A divisa sob o ponteiro (`y`, px de tela): a mais perto dentro de `reach`. A que está aberta vale em todo o espaço
 * aberto (e um pouco além), para o espaço não fechar enquanto o item está em cima dele.
 */
export function slotNear(
  slots: SectionSlot[],
  y: number,
  reach: number,
  open?: OpenSlot | null
): SectionSlot | null {
  let best: SectionSlot | null = null;
  let bestDist = Number.POSITIVE_INFINITY;
  for (const s of slots) {
    const r =
      s.span / 2 + (open?.index === s.index ? Math.max(reach, 16) : reach);
    const d = Math.abs(y - s.y);
    if (d <= r && d < bestDist) {
      best = s;
      bestDist = d;
    }
  }
  return best;
}

/**
 * O item arrastado é a seção inteira? Vale a própria seção ou um item que é o único conteúdo dela (a "área" que
 * envolve tudo): subindo do item até a seção, nenhum nível tem outro filho à vista.
 */
export function fillsSection(section: HTMLElement, el: HTMLElement): boolean {
  if (el === section) return true;
  if (!section.contains(el)) return false;
  let child: HTMLElement = el;
  let parent = el.parentElement;
  while (parent) {
    for (const sib of Array.from(parent.children)) {
      if (sib === child || !(sib instanceof HTMLElement)) continue;
      const r = sib.getBoundingClientRect();
      if (r.width > 1 && r.height > 1) return false;
    }
    if (parent === section) return true;
    child = parent;
    parent = parent.parentElement;
  }
  return false;
}
