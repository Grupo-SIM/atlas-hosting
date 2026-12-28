import type { CSSProperties, ReactNode } from "react";
import { z } from "zod";
import { defineBlock } from "./define.js";

/** Tipo da "Seção": a faixa vazia que o "+" do editor abre na página, com uma ou mais colunas para encher. */
export const SECTION = "section";
/** Tipo da coluna de uma seção (só existe dentro dela). */
export const SECTION_COLUMN = "sectionColumn";

/** Divisões prontas da seção: o valor guardado em `cols` e a largura (em frações) de cada coluna. */
export const SECTION_LAYOUTS = [
  { label: "1 coluna", tracks: [1], value: "1" },
  { label: "2 colunas", tracks: [1, 1], value: "2" },
  { label: "3 colunas", tracks: [1, 1, 1], value: "3" },
  { label: "4 colunas", tracks: [1, 1, 1, 1], value: "4" },
  { label: "1/3 e 2/3", tracks: [1, 2], value: "1-2" },
  { label: "2/3 e 1/3", tracks: [2, 1], value: "2-1" },
] as const;

export type SectionLayout = (typeof SECTION_LAYOUTS)[number]["value"];

const LAYOUT_VALUES = SECTION_LAYOUTS.map(l => l.value) as [
  SectionLayout,
  ...SectionLayout[],
];

/** Quantas colunas a divisão tem (valor desconhecido = uma). */
export const sectionColumns = (cols: unknown): number =>
  SECTION_LAYOUTS.find(l => l.value === cols)?.tracks.length ?? 1;

/** Bloco que guarda outros blocos e aceita elemento solto dentro dele. */
export const isContainer = (type: string | undefined): boolean =>
  type === SECTION || type === SECTION_COLUMN;

/** Filhos que aparecem (bloco oculto sai como `null`). */
const shown = (children: ReactNode[]) =>
  children.filter(c => (Array.isArray(c) ? c.some(Boolean) : Boolean(c)));

const section = defineBlock(
  z.object({
    align: z.enum(["start", "center", "end"]).default("start").catch("start"),
    cols: z.enum(LAYOUT_VALUES).default("1").catch("1"),
    gap: z.coerce.number().min(0).max(200).default(24).catch(24),
    width: z.enum(["site", "full"]).default("site").catch("site"),
  }),
  {
    fields: [
      {
        key: "cols",
        kind: "select",
        label: "Colunas",
        options: SECTION_LAYOUTS.map(({ label, value }) => ({ label, value })),
        pin: true,
      },
      {
        key: "width",
        kind: "select",
        label: "Largura do conteúdo",
        options: [
          { label: "Do site", value: "site" },
          { label: "Tela inteira", value: "full" },
        ],
      },
      {
        key: "align",
        kind: "select",
        label: "Alinhamento na vertical",
        options: [
          { label: "Em cima", value: "start" },
          { label: "No meio", value: "center" },
          { label: "Embaixo", value: "end" },
        ],
      },
      { key: "gap", kind: "number", label: "Espaço entre os itens (px)" },
    ],
    group: "layout",
    label: "Seção",
    render: (p, ctx, children) => {
      const kids = shown(children);
      const layout = SECTION_LAYOUTS.find(l => l.value === p.cols);
      const tracks: readonly number[] = layout?.tracks ?? [1];
      // Coluna duplicada, oculta ou excluída: as que sobraram dividem a largura por igual.
      const cols =
        tracks.length === 1
          ? "minmax(0,1fr)"
          : kids.length === tracks.length || !kids.length
            ? tracks.map(n => `minmax(0,${n}fr)`).join(" ")
            : `repeat(${Math.min(kids.length, 6)},minmax(0,1fr))`;
      return (
        <div
          className={[
            "sb-sec",
            p.width === "full" && "sb-sec-full",
            !kids.length && "sb-sec-empty",
          ]
            .filter(Boolean)
            .join(" ")}
          data-cols={tracks.length > 1 ? kids.length : undefined}
          data-sec-empty={ctx.mode === "edit" && !kids.length ? "" : undefined}
          style={
            {
              "--sec-align": p.align,
              "--sec-cols": cols,
              "--sec-gap": `${p.gap}px`,
            } as CSSProperties
          }
        >
          {kids}
        </div>
      );
    },
    type: SECTION,
  }
);

const sectionColumn = defineBlock(
  z.object({
    gap: z.coerce.number().min(0).max(200).default(16).catch(16),
  }),
  {
    fields: [
      { key: "gap", kind: "number", label: "Espaço entre os itens (px)" },
    ],
    group: "layout",
    label: "Coluna",
    part: true,
    render: (p, ctx, children) => {
      const kids = shown(children);
      return (
        <div
          className={kids.length ? "sb-sec-col" : "sb-sec-col sb-sec-void"}
          data-sec-empty={ctx.mode === "edit" && !kids.length ? "" : undefined}
          style={{ "--sec-gap": `${p.gap}px` } as CSSProperties}
        >
          {kids}
        </div>
      );
    },
    type: SECTION_COLUMN,
  }
);

export const sectionBlocks = [section, sectionColumn];
