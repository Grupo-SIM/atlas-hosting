"use client";

import { Modal } from "./Modal.js";

/** Só players que o próprio renderer gera para `data-sb-video` (YouTube sem cookies ou Vimeo). */
const PLAYER =
  /^https:\/\/(www\.youtube-nocookie\.com\/embed\/|player\.vimeo\.com\/video\/)/;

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
  const player = `${src}${src.includes("?") ? "&" : "?"}autoplay=1&playsinline=1&rel=0`;
  return (
    <Modal
      backdropClassName="sbe-vpop"
      className="sbe-vpop-stage"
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
