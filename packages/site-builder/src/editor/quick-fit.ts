/**
 * Barra de opções do item selecionado (`QuickBar`) maior que o canvas: os botões que não cabem numa linha ficam atrás
 * do "Mais", que expande a barra (todos, em mais de uma linha). `planQuickFit` faz a conta; `fitQuickBar` mede e
 * aplica (`data-over` nos escondidos, `data-overflow` na barra para mostrar o "Mais").
 */

/**
 * Quantos itens, do começo, cabem na linha. `room` = largura de dentro da barra; `tail` = os fixos do fim (Fechar);
 * `more` = o botão "Mais", que só entra quando nem todos cabem.
 */
export function planQuickFit({
  gap,
  more,
  room,
  tail,
  widths,
}: {
  gap: number;
  more: number;
  room: number;
  tail: number;
  widths: number[];
}): { overflow: boolean; shown: number } {
  const sum = widths.reduce((s, w) => s + w, 0);
  const all =
    sum + gap * Math.max(0, widths.length - 1) + (tail ? gap + tail : 0);
  if (all <= room) return { overflow: false, shown: widths.length };
  // Do fim: o "Mais" e o Fechar, com o espaço entre eles e o último item que fica.
  const free = room - more - (tail ? gap + tail : 0);
  let used = 0;
  let shown = 0;
  for (const w of widths) {
    const next = used + (shown ? gap : 0) + w;
    if (next + gap > free) break;
    used = next;
    shown++;
  }
  return { overflow: true, shown };
}

const fitted = new WeakMap<HTMLElement, string>();

/**
 * Encaixa a barra em `maxW` px: mede a largura natural de cada botão, esconde os que não cabem (menos com a barra
 * aberta, `data-open`) e mostra o "Mais" (`.sbq-more`). Só refaz a conta quando a largura, o aberto/fechado ou o
 * conteúdo da barra mudam (a barra é reposicionada a cada quadro do arrasto).
 */
export function fitQuickBar(bar: HTMLElement, maxW: number): void {
  const open = bar.dataset.open !== undefined;
  const key = `${Math.round(maxW)}|${open}|${bar.childElementCount}|${bar.textContent?.length ?? 0}`;
  if (fitted.get(bar) === key) return;
  fitted.set(bar, key);
  const kids = [...bar.children].filter(
    (el): el is HTMLElement => el instanceof HTMLElement
  );
  const more = kids.find(el => el.classList.contains("sbq-more"));
  const tailEls = kids.filter(el => el.classList.contains("sbq-close"));
  const items = kids.filter(el => el !== more && !tailEls.includes(el));
  for (const el of items) el.removeAttribute("data-over");
  // Mede numa linha só, na largura natural (com o "Mais" à mostra, para saber o tamanho dele).
  bar.dataset.measure = "";
  bar.dataset.overflow = "";
  const cs = getComputedStyle(bar);
  const gap = Number.parseFloat(cs.columnGap) || 0;
  const pad =
    (Number.parseFloat(cs.paddingLeft) || 0) +
    (Number.parseFloat(cs.paddingRight) || 0) +
    (Number.parseFloat(cs.borderLeftWidth) || 0) +
    (Number.parseFloat(cs.borderRightWidth) || 0);
  const widths = items.map(el => el.getBoundingClientRect().width);
  const tail =
    tailEls.reduce((s, el) => s + el.getBoundingClientRect().width, 0) +
    gap * Math.max(0, tailEls.length - 1);
  const moreW = more?.getBoundingClientRect().width ?? 0;
  delete bar.dataset.measure;
  delete bar.dataset.overflow;
  const plan = planQuickFit({
    gap,
    more: moreW,
    room: maxW - pad,
    tail,
    widths,
  });
  if (plan.overflow) {
    bar.dataset.overflow = "";
    if (!open) for (const el of items.slice(plan.shown)) el.dataset.over = "";
  }
  bar.style.maxWidth = `${Math.round(maxW)}px`;
}
