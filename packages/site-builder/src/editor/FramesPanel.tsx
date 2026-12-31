"use client";

import { type ReactNode, useState } from "react";
import { ShapeFrame } from "../blocks/frames.js";
import { getBlockDefinition } from "../blocks/registry.js";
import {
  FRAME_CATEGORIES,
  FRAME_SHAPES,
  type FrameShape,
  searchFrames,
  TRENDING_FRAMES,
} from "../model/frame-shapes.js";
import { Tip } from "./fields.js";
import { Icon } from "./icons.js";
import type { SavedElement } from "./types.js";

/** Molduras do painel: entram soltas dentro de um bloco, vazias, à espera de uma foto (`placeLoose`). */
export const FRAME_KEY = "frame:";

const frameSaved = (s: FrameShape): SavedElement => ({
  at: "",
  block: {
    id: "photo-frame",
    props: {
      ...getBlockDefinition("mediaFrame")?.defaults,
      frame: s.id,
      media: "",
    },
    type: "mediaFrame",
  },
  key: `${FRAME_KEY}${s.id}`,
  name: `Moldura · ${s.label}`,
});

/** Altura ÷ largura da moldura de um elemento do painel. */
export const frameRatio = (el: SavedElement): number => {
  const s = FRAME_SHAPES.find(f => f.id === el.block.props.frame);
  return s ? s.h / s.w : 1;
};

const BOX = 74;

function FrameThumb({ shape }: { shape: FrameShape }) {
  const k = BOX / Math.max(shape.w, shape.h);
  return (
    <span className="sbl-frm" style={{ width: Math.round(shape.w * k) }}>
      <ShapeFrame media={[]} shape={shape} width="100%">
        <i className="sbl-frm-view" />
      </ShapeFrame>
    </span>
  );
}

export interface FrameActions {
  /** Props de arrasto de um item do painel até a página. */
  drag: (saved: SavedElement) => Record<string, unknown>;
  onInsert: (saved: SavedElement) => void;
}

function FrameGrid({
  drag,
  onInsert,
  shapes,
}: FrameActions & { shapes: FrameShape[] }) {
  return (
    <div className="sbl-frames">
      {shapes.map(s => {
        const saved = frameSaved(s);
        return (
          <button
            {...drag(saved)}
            aria-label={`Moldura ${s.label}`}
            key={s.id}
            onClick={() => onInsert(saved)}
            title={`${s.label} (clique, ou arraste até a página)`}
            type="button"
          >
            <FrameThumb shape={s} />
          </button>
        );
      })}
    </div>
  );
}

const Row = ({
  action,
  children,
  title,
}: {
  action?: ReactNode;
  children: ReactNode;
  title: string;
}) => (
  <section className="sbl-frame-row">
    <header>
      <h4>{title}</h4>
      {action}
    </header>
    {children}
  </section>
);

/** A linha "Molduras" do painel Elementos: as em alta e "Ver tudo". Buscando, as que combinam. */
export function FramesShelf({
  onAll,
  query,
  ...actions
}: FrameActions & { onAll: () => void; query: string }) {
  const shapes = query ? searchFrames(query) : TRENDING_FRAMES.slice(0, 6);
  if (!shapes.length) return null;
  return (
    <Row
      action={
        <button className="sbl-all" onClick={onAll} type="button">
          Ver tudo
        </button>
      }
      title="Molduras"
    >
      <FrameGrid {...actions} shapes={shapes} />
    </Row>
  );
}

/** Todas as molduras, como no Canva: busca, uma linha por categoria e as em alta. */
export function FramesGallery({
  onBack,
  ...actions
}: FrameActions & { onBack: () => void }) {
  const [query, setQuery] = useState("");
  const [cat, setCat] = useState<string>("");
  const found = query.trim() ? searchFrames(query) : null;
  const open = FRAME_CATEGORIES.find(c => c.id === cat);
  const inCat = (id: string) => FRAME_SHAPES.filter(s => s.cat === id);
  return (
    <div className="sbe-scroll">
      <div className="sbl">
        <div className="sbl-top">
          <div className="sbl-frames-head">
            <button
              aria-label="Voltar"
              onClick={() => (open && !found ? setCat("") : onBack())}
              type="button"
            >
              <Icon name="arrow-left" size={16} />
            </button>
            <h3>{open && !found ? open.label : "Molduras"}</h3>
            <Tip
              items={[
                "Clique numa moldura, ou arraste até a página.",
                "Arraste uma foto para cima dela e pare: a foto encaixa. Continue arrastando e ela sai.",
                "Dois cliques na foto encaixada ajustam o corte e o tamanho dela.",
              ]}
            />
          </div>
          <label className="sbl-search">
            <Icon name="search" size={14} />
            <input
              onChange={e => setQuery(e.target.value)}
              placeholder="Buscar molduras (ex.: coração, celular)"
              type="text"
              value={query}
            />
          </label>
        </div>
        {found ? (
          found.length ? (
            <FrameGrid {...actions} shapes={found} />
          ) : (
            <p className="sbl-empty">Nenhuma moldura com esse nome.</p>
          )
        ) : open ? (
          <FrameGrid {...actions} shapes={inCat(open.id)} />
        ) : (
          <>
            {FRAME_CATEGORIES.map(c => (
              <Row
                action={
                  inCat(c.id).length > 3 ? (
                    <button
                      className="sbl-all"
                      onClick={() => setCat(c.id)}
                      type="button"
                    >
                      Ver tudo
                    </button>
                  ) : null
                }
                key={c.id}
                title={c.label}
              >
                <FrameGrid {...actions} shapes={inCat(c.id).slice(0, 3)} />
              </Row>
            ))}
            <Row title="Em alta">
              <FrameGrid {...actions} shapes={TRENDING_FRAMES} />
            </Row>
          </>
        )}
      </div>
    </div>
  );
}
