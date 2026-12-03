import type { CSSProperties } from "react";
import { z } from "zod";
import { defineBlock } from "./define.js";
import { href, NetworkGlyph, newTab } from "./helpers.js";
import { findNetwork, SOCIAL_NETWORKS } from "./social-networks.js";

const str = (d = "") => z.string().default(d);

/** Estilos dos ícones: o do rodapé dos portais (círculo com borda) primeiro. */
export const SOCIAL_LOOKS = [
  { label: "Círculo com borda", value: "outline" },
  { label: "Círculo na cor da marca", value: "filled" },
  { label: "Quadrado na cor da marca", value: "square" },
  { label: "Círculo na cor do site", value: "solid" },
  { label: "Só o ícone", value: "plain" },
] as const;

const NETWORK_OPTIONS = SOCIAL_NETWORKS.map(n => ({
  label: n.label,
  value: n.id,
}));

/** Os do rodapé dos portais (Instagram, YouTube, Facebook, X), já com o endereço de exemplo para trocar. */
export const SOCIAL_DEFAULT_ITEMS = [
  { network: "instagram", url: "https://instagram.com/" },
  { network: "youtube", url: "https://youtube.com/" },
  { network: "facebook", url: "https://facebook.com/" },
  { network: "x", url: "https://x.com/" },
];

/** Classes do ícone: borda e fundo ao passar o mouse próprios ligam as regras de `.sb-soc-i.has-border`/`.has-hover`. */
const socClass = (item: { border?: string; hover?: string }) =>
  ["sb-soc-i", item.border && "has-border", item.hover && "has-hover"]
    .filter(Boolean)
    .join(" ");

/**
 * "Ícones de redes sociais" (painel Elementos → Redes sociais): uma fileira de ícones com link, em cinco estilos
 * (círculo com borda como o rodapé dos portais, cor da marca, quadrado, cor do site ou só o ícone). As redes e os
 * desenhos ficam em `social-networks.ts`; o CSS em `renderer/kit.ts` (`.sb-soc`).
 */
export const kitSocialIcons = defineBlock(
  z.object({
    align: z.enum(["left", "center", "right"]).default("center"),
    /** Cor dos ícones (e da borda); vazio = a cor do texto ali. Nos estilos "cor da marca", não vale. */
    color: str(),
    items: z
      .array(
        z.object({
          /** Cor da borda só deste ícone (barra flutuante → "Borda"); vazio = a do estilo. */
          border: str(),
          /** Cor só deste ícone (barra flutuante → "Ícone"); vazio = a do bloco. */
          color: str(),
          /** Fundo deste ícone ao passar o mouse (barra flutuante → "Ao passar o mouse"); vazio = o do estilo. */
          hover: str(),
          network: str("instagram"),
          url: str(),
        })
      )
      .default(SOCIAL_DEFAULT_ITEMS),
    look: z
      .enum(["outline", "filled", "square", "solid", "plain"])
      .default("outline"),
    size: z.coerce.number().min(24).max(96).default(40).catch(40),
    title: str(),
  }),
  {
    fields: [
      {
        key: "look",
        kind: "select",
        label: "Estilo",
        options: [...SOCIAL_LOOKS],
        pin: true,
      },
      {
        itemFields: [
          {
            key: "network",
            kind: "select",
            label: "Rede",
            options: NETWORK_OPTIONS,
          },
          {
            key: "color",
            kind: "color",
            label: "Cor deste ícone (vazio = a do bloco)",
          },
          {
            key: "border",
            kind: "color",
            label: "Cor da borda deste ícone (vazio = a do estilo)",
          },
          {
            key: "hover",
            kind: "color",
            label: "Fundo ao passar o mouse (vazio = o do estilo)",
          },
          {
            help: "O perfil, canal ou página (ex.: https://instagram.com/seuperfil). WhatsApp: https://wa.me/55DDD número.",
            key: "url",
            kind: "url",
            label: "Link",
          },
        ],
        key: "items",
        kind: "list",
        label: "Redes",
      },
      { key: "title", kind: "text", label: "Título em cima (opcional)" },
      {
        key: "size",
        kind: "number",
        label: "Tamanho do ícone (px, 24 a 96)",
      },
      {
        key: "color",
        kind: "color",
        label: "Cor dos ícones (vazio = a do texto)",
      },
      {
        key: "align",
        kind: "select",
        label: "Alinhamento",
        options: [
          { label: "Esquerda", value: "left" },
          { label: "Centro", value: "center" },
          { label: "Direita", value: "right" },
        ],
      },
    ],
    group: "kitSocialIcons",
    label: "Ícones de redes sociais",
    render: (p, ctx) => (
      <div
        className={`kit sb-soc sb-soc-${p.look} sb-soc-${p.align}`}
        style={
          {
            "--soc-size": `${p.size}px`,
            ...(p.color ? { "--soc-color": p.color } : {}),
          } as CSSProperties
        }
      >
        <div className="kit-wrap">
          {p.title ? <h4 className="sb-soc-title">{p.title}</h4> : null}
          <div className="sb-soc-row">
            {p.items.map((item, i) => {
              const net =
                findNetwork(item.network, item.url) ??
                (SOCIAL_NETWORKS.find(n => n.id === "link") as NonNullable<
                  ReturnType<typeof findNetwork>
                >);
              const url = item.url.trim() || "#";
              return (
                <a
                  aria-label={net.label}
                  className={socClass(item)}
                  data-net={net.id}
                  href={href(ctx, url)}
                  // biome-ignore lint/suspicious/noArrayIndexKey: a mesma rede pode aparecer duas vezes
                  key={`${net.id}-${i}`}
                  style={
                    {
                      "--soc-brand": net.color,
                      "--soc-on": item.color || net.on,
                      ...(item.color ? { "--soc-color": item.color } : {}),
                      ...(item.border ? { "--soc-border": item.border } : {}),
                      ...(item.hover ? { "--soc-hover": item.hover } : {}),
                    } as CSSProperties
                  }
                  title={net.label}
                  {...newTab(url)}
                >
                  <NetworkGlyph net={net} size={Math.round(p.size * 0.45)} />
                </a>
              );
            })}
          </div>
        </div>
      </div>
    ),
    type: "kitSocialIcons",
  }
);
