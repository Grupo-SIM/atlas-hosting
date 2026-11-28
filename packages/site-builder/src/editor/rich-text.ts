import {
  DEFAULT_MEDIA_LAYOUT,
  INLINE_RE,
  MEDIA_LINE,
  type MediaLayout,
  mediaLayoutText,
  parseMediaLayout,
} from "../blocks/helpers.js";
import { parseMediaSource } from "../blocks/youtube.js";

/**
 * Conversão entre o editor de texto formatado (HTML do `contentEditable`) e o mini-markdown que os blocos de texto
 * guardam e o site desenha (`Paragraphs`/`Inline`):
 *
 * - linha em branco separa parágrafos; `## ` abre um título e `### ` um subtítulo; linhas `• ` formam uma lista;
 * - `**negrito**`, `*itálico*`, `__sublinhado__` e `[texto](link)`, combináveis (`**__assim__**`);
 * - quebra de linha simples (Shift+Enter) fica como `\n` dentro do parágrafo.
 *
 * O site continua recebendo texto puro: o HTML do editor nunca é salvo.
 */

const escapeHtml = (text: string) =>
  text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");

/** Marcas de um trecho (`**`, `__`…) virando as tags do editor. */
function inlineToHtml(text: string): string {
  const re = new RegExp(INLINE_RE.source, "g");
  let out = "";
  let last = 0;
  for (let m = re.exec(text); m; m = re.exec(text)) {
    out += escapeHtml(text.slice(last, m.index));
    if (m[1] !== undefined) out += `<b><i>${inlineToHtml(m[1])}</i></b>`;
    else if (m[2] !== undefined) out += `<b>${inlineToHtml(m[2])}</b>`;
    else if (m[3] !== undefined) out += `<u>${inlineToHtml(m[3])}</u>`;
    else if (m[4] !== undefined) out += `<i>${inlineToHtml(m[4])}</i>`;
    else
      out += `<a href="${escapeHtml(m[6] ?? "")}">${inlineToHtml(m[5] ?? "")}</a>`;
    last = m.index + m[0].length;
  }
  return out + escapeHtml(text.slice(last));
}

const lineHtml = (text: string) =>
  text.split("\n").map(inlineToHtml).join("<br>");

/**
 * Mídia no meio do texto, como aparece no editor: um bloco que não se edita por dentro (apaga inteiro), com a prévia
 * da imagem ou do vídeo e a legenda. O endereço e a legenda ficam em `data-media` / `data-caption`.
 */
export function mediaHtml(
  src: string,
  caption: string,
  layout: MediaLayout = DEFAULT_MEDIA_LAYOUT
): string {
  const media = parseMediaSource(src);
  const inner =
    media?.kind === "file"
      ? `<video src="${escapeHtml(media.src)}" muted preload="metadata"></video>`
      : media?.kind === "embed"
        ? `<div class="sbe-rte-embed">▶ ${escapeHtml(media.title || "Vídeo")}</div>`
        : `<img src="${escapeHtml(src)}" alt="">`;
  // Largura e alinhamento escolhidos (painel "Mídia selecionada"): o editor já mostra como fica no site.
  const style = `${layout.width < 100 ? `width:${layout.width}%;` : ""}${
    layout.align === "left"
      ? "margin-right:auto;"
      : layout.align === "right"
        ? "margin-left:auto;"
        : "margin-inline:auto;"
  }`;
  return `<figure class="sbe-rte-media" contenteditable="false" data-align="${layout.align}" data-caption="${escapeHtml(caption)}" data-media="${escapeHtml(src)}" data-width="${layout.width}" style="${style}">${inner}${caption ? `<figcaption>${escapeHtml(caption)}</figcaption>` : ""}</figure>`;
}

/** Linha `![legenda](endereço)` do texto guardado. */
export const mediaLine = (
  src: string,
  caption: string,
  layout: MediaLayout = DEFAULT_MEDIA_LAYOUT
) =>
  `![${caption.replace(/[\]\n]/g, " ").trim()}](${src.trim().replace(/\s/g, "%20")})${mediaLayoutText(layout)}`;

