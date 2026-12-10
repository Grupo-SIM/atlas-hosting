"use client";

import { Modal } from "./Modal.js";

/** Só players que o próprio renderer gera para `data-sb-video` (YouTube sem cookies, Vimeo, TikTok, Instagram, Facebook). */
const PLAYER =
  /^https:\/\/(www\.youtube-nocookie\.com\/embed\/|player\.vimeo\.com\/video\/|www\.tiktok\.com\/player\/v1\/|www\.instagram\.com\/(p|reel|tv)\/|www\.facebook\.com\/plugins\/video\.php)/;

export const isPopupPlayer = (src: string): boolean => PLAYER.test(src);

/**
 * Vídeo de um botão com popup (`a[data-sb-video]`), aberto no editor com Ctrl/Cmd + clique — o mesmo
 * que o visitante vê no site publicado. Fecha no ×, no Esc ou clicando fora.
 */
export function VideoPopup({
  label,
  onClose,
  src,
}: {
  label: string;
  onClose: () => void;
  src: string;
}) {
  if (!isPopupPlayer(src)) return null;
  // Instagram não aceita parâmetros; Facebook usa `autoplay=true`; o vídeo em pé abre numa moldura em pé.
  const ig = src.startsWith("https://www.instagram.com/");
  const auto = ig
    ? ""
    : src.startsWith("https://www.facebook.com/")
      ? "autoplay=true"
      : "autoplay=1&playsinline=1&rel=0";
  const player = auto ? `${src}${src.includes("?") ? "&" : "?"}${auto}` : src;
  const shape = src.startsWith("https://www.tiktok.com/")
    ? " v"
    : ig
      ? src.includes("/p/")
        ? " igp"
        : " ig"
      : "";
  return (
    <Modal
      backdropClassName="sbe-vpop"
      className={`sbe-vpop-stage${shape}`}
      label={label}
      onClose={onClose}
    >
      {({ close }) => (
        <>
          <button
            aria-label="Fechar"
            className="sbe-vpop-close"
            onClick={close}
            type="button"
          >
            ×
          </button>
          <iframe
            allow="autoplay; encrypted-media; fullscreen; picture-in-picture"
            allowFullScreen
            src={player}
            title={label}
          />
        </>
      )}
    </Modal>
  );
}
