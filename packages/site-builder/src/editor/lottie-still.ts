"use client";

import { type RefObject, useEffect } from "react";

/** O mesmo player do site publicado (`renderer/fx-runtime.ts`), versão leve só com SVG. */
const PLAYER_SRC =
  "https://cdnjs.cloudflare.com/ajax/libs/lottie-web/5.12.2/lottie_light.min.js";

interface LottieAnim {
  addEventListener: (name: string, fn: () => void) => void;
  destroy: () => void;
  goToAndStop: (frame: number, isFrame: boolean) => void;
  totalFrames: number;
}
interface LottieLib {
  loadAnimation: (o: {
    autoplay: boolean;
    container: Element;
    loop: boolean;
    path: string;
    renderer: "svg";
  }) => LottieAnim;
}

let player: Promise<LottieLib | null> | null = null;
/** Baixa o player uma vez (o do site, se a página já o tiver). Falhou (sem rede): `null`, fica o quadro tracejado. */
function loadPlayer(): Promise<LottieLib | null> {
  const w = window as unknown as { lottie?: LottieLib };
  if (w.lottie) return Promise.resolve(w.lottie);
  player ??= new Promise(resolve => {
    const s = document.createElement("script");
    s.async = true;
    s.src = PLAYER_SRC;
    s.onload = () => resolve(w.lottie ?? null);
    s.onerror = () => {
      player = null;
      resolve(null);
    };
    document.head.append(s);
  });
  return player;
}

/**
 * Quadro da animação que fica parado no editor: o do meio, onde ela está "cheia" (no começo muitas ainda estão
 * entrando, e os contadores ainda em zero).
 */
export const stillFrame = (total: number) =>
  Math.max(0, Math.round((total - 1) / 2));

/**
 * Animações Lottie (`[data-sb-lottie]`) paradas no canvas do editor: a animação aparece no lugar exato em que fica no
 * site, num quadro só, sem se mexer — quem edita vê o que é cada item e onde ele está (antes era um quadro tracejado
 * "Animação Lottie"). Acompanha o canvas: bloco novo, endereço trocado ou bloco removido.
 */
export function useLottieStill(
  canvasRef: RefObject<HTMLElement | null>,
  enabled = true
) {
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!(enabled && canvas)) return;
    const mounted = new Map<Element, { anim: LottieAnim; url: string }>();
    let stopped = false;
    let lib: LottieLib | null = null;
    const mount = (el: Element) => {
      const url = el.getAttribute("data-sb-lottie") ?? "";
      const had = mounted.get(el);
      if (had?.url === url) return;
      had?.anim.destroy();
      mounted.delete(el);
      if (!(lib && /^(https?:\/\/|\/)/.test(url))) return;
      try {
        const anim = lib.loadAnimation({
          autoplay: false,
          container: el,
          loop: false,
          path: url,
          renderer: "svg",
        });
        anim.addEventListener("DOMLoaded", () => {
          anim.goToAndStop(stillFrame(anim.totalFrames), true);
          el.setAttribute("data-lot-still", "");
        });
        mounted.set(el, { anim, url });
      } catch {
        // Arquivo inválido: fica o quadro tracejado.
      }
    };
    const sync = () => {
      if (stopped || !lib) return;
      for (const el of canvas.querySelectorAll("[data-sb-lottie]")) mount(el);
      for (const [el, m] of mounted)
        if (!el.isConnected) {
          m.anim.destroy();
          mounted.delete(el);
        }
    };
    // Só baixa o player se o site tiver alguma animação.
    const start = () => {
      if (lib || !canvas.querySelector("[data-sb-lottie]")) return;
      void loadPlayer().then(l => {
        lib = l;
        sync();
      });
    };
    let queued = 0;
    const observer = new MutationObserver(() => {
      if (queued) return;
      queued = requestAnimationFrame(() => {
        queued = 0;
        start();
        sync();
      });
    });
    observer.observe(canvas, {
      attributeFilter: ["data-sb-lottie"],
      attributes: true,
      childList: true,
      subtree: true,
    });
    start();
    return () => {
      stopped = true;
      observer.disconnect();
      cancelAnimationFrame(queued);
      for (const m of mounted.values()) m.anim.destroy();
      mounted.clear();
    };
  }, [canvasRef, enabled]);
}