/** Texto guardado → HTML para abrir no editor. */
export function markdownToHtml(md: string): string {
  return md
    .split(/\n{2,}/)
    .map(p => p.trim())
    .filter(Boolean)
    .map(part => {
      const media = MEDIA_LINE.exec(part);
      if (media)
        return mediaHtml(
          media[2] ?? "",
          media[1] ?? "",
          parseMediaLayout(media[3])
        );
      if (part.startsWith("### "))
        return `<h4>${lineHtml(part.slice(4).trim())}</h4>`;
      if (part.startsWith("## "))
        return `<h3>${lineHtml(part.slice(3).trim())}</h3>`;
      const lines = part.split("\n");
      if (lines[0]?.startsWith("• ")) {
        // Linha sem marcador continua o item anterior (como o `groupBullets` do site).
        const items: string[] = [];
        for (const line of lines) {
          if (line.startsWith("• ")) items.push(line.slice(2));
          else if (items.length)
            items[items.length - 1] += ` ${line.trim()}`;
        }
        return `<ul>${items.map(i => `<li>${inlineToHtml(i)}</li>`).join("")}</ul>`;
      }
      return `<p>${lineHtml(part)}</p>`;
    })
    .join("");
}

/** Põe a marca em volta do texto, deixando os espaços das pontas de fora (`** a **` não vira negrito) e linha por linha. */
function wrap(text: string, mark: string): string {
  return text
    .split("\n")
    .map(line => {
      const core = line.trim();
      if (!core) return line;
      const lead = line.slice(0, line.indexOf(core));
      const trail = line.slice(lead.length + core.length);
      return `${lead}${mark}${core}${mark}${trail}`;
    })
    .join("\n");
}

/** O mínimo que um elemento do editor precisa ter (DOM do navegador ou de teste). */
interface NodeLike {
  childNodes: ArrayLike<NodeLike>;
  getAttribute?: (name: string) => string | null;
  nodeType: number;
  style?: {
    fontStyle?: string;
    fontWeight?: string;
    textDecoration?: string;
    textDecorationLine?: string;
  };
  tagName?: string;
  textContent: string | null;
}

const kids = (node: NodeLike) => Array.from(node.childNodes);

function inlineMd(node: NodeLike): string {
  if (node.nodeType === 3) return (node.textContent ?? "").replace(/\u00a0/g, " ");
  if (node.nodeType !== 1) return "";
  const tag = node.tagName?.toUpperCase() ?? "";
  if (SKIP.has(tag)) return "";
  if (tag === "BR") return "\n";
  let inner = kids(node).map(inlineMd).join("");
  if (!inner.trim()) return inner;
  if (tag === "A") {
    const url = node.getAttribute?.("href")?.trim() ?? "";
    // Link de script ou âncora vazia não vira link (o texto fica).
    return url && !/^(javascript|data|vbscript):/i.test(url)
      ? `[${inner.trim().replace(/\n+/g, " ")}](${url.replace(/\s/g, "%20")})`
      : inner;
  }
  // O Google Docs embrulha tudo num `<b style="font-weight:normal">`: só é negrito se o peso for de negrito.
  const ownWeight = node.style?.fontWeight ?? "";
  if (
    (tag === "B" || tag === "STRONG") &&
    !(ownWeight === "normal" || (ownWeight && Number(ownWeight) < 600))
  )
    return wrap(inner, "**");
  if (tag === "B" || tag === "STRONG") return inner;
  if (tag === "I" || tag === "EM") return wrap(inner, "*");
  if (tag === "U") return wrap(inner, "__");
  // O navegador às vezes marca com estilo em vez de tag (ex.: `<span style="font-weight:bold">`).
  const st = node.style;
  if (st) {
    const weight = st.fontWeight ?? "";
    if (weight === "bold" || Number(weight) >= 600) inner = wrap(inner, "**");
    if (st.fontStyle === "italic") inner = wrap(inner, "*");
    if (
      `${st.textDecoration ?? ""} ${st.textDecorationLine ?? ""}`.includes(
        "underline"
      )
    )
      inner = wrap(inner, "__");
  }
  return inner;
}

/** Elementos cujo conteúdo não é texto (aparecem no HTML colado de outros sites e do Word). */
const SKIP = new Set([
  "HEAD",
  "META",
  "NOSCRIPT",
  "SCRIPT",
  "STYLE",
  "TEMPLATE",
  "TITLE",
]);

const BLOCKS = new Set([
  "ARTICLE",
  "ASIDE",
  "FIGCAPTION",
  "FIGURE",
  "FOOTER",
  "HEADER",
  "MAIN",
  "NAV",
  "SECTION",
  "TABLE",
  "TBODY",
  "TD",
  "TH",
  "THEAD",
  "TR",
  "LI",
  "P",
  "DIV",
  "H1",
  "H2",
  "H3",
  "H4",
  "H5",
  "H6",
  "UL",
  "OL",
  "BLOCKQUOTE",
  "PRE",
]);

/** Texto de uma linha de bloco: sem linhas em branco no meio (elas separariam parágrafos). */
const clean = (text: string) =>
  text
    .replace(/[ \t]+\n/g, "\n")
    .replace(/\n{2,}/g, "\n")
    .trim();

