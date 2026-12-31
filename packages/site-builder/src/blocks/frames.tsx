import { z } from "zod";
import {
  cellBox,
  cellMask,
  FRAME_MAX_CELLS,
  FRAME_SHAPES,
  type FrameShape,
  frameArt,
  frameField,
  frameShape,
} from "../model/frame-shapes.js";
import { defineBlock } from "./define.js";
import { Img } from "./helpers.js";

const str = (d = "") => z.string().default(d).catch(d);
const align = z
  .enum(["left", "center", "right"])
  .default("center")
  .catch("center");
const JUSTIFY = {
  center: "center",
  left: "flex-start",
  right: "flex-end",
} as const;
const ALIGN_FIELD = {
  key: "align",
  kind: "select" as const,
  label: "Alinhamento na página",
  options: [
    { label: "Esquerda", value: "left" },
    { label: "Centro", value: "center" },
    { label: "Direita", value: "right" },
  ],
};
const SAMPLE =
  "https://images.unsplash.com/photo-1498050108023-c5249f4df085?w=1200&q=80&auto=format&fit=crop";

/** A imagem ou vídeo dentro de um aparelho: celular, tablet, notebook ou janela de navegador. */
const mockup = defineBlock(
  z.object({
    align,
    device: z
      .enum(["phone", "tablet", "laptop", "browser"])
      .default("phone")
      .catch("phone"),
    media: str(SAMPLE),
    url: str("meusite.com.br"),
    width: z.coerce.number().min(120).max(1000).default(320).catch(320),
  }),
  {
    fields: [
      {
        key: "device",
        kind: "select",
        label: "Aparelho",
        options: [
          { label: "Celular", value: "phone" },
          { label: "Tablet", value: "tablet" },
          { label: "Notebook", value: "laptop" },
          { label: "Janela do navegador", value: "browser" },
        ],
      },
      { key: "media", kind: "media", label: "Imagem ou vídeo na tela" },
      { key: "width", kind: "number", label: "Largura em px (120–1000)" },
      {
        key: "url",
        kind: "text",
        label: "Endereço na barra (só na janela do navegador)",
      },
      ALIGN_FIELD,
    ],
    group: "frames",
    label: "Mockup de aparelho",
    render: p => (
      <div
        className="sb-container sb-gfx-row"
        style={{ justifyContent: JUSTIFY[p.align] }}
      >
        <div
          className={`sb-dev sb-dev-${p.device}`}
          style={{ width: `min(100%, ${p.width}px)` }}
        >
          {p.device === "browser" ? (
            <div className="sb-dev-bar">
              <i />
              <i />
              <i />
              <span>{p.url}</span>
            </div>
          ) : null}
          <div className="sb-dev-screen" data-sb-frame="media">
            <Img alt="" src={p.media} />
          </div>
          {p.device === "laptop" ? <div className="sb-dev-base" /> : null}
        </div>
      </div>
    ),
    type: "mockup",
  }
);

/** As primeiras molduras, desenhadas no CSS (`.sb-frm-*`). As outras vêm do catálogo (`model/frame-shapes.ts`). */
const FRAMES = [
  { label: "Polaroid", value: "polaroid" },
  { label: "Quadro clássico", value: "classic" },
  { label: "Círculo", value: "circle" },
  { label: "Arco", value: "arch" },
  { label: "Hexágono", value: "hexagon" },
  { label: "Hexágono vazado", value: "hexring" },
  { label: "Rolo de filme", value: "film" },
  { label: "Sombra deslocada", value: "offset" },
];
const CSS_FRAMES = new Set(FRAMES.map(f => f.value));
const isFrame = (v: string) => CSS_FRAMES.has(v) || Boolean(frameShape(v));

/** Molduras com mais de um lugar: em quais o campo de cada foto aparece. */
const withCells = (count: number) =>
  FRAME_SHAPES.filter(s => s.cells.length >= count).map(s => s.id);

/**
 * Moldura do catálogo: cada lugar é uma máscara no tamanho dele, então o zoom e a posição da foto (enquadramento)
 * mudam só a foto. O primeiro filho é sempre o primeiro lugar, como nas outras: o enquadramento guardado continua
 * valendo ao trocar de moldura.
 */
export function ShapeFrame({
  alt = "",
  children,
  media,
  shape,
  width,
}: {
  alt?: string;
  /** No painel do editor: o que aparece em cada lugar vazio. */
  children?: React.ReactNode;
  media: string[];
  shape: FrameShape;
  width?: string;
}) {
  return (
    <figure
      className="sb-frm sb-frm-shape"
      style={{
        aspectRatio: `${shape.w}/${shape.h}`,
        backgroundImage: frameArt(shape),
        width,
      }}
    >
      {shape.cells.map((c, i) => {
        const mask = cellMask(c);
        return (
          <div
            className="sb-frm-cell"
            data-sb-frame={frameField(i)}
            key={frameField(i)}
            style={{
              ...cellBox(shape, c),
              ...(mask ? { maskImage: mask, WebkitMaskImage: mask } : {}),
            }}
          >
            {children ?? <Img alt={alt} src={media[i]} />}
          </div>
        );
      })}
    </figure>
  );
}

/** Moldura decorativa para imagem ou vídeo. */
const mediaFrame = defineBlock(
  z.object({
    align,
    caption: str(""),
    frame: z
      .string()
      .default("polaroid")
      .catch("polaroid")
      .transform(v => (isFrame(v) ? v : "polaroid")),
    media: str(SAMPLE),
    media2: str(""),
    media3: str(""),
    media4: str(""),
    media5: str(""),
    media6: str(""),
    width: z.coerce.number().min(120).max(1000).default(360).catch(360),
  }),
  {
    fields: [
      {
        key: "frame",
        kind: "select",
        label: "Moldura",
        options: [
          ...FRAMES,
          ...FRAME_SHAPES.map(s => ({ label: s.label, value: s.id })),
        ],
      },
      { key: "media", kind: "media", label: "Imagem ou vídeo" },
      ...Array.from({ length: FRAME_MAX_CELLS - 1 }, (_, i) => ({
        key: frameField(i + 1),
        kind: "media" as const,
        label: `Imagem ou vídeo ${i + 2}`,
        showWhen: { equals: withCells(i + 2), key: "frame" },
      })),
      {
        key: "caption",
        kind: "text",
        label: "Legenda (aparece na polaroid)",
        showWhen: { equals: "polaroid", key: "frame" },
      },
      { key: "width", kind: "number", label: "Largura em px (120–1000)" },
      ALIGN_FIELD,
    ],
    group: "frames",
    label: "Moldura de imagem",
    render: p => {
      const shape = CSS_FRAMES.has(p.frame) ? undefined : frameShape(p.frame);
      const width = `min(100%, ${p.width}px)`;
      return (
        <div
          className="sb-container sb-gfx-row"
          style={{ justifyContent: JUSTIFY[p.align] }}
        >
          {shape ? (
            <ShapeFrame
              alt={p.caption}
              media={[
                p.media,
                p.media2,
                p.media3,
                p.media4,
                p.media5,
                p.media6,
              ]}
              shape={shape}
              width={width}
            />
          ) : (
            <figure className={`sb-frm sb-frm-${p.frame}`} style={{ width }}>
              <div className="sb-frm-media" data-sb-frame="media">
                <Img alt={p.caption} src={p.media} />
              </div>
              {p.caption && p.frame === "polaroid" ? (
                <figcaption>{p.caption}</figcaption>
              ) : null}
            </figure>
          )}
        </div>
      );
    },
    type: "mediaFrame",
  }
);

export const frameBlocks = [mockup, mediaFrame];
