"use client";

import { type PointerEvent, useEffect, useMemo, useRef, useState } from "react";
import { AD_FRAME_DEFAULT, type AdFrame, adFrameStyle } from "../blocks/ads.js";
import { adFrameCrop } from "./ad-crop.js";
import { type CoverSlot, ratioName } from "./cover-slots.js";
import {
  CROP_ASPECTS,
  type CropAspect,
  cropPlan,
  croppedName,
  croppedType,
} from "./image-crop.js";
import { Modal } from "./Modal.js";

const ZOOM_MAX = 4;
const same = (a: number, b: number) => Math.abs(a - b) / b < 0.025;

/** Desenha o recorte num canvas (lado maior até `maxSide`, ou o tamanho final do plano). */
function drawCrop(
  img: HTMLImageElement,
  plan: NonNullable<ReturnType<typeof cropPlan>>,
  maxSide?: number
): HTMLCanvasElement | null {
  const scale = maxSide
    ? Math.min(1, maxSide / Math.max(plan.out.w, plan.out.h))
    : 1;
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(plan.out.w * scale));
  canvas.height = Math.max(1, Math.round(plan.out.h * scale));
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;
  const { rect } = plan;
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(
    img,
    rect.x,
    rect.y,
    rect.w,
    rect.h,
    0,
    0,
    canvas.width,
    canvas.height
  );
  return canvas;
}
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
  slots,
  src,
}: {
  file: File;
  onCancel: () => void;
  onConfirm: (file: File) => void;
  /**
   * Capa de post: onde ela aparece no site e em que proporção (`measureCoverSlots`); `null` enquanto mede. Sem isso
   * (imagem no meio do texto), só as proporções comuns.
   */
  slots?: CoverSlot[] | null;
  src: string;
}) {
  const imgRef = useRef<HTMLImageElement>(null);
  const boxRef = useRef<HTMLDivElement>(null);
  const [dims, setDims] = useState<{ h: number; w: number } | null>(null);
  const [failed, setFailed] = useState(false);
  /** Proporção escolhida (índice em `aspects`); `null` = automático: o cartão principal deste post (ou Original). */
  const [aspect, setAspect] = useState<number | null>(null);
  const [showOthers, setShowOthers] = useState(false);
  const [frame, setFrame] = useState<AdFrame>(AD_FRAME_DEFAULT);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const done = useRef(false);

  // As proporções comuns e as que os cartões deste site usam (ex.: 16:10), sem repetir.
  const fixedSlots = useMemo(
    () =>
      (slots ?? []).filter(
        (s): s is CoverSlot & { ratio: number } => s.ratio !== null
      ),
    [slots]
  );
  const aspects: CropAspect[] = useMemo(() => {
    const list = [...CROP_ASPECTS];
    for (const s of fixedSlots)
      if (!list.some(a => a.ratio !== null && same(a.ratio, s.ratio)))
        list.push({ label: ratioName(s.ratio), ratio: s.ratio });
    return list;
  }, [fixedSlots]);
  const slotOf = (a: CropAspect) =>
    a.ratio === null
      ? undefined
      : fixedSlots.find(s => same(s.ratio, a.ratio as number));
  const indexOf = (r: number) =>
    aspects.findIndex(a => a.ratio !== null && same(a.ratio, r));
  // Sem escolha da pessoa, vale o cartão principal do post (o maior lugar onde a capa aparece); sem medida, Original.
  const main = fixedSlots[0];
  const current = aspect ?? (main ? Math.max(0, indexOf(main.ratio)) : 0);
  const pick = (i: number) => {
    setAspect(i);
    setFrame(f => ({ ...f, x: 50, y: 50 }));
  };
  const ratio = aspects[current]?.ratio ?? null;
  const slot = aspects[current] ? slotOf(aspects[current]) : undefined;
  const others = aspects
    .map((a, i) => ({ a, i }))
    .filter(({ a }) => a.ratio !== null && !slotOf(a));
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

  // "Como fica": o recorte atual, pequeno, nos cartões do site (atualiza pouco depois de parar de mexer).
  const [preview, setPreview] = useState("");
  const planKey = plan
    ? `${plan.rect.x},${plan.rect.y},${plan.rect.w},${plan.rect.h}`
    : "";
  useEffect(() => {
    const img = imgRef.current;
    if (!(plan && img && slots?.length)) return;
    const t = setTimeout(() => {
      try {
        setPreview(
          drawCrop(img, plan, 480)?.toDataURL("image/jpeg", 0.8) ?? ""
        );
      } catch {
        setPreview("");
      }
    }, 120);
    return () => clearTimeout(t);
    // biome-ignore lint/correctness/useExhaustiveDependencies: refaz quando o recorte muda (planKey)
  }, [planKey, slots]);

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
      // O corte é sobre a imagem que está na tela (o arquivo, ou a prévia convertida da foto HEIC).
      const canvas = drawCrop(img, plan);
      if (!canvas)
        throw new Error("Este navegador não consegue recortar a imagem.");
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
                {slots === undefined
                  ? "Escolha a proporção, aproxime e arraste para escolher a parte que fica. O que sair do quadro é cortado antes de enviar."
                  : "O quadro é o cartão em que este post vai aparecer: aproxime e arraste para escolher a parte que fica. O que sair dele é cortado antes de enviar."}
              </p>
            </div>
          </header>
          <div className="sbe-crop-body">
            {slots === null ? (
              <small className="sbe-crop-info">
                Vendo os cartões em que este post vai aparecer…
              </small>
            ) : null}
            {fixedSlots.length ? (
              <>
                <b className="sbe-crop-title">Cartão deste post</b>
                <div className="sbe-crop-aspects">
                  {fixedSlots.map((s, n) => {
                    const i = indexOf(s.ratio);
                    return (
                      <button
                        aria-pressed={current === i}
                        className={current === i ? "card on" : "card"}
                        key={s.ratio}
                        onClick={() => pick(i)}
                        title={`No site: ${s.w} × ${s.h} px (computador)`}
                        type="button"
                      >
                        <span>
                          {s.where.join(", ")}
                          {n === 0 ? " · principal" : ""}
                        </span>
                        <small>{ratioName(s.ratio)}</small>
                      </button>
                    );
                  })}
                  <button
                    aria-pressed={current === 0}
                    className={current === 0 ? "card on" : "card"}
                    onClick={() => pick(0)}
                    type="button"
                  >
                    <span>Imagem inteira</span>
                    <small>Original</small>
                  </button>
                </div>
                <button
                  aria-expanded={showOthers}
                  className="sbe-link"
                  onClick={() => setShowOthers(v => !v)}
                  type="button"
                >
                  {showOthers
                    ? "Esconder outras proporções"
                    : "Outras proporções"}
                </button>
              </>
            ) : null}
            {!fixedSlots.length || showOthers ? (
              <div className="sbe-crop-aspects">
                {(fixedSlots.length
                  ? others
                  : aspects.map((a, i) => ({ a, i }))
                ).map(({ a, i }) => (
                  <button
                    aria-pressed={current === i}
                    className={current === i ? "on" : ""}
                    key={a.label}
                    onClick={() => pick(i)}
                    type="button"
                  >
                    {a.label}
                  </button>
                ))}
              </div>
            ) : null}
            <div
              className={dragging ? "sbe-crop-box dragging" : "sbe-crop-box"}
              onPointerCancel={endDrag}
              onPointerDown={onPointerDown}
              onPointerMove={onPointerMove}
              onPointerUp={endDrag}
              ref={boxRef}
              style={{
                aspectRatio: `${boxRatio}`,
                // Cartão do site: o quadro tem o tamanho que o cartão mostra (no computador), se couber no modal.
                width: `min(100%, calc(52vh * ${boxRatio.toFixed(4)})${slot?.w ? `, ${slot.w}px` : ""})`,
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
            {slot ? (
              <small className="sbe-crop-info">
                Este quadro é o cartão “{slot.where.join(", ")}”: no site ele
                mostra {slot.w} × {slot.h} px no computador. O que ficar fora
                dele não aparece.
              </small>
            ) : null}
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
            {fixedSlots.length && preview ? (
              <div className="sbe-crop-cards">
                <b>Como fica no site</b>
                <div>
                  {fixedSlots.slice(0, 3).map(s => (
                    <figure key={s.ratio}>
                      <span style={{ aspectRatio: `${s.ratio}` }}>
                        <img alt="" src={preview} />
                      </span>
                      <figcaption>
                        {ratioName(s.ratio)} · {s.where.join(", ")}
                      </figcaption>
                    </figure>
                  ))}
                </div>
              </div>
            ) : null}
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
