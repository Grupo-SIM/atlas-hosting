import { createElement, type ReactNode } from "react";
import { z } from "zod";
import { safeLink } from "../model/links.js";
import {
  animationNames,
  safeCss,
  safeDeclarations,
} from "../model/safe-css.js";
import {
  parseSafeHtml,
  prefixClasses,
  type SafeNode,
  SVG_ATTRS,
  serializeHtml,
  tagName,
} from "../model/safe-html.js";
import { previewCss } from "../renderer/preview-css.js";
import { defineBlock } from "./define.js";
import { href, newTab } from "./helpers.js";
import type { RenderContext } from "./types.js";

export const AI_SECTION = "aiSection";

/**
 * Seção livre: a Atlas IA escreve o HTML e o CSS. O HTML guardado tem marcas no lugar do que a pessoa edita
 * (`{{t:0}}` texto, `{{l:0}}` link, `{{i:0}}` imagem), e os valores ficam em listas, que o painel da direita e a
 * edição direto no canvas já sabem mudar.
 */
export interface AiSectionProps {
  css: string;
  html: string;
  images: { alt: string; url: string }[];
  links: { url: string }[];
  name: string;
  texts: { value: string }[];
}

const TEXT_MARK = /^(\s*)\{\{t:(\d+)\}\}(\s*)$/;
const markIndex = (value: string | undefined, kind: "i" | "l") => {
  const m = /^\{\{([il]):(\d+)\}\}$/.exec(value ?? "");
  return m?.[1] === kind ? Number(m[2]) : -1;
};

/** HTML da IA → props do bloco (textos, links e imagens viram campos). */
export function aiSectionContent(
  html: string
): Pick<AiSectionProps, "html" | "images" | "links" | "texts"> {
  const texts: AiSectionProps["texts"] = [];
  const links: AiSectionProps["links"] = [];
  const images: AiSectionProps["images"] = [];
  const walk = (nodes: SafeNode[], keep = false): SafeNode[] =>
    nodes.flatMap((n): SafeNode[] => {
      if (typeof n === "string") {
        const value = keep ? n : n.replace(/\s+/g, " ");
        if (!value.trim()) return value ? [keep ? value : " "] : [];
        texts.push({ value: value.trim() });
        const lead = /^\s/.test(value) ? " " : "";
        const tail = /\s$/.test(value) ? " " : "";
        return [`${lead}{{t:${texts.length - 1}}}${tail}`];
      }
      const attrs = { ...n.attrs };
      if (n.tag === "a") {
        links.push({ url: safeLink(attrs.href) || "#" });
        attrs.href = `{{l:${links.length - 1}}}`;
      }
      if (n.tag === "img") {
        images.push({ alt: attrs.alt ?? "", url: attrs.src ?? "" });
        attrs.src = `{{i:${images.length - 1}}}`;
        delete attrs.alt;
      }
      return [
        { ...n, attrs, children: walk(n.children, keep || n.tag === "pre") },
      ];
    });
  return {
    html: serializeHtml(walk(parseSafeHtml(html))),
    images,
    links,
    texts,
  };
}

/** O caminho de volta: o HTML com os textos, links e imagens de agora, para a IA ler e mudar. */
export function aiSectionHtml(props: AiSectionProps): string {
  const walk = (nodes: SafeNode[]): SafeNode[] =>
    nodes.map(n => {
      if (typeof n === "string") {
        const m = TEXT_MARK.exec(n);
        return m
          ? `${m[1]}${props.texts[Number(m[2])]?.value ?? ""}${m[3]}`
          : n;
      }
      const attrs = { ...n.attrs };
      const link = markIndex(attrs.href, "l");
      if (link >= 0) attrs.href = props.links[link]?.url ?? "#";
      const image = markIndex(attrs.src, "i");
      if (image >= 0) {
        attrs.src = props.images[image]?.url ?? "";
        attrs.alt = props.images[image]?.alt ?? "";
      }
      return { ...n, attrs, children: walk(n.children) };
    });
  return serializeHtml(walk(parseSafeHtml(props.html)));
}

const REACT_ATTRS: Record<string, string> = {
  ...SVG_ATTRS,
  colspan: "colSpan",
  datetime: "dateTime",
  rowspan: "rowSpan",
};
/** Nome do atributo no React. */
export const reactAttr = (name: string) =>
  name.startsWith("aria-") ? name : (REACT_ATTRS[name] ?? camel(name));
export const camel = (name: string) =>
  name.replace(/-([a-z])/g, (_, c: string) => c.toUpperCase());

/** `style="…"` → objeto do React, com as mesmas travas do CSS. */
const styleOf = (text: string) =>
  Object.fromEntries(
    safeDeclarations(text).map(([k, v]) => [
      k.startsWith("--") ? k : camel(k),
      v,
    ])
  );

