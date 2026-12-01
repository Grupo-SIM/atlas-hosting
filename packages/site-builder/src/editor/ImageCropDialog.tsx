"use client";

import { type PointerEvent, useEffect, useMemo, useRef, useState } from "react";
import { AD_FRAME_DEFAULT, type AdFrame } from "../blocks/ads.js";
import type { CoverFocus } from "../blocks/post-cover.js";
import { adFrameCrop } from "./ad-crop.js";
import { type CoverCards, type CoverSlot, ratioName } from "./cover-slots.js";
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
 * Onde a imagem fica em relação ao quadro (frações do quadro; 0–1 = dentro dele): a mesma conta do recorte
 * (`adFrameCrop`), então o que aparece no quadro é exatamente o que vai.
 */
function imageRect(
  media: { h: number; w: number },
  ratio: number,
  frame: AdFrame
): { h: number; l: number; t: number; w: number } {
  const { over } = adFrameCrop(media, { h: 1000, w: 1000 * ratio }, frame);
  return {
    h: over.h,
    l: (frame.x / 100) * (1 - over.w),
    t: (frame.y / 100) * (1 - over.h),
    w: over.w,
  };
}

const CARD_NAME = { full: "Em destaque", small: "Na lista" } as const;
type CardKey = keyof typeof CARD_NAME;
const CORNERS = [
  ["nw", 0, 0],
  ["ne", 1, 0],
  ["sw", 0, 1],
  ["se", 1, 1],
] as const;
/** Quanto a alça da quina pode ficar fora do quadro (px) quando a quina da imagem está mais longe. */
const HANDLE_OUT = 18;

/** Lugar (do site) que dá para escolher como quadro do recorte. */
interface Place {
  h: number;
  label: string;
  ratio: number;
  w: number;
  where: string;
}

/**
 * "Ajustar imagem" antes de enviar (Novo post): proporção (o cartão do post, Original, 16:9…), zoom (barra, roda,
 * pinça ou as alças nas quinas da imagem) e o ponto que fica (arrastar). Em volta do quadro aparece, apagado, o resto
 * da imagem. Capa em site com Manchete: prévia dos dois cartões (em destaque e na lista); o do modelo do post recebe o
 * recorte e, no outro, a pessoa arrasta para escolher a parte da foto que aparece (o `focus` devolvido).
 * "Usar imagem" corta no navegador e entrega o arquivo recortado; sem nada a cortar, entrega o próprio arquivo (sem
 * perder qualidade). `src` é o que o navegador consegue desenhar: o próprio arquivo ou, na foto HEIC que ele não abre,
 * a prévia convertida pelo servidor.
 */
