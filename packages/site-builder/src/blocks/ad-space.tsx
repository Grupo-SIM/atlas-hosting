import { z } from "zod";
import { AD_SPACE } from "../model/ad-access.js";
import type { Block } from "../model/index.js";
import { ELEMENT_PATH } from "../model/style.js";
import {
  type AdFormat,
  adManagerOf,
  managerSlotId,
  slotMedia,
} from "./ad-manager.js";
import {
  AdBox,
  adPlaceOf,
  adShapes,
  adsEnabled,
  BANNER_ACCEPTS,
  COLUMN_ACCEPTS,
  FREE_BANNER_SPOT,
  freeSpot,
  freeTextSpot,
  isSnugShape,
  SIDE_FIT_MAX,
  TEXT_ACCEPTS,
} from "./ads.js";
import { defineBlock } from "./define.js";
import type { RenderContext } from "./types.js";

/**
 * **Espaço de anúncio que o admin master coloca** em qualquer lugar de qualquer template (Elementos → Anúncios, só ele
 * vê; ver `model/ad-access.ts`). Os espaços são os livres (`isFreeSlot`): sem tipo escolhido, mostram sozinhos os
 * anúncios do formato que já estão na página; no site, vazios, não aparecem.
 *
 * - `squares`: um quadrado, ou dois juntos que viram o retângulo grande (300 × 600) — a troca é a mesma da coluna do
 *   portal (`theme.adsShapes`). Com `grow`, entram mais quadrados embaixo até onde o bloco termina, quantos couberem;
 * - `banner`: a faixa larga, entre os blocos;
 * - `text`: no meio do texto do bloco em que foi solto, logo depois do item `at` (quem abre o espaço é o
 *   `renderer/seat-runtime.ts`); com `auto`, repete a cada `every` parágrafos, até `max` anúncios.
 */
const num = (lo: number, hi: number, d: number) =>
  z.coerce.number().int().min(lo).max(hi).default(d).catch(d);
const yes = (d: "no" | "yes") => z.enum(["no", "yes"]).default(d).catch(d);

const schema = z.object({
  at: z.string().regex(ELEMENT_PATH).or(z.literal("")).default("").catch(""),
  auto: yes("no"),
  count: z.enum(["1", "2"]).default("1").catch("1"),
  every: num(1, 20, 3),
  grow: yes("no"),
  kind: z
    .enum(["squares", "banner", "text"])
    .default("squares")
    .catch("squares"),
  label: z.string().max(60).default("").catch(""),
  max: num(1, 10, 3),
});
type Props = z.infer<typeof schema>;

/** Largura máxima do anúncio no meio do texto (a da faixa, 970 × 150). */
const TEXT_AD_W = 970;

export const adSpaceProps = (block: Block): Props => {
  const p = schema.safeParse(block.props);
  return p.success ? p.data : schema.parse({});
};

/** Os quadrados que crescem até o fim do bloco. */
export const adSpaceGrows = (block: Block): boolean => {
  if (block.type !== AD_SPACE) return false;
  const p = adSpaceProps(block);
  return p.kind === "squares" && p.grow === "yes";
};

export const isTextAdSpace = (block: Block | null | undefined): boolean =>
  block?.type === AD_SPACE && adSpaceProps(block).kind === "text";

/** O lugar do anúncio no meio do texto, para o `seat-runtime` (vale em todos os aparelhos). */
export function textAdSeat(block: Block): object | undefined {
  if (!isTextAdSpace(block)) return undefined;
  const p = adSpaceProps(block);
  if (!p.at) return undefined;
  const seat = { align: "center", at: p.at, side: "after", w: 100 };
  return {
    cap: TEXT_AD_W,
    desktop: seat,
    every: p.auto === "yes" ? p.every : 0,
    mobile: seat,
    tablet: seat,
  };
}

/** O espaço tem o que mostrar? No editor, sempre; no site, só com anúncio. */
function shows(
  ctx: RenderContext,
  spot: string,
  accepts: readonly AdFormat[]
): boolean {
  if (ctx.mode === "edit") return true;
  const m = adsEnabled(ctx) ? adManagerOf(ctx.site.theme) : null;
  const place = adPlaceOf(ctx);
  return Boolean(
    m &&
      place &&
      ctx.blockId &&
      slotMedia(m, managerSlotId(place, ctx.blockId, spot), accepts).items
        .length
  );
}

const base = { items: [], link: "", seconds: 6, slot: "side" as const };

