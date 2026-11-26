"use client";

import { useEffect, useState } from "react";
import { Modal } from "./Modal.js";

export interface ReelItem {
  /** Capa do cartão (imagem ou pôster do vídeo). */
  poster: string;
  /** O que o cartão toca (`data-reel`): arquivo de vídeo ou player do YouTube/TikTok/Instagram. */
  src: string;
  title: string;
  /** O cartão toca um arquivo de vídeo (não um player). */
  video: boolean;
}

/** Cartões de vídeo em pé (`.sb-short[data-reel]`) da mesma fileira do cartão clicado, na ordem do site. */
export function reelsAround(card: HTMLElement): {
  index: number;
  items: ReelItem[];
} {
  const cards = Array.from(
    card.parentElement?.querySelectorAll<HTMLElement>(".sb-short[data-reel]") ??
      [card]
  );
  const items = cards.map(c => {
    const video = c.querySelector("video");
    return {
      poster:
        video?.getAttribute("poster") ||
        c.querySelector("img")?.getAttribute("src") ||
        "",
      src: c.getAttribute("data-reel") ?? "",
      title: c.getAttribute("data-title") ?? "",
      video: Boolean(video?.getAttribute("src")),
    };
  });
  return { index: Math.max(0, cards.indexOf(card)), items };
}

/**
 * Vídeo em pé (stories/shorts) aberto no editor como o visitante vê no site: o vídeo grande no meio, o título
 * embaixo, setas para o anterior e o próximo e o × para fechar (Esc e clique fora também fecham).
 */
export function ReelPopup({
  index,
  items,
  onClose,
}: {
  index: number;
  items: ReelItem[];
  onClose: () => void;
}) {
  const [i, setI] = useState(index);
  const n = items.length;
  const go = (step: number) => setI(cur => (cur + step + n) % n);

  useEffect(() => {
    if (n < 2) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "ArrowLeft") go(-1);
      if (e.key === "ArrowRight") go(1);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  const item = items[i];
  if (!item) return null;
  const { src } = item;
  // Mesma escolha do site (`nav-runtime`): YouTube e outros players em iframe, arquivo no <video>, senão a capa.
  const stage = src.startsWith("https://www.youtube-nocookie.com/") ? (
    <iframe
      allow="autoplay; encrypted-media; picture-in-picture"
      allowFullScreen
      src={`${src}${src.includes("?") ? "&" : "?"}autoplay=1&playsinline=1&rel=0`}
      title={item.title || "Vídeo"}
    />
  ) : item.video ? (
    <video
      autoPlay
      controls
      loop
      playsInline
      poster={item.poster || undefined}
      src={src}
    />
  ) : src.startsWith("https://") ? (
    <iframe
      allow="autoplay; encrypted-media; picture-in-picture; fullscreen; clipboard-write"
      allowFullScreen
      src={src}
      title={item.title || "Vídeo"}
    />
  ) : item.poster ? (
    <img alt="" src={item.poster} />
  ) : null;

  return (
    <Modal
      backdropClassName="sbe-reels"
      className="sbe-reels-stage"
      label={item.title || "Vídeo"}
      onClose={onClose}
    >
      {({ close }) => (
        <>
          <button
            aria-label="Fechar"
            className="sbe-reels-btn sbe-reels-close"
            onClick={close}
            type="button"
          >
            ×
          </button>
          {n > 1 ? (
            <>
              <button
                aria-label="Anterior"
                className="sbe-reels-btn sbe-reels-prev"
                onClick={() => go(-1)}
                type="button"
              >
                ‹
              </button>
              <button
                aria-label="Próximo"
                className="sbe-reels-btn sbe-reels-next"
                onClick={() => go(1)}
                type="button"
              >
                ›
              </button>
            </>
          ) : null}
          <div className="sbe-reels-media" key={`${i}:${src}`}>
            {stage}
            {item.title ? (
              <div className="sbe-reels-cap">{item.title}</div>
            ) : null}
          </div>
        </>
      )}
    </Modal>
  );
}
