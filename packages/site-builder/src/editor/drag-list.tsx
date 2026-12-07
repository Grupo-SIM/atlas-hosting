"use client";

import {
  type CSSProperties,
  type MouseEvent,
  type PointerEvent,
  useRef,
  useState,
} from "react";

/** Quanto o ponteiro anda antes de virar arrasto (menos que isso é clique). */
const THRESHOLD = 5;

/** Destino do arrasto: a posição na lista onde o centro do item arrastado está, pelas outras linhas. */
export function dropIndex(
  rows: { height: number; top: number }[],
  from: number,
  center: number
): number {
  let to = 0;
  rows.forEach((r, i) => {
    if (i !== from && center > r.top + r.height / 2) to++;
  });
  return to;
}

/** Quanto cada linha desce (ou sobe) para abrir o espaço do item arrastado na posição `to`. */
export function rowShift(i: number, from: number, to: number, gap: number) {
  if (i === from) return 0;
  if (from < to && i > from && i <= to) return -gap;
  if (to < from && i >= to && i < from) return gap;
  return 0;
}

export interface DragRowProps {
  "data-drag-row": "";
  "data-dragging"?: "";
  onClickCapture: (e: MouseEvent<HTMLElement>) => void;
  onPointerDown: (e: PointerEvent<HTMLElement>) => void;
  style?: CSSProperties;
}

/**
 * Reordenar uma lista do painel arrastando a linha (como no Canva/Trello): com o mouse, segure em qualquer lugar da
 * linha (menos campos de texto); no toque, pelo puxador (`[data-drag-grip]`), para não brigar com a rolagem. As
 * outras linhas abrem espaço enquanto arrasta; ao soltar, `onMove(de, para)`. O clique que termina o arrasto não
 * abre a linha.
 */
export function useDragList(onMove: (from: number, to: number) => void) {
  const [drag, setDrag] = useState<{
    dy: number;
    from: number;
    gap: number;
    to: number;
  } | null>(null);
  // O último estado do arrasto, para o soltar ler sem depender da renderização.
  const current = useRef<typeof drag>(null);
  const swallow = useRef(false);

  const rowProps = (index: number): DragRowProps => ({
    "data-drag-row": "",
    "data-dragging": drag?.from === index ? "" : undefined,
    onClickCapture: e => {
      if (!swallow.current) return;
      swallow.current = false;
      e.preventDefault();
      e.stopPropagation();
    },
    onPointerDown: e => {
      if (e.button !== 0) return;
      const target = e.target as HTMLElement;
      if (target.closest("input,textarea,select,[role=menu]")) return;
      if (e.pointerType !== "mouse" && !target.closest("[data-drag-grip]"))
        return;
      const row = e.currentTarget;
      const list = row.parentElement;
      if (!list) return;
      const els = Array.from(list.children).filter(
        (c): c is HTMLElement =>
          c instanceof HTMLElement && c.dataset.dragRow !== undefined
      );
      const from = els.indexOf(row);
      if (from < 0 || els.length < 2) return;
      const rects = els.map(el => el.getBoundingClientRect());
      const own = rects[from] as DOMRect;
      const next = rects[from + 1] ?? rects[from - 1];
      // Altura da linha + o espaço até a vizinha: quanto as outras andam para abrir lugar.
      const gap = next ? Math.abs(next.top - own.top) : own.height;
      const startY = e.clientY;
      let started = false;
      const move = (ev: globalThis.PointerEvent) => {
        const dy = ev.clientY - startY;
        if (!started) {
          if (Math.abs(dy) < THRESHOLD) return;
          started = true;
          document.body.style.userSelect = "none";
        }
        ev.preventDefault();
        const center = own.top + own.height / 2 + dy;
        current.current = { dy, from, gap, to: dropIndex(rects, from, center) };
        setDrag(current.current);
      };
      const up = () => {
        window.removeEventListener("pointermove", move);
        window.removeEventListener("pointerup", up);
        window.removeEventListener("pointercancel", up);
        document.body.style.userSelect = "";
        if (!started) return;
        swallow.current = true;
        // O clique (se vier) é engolido acima; se não vier, não pode engolir o próximo.
        setTimeout(() => {
          swallow.current = false;
        }, 0);
        const d = current.current;
        current.current = null;
        setDrag(null);
        if (d && d.to !== d.from) onMove(d.from, d.to);
      };
      window.addEventListener("pointermove", move, { passive: false });
      window.addEventListener("pointerup", up);
      window.addEventListener("pointercancel", up);
    },
    style: drag
      ? drag.from === index
        ? {
            boxShadow: "0 8px 24px rgba(0,0,0,.14)",
            cursor: "grabbing",
            position: "relative",
            transform: `translateY(${drag.dy}px)`,
            zIndex: 5,
          }
        : {
            transform: `translateY(${rowShift(index, drag.from, drag.to, drag.gap)}px)`,
            transition: "transform .18s ease",
          }
      : undefined,
  });

  return { dragging: drag !== null, rowProps };
}