const tagOf = (node: NodeLike) =>
  node.nodeType === 1 ? (node.tagName?.toUpperCase() ?? "") : "";

/** Tem um bloco (parágrafo, título, lista…) em algum lugar dentro? */
function hasBlock(node: NodeLike): boolean {
  return kids(node).some(k => {
    const tag = tagOf(k);
    return BLOCKS.has(tag) || (tag !== "" && !SKIP.has(tag) && hasBlock(k));
  });
}

function blocksMd(root: NodeLike): string[] {
  const out: string[] = [];
  let loose = "";
  const flush = () => {
    if (loose.trim()) out.push(clean(loose));
    loose = "";
  };
  for (const node of kids(root)) {
    const tag = node.nodeType === 1 ? (node.tagName?.toUpperCase() ?? "") : "";
    if (SKIP.has(tag)) continue;
    // Mídia inserida pelo editor: vira a linha `![legenda](endereço)`.
    const mediaSrc = node.getAttribute?.("data-media");
    if (tag === "FIGURE" && mediaSrc) {
      flush();
      out.push(
        mediaLine(
          mediaSrc,
          node.getAttribute?.("data-caption") ?? "",
          parseMediaLayout(
            `w=${node.getAttribute?.("data-width") ?? ""} a=${node.getAttribute?.("data-align") ?? ""}`
          )
        )
      );
      continue;
    }
    // Elemento de texto com parágrafos dentro (o `<b>` que embrulha tudo no Google Docs): conta como contêiner.
    if (tag && !BLOCKS.has(tag) && hasBlock(node)) {
      flush();
      out.push(...blocksMd(node));
      continue;
    }
    if (!BLOCKS.has(tag)) {
      loose += inlineMd(node);
      continue;
    }
    flush();
    if (tag === "H1" || tag === "H2" || tag === "H3") {
      const t = clean(inlineMd(node)).replace(/\n/g, " ");
      if (t) out.push(`## ${t}`);
    } else if (tag === "H4" || tag === "H5" || tag === "H6") {
      const t = clean(inlineMd(node)).replace(/\n/g, " ");
      if (t) out.push(`### ${t}`);
    } else if (tag === "UL" || tag === "OL") {
      // Item de lista só leva texto. Vídeo, imagem ou parágrafo dentro de um item (o navegador põe ali quando a
      // lista está ligada) sai da lista, no mesmo lugar — antes, ia junto como texto e a mídia sumia.
      let items: string[] = [];
      const flushItems = () => {
        if (items.length) out.push(items.map(i => `• ${i}`).join("\n"));
        items = [];
      };
      for (const li of kids(node)) {
        if (li.nodeType !== 1) continue;
        const parts = kids(li);
        const first = parts.findIndex(k => {
          const t = tagOf(k);
          return BLOCKS.has(t) || (t !== "" && !SKIP.has(t) && hasBlock(k));
        });
        const inline = first < 0 ? parts : parts.slice(0, first);
        const text = clean(inline.map(inlineMd).join("")).replace(/\n/g, " ");
        if (text) items.push(text);
        if (first >= 0) {
          flushItems();
          out.push(
            ...blocksMd({
              childNodes: parts.slice(first),
              nodeType: 1,
              tagName: "DIV",
              textContent: null,
            })
          );
        }
      }
      flushItems();
    } else if (kids(node).some(k => BLOCKS.has(k.tagName?.toUpperCase() ?? ""))) {
      // `<div>` com blocos dentro (colagem, Enter em alguns navegadores): cada bloco é um parágrafo.
      out.push(...blocksMd(node));
    } else {
      const t = clean(inlineMd(node));
      if (t) out.push(t);
    }
  }
  flush();
  return out;
}

/**
 * HTML colado (de outro site, Google Docs, Word…) → texto guardado: fica o que o site sabe mostrar (parágrafos,
 * títulos, listas, negrito, itálico, sublinhado e links); cores, fontes e tamanhos de lá ficam de fora.
 */
export function pastedHtmlToMarkdown(html: string): string {
  if (typeof DOMParser === "undefined") return "";
  const doc = new DOMParser().parseFromString(html, "text/html");
  return htmlToMarkdown(doc.body as unknown as NodeLike);
}

/** HTML do editor → texto guardado. */
export function htmlToMarkdown(root: NodeLike): string {
  return blocksMd(root).join("\n\n");
}

/** Endereço digitado no botão de link: sem protocolo, ganha `https://` (caminhos `/…`, `#…` e `mailto:` ficam). */
export function normalizeLink(input: string): string {
  const url = input.trim();
  if (!url) return "";
  if (/^(https?:|mailto:|tel:|\/|#)/i.test(url)) return url;
  return `https://${url}`;
}
