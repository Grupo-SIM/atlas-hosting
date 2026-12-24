import type { CSSProperties } from "react";
import { z } from "zod";
import { defineBlock } from "./define.js";

const str = (d = "") => z.string().default(d).catch(d);

/** Tipo do bloco "Caixa de texto" (aba Texto do editor). */
export const TEXT_BOX = "textBox";

/**
 * "Caixa de texto" (aba Texto): um texto solto em cima do bloco, como no Canva, e, nas combinações de fontes, um
 * segundo texto embaixo. A letra vem toda do estilo do próprio bloco (`font`/`color: inherit` em `renderer/styles.ts`):
 * os títulos do template não mudam a cara dela. O segundo texto acompanha o tamanho do primeiro (`ratio`, em em).
 */
export const textBox = defineBlock(
  z.object({
    level: z.enum(["h1", "h2", "h3", "h4", "p"]).default("p").catch("p"),
    /**
     * Cor em tela estreita, onde o texto sai de cima da foto e cai no fundo do bloco (o editor põe quando a cor do
     * computador não apareceria ali; escolher uma cor tira, ver `updateBlockStyle`).
     */
    narrow: z
      .string()
      .regex(/^#[0-9a-f]{6}$/i)
      .optional()
      .catch(undefined),
    ratio: z.coerce.number().min(0.1).max(4).default(0.4).catch(0.4),
    text: str("Seu texto aqui"),
    text2: str(),
  }),
  {
    fields: [
      { key: "text", kind: "textarea", label: "Texto" },
      { key: "text2", kind: "textarea", label: "Segundo texto (opcional)" },
      {
        key: "level",
        kind: "select",
        label: "Tipo do texto (para o Google)",
        options: [
          { label: "Texto comum", value: "p" },
          { label: "Título principal (H1)", value: "h1" },
          { label: "Título (H2)", value: "h2" },
          { label: "Subtítulo (H3)", value: "h3" },
          { label: "Subtítulo menor (H4)", value: "h4" },
        ],
      },
    ],
    group: "content",
    label: "Caixa de texto",
    render: p => {
      const Tag = p.level;
      return (
        <div
          className="sb-tb"
          data-narrow={p.narrow ? "" : undefined}
          style={
            p.narrow ? ({ "--tb-n": p.narrow } as CSSProperties) : undefined
          }
        >
          <Tag data-sb-field="text">{p.text}</Tag>
          {p.text2 ? (
            <p
              data-sb-field="text2"
              style={{ "--tb-r": `${p.ratio}em` } as CSSProperties}
            >
              {p.text2}
            </p>
          ) : null}
        </div>
      );
    },
    type: TEXT_BOX,
  }
);