function draw(
  nodes: SafeNode[],
  p: AiSectionProps,
  ctx: RenderContext
): ReactNode[] {
  return nodes.map((n, i) => {
    if (typeof n === "string") {
      const m = TEXT_MARK.exec(n);
      return m ? `${m[1]}${p.texts[Number(m[2])]?.value ?? ""}${m[3]}` : n;
    }
    const props: Record<string, unknown> = { key: i };
    for (const [name, value] of Object.entries(n.attrs)) {
      if (name === "class") props.className = prefixClasses(value);
      else if (name === "style") props.style = styleOf(value);
      else if (name === "open") props.open = true;
      else if (name === "href" || name === "src") continue;
      else props[reactAttr(name)] = value;
    }
    if (n.tag === "a") {
      const index = markIndex(n.attrs.href, "l");
      const url = safeLink(p.links[index]?.url) || "#";
      Object.assign(props, { href: href(ctx, url) }, newTab(url));
    }
    if (n.tag === "img") {
      const image = p.images[markIndex(n.attrs.src, "i")];
      // Sem endereço seguro, a imagem não aparece (em vez do ícone quebrado).
      if (!(image && /^(https:\/\/|\/(?!\/))/i.test(image.url))) return null;
      Object.assign(props, {
        alt: image.alt,
        loading: "lazy",
        src: image.url,
      });
      return createElement("img", props);
    }
    if (n.tag === "br" || n.tag === "hr") return createElement(n.tag, props);
    return createElement(tagName(n.tag), props, ...draw(n.children, p, ctx));
  });
}

const key = (text: string) => {
  let h = 0;
  for (let i = 0; i < text.length; i++) h = (h * 31 + text.charCodeAt(i)) | 0;
  return (h >>> 0).toString(36);
};

/**
 * Ponto de partida das seções livres: sem as margens e os marcadores do navegador e sem os tamanhos de título do editor
 * (`.sb h1`…), com as fontes e cores do tema.
 */
export const aiResetCss = (scope: string) =>
  [
    `${scope}{position:relative;isolation:isolate;font-family:var(--sb-font-body);font-size:16px;color:var(--sb-fg);line-height:1.6}`,
    `${scope} :where(h1,h2,h3,h4,h5,h6,p,ul,ol,dl,dd,figure,blockquote,pre){margin:0}`,
    `${scope} :where(h1,h2,h3,h4,h5,h6){display:block;overflow:visible;font-family:var(--sb-font-heading);font-weight:700;line-height:1.15}`,
    `${scope} :where(h1){font-size:2.5rem}`,
    `${scope} :where(h2){font-size:2rem}`,
    `${scope} :where(h3){font-size:1.25rem}`,
    `${scope} :where(h4,h5,h6){font-size:1rem}`,
    `${scope} :where(ul,ol){padding:0;list-style:none}`,
    `${scope} :where(a){color:inherit;text-decoration:none}`,
    `${scope} :where(img){display:block;max-width:100%}`,
    `${scope} :where(svg){max-width:100%}`,
    `${scope} :where(summary){cursor:pointer}`,
    `@media (prefers-reduced-motion:reduce){${scope} *{animation:none!important;transition:none!important}}`,
  ].join("\n");

/** CSS comum da página (`theme.aiCss`): vale só para as seções livres deste site. */
export function aiPageCss(theme: Record<string, string>): string {
  if (theme.aiCss === undefined) return "";
  return (
    aiResetCss(".sb .ais") +
    // O editor guarda um espaço no topo para o cabeçalho pronto dele; aqui o cabeçalho é uma seção comum.
    ".sb main:has(>.sb-block:first-child .ais){padding-top:0!important}" +
    safeCss(theme.aiCss, `.sb .ais-${key(theme.aiCss)}`)
  );
}

export const aiSection = defineBlock(
  z.object({
    css: z.string().default(""),
    html: z.string().default(""),
    images: z
      .array(
        z.object({ alt: z.string().default(""), url: z.string().default("") })
      )
      .default([]),
    links: z.array(z.object({ url: z.string().default("#") })).default([]),
    name: z.string().default("Seção"),
    texts: z.array(z.object({ value: z.string().default("") })).default([]),
  }),
  {
    fields: [
      { key: "name", kind: "text", label: "Nome da seção" },
      {
        itemFields: [{ key: "value", kind: "textarea", label: "Texto" }],
        key: "texts",
        kind: "list",
        label: "Textos",
      },
      {
        itemFields: [{ key: "url", kind: "url", label: "Link" }],
        key: "links",
        kind: "list",
        label: "Links",
      },
      {
        itemFields: [
          { key: "url", kind: "image", label: "Imagem" },
          { key: "alt", kind: "text", label: "Descrição da imagem" },
        ],
        key: "images",
        kind: "list",
        label: "Imagens",
      },
    ],
    group: "content",
    label: "Seção da Atlas IA",
    render: (p, ctx) => {
      const shared = ctx.site.theme.aiCss ?? "";
      const own = `ais-${key(p.css + p.html)}`;
      const css = p.css
        ? safeCss(p.css, `.sb .${own}`, animationNames(shared))
        : "";
      return (
        <div className={`ais ais-${key(shared)} ${own}`}>
          {css ? (
            <style>{ctx.frameQueries ? previewCss(css) : css}</style>
          ) : null}
          {draw(parseSafeHtml(p.html), p, ctx)}
        </div>
      );
    },
    type: AI_SECTION,
  }
);
