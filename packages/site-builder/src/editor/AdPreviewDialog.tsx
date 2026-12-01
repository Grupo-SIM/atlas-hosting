"use client";

import { type PointerEvent, useEffect, useRef, useState } from "react";
import {
  AD_FRAME_DEFAULT,
  AD_ZOOM_MAX,
  type AdFrame,
  type AdSpec,
  adFrameStyle,
  cleanAdFrame,
} from "../blocks/ads.js";
import { formatSize, UPLOAD_LIMIT_MB } from "../upload-limits.js";
import { adFrameCrop, ratioLabel } from "./ad-crop.js";
import { Modal } from "./Modal.js";

const SIZE_NAMES: Record<AdSpec["size"], string> = {
  banner: "Faixa larga",
  side: "Coluna lateral",
  square: "Quadrado",
};

/** Lê as dimensões da mídia (imagem ou vídeo) no navegador; `null` enquanto carrega, `"erro"` se não abrir. */
function useMediaSize(src: string, isVideo: boolean) {
  const [size, setSize] = useState<{ h: number; w: number } | "erro" | null>(
    null
  );
  useEffect(() => {
    setSize(null);
    if (isVideo) {
      const v = document.createElement("video");
      v.preload = "metadata";
      v.onloadedmetadata = () =>
        setSize(
          v.videoWidth && v.videoHeight
            ? { h: v.videoHeight, w: v.videoWidth }
            : "erro"
        );
      v.onerror = () => setSize("erro");
      v.src = src;
      return () => {
        v.onloadedmetadata = null;
        v.onerror = null;
        v.src = "";
      };
    }
    const img = new Image();
    img.onload = () =>
      // SVG sem tamanho próprio vem com 0: nesse caso ele se ajusta ao espaço, sem corte a mostrar.
      setSize({ h: img.naturalHeight || 0, w: img.naturalWidth || 0 });
    img.onerror = () => setSize("erro");
    img.src = src;
    return () => {
      img.onload = null;
      img.onerror = null;
    };
  }, [src, isVideo]);
  return size;
}

const clamp = (v: number, lo: number, hi: number) =>
  Math.min(hi, Math.max(lo, v));

/**
 * Prévia de como uma mídia fica num espaço de anúncio: em cima (ou à esquerda) o espaço do site, onde a pessoa
 * arrasta para mover e usa o zoom para aproximar ou afastar; ao lado, a imagem inteira com a parte que aparece
 * destacada. No modo "confirm" a mídia ainda não foi enviada e a pessoa decide se usa; no "view" ajusta a que já está
 * lá (`onSave`) ou só olha.
 */
