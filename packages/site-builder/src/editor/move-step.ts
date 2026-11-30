/**
 * Setinhas da seleção: troca o item de lugar com o vizinho na direção (−1 = antes, 1 = depois), pulando os que não
 * aparecem (ocultos). Devolve a ordem nova, ou `null` quando ele já está na ponta.
 */
export function stepOrder<T>(
  order: T[],
  item: T,
  dir: -1 | 1,
  visible: (x: T) => boolean = () => true
): T[] | null {
  const from = order.indexOf(item);
  if (from < 0) return null;
  let to = from + dir;
  while (to >= 0 && to < order.length && !visible(order[to] as T)) to += dir;
  if (to < 0 || to >= order.length) return null;
  const next = order.slice();
  next[from] = order[to] as T;
  next[to] = item;
  return next;
}
