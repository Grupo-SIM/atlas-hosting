"use client";

import { type PointerEvent, useEffect, useRef, useState } from "react";
import { AD_FRAME_DEFAULT, type AdFrame, adFrameStyle } from "../blocks/ads.js";
import { adFrameCrop } from "./ad-crop.js";
import {
  CROP_ASPECTS,
  cropPlan,
  croppedName,
  croppedType,
} from "./image-crop.js";
import { Modal } from "./Modal.js";

const ZOOM_MAX = 4;
const clamp = (v: number, lo: number, hi: number) =>
  Math.min(hi, Math.max(lo, v));

/**
 * "Ajustar imagem" antes de enviar (Novo post): proporção (Original, 16:9, 4:3…), zoom e o ponto que fica (arrastar
 * no quadro). "Usar imagem" corta no navegador e entrega o arquivo recortado; sem nada a cortar, entrega o próprio
 * arquivo (sem perder qualidade). `src` é o que o navegador consegue desenhar: o próprio arquivo ou, na foto HEIC que
 * ele não abre, a prévia convertida pelo servidor.
 */
export function ImageCropDialog({
  file,
  onCancel,
  onConfirm,
  src,
}: {
  file: File;
  onCancel: () => void;
  onConfirm: (file: File) => void;
  src: string;
}) {
  const imgRef = useRef<HTMLImageElement>(null);
  const boxRef = useRef<HTMLDivElement>(null);
  const [dims, setDims] = useState<{ h: number; w: number } | null>(null);
  const [failed, setFailed] = useState(false);
  const [aspect, setAspect] = useState(0);
  const [frame, setFrame] = useState<AdFrame>(AD_FRAME_DEFAULT);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const done = useRef(false);

  const ratio = CROP_ASPECTS[aspect]?.ratio ?? null;
  const boxRatio = ratio ?? (dims ? dims.w / dims.h : 16 / 9);
  const plan = dims ? cropPlan(dims, ratio, frame) : null;

  const setZoom = (z: number) =>
    setFrame(f => ({
      ...f,
      zoom: Math.round(clamp(z, 1, ZOOM_MAX) * 100) / 100,
    }));

  // Arrastar no quadro escolhe o que fica (mesma conta da prévia dos anúncios).
  const drag = useRef<{
    fx: number;
    fy: number;
    px: number;
    py: number;
  } | null>(null);
  const [dragging, setDragging] = useState(false);
  const onPointerDown = (e: PointerEvent<HTMLDivElement>) => {
    if (!dims || e.button !== 0) return;
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    drag.current = { fx: frame.x, fy: frame.y, px: e.clientX, py: e.clientY };
    setDragging(true);
  };
  const onPointerMove = (e: PointerEvent<HTMLDivElement>) => {
    const start = drag.current;
    const box = boxRef.current;
    if (!(start && box && dims)) return;
    const r = box.getBoundingClientRect();
    const over = adFrameCrop(dims, { h: 1000, w: 1000 * boxRatio }, frame).over;
    const axis = (delta: number, px: number, size: number, from: number) => {
      const k = 1 - size;
      return Math.abs(k) < 0.01
        ? from
        : clamp(from + ((delta / px) * 100) / k, 0, 100);
    };
    const x = axis(e.clientX - start.px, r.width, over.w, start.fx);
    const y = axis(e.clientY - start.py, r.height, over.h, start.fy);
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

  // Roda do mouse / pinça sobre o quadro: zoom.
  const frameRef = useRef(frame);
  frameRef.current = frame;
  useEffect(() => {
    const el = boxRef.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const z =
        frameRef.current.zoom *
        Math.exp(-Math.max(-50, Math.min(50, e.deltaY)) * 0.004);
      setFrame(f => ({
        ...f,
        zoom: Math.round(clamp(z, 1, ZOOM_MAX) * 100) / 100,
      }));
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
  }, []);

  const confirm = async (close: () => void) => {
    const img = imgRef.current;
    if (!(plan && img)) return;
    // Nada a cortar: vai o arquivo original, como veio (a foto HEIC também; o servidor converte em qualidade cheia).
    if (plan.untouched) {
      done.current = true;
      onConfirm(file);
      close();
      return;
    }
    setBusy(true);
    setError("");
    try {
      const canvas = document.createElement("canvas");
      canvas.width = plan.out.w;
      canvas.height = plan.out.h;
      const ctx = canvas.getContext("2d");
      if (!ctx)
        throw new Error("Este navegador não consegue recortar a imagem.");
      // O corte é sobre a imagem que está na tela (o arquivo, ou a prévia convertida da foto HEIC).
      const { rect, out } = plan;
      ctx.imageSmoothingQuality = "high";
      ctx.drawImage(img, rect.x, rect.y, rect.w, rect.h, 0, 0, out.w, out.h);
      const type = croppedType(file.type || file.name);
      const blob = await new Promise<Blob | null>(resolve =>
        canvas.toBlob(resolve, type, 0.92)
      );
      if (!blob) throw new Error("Não foi possível recortar a imagem.");
      done.current = true;
      onConfirm(new File([blob], croppedName(file.name, type), { type }));
      close();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Não foi possível recortar a imagem."
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal
      className="sbe-cropdlg"
      label="Ajustar imagem"
      onClose={() => {
        if (!done.current) onCancel();
      }}
    >
      {({ close }) => (
        <>
          <header>
            <div>
              <h3>Ajustar imagem</h3>
              <p>
                Escolha a proporção, aproxime e arraste para escolher a parte
                que fica. O que sair do quadro é cortado antes de enviar.
              </p>
            </div>
          </header>
          <div className="sbe-crop-body">
            <div className="sbe-crop-aspects">
              {CROP_ASPECTS.map((a, i) => (
                <button
                  aria-pressed={aspect === i}
                  className={aspect === i ? "on" : ""}
                  key={a.label}
                  onClick={() => {
                    setAspect(i);
                    setFrame(f => ({ ...f, x: 50, y: 50 }));
                  }}
                  type="button"
                >
                  {a.label}
                </button>
              ))}
            </div>
            <div
              className={dragging ? "sbe-crop-box dragging" : "sbe-crop-box"}
              onPointerCancel={endDrag}
              onPointerDown={onPointerDown}
              onPointerMove={onPointerMove}
              onPointerUp={endDrag}
              ref={boxRef}
              style={{
                aspectRatio: `${boxRatio}`,
                width: `min(100%, calc(52vh * ${boxRatio.toFixed(4)}))`,
              }}
            >
              {/* biome-ignore lint/a11y/noNoninteractiveElementInteractions: só carrega a imagem para medir */}
              <img
                alt="Imagem escolhida"
                draggable={false}
                onError={() => setFailed(true)}
                onLoad={e =>
                  setDims({
                    h: e.currentTarget.naturalHeight,
                    w: e.currentTarget.naturalWidth,
                  })
                }
                ref={imgRef}
                src={src}
                style={adFrameStyle(frame)}
              />
            </div>
            <div className="sbe-crop-zoom">
              <button
                aria-label="Afastar"
                className="sbe-btn"
                disabled={frame.zoom <= 1}
                onClick={() => setZoom(frame.zoom - 0.1)}
                type="button"
              >
                −
              </button>
              <input
                aria-label="Zoom"
                max={ZOOM_MAX}
                min={1}
                onChange={e => setZoom(Number(e.target.value))}
                step={0.01}
                type="range"
                value={frame.zoom}
              />
              <button
                aria-label="Aproximar"
                className="sbe-btn"
                disabled={frame.zoom >= ZOOM_MAX}
                onClick={() => setZoom(frame.zoom + 0.1)}
                type="button"
              >
                +
              </button>
              <button
                className="sbe-btn"
                disabled={frame.zoom === 1 && frame.x === 50 && frame.y === 50}
                onClick={() => setFrame({ ...AD_FRAME_DEFAULT })}
                type="button"
              >
                Centralizar
              </button>
            </div>
            <small className="sbe-crop-info">
              {failed
                ? "Não foi possível abrir esta imagem aqui."
                : !plan
                  ? "Carregando a imagem…"
                  : plan.untouched
                    ? `Vai como está, sem recortar (${dims?.w} × ${dims?.h} px).`
                    : `Vai recortada: ${plan.out.w} × ${plan.out.h} px.`}
            </small>
            {error ? <small className="sbe-error">{error}</small> : null}
          </div>
          <footer>
            <button
              className="sbe-btn"
              disabled={busy}
              onClick={close}
              type="button"
            >
              Cancelar
            </button>
            <button
              className="sbe-btn dark"
              disabled={busy || !plan || failed}
              onClick={() => void confirm(close)}
              type="button"
            >
              {busy ? "Recortando…" : "Usar imagem"}
            </button>
          </footer>
        </>
      )}
    </Modal>
  );
}

/**
 * Endereço que o navegador consegue desenhar para o arquivo: ele mesmo, ou (foto HEIC fora do Safari) a prévia
 * convertida pelo servidor. `null` = não dá para ajustar aqui (aí o arquivo sobe direto).
 */
export async function croppableSource(
  file: File,
  preview?: (file: File) => Promise<Blob>
): Promise<string | null> {
  const loads = (url: string) =>
    new Promise<boolean>(resolve => {
      const img = new Image();
      img.onload = () => resolve(img.naturalWidth > 0);
      img.onerror = () => resolve(false);
      img.src = url;
    });
  const own = URL.createObjectURL(file);
  if (await loads(own)) return own;
  URL.revokeObjectURL(own);
  if (!preview) return null;
  try {
    const converted = URL.createObjectURL(await preview(file));
    if (await loads(converted)) return converted;
    URL.revokeObjectURL(converted);
  } catch {
    // Sem prévia: sobe sem ajustar.
  }
  return null;
}