function Squares({ ctx, p }: { ctx: RenderContext; p: Props }) {
  const place = adPlaceOf(ctx) ?? "";
  const lead = managerSlotId(place, ctx.blockId ?? "", freeSpot(0));
  const two = p.count === "2";
  // Os dois viraram o retângulo grande: ele ocupa o lugar do par.
  const joined = two && adShapes(ctx.site.theme)[lead] === "retangulo";
  const fixed = two && !joined ? 2 : 1;
  const total = p.grow === "yes" ? SIDE_FIT_MAX : fixed;
  const boxes = Array.from({ length: total }, (_, n) => n)
    .filter(n => shows(ctx, freeSpot(n), COLUMN_ACCEPTS))
    .map(n => {
      const pair = two && !joined && n === 1;
      return {
        el: (
          <div
            className="sb-adspace-i"
            // O 2º do par não vira retângulo sozinho: clicar nele junta os dois.
            data-ad-lead={pair ? lead : undefined}
            key={n}
          >
            <AdBox
              {...base}
              accepts={pair ? ["quadrado"] : COLUMN_ACCEPTS}
              column={pair ? undefined : 3}
              ctx={ctx}
              label={n < fixed ? p.label : ""}
              offset={n}
              size="square"
              spot={freeSpot(n)}
            />
          </div>
        ),
        n,
      };
    });
  if (!boxes.length) return null;
  const more = boxes.filter(b => b.n >= fixed);
  return (
    <div
      className={
        joined && isSnugShape(ctx.site.theme, lead)
          ? "sb-adspace sb-adspace-snug"
          : "sb-adspace"
      }
      data-grow={p.grow === "yes" ? "" : undefined}
      data-pair={two ? "" : undefined}
    >
      {boxes.filter(b => b.n < fixed).map(b => b.el)}
      {more.length ? (
        <div className="sb-adspace-more">
          <div className="sb-adspace-in">{more.map(b => b.el)}</div>
        </div>
      ) : null}
    </div>
  );
}

const adSpace = defineBlock(schema, {
  fields: [
    {
      key: "count",
      kind: "select",
      label: "Quantidade",
      options: [
        { label: "Um quadrado", value: "1" },
        { label: "Dois juntos (podem virar o retângulo)", value: "2" },
      ],
      pin: true,
      showWhen: { equals: "squares", key: "kind" },
    },
    {
      help: "Entram mais quadrados embaixo, quantos couberem até o fim deste bloco (só no computador).",
      key: "grow",
      kind: "switch",
      label: "Crescer com a página",
      pin: true,
      showWhen: { equals: "squares", key: "kind" },
    },
    {
      help: "Repete o anúncio pelo texto deste bloco.",
      key: "auto",
      kind: "switch",
      label: "Automático",
      pin: true,
      showWhen: { equals: "text", key: "kind" },
    },
    {
      key: "every",
      kind: "number",
      label: "A cada quantos parágrafos",
      pin: true,
      showWhen: { equals: "yes", key: "auto" },
    },
    {
      key: "max",
      kind: "number",
      label: "Até quantos anúncios",
      pin: true,
      showWhen: { equals: "yes", key: "auto" },
    },
    { key: "label", kind: "text", label: "Rótulo (vazio = sem rótulo)" },
  ],
  group: "media",
  label: "Espaço de anúncio",
  part: true,
  render: (p, ctx) => {
    if (p.kind === "squares") return <Squares ctx={ctx} p={p} />;
    if (p.kind === "banner")
      return shows(ctx, FREE_BANNER_SPOT, BANNER_ACCEPTS) ? (
        <div className="sb-container sb-ad-wrap">
          <AdBox
            {...base}
            accepts={BANNER_ACCEPTS}
            ctx={ctx}
            label={p.label}
            size="banner"
            slot="banner"
            spot={FREE_BANNER_SPOT}
          />
        </div>
      ) : null;
    const spots = Array.from(
      { length: p.auto === "yes" ? p.max : 1 },
      (_, n) => n
    ).filter(n => shows(ctx, freeTextSpot(n), TEXT_ACCEPTS));
    return spots.length ? (
      <div className="sb-adflow">
        {spots.map(n => (
          <div className="sb-adflow-i" key={n}>
            <AdBox
              {...base}
              accepts={TEXT_ACCEPTS}
              ctx={ctx}
              format="texto"
              label={p.label}
              offset={n}
              size="banner"
              slot="banner"
              spot={freeTextSpot(n)}
            />
          </div>
        ))}
      </div>
    ) : null;
  },
  type: AD_SPACE,
});

export const adSpaceBlocks = [adSpace];