export function ImageCropDialog({
  cards,
  file,
  onCancel,
  onConfirm,
  slots,
  src,
  title = "",
}: {
  /** Capa em site com Manchete: os cartões em destaque e na lista (`null` enquanto mede). */
  cards?: CoverCards | null;
  file: File;
  onCancel: () => void;
  /** `focus`: ponto escolhido para o cartão de outra proporção (`null` = centro). */
  onConfirm: (file: File, focus: CoverFocus | null) => void;
  /**
   * Capa de post: onde ela aparece no site e em que proporção (`measureCoverSlots`); `null` enquanto mede. Sem isso
   * (imagem no meio do texto), só as proporções comuns.
   */
  slots?: CoverSlot[] | null;
  src: string;
  /** Título do post (nos cartões da prévia). */
  title?: string;
}) {
  const imgRef = useRef<HTMLImageElement>(null);
  const boxRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const [dims, setDims] = useState<{ h: number; w: number } | null>(null);
  const [failed, setFailed] = useState(false);
  /** Proporção escolhida (índice em `aspects`); `null` = automático: o cartão principal deste post (ou Original). */
  const [aspect, setAspect] = useState<number | null>(null);
  const [showOthers, setShowOthers] = useState(false);
  const [frame, setFrame] = useState<AdFrame>(AD_FRAME_DEFAULT);
  /** Ponto da foto (já recortada) nos cartões de outra proporção. */
  const [focus, setFocus] = useState<CoverFocus>({ x: 50, y: 50 });
  /** Cartão de outra proporção sendo ajustado no quadro (`null` = o recorte). */
  const [edit, setEdit] = useState<CardKey | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const done = useRef(false);

  const fixedSlots = useMemo(
    () =>
      (slots ?? []).filter(
        (s): s is CoverSlot & { ratio: number } => s.ratio !== null
      ),
    [slots]
  );
  // Os lugares do site que dão quadro: primeiro o cartão do modelo do post, depois o outro, depois os demais.
  const places: Place[] = useMemo(() => {
    const out: Place[] = [];
    const add = (label: string, s: CoverSlot | null | undefined) => {
      if (!s || s.ratio === null) return;
      const r = s.ratio;
      if (out.some(p => same(p.ratio, r))) return;
      out.push({ h: s.h, label, ratio: r, w: s.w, where: s.where.join(", ") });
    };
    if (cards) {
      const other: CardKey = cards.layout === "full" ? "small" : "full";
      add(CARD_NAME[cards.layout], cards[cards.layout]);
      add(CARD_NAME[other], cards[other]);
    }
    for (const [n, s] of fixedSlots.entries())
      add(`${s.where.join(", ")}${n === 0 && !cards ? " · principal" : ""}`, s);
    return out;
  }, [cards, fixedSlots]);
  // As proporções comuns e as que os lugares deste site usam (ex.: 16:10), sem repetir.
  const aspects: CropAspect[] = useMemo(() => {
    const list = [...CROP_ASPECTS];
    for (const p of places)
      if (!list.some(a => a.ratio !== null && same(a.ratio, p.ratio)))
        list.push({ label: ratioName(p.ratio), ratio: p.ratio });
    return list;
  }, [places]);
  const placeOf = (a: CropAspect) =>
    a.ratio === null
      ? undefined
      : places.find(p => same(p.ratio, a.ratio as number));
  const indexOf = (r: number) =>
    aspects.findIndex(a => a.ratio !== null && same(a.ratio, r));
  // Sem escolha da pessoa, vale o cartão principal do post; sem medida, Original.
  const main = places[0];
  const current = aspect ?? (main ? Math.max(0, indexOf(main.ratio)) : 0);
  const pick = (i: number) => {
    setAspect(i);
    setEdit(null);
    setFrame(f => ({ ...f, x: 50, y: 50 }));
  };
  const ratio = aspects[current]?.ratio ?? null;
  const place = aspects[current] ? placeOf(aspects[current]) : undefined;
  const others = aspects
    .map((a, i) => ({ a, i }))
    .filter(({ a }) => a.ratio !== null && !placeOf(a));
  const boxRatio = ratio ?? (dims ? dims.w / dims.h : 16 / 9);
  const plan = dims ? cropPlan(dims, ratio, frame) : null;
  const cropRatio = plan ? plan.out.w / plan.out.h : boxRatio;

  // A foto recortada, para os cartões (e para o quadro do outro cartão); refaz pouco depois de parar de mexer.
  const [preview, setPreview] = useState("");
  const planKey = plan
    ? `${plan.rect.x},${plan.rect.y},${plan.rect.w},${plan.rect.h}`
    : "";
  useEffect(() => {
    const img = imgRef.current;
    if (!(plan && img && (slots?.length || cards))) return;
    const t = setTimeout(() => {
      try {
        setPreview(
          drawCrop(img, plan, 1200)?.toDataURL("image/jpeg", 0.85) ?? ""
        );
      } catch {
        setPreview("");
      }
    }, 120);
    return () => clearTimeout(t);
  }, [planKey, slots, cards]);

  // Cartão de outra proporção sendo ajustado: o quadro passa a ser ele, com a foto já recortada.
  const editing = edit ? cards?.[edit] : null;
  const other =
    editing && editing.ratio !== null && plan && !same(editing.ratio, cropRatio)
      ? { ...editing, ratio: editing.ratio }
      : null;
  const view = other
    ? {
        frame: { x: focus.x, y: focus.y, zoom: 1 },
        media: plan?.out ?? null,
        ratio: other.ratio,
        src: preview,
        width: Math.max(other.w, 320),
      }
    : {
        frame,
        media: dims,
        ratio: boxRatio,
        src,
        width: place?.w,
      };
  const rect = view.media
    ? imageRect(view.media, view.ratio, view.frame)
    : null;
  const rectStyle = rect
    ? {
        height: `${rect.h * 100}%`,
        left: `${rect.l * 100}%`,
        top: `${rect.t * 100}%`,
        width: `${rect.w * 100}%`,
      }
    : undefined;

  const setZoom = (z: number) =>
    setFrame(f => ({
      ...f,
      zoom: Math.round(clamp(z, 1, ZOOM_MAX) * 100) / 100,
    }));

  // Arrastar (no quadro ou em volta dele) escolhe o que fica: no recorte, o ponto do zoom; no outro cartão, o ponto.
  const drag = useRef<{
    fx: number;
    fy: number;
    px: number;
    py: number;
  } | null>(null);
  const [dragging, setDragging] = useState(false);
  const onPointerDown = (e: PointerEvent<HTMLDivElement>) => {
    if (!view.media || e.button !== 0) return;
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    drag.current = {
      fx: view.frame.x,
      fy: view.frame.y,
      px: e.clientX,
      py: e.clientY,
    };
    setDragging(true);
  };
  const onPointerMove = (e: PointerEvent<HTMLDivElement>) => {
    const start = drag.current;
    const box = boxRef.current;
    if (!(start && box && view.media)) return;
    const r = box.getBoundingClientRect();
    const over = adFrameCrop(
      view.media,
      { h: 1000, w: 1000 * view.ratio },
      view.frame
    ).over;
    const axis = (delta: number, px: number, size: number, from: number) => {
      const k = 1 - size;
      return Math.abs(k) < 0.01
        ? from
        : clamp(from + ((delta / px) * 100) / k, 0, 100);
    };
    const x =
      Math.round(axis(e.clientX - start.px, r.width, over.w, start.fx) * 10) /
      10;
    const y =
      Math.round(axis(e.clientY - start.py, r.height, over.h, start.fy) * 10) /
      10;
    if (other) setFocus({ x, y });
    else setFrame(f => ({ ...f, x, y }));
  };
  const endDrag = () => {
    drag.current = null;
    setDragging(false);
  };

  // Alças nas quinas: puxar para longe do ponto fixo aumenta a imagem, para perto diminui (zoom em volta do ponto).
  const pull = useRef<{
    d0: number;
    ox: number;
    oy: number;
    z0: number;
  } | null>(null);
  const onHandleDown = (e: PointerEvent<HTMLSpanElement>) => {
    const box = boxRef.current;
    if (!(box && dims) || e.button !== 0) return;
    e.preventDefault();
    e.stopPropagation();
    e.currentTarget.setPointerCapture(e.pointerId);
    const r = box.getBoundingClientRect();
    const ox = r.left + (frame.x / 100) * r.width;
    const oy = r.top + (frame.y / 100) * r.height;
    pull.current = {
      d0: Math.max(12, Math.hypot(e.clientX - ox, e.clientY - oy)),
      ox,
      oy,
      z0: frame.zoom,
    };
    setDragging(true);
  };
  const onHandleMove = (e: PointerEvent<HTMLSpanElement>) => {
    const p = pull.current;
    if (!p) return;
    e.stopPropagation();
    setZoom((p.z0 * Math.hypot(e.clientX - p.ox, e.clientY - p.oy)) / p.d0);
  };
  const endPull = (e: PointerEvent<HTMLSpanElement>) => {
    e.stopPropagation();
    pull.current = null;
    setDragging(false);
  };

  // Roda do mouse / pinça sobre o quadro: zoom (no recorte).
  const zoomable = useRef(true);
  zoomable.current = !other;
  const frameRef = useRef(frame);
  frameRef.current = frame;
  useEffect(() => {
    const el = stageRef.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      if (!zoomable.current) return;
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

  /** Clique num cartão da prévia: o de outra proporção passa a ser ajustado no quadro; o do recorte volta a ele. */
  const editCard = (k: CardKey) => {
    const s = cards?.[k];
    setEdit(s && s.ratio !== null && !same(s.ratio, cropRatio) ? k : null);
    // No celular o quadro fica lá em cima: volta para ele.
    stageRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
  };

  const confirm = async (close: () => void) => {
    const img = imgRef.current;
    if (!(plan && img)) return;
    const chosen = cards && (focus.x !== 50 || focus.y !== 50) ? focus : null;
    // Nada a cortar: vai o arquivo original, como veio (a foto HEIC também; o servidor converte em qualidade cheia).
    if (plan.untouched) {
      done.current = true;
      onConfirm(file, chosen);
      close();
      return;
    }
    setBusy(true);
    setError("");
    try {
      // O corte é sobre a imagem carregada (o arquivo, ou a prévia convertida da foto HEIC).
      const canvas = drawCrop(img, plan);
      if (!canvas)
        throw new Error("Este navegador não consegue recortar a imagem.");
      const type = croppedType(file.type || file.name);
      const blob = await new Promise<Blob | null>(resolve =>
        canvas.toBlob(resolve, type, 0.92)
      );
      if (!blob) throw new Error("Não foi possível recortar a imagem.");
      done.current = true;
      onConfirm(
        new File([blob], croppedName(file.name, type), { type }),
        chosen
      );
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

  const focusPos = `${focus.x}% ${focus.y}%`;
  const name = title.trim() || "Título do post";
  const cardKeys = (["full", "small"] as const).filter(k => cards?.[k]);
  // Lugares que não são os dois cartões (ex.: a página do post): miniaturas simples.
  const extra = places.filter(
    p => p.label !== CARD_NAME.full && p.label !== CARD_NAME.small
  );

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
                {other
                  ? "Este cartão usa a mesma foto do recorte, em outra proporção: arraste para escolher a parte que aparece nele."
                  : slots === undefined
                    ? "Escolha a proporção, aproxime (puxando as quinas, na barra ou com a roda do mouse) e arraste para escolher a parte que fica. O que sair do quadro é cortado antes de enviar."
                    : "O quadro é o cartão em que este post vai aparecer: puxe as quinas para aumentar ou diminuir a imagem e arraste para escolher a parte que fica. O que sair dele é cortado antes de enviar."}
              </p>
            </div>
          </header>
          <div className="sbe-crop-body">
            {/* Só carrega a imagem (medir e recortar); o que aparece é desenhado no quadro. */}
            <img
              alt=""
              hidden
              onError={() => setFailed(true)}
              onLoad={e =>
                setDims({
                  h: e.currentTarget.naturalHeight,
                  w: e.currentTarget.naturalWidth,
                })
              }
              ref={imgRef}
              src={src}
            />
            {slots === null ? (
              <small className="sbe-crop-info">
                Vendo os cartões em que este post vai aparecer…
              </small>
            ) : null}
            {other ? (
              <b className="sbe-crop-title">
                Ajustando o cartão “{CARD_NAME[edit as CardKey]}”
              </b>
            ) : places.length ? (
              <>
                <b className="sbe-crop-title">Cartão deste post</b>
                <div className="sbe-crop-aspects">
                  {places.map((p, n) => {
                    const i = indexOf(p.ratio);
                    return (
                      <button
                        aria-pressed={current === i}
                        className={current === i ? "card on" : "card"}
                        key={p.ratio}
                        onClick={() => pick(i)}
                        title={`${p.where ? `${p.where} · ` : ""}No site: ${p.w} × ${p.h} px (computador)`}
                        type="button"
                      >
                        <span>
                          {p.label}
                          {n === 0 && cards ? " · este post" : ""}
                        </span>
                        <small>{ratioName(p.ratio)}</small>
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
            {!other && (!places.length || showOthers) ? (
              <div className="sbe-crop-aspects">
                {(places.length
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
              className={
                dragging ? "sbe-crop-stage dragging" : "sbe-crop-stage"
              }
              onPointerCancel={endDrag}
              onPointerDown={onPointerDown}
              onPointerMove={onPointerMove}
              onPointerUp={endDrag}
              ref={stageRef}
            >
              <div
                className="sbe-crop-box"
                ref={boxRef}
                style={{
                  aspectRatio: `${view.ratio}`,
                  // Cartão do site: o quadro tem o tamanho que o cartão mostra (no computador), se couber no modal.
                  width: `min(100%, calc(52vh * ${view.ratio.toFixed(4)})${view.width ? `, ${view.width}px` : ""})`,
                }}
              >
                {rectStyle && view.src ? (
                  <>
                    <img
                      alt=""
                      className="sbe-crop-ghost"
                      draggable={false}
                      src={view.src}
                      style={rectStyle}
                    />
                    <span className="sbe-crop-win">
                      <img
                        alt="Imagem escolhida"
                        draggable={false}
                        src={view.src}
                        style={rectStyle}
                      />
                    </span>
                    {!other && rect
                      ? CORNERS.map(([k, cx, cy]) => (
                          <span
                            aria-hidden="true"
                            className={`sbe-crop-handle ${k}`}
                            key={k}
                            onPointerCancel={endPull}
                            onPointerDown={onHandleDown}
                            onPointerMove={onHandleMove}
                            onPointerUp={endPull}
                            style={{
                              left: `clamp(-${HANDLE_OUT}px, ${(rect.l + cx * rect.w) * 100}%, calc(100% + ${HANDLE_OUT}px))`,
                              top: `clamp(-${HANDLE_OUT}px, ${(rect.t + cy * rect.h) * 100}%, calc(100% + ${HANDLE_OUT}px))`,
                            }}
                            title="Puxe para aumentar ou diminuir a imagem"
                          />
                        ))
                      : null}
                  </>
                ) : null}
              </div>
            </div>
            {other ? (
              <small className="sbe-crop-info">
                Este quadro é o cartão “{CARD_NAME[edit as CardKey]}”: no site
                ele mostra {other.w} × {other.h} px no computador. A foto é a do
                recorte; o que ficar fora do quadro só não aparece neste cartão.
              </small>
            ) : place ? (
              <small className="sbe-crop-info">
                Este quadro é o cartão “{place.label}”: no site ele mostra{" "}
                {place.w} × {place.h} px no computador. O que ficar fora dele
                não aparece.
              </small>
            ) : null}
            {other ? (
              <div className="sbe-crop-zoom center">
                <button
                  className="sbe-btn"
                  disabled={focus.x === 50 && focus.y === 50}
                  onClick={() => setFocus({ x: 50, y: 50 })}
                  type="button"
                >
                  Centralizar
                </button>
                <button
                  className="sbe-btn dark"
                  onClick={() => setEdit(null)}
                  type="button"
                >
                  Voltar ao recorte
                </button>
              </div>
            ) : (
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
                  disabled={
                    frame.zoom === 1 && frame.x === 50 && frame.y === 50
                  }
                  onClick={() => setFrame({ ...AD_FRAME_DEFAULT })}
                  type="button"
                >
                  Centralizar
                </button>
              </div>
            )}
            {preview && cards && cardKeys.length ? (
              <div className="sbe-crop-mocks">
                <b>Como fica nos cartões</b>
                <div>
                  {cardKeys.map(k => {
                    const s = cards[k] as CoverSlot;
                    const r = s.ratio ?? cropRatio;
                    const isCrop = same(r, cropRatio);
                    const on = other ? edit === k : isCrop;
                    const img = (
                      <img
                        alt=""
                        draggable={false}
                        src={preview}
                        style={{ objectPosition: focusPos }}
                      />
                    );
                    return (
                      <button
                        aria-pressed={on}
                        className={on ? "on" : ""}
                        key={k}
                        onClick={() => editCard(k)}
                        type="button"
                      >
                        {k === "full" ? (
                          <span
                            className="sbe-cm-full"
                            style={{ aspectRatio: `${r}` }}
                          >
                            {img}
                            <b>{name}</b>
                          </span>
                        ) : (
                          <span className="sbe-cm-row">
                            <i style={{ aspectRatio: `${r}` }}>{img}</i>
                            <span>
                              <b>{name}</b>
                              <em />
                              <em />
                            </span>
                          </span>
                        )}
                        <strong>
                          {CARD_NAME[k]} · {ratioName(r)}
                          {cards.layout === k ? " · este post" : ""}
                        </strong>
                        <small>
                          {isCrop
                            ? "O recorte acima."
                            : on
                              ? "Ajustando no quadro acima."
                              : "Clique para escolher a parte que aparece."}
                        </small>
                      </button>
                    );
                  })}
                </div>
              </div>
            ) : null}
            {preview && (cards ? extra : places).length ? (
              <div className="sbe-crop-cards">
                <b>{cards ? "Outros lugares" : "Como fica no site"}</b>
                <div>
                  {(cards ? extra : places).slice(0, 3).map(p => (
                    <figure key={p.ratio}>
                      <span style={{ aspectRatio: `${p.ratio}` }}>
                        <img
                          alt=""
                          src={preview}
                          style={{ objectPosition: focusPos }}
                        />
                      </span>
                      <figcaption>
                        {ratioName(p.ratio)} · {p.label}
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
