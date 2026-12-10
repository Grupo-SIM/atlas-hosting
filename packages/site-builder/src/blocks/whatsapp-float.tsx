import type { CSSProperties } from "react";
import { z } from "zod";
import { defineBlock } from "./define.js";
import { href, NetworkGlyph, newTab } from "./helpers.js";
import { SOCIAL_NETWORKS } from "./social-networks.js";

const str = (d = "") => z.string().default(d);
const HEX6 = /^#[0-9a-fA-F]{6}$/;
const hex = z
  .string()
  .default("")
  .catch("")
  .transform(v => (HEX6.test(v) ? v : ""));

const WHATSAPP = SOCIAL_NETWORKS.find(n => n.id === "whatsapp");

/** Formatos: a bolinha só com o ícone e a pílula maior com o ícone e um texto. */
export const WHATSAPP_SHAPES = [
  { label: "Bolinha (só o ícone)", value: "round" },
  { label: "Com texto", value: "pill" },
] as const;

/**
 * Número para o `wa.me`: só os dígitos. Com 10 ou 11 dígitos (DDD + número, sem o código do país) entra o 55 do
 * Brasil; começando com `+`, o número já vem com o código do país e fica como está. Vazio sem número.
 */
export function whatsappNumber(raw: string): string {
  const digits = raw.replace(/\D/g, "");
  if (!digits) return "";
  if (
    !raw.trim().startsWith("+") &&
    (digits.length === 10 || digits.length === 11)
  )
    return `55${digits}`;
  return digits;
}

/** Para onde o botão leva: a conversa no WhatsApp (com a mensagem pronta) ou, sem número, o link colado. */
export function whatsappFloatLink(p: {
  message: string;
  phone: string;
  url: string;
}): string {
  const number = whatsappNumber(p.phone);
  if (number) {
    const text = p.message.trim();
    return `https://wa.me/${number}${text ? `?text=${encodeURIComponent(text)}` : ""}`;
  }
  return p.url.trim() || "#";
}

/**
 * Botão flutuante do WhatsApp (painel Elementos → Botões flutuantes), padrão de todos os templates: fixo num canto da
 * tela, em dois formatos — a bolinha só com o ícone e a pílula com o ícone e um texto ("Entrar em contato"). Leva à
 * conversa (`wa.me`, com a mensagem pronta) ou a um link colado (grupo, catálogo). O editor põe no fim do rodapé do
 * site (`floating`), para aparecer em todas as páginas. CSS em `renderer/kit.ts` (`.sb-wa`), sem depender do tema.
 */
export const kitWhatsapp = defineBlock(
  z.object({
    /** Cor do botão; vazio = o verde do WhatsApp. */
    color: hex,
    /** Distância da borda da tela (px). */
    gap: z.coerce.number().min(0).max(80).default(20).catch(20),
    label: str("Entrar em contato"),
    message: str("Olá! Vim pelo site e gostaria de mais informações."),
    phone: str(),
    pulse: z.enum(["yes", "no"]).default("no").catch("no"),
    shape: z.enum(["round", "pill"]).default("round").catch("round"),
    side: z.enum(["right", "left"]).default("right").catch("right"),
    /** Altura do botão (px): a bolinha é um círculo deste tamanho; a pílula, esta altura. */
    size: z.coerce.number().min(40).max(96).default(60).catch(60),
    /** Cor do ícone e do texto; vazio = branco. */
    textColor: hex,
    url: str(),
  }),
  {
    fields: [
      {
        help: "Fica preso no canto da tela, em todas as páginas do site (o botão entra no rodapé do site).",
        key: "shape",
        kind: "select",
        label: "Formato",
        options: [...WHATSAPP_SHAPES],
        pin: true,
      },
      {
        key: "label",
        kind: "text",
        label: "Texto do botão",
        showWhen: { equals: "pill", key: "shape" },
      },
      {
        help: "Com DDD, só números (ex.: 11 99999-9999). O 55 do Brasil entra sozinho; de outro país, comece com + e o código dele.",
        key: "phone",
        kind: "text",
        label: "Número do WhatsApp",
      },
      {
        key: "message",
        kind: "textarea",
        label: "Mensagem que já vem escrita",
      },
      {
        help: "Usado quando o número está vazio: link de grupo, catálogo ou de outra página.",
        key: "url",
        kind: "url",
        label: "Ou um link",
      },
      {
        key: "side",
        kind: "select",
        label: "Lado da tela",
        options: [
          { label: "Direita", value: "right" },
          { label: "Esquerda", value: "left" },
        ],
      },
      { key: "size", kind: "number", label: "Tamanho (px, 40 a 96)" },
      { key: "gap", kind: "number", label: "Distância da borda (px)" },
      {
        key: "color",
        kind: "color",
        label: "Cor do botão (vazio = verde do WhatsApp)",
      },
      {
        key: "textColor",
        kind: "color",
        label: "Cor do ícone e do texto (vazio = branco)",
      },
      { key: "pulse", kind: "switch", label: "Pulsar para chamar atenção" },
    ],
    floating: true,
    group: "kitFloat",
    label: "WhatsApp flutuante",
    render: (p, ctx) => {
      const link = whatsappFloatLink(p);
      const text = p.shape === "pill" ? p.label.trim() : "";
      return (
        <a
          aria-label={text ? undefined : "Conversar no WhatsApp"}
          className={[
            "sb-wa",
            `sb-wa-${p.shape}`,
            p.side === "left" ? "sb-wa-left" : "",
            p.pulse === "yes" ? "sb-wa-pulse" : "",
          ]
            .filter(Boolean)
            .join(" ")}
          href={href(ctx, link)}
          style={
            {
              "--wa-gap": `${p.gap}px`,
              "--wa-size": `${p.size}px`,
              ...(p.color ? { "--wa-bg": p.color } : {}),
              ...(p.textColor ? { "--wa-fg": p.textColor } : {}),
            } as CSSProperties
          }
          {...newTab(link)}
        >
          {WHATSAPP ? <NetworkGlyph net={WHATSAPP} size={24} /> : null}
          {text ? <span>{text}</span> : null}
        </a>
      );
    },
    type: "kitWhatsapp",
  }
);