export function AdPreviewDialog({
  busy = false,
  fileSize,
  frame: initialFrame,
  isVideo,
  mode,
  onClose,
  onConfirm,
  onSave,
  spec,
  src,
}: {
  busy?: boolean;
  /** Tamanho do arquivo escolhido (só no modo "confirm"). */
  fileSize?: number;
  /** Enquadramento atual da mídia (zoom e posição). */
  frame?: AdFrame;
  isVideo: boolean;
  mode: "confirm" | "view";
  onClose: () => void;
  onConfirm?: (frame: AdFrame | undefined) => void;
  /** Modo "view": grava o enquadramento ajustado. Sem isso, a prévia só mostra. */
  onSave?: (frame: AdFrame | undefined) => void;
  spec: AdSpec;
  src: string;
}) {
  const size = useMediaSize(src, isVideo);
  const [frame, setFrame] = useState<AdFrame>(initialFrame ?? AD_FRAME_DEFAULT);
  const editable = mode === "confirm" || Boolean(onSave);

  const dims =
    size && size !== "erro" && size.w > 0 && size.h > 0 ? size : null;
  const crop = dims ? adFrameCrop(dims, spec, frame) : null;
  // Zoom mínimo: a mídia inteira cabe no espaço (afastar mais só aumentaria a borda vazia).
  const minZoom = crop
    ? Math.max(0.05, Math.round(crop.fitZoom * 1e4) / 1e4)
    : 1;
  const setZoom = (zoom: number) =>
    setFrame(f => {
      const z = clamp(zoom, minZoom, AD_ZOOM_MAX);
      return { ...f, zoom: z === minZoom ? z : Math.round(z * 100) / 100 };
    });

  // Arrastar no espaço move a mídia junto com o cursor (ver `visibleRange` em ad-crop.ts: o ponto da mídia sob o
  // cursor anda `1 − tamanho` por unidade do ponto fixo, então o ponto fixo anda `delta / (1 − tamanho)`).
  const slotRef = useRef<HTMLDivElement>(null);
  const drag = useRef<{
    fx: number;
    fy: number;
    px: number;
    py: number;
  } | null>(null);
  const [dragging, setDragging] = useState(false);
  const onPointerDown = (e: PointerEvent<HTMLDivElement>) => {
    if (!(editable && crop) || e.button !== 0) return;
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    drag.current = { fx: frame.x, fy: frame.y, px: e.clientX, py: e.clientY };
    setDragging(true);
  };
  const onPointerMove = (e: PointerEvent<HTMLDivElement>) => {
    const start = drag.current;
    const el = slotRef.current;
    if (!(start && el && crop)) return;
    const r = el.getBoundingClientRect();
    const axis = (delta: number, px: number, over: number, from: number) => {
      const k = 1 - over;
      return Math.abs(k) < 0.01
        ? from
        : clamp(from + ((delta / px) * 100) / k, 0, 100);
    };
    const x = axis(e.clientX - start.px, r.width, crop.over.w, start.fx);
    const y = axis(e.clientY - start.py, r.height, crop.over.h, start.fy);
    setFrame(f => ({
      ...f,
      x: Math.round(x * 10) / 10,
      y: Math.round(y * 10) / 10,
    }));
  };
  const endDrag = () => {
    drag.current = null;
    setDragging(false);
  };

  // Roda do mouse (ou pinça no trackpad) sobre o espaço: zoom. Listener nativo para poder impedir a rolagem do modal.
  const zoomRef = useRef(setZoom);
  zoomRef.current = setZoom;
  const frameRef = useRef(frame);
  frameRef.current = frame;
  useEffect(() => {
    const el = slotRef.current;
    if (!(el && editable)) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      zoomRef.current(frameRef.current.zoom * Math.exp(-e.deltaY * 0.002));
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
  }, [editable]);

  const ratio = spec.w / spec.h;
  const mediaStyle = adFrameStyle(frame);
  const media = (full: boolean) =>
    isVideo ? (
      <video
        autoPlay
        className={full ? "sbe-adprev-media full" : "sbe-adprev-media"}
        loop
        muted
        playsInline
        src={src}
        style={full ? undefined : mediaStyle}
      />
    ) : (
      <img
        alt=""
        className={full ? "sbe-adprev-media full" : "sbe-adprev-media"}
        draggable={false}
        src={src}
        style={full ? undefined : mediaStyle}
      />
    );

  const zoomPct = Math.round(frame.zoom * 100);
  const isDefault = !cleanAdFrame(frame);
  const fits =
    crop !== null &&
    Math.abs(frame.zoom - minZoom) < 0.0005 &&
    frame.x === 50 &&
    frame.y === 50;
  // A parte visível ocupa `min(1, tamanho)` do espaço; se tem menos pixels que isso, a imagem é esticada.
  const blurry =
    dims && crop
      ? crop.rect.w < Math.min(1, crop.over.w) * spec.w * 0.98
      : false;

  return (
    <Modal
      className="sbe-adprev"
      label="Como vai aparecer no site"
      onClose={onClose}
    >
      {({ close }) => (
        <>
          <header>
            <div>
              <h3>Como vai aparecer no site</h3>
              <p>
                {SIZE_NAMES[spec.size]} · tamanho ideal{" "}
                <b>
                  {spec.w} × {spec.h} px
                </b>{" "}
                ({ratioLabel(spec.w, spec.h)}).
                {editable
                  ? " Arraste a imagem no espaço para escolher a parte que aparece e use o zoom para aproximar ou afastar."
                  : " O que passar das bordas é cortado, sempre a partir do centro."}
              </p>
            </div>
          </header>

          <div
            className={ratio >= 2 ? "sbe-adprev-body wide" : "sbe-adprev-body"}
          >
            <section className="sbe-adprev-site">
              <h4>
                No site ({spec.w} × {spec.h})
                {editable && crop ? " · arraste para mover" : ""}
              </h4>
              <div
                className={[
                  "sbe-adprev-slot",
                  editable && crop ? "drag" : "",
                  dragging ? "dragging" : "",
                ]
                  .filter(Boolean)
                  .join(" ")}
                onPointerCancel={endDrag}
                onPointerDown={onPointerDown}
                onPointerMove={onPointerMove}
                onPointerUp={endDrag}
                ref={slotRef}
                style={{
                  aspectRatio: `${spec.w} / ${spec.h}`,
                  width: `min(100%, ${Math.round(spec.w * 1.5)}px, calc(58vh * ${ratio.toFixed(4)}))`,
                }}
              >
                {media(false)}
              </div>
              {editable ? (
                <div className="sbe-adprev-tools">
                  <div className="sbe-adprev-zoom">
                    <button
                      aria-label="Afastar (menos zoom)"
                      className="sbe-btn"
                      disabled={!crop || frame.zoom <= minZoom}
                      onClick={() => setZoom(frame.zoom - 0.1)}
                      type="button"
                    >
                      −
                    </button>
                    <input
                      aria-label="Zoom"
                      disabled={!crop}
                      max={AD_ZOOM_MAX}
                      min={minZoom}
                      onChange={e => setZoom(Number(e.target.value))}
                      step={0.01}
                      type="range"
                      value={frame.zoom}
                    />
                    <button
                      aria-label="Aproximar (mais zoom)"
                      className="sbe-btn"
                      disabled={!crop || frame.zoom >= AD_ZOOM_MAX}
                      onClick={() => setZoom(frame.zoom + 0.1)}
                      type="button"
                    >
                      +
                    </button>
                    <b>{zoomPct}%</b>
                  </div>
                  <div className="sbe-adprev-presets">
                    <button
                      className={fits ? "sbe-btn on" : "sbe-btn"}
                      disabled={!crop}
                      onClick={() => setFrame({ x: 50, y: 50, zoom: minZoom })}
                      type="button"
                    >
                      Mostrar inteira
                    </button>
                    <button
                      className={isDefault ? "sbe-btn on" : "sbe-btn"}
                      disabled={!crop}
                      onClick={() => setFrame(AD_FRAME_DEFAULT)}
                      type="button"
                    >
                      Preencher o espaço
                    </button>
                    <button
                      className="sbe-btn"
                      disabled={!crop || (frame.x === 50 && frame.y === 50)}
                      onClick={() => setFrame(f => ({ ...f, x: 50, y: 50 }))}
                      type="button"
                    >
                      Centralizar
                    </button>
                  </div>
                </div>
              ) : null}
            </section>

            <section className="sbe-adprev-side">
              <h4>
                Imagem inteira
                {dims ? ` (${dims.w} × ${dims.h})` : ""}
              </h4>
              <div
                className="sbe-adprev-whole"
                style={{
                  aspectRatio: dims
                    ? `${dims.w} / ${dims.h}`
                    : `${spec.w} / ${spec.h}`,
                  width: `min(100%, calc(32vh * ${(dims ? dims.w / dims.h : ratio).toFixed(4)}))`,
                }}
              >
                {media(true)}
                {dims && crop && crop.cuts !== "none" ? (
                  <i
                    aria-hidden="true"
                    className="sbe-adprev-keep"
                    style={{
                      height: `${(crop.rect.h / dims.h) * 100}%`,
                      left: `${(crop.rect.x / dims.w) * 100}%`,
                      top: `${(crop.rect.y / dims.h) * 100}%`,
                      width: `${(crop.rect.w / dims.w) * 100}%`,
                    }}
                  />
                ) : null}
              </div>
              <small className="sbe-adprev-cap">
                {crop && crop.cuts !== "none"
                  ? "A área clara é a que aparece; o escuro é cortado."
                  : "Aparece inteira, sem corte."}
              </small>

              <ul className="sbe-adprev-facts">
                {size === null ? <li>Lendo a mídia…</li> : null}
                {size === "erro" ? (
                  <li className="warn">
                    Não foi possível abrir esta mídia para calcular o corte.
                  </li>
                ) : null}
                {crop ? (
                  <li>
                    Aparece <b>{crop.visiblePercent}%</b> da imagem
                    {crop.cuts === "sides"
                      ? ": corta dos lados."
                      : crop.cuts === "top-bottom"
                        ? ": corta em cima e embaixo."
                        : crop.cuts === "all"
                          ? ": corta em volta (zoom)."
                          : "."}
                  </li>
                ) : null}
                {crop?.gaps ? (
                  <li>
                    Com o zoom afastado, sobra espaço vazio nas bordas do
                    anúncio (fica com o fundo do espaço).
                  </li>
                ) : null}
                {crop && crop.visiblePercent < 50 ? (
                  <li className="warn">
                    Boa parte da imagem será cortada.{" "}
                    {editable
                      ? "Diminua o zoom para mostrar mais, ou use"
                      : "Para aparecer inteira, use"}{" "}
                    uma imagem na proporção {ratioLabel(spec.w, spec.h)} (por
                    exemplo {spec.w} × {spec.h} px).
                  </li>
                ) : null}
                {blurry ? (
                  <li className="warn">
                    {dims && dims.w < spec.w && frame.zoom <= 1
                      ? `A imagem é menor que o tamanho ideal (${spec.w} px de largura) e pode ficar sem nitidez. Imagens maiores, na mesma proporção, ficam mais nítidas.`
                      : "Com esse zoom a imagem fica ampliada além do tamanho original e pode perder nitidez."}
                  </li>
                ) : null}
                {spec.note ? <li>{spec.note}</li> : null}
                {fileSize ? (
                  <li>
                    Arquivo: {formatSize(fileSize)} (limite{" "}
                    {isVideo ? UPLOAD_LIMIT_MB.video : UPLOAD_LIMIT_MB.image}{" "}
                    MB).
                  </li>
                ) : null}
              </ul>
            </section>
          </div>

          <footer>
            {mode === "confirm" ? (
              <>
                <button
                  className="sbe-btn"
                  disabled={busy}
                  onClick={close}
                  type="button"
                >
                  Cancelar
                </button>
                <button
                  className="sbe-lime"
                  disabled={busy || size === "erro"}
                  onClick={() => onConfirm?.(cleanAdFrame(frame))}
                  type="button"
                >
                  {busy ? "Enviando…" : "Usar esta mídia"}
                </button>
              </>
            ) : onSave ? (
              <>
                <button className="sbe-btn" onClick={close} type="button">
                  Cancelar
                </button>
                <button
                  className="sbe-lime"
                  disabled={size === "erro"}
                  onClick={() => {
                    onSave(cleanAdFrame(frame));
                    close();
                  }}
                  type="button"
                >
                  Salvar enquadramento
                </button>
              </>
            ) : (
              <button className="sbe-btn" onClick={close} type="button">
                Fechar
              </button>
            )}
          </footer>
        </>
      )}
    </Modal>
  );
}
