"use client";

import { useEffect, useLayoutEffect } from "react";
import { FLOW_FIT_JS, FLOW_FIT_VERSION } from "./flow-fit.js";

declare global {
  interface Window {
    __sbFlowV?: number;
    sbFlowFit?: (root?: ParentNode) => void;
  }
}

const ensure = () => {
  if (window.sbFlowFit && window.__sbFlowV === FLOW_FIT_VERSION) return;
  const script = document.createElement("script");
  script.textContent = FLOW_FIT_JS;
  document.body.appendChild(script);
  script.remove();
};

/**
 * No editor (e na prévia do modal Anúncios), que desenham o site sem os efeitos: estica os anúncios da coluna lateral
 * que continua sobre os blocos de baixo até o fim do espaço vazio à direita (`FLOW_FIT_JS`), a cada desenho e quando
 * a página muda de tamanho. Assim a pessoa vê, no editor, todos os espaços que cabem ali.
 */
export function FlowFit() {
  // A cada desenho: uma mudança no site pode trocar a altura das notícias ou recriar a coluna.
  useLayoutEffect(() => {
    ensure();
    window.sbFlowFit?.(document);
  });
  useEffect(() => {
    let raf = 0;
    const later = () => {
      if (!raf)
        raf = requestAnimationFrame(() => {
          raf = 0;
          window.sbFlowFit?.(document);
        });
    };
    const ro =
      typeof ResizeObserver === "undefined" ? null : new ResizeObserver(later);
    for (const root of document.querySelectorAll(".sb")) {
      ro?.observe(root);
      const main = root.querySelector("main");
      if (main) ro?.observe(main);
    }
    window.addEventListener("resize", later);
    return () => {
      ro?.disconnect();
      window.removeEventListener("resize", later);
      if (raf) cancelAnimationFrame(raf);
    };
  }, []);
  return null;
}
