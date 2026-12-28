"use client";

import { useEffect, useLayoutEffect, useRef } from "react";
import { SEAT_JS, SEAT_VERSION } from "./seat-runtime.js";

declare global {
  interface Window {
    __sbSeatV?: number;
    sbSeats?: (root?: ParentNode) => void;
  }
}

/** Põe o `window.sbSeats` na página, se ainda não estiver (ou se for de uma versão antiga do script). */
export const ensureSeats = () => {
  if (window.sbSeats && window.__sbSeatV === SEAT_VERSION) return;
  const script = document.createElement("script");
  script.textContent = SEAT_JS;
  document.body.appendChild(script);
  script.remove();
};

/**
 * No editor e nas prévias (no site publicado é o `SEAT_RUNTIME`): os itens soltos com lugar próprio no tablet e no
 * celular (`Block.seats`), a cada desenho e quando as medidas mudam. Só no site em que está.
 */
export function SeatFit() {
  const ref = useRef<HTMLSpanElement | null>(null);
  const fit = () => {
    const root = ref.current?.closest(".sb");
    if (!root) return;
    ensureSeats();
    window.sbSeats?.(root);
  };
  // A cada desenho: a mudança pode ter trocado o item em que ele encosta, ou a altura dele.
  useLayoutEffect(fit);
  useEffect(() => {
    const root = ref.current?.closest(".sb");
    if (!root) return;
    let raf = 0;
    const later = () => {
      if (!raf)
        raf = requestAnimationFrame(() => {
          raf = 0;
          window.sbSeats?.(root);
        });
    };
    const ro =
      typeof ResizeObserver === "undefined" ? null : new ResizeObserver(later);
    ro?.observe(root);
    for (const f of root.querySelectorAll(".sb-free[data-sb-seat]")) {
      ro?.observe(f);
      if (f.parentElement) ro?.observe(f.parentElement);
    }
    return () => {
      ro?.disconnect();
      if (raf) cancelAnimationFrame(raf);
    };
  });
  return <span hidden ref={ref} />;
}
