"use client";

import {
  type CSSProperties,
  type DOMAttributes,
  type PointerEvent,
  type ReactNode,
  useEffect,
  useRef,
  useState,
} from "react";
import {
  AD_FRAME_DEFAULT,
  AD_ZOOM_MAX,
  type AdFrame,
  adEmbed,
  adFrameStyle,
  cleanAdFrame,
  isVideoUrl,
} from "../blocks/ads.js";
import { adFrameCrop, dragAxis } from "./ad-crop.js";
import { Tip } from "./fields.js";
import { useMediaSize } from "./media-size.js";

const INK = "#1c1b19";
const LINE = "#e4e1db";
const MUT = "#6b6862";
const VIOLET = "#5b47cf";

const clamp = (v: number, lo: number, hi: number) =>
  Math.min(hi, Math.max(lo, v));

const btn = (on: boolean, disabled: boolean): CSSProperties => ({
  background: on ? "#efecfb" : "#fff",
  border: `1px solid ${on ? VIOLET : LINE}`,
  borderRadius: 8,
  color: on ? VIOLET : INK,
  cursor: disabled ? "default" : "pointer",
  fontSize: 13,
  height: 30,
  opacity: disabled ? 0.4 : 1,
  padding: "0 10px",
  whiteSpace: "nowrap",
});

/** Posições prontas: encostar a imagem numa borda do espaço (vale com zoom também: a borda escolhida fica parada). */
const EDGES = [
  { label: "↑ Em cima", set: { y: 0 }, test: (f: AdFrame) => f.y === 0 },
  { label: "↓ Embaixo", set: { y: 100 }, test: (f: AdFrame) => f.y === 100 },
  { label: "← Esquerda", set: { x: 0 }, test: (f: AdFrame) => f.x === 0 },
  { label: "→ Direita", set: { x: 100 }, test: (f: AdFrame) => f.x === 100 },
] as const;

/**
 * A imagem do anúncio no formato do espaço, para enquadrar: arrastar move, a roda do mouse (ou pinça) e a barra dão
 * zoom, e os botões encostam numa borda, centralizam, mostram a imagem inteira ou preenchem o espaço. Grava o
 * `frame` que o site usa (`adFrameStyle`: `object-position` + `scale`), então o que se vê aqui é o que vai ao ar.
 */
