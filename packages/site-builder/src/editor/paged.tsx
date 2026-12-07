"use client";

import { useState } from "react";

/** Quantos itens as listas longas do painel (posts) mostram de cada vez. */
export const PAGE_SIZE = 20;

/**
 * Quantos itens mostrar de uma lista longa: os primeiros `PAGE_SIZE` e, a cada "Mostrar mais", outros `PAGE_SIZE`.
 * Volta ao começo quando `reset` muda (outra busca, outro filtro), para não desenhar centenas de linhas de uma vez.
 */
export function usePaged(reset: string) {
  const [state, setState] = useState<{
    reset: string;
    shown: Record<string, number>;
  }>({ reset, shown: {} });
  // Busca ou filtro novo: volta aos primeiros (sem esperar um efeito, para não desenhar a lista inteira antes).
  const shown = state.reset === reset ? state.shown : {};
  return {
    /** Mostra mais `PAGE_SIZE` da lista `key`. */
    more: (key: string) =>
      setState({
        reset,
        shown: { ...shown, [key]: (shown[key] ?? PAGE_SIZE) + PAGE_SIZE },
      }),
    /** Os itens da lista `key` que aparecem agora. */
    slice: <T,>(key: string, list: T[]) =>
      list.slice(0, shown[key] ?? PAGE_SIZE),
  };
}

/** Botão no fim de uma lista paginada: "Mostrar mais 20 · 20 de 228". Some quando já mostra tudo. */
export function MoreButton({
  onMore,
  shown,
  total,
}: {
  onMore: () => void;
  shown: number;
  total: number;
}) {
  if (shown >= total) return null;
  return (
    <button className="sbe-loadmore" onClick={onMore} type="button">
      Mostrar mais {Math.min(PAGE_SIZE, total - shown)}
      <small>
        {shown} de {total}
      </small>
    </button>
  );
}