export function AdFramer({
  box,
  boxStyle,
  dropProps,
  frame: frameProp,
  onFrame,
  overlay,
  src,
}: {
  /** Tamanho do espaço (só a proporção importa). */
  box: { h: number; w: number };
  boxStyle: CSSProperties;
  /** Arrastar arquivos para a caixa (adiciona imagens ao slide). */
  dropProps?: Pick<
    DOMAttributes<HTMLDivElement>,
    "onDragEnter" | "onDragLeave" | "onDragOver" | "onDrop"
  >;
  frame?: AdFrame;
  onFrame: (frame: AdFrame | undefined) => void;
  /** Por cima da imagem (barrinha do slide, aviso de soltar arquivos). */
  overlay?: ReactNode;
  src: string;
}) {
  const embed = Boolean(adEmbed(src));
  const isVideo = isVideoUrl(src);
  const size = useMediaSize(embed ? "" : src, isVideo);
  const frame = frameProp ?? AD_FRAME_DEFAULT;
  const dims =
    !embed && size && size !== "erro" && size.w > 0 && size.h > 0 ? size : null;
  const crop = dims ? adFrameCrop(dims, box, frame) : null;
  // Zoom mínimo: a imagem inteira cabe no espaço (afastar mais só aumentaria a borda vazia).
  const minZoom = crop
    ? Math.max(0.05, Math.round(crop.fitZoom * 1e4) / 1e4)
    : 1;
  const set = (next: AdFrame) => onFrame(cleanAdFrame(next));
  const setZoom = (zoom: number) => {
    const z = clamp(zoom, minZoom, AD_ZOOM_MAX);
    set({ ...frame, zoom: z === minZoom ? z : Math.round(z * 100) / 100 });
  };

  const boxRef = useRef<HTMLDivElement>(null);
  const drag = useRef<{
    fx: number;
    fy: number;
    px: number;
    py: number;
  } | null>(null);
  const [dragging, setDragging] = useState(false);
  const onPointerDown = (e: PointerEvent<HTMLDivElement>) => {
    if (!crop || e.button !== 0) return;
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    drag.current = { fx: frame.x, fy: frame.y, px: e.clientX, py: e.clientY };
    setDragging(true);
  };
  const onPointerMove = (e: PointerEvent<HTMLDivElement>) => {
    const start = drag.current;
    const el = boxRef.current;
    if (!(start && el && crop)) return;
    const r = el.getBoundingClientRect();
    const x = dragAxis(start.fx, e.clientX - start.px, r.width, crop.over.w);
    const y = dragAxis(start.fy, e.clientY - start.py, r.height, crop.over.h);
    set({ ...frame, x: Math.round(x * 10) / 10, y: Math.round(y * 10) / 10 });
  };
  const endDrag = () => {
    drag.current = null;
    setDragging(false);
  };

  // Roda do mouse sobre a imagem: zoom. Listener nativo para impedir a rolagem do modal.
  const zoomRef = useRef(setZoom);
  zoomRef.current = setZoom;
  const frameRef = useRef(frame);
  frameRef.current = frame;
  const canFrame = Boolean(crop);
  useEffect(() => {
    const el = boxRef.current;
    if (!(el && canFrame)) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      zoomRef.current(frameRef.current.zoom * Math.exp(-e.deltaY * 0.002));
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
  }, [canFrame]);

  const fill: CSSProperties = {
    display: "block",
    height: "100%",
    objectFit: "cover",
    pointerEvents: "none",
    width: "100%",
    ...adFrameStyle(frameProp),
  };
  // Eixos em que mover muda alguma coisa (imagem maior ou menor que o espaço naquela direção).
  const canX = crop ? Math.abs(crop.over.w - 1) > 0.01 : false;
  const canY = crop ? Math.abs(crop.over.h - 1) > 0.01 : false;
  const fits =
    crop !== null &&
    Math.abs(frame.zoom - minZoom) < 0.0005 &&
    frame.x === 50 &&
    frame.y === 50;
  const isDefault = !cleanAdFrame(frame);

  return (
    <>
      <div
        {...dropProps}
        onPointerCancel={endDrag}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={endDrag}
        ref={boxRef}
        style={{
          ...boxStyle,
          cursor: crop ? (dragging ? "grabbing" : "grab") : undefined,
          touchAction: crop ? "none" : undefined,
        }}
      >
        {embed ? null : isVideo ? (
          <video autoPlay loop muted playsInline src={src} style={fill} />
        ) : (
          <img alt="" draggable={false} src={src} style={fill} />
        )}
        {overlay}
      </div>
      {crop ? (
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            gap: 8,
            marginTop: 10,
          }}
        >
          <div
            style={{
              alignItems: "center",
              display: "flex",
              flexWrap: "wrap",
              gap: 8,
            }}
          >
            <span style={{ color: MUT, fontSize: 13, width: 58 }}>Zoom</span>
            <button
              aria-label="Afastar (menos zoom)"
              disabled={frame.zoom <= minZoom}
              onClick={() => setZoom(frame.zoom - 0.1)}
              style={{ ...btn(false, frame.zoom <= minZoom), width: 30 }}
              type="button"
            >
              −
            </button>
            <input
              aria-label="Zoom"
              max={AD_ZOOM_MAX}
              min={minZoom}
              onChange={e => setZoom(Number(e.target.value))}
              step={0.01}
              style={{ accentColor: VIOLET, flex: "1 1 140px", minWidth: 100 }}
              type="range"
              value={frame.zoom}
            />
            <button
              aria-label="Aproximar (mais zoom)"
              disabled={frame.zoom >= AD_ZOOM_MAX}
              onClick={() => setZoom(frame.zoom + 0.1)}
              style={{ ...btn(false, frame.zoom >= AD_ZOOM_MAX), width: 30 }}
              type="button"
            >
              +
            </button>
            <b style={{ fontSize: 13, minWidth: 44 }}>
              {Math.round(frame.zoom * 100)}%
            </b>
          </div>
          <div
            style={{
              alignItems: "center",
              display: "flex",
              flexWrap: "wrap",
              gap: 6,
            }}
          >
            <span style={{ color: MUT, fontSize: 13, width: 58 }}>Posição</span>
            {EDGES.map(e => {
              const off = "y" in e.set ? !canY : !canX;
              return (
                <button
                  disabled={off}
                  key={e.label}
                  onClick={() => set({ ...frame, ...e.set })}
                  style={btn(!off && e.test(frame), off)}
                  type="button"
                >
                  {e.label}
                </button>
              );
            })}
            <button
              disabled={frame.x === 50 && frame.y === 50}
              onClick={() => set({ ...frame, x: 50, y: 50 })}
              style={btn(false, frame.x === 50 && frame.y === 50)}
              type="button"
            >
              Centralizar
            </button>
          </div>
          <div
            style={{
              alignItems: "center",
              display: "flex",
              flexWrap: "wrap",
              gap: 6,
            }}
          >
            <span style={{ width: 58 }} />
            <button
              onClick={() => set({ x: 50, y: 50, zoom: minZoom })}
              style={btn(fits, false)}
              type="button"
            >
              Mostrar inteira
            </button>
            <button
              onClick={() => set(AD_FRAME_DEFAULT)}
              style={btn(isDefault, false)}
              type="button"
            >
              Preencher o espaço
            </button>
            <span
              style={{
                color: MUT,
                fontFamily: "ui-monospace,monospace",
                fontSize: 12,
              }}
              title="Quanto da imagem aparece no espaço"
            >
              {crop.visiblePercent}% visível
            </span>
          </div>
          <Tip
            items={[
              "Arraste a imagem para escolher a parte que aparece; a roda do mouse (ou a pinça) dá zoom.",
              `Aparece ${crop.visiblePercent}% da imagem${
                crop.cuts === "sides"
                  ? ", cortando dos lados"
                  : crop.cuts === "top-bottom"
                    ? ", cortando em cima e embaixo"
                    : crop.cuts === "all"
                      ? ", cortando em volta"
                      : ""
              }${crop.gaps ? "; sobra fundo nas bordas" : ""}.`,
              "Mostrar inteira: a imagem toda, sem corte. Preencher o espaço: ocupa o espaço todo, cortando o que sobra.",
            ]}
            label="Como enquadrar"
          />
        </div>
      ) : size === null && !embed ? (
        <div style={{ color: MUT, fontSize: 12, marginTop: 8 }}>
          Lendo a imagem…
        </div>
      ) : null}
    </>
  );
}
