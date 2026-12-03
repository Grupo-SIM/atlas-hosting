"use client";

import { Fragment, type ReactNode, useEffect, useRef, useState } from "react";
import { LinkInput } from "./LinkInput.js";
import {
  htmlToMarkdown,
  markdownToHtml,
  mediaHtml,
  normalizeLink,
  pastedHtmlToMarkdown,
} from "./rich-text.js";

type Block = "h3" | "h4" | "p";

type TextAlign = "center" | "justify" | "left" | "right";

/** Botões de alinhamento: ícones de linhas como num editor de documentos. */
const ALIGNS: { label: string; lines: [number, number][]; value: TextAlign }[] =
  [
    {
      label: "Alinhar à esquerda",
      lines: [
        [2, 14],
        [2, 10],
        [2, 14],
        [2, 8],
      ],
      value: "left",
    },
    {
      label: "Centralizar",
      lines: [
        [2, 14],
        [4, 12],
        [2, 14],
        [5, 11],
      ],
      value: "center",
    },
    {
      label: "Alinhar à direita",
      lines: [
        [2, 14],
        [6, 14],
        [2, 14],
        [8, 14],
      ],
      value: "right",
    },
    {
      label: "Justificar",
      lines: [
        [2, 14],
        [2, 14],
        [2, 14],
        [2, 9],
      ],
      value: "justify",
    },
  ];

const AlignIcon = ({ lines }: { lines: [number, number][] }) => (
  <svg aria-hidden="true" height="16" viewBox="0 0 16 16" width="16">
    {lines.map(([x1, x2], i) => (
      <line
        // biome-ignore lint/suspicious/noArrayIndexKey: linhas fixas do ícone
        key={i}
        stroke="currentColor"
        strokeLinecap="round"
        strokeWidth="1.6"
        x1={x1}
        x2={x2}
        y1={3 + i * 3.4}
        y2={3 + i * 3.4}
      />
    ))}
  </svg>
);

interface Active {
  block: Block | null;
  bold: boolean;
  italic: boolean;
  list: boolean;
  underline: boolean;
}

const NONE: Active = {
  block: null,
  bold: false,
  italic: false,
  list: false,
  underline: false,
};

/**
 * Campo de texto formatado (como num editor de documentos): título, subtítulo e texto (tamanhos diferentes),
 * negrito, itálico, sublinhado, link e lista. Guarda o mini-markdown que o site desenha (`rich-text.ts`), então
 * o que aparece aqui é o que vai para o site. Colar mantém links e a formatação que o site mostra. "Imagem" e
 * "Vídeo" põem uma mídia no meio do texto, onde está o cursor (arquivo enviado ou link do YouTube, Instagram…).
 */
export function RichTextField({
  align,
  label,
  onAlign,
  onChange,
  onUpload,
  placeholder,
  value,
}: {
  /** Alinhamento do texto inteiro (com `onAlign`, a barra mostra os botões); sem isso, não aparece. */
  align?: TextAlign;
  label: string;
  onAlign?: (align: TextAlign) => void;
  onChange: (markdown: string) => void;
  /** Envia um arquivo e devolve o endereço (imagem ou vídeo no meio do texto). Sem isso, só por link. */
  onUpload?: (file: File) => Promise<string>;
  placeholder?: string;
  value: string;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [active, setActive] = useState<Active>(NONE);
  const [empty, setEmpty] = useState(!value.trim());
  // Link: a seleção é guardada antes do foco ir para o campo do endereço.
  const [linking, setLinking] = useState<{ range: Range; url: string } | null>(
    null
  );
  // Imagem ou vídeo no meio do texto: a posição do cursor fica guardada enquanto a pessoa escolhe o arquivo.
  const [inserting, setInserting] = useState<{
    busy: boolean;
    caption: string;
    error: string;
    kind: "image" | "video";
    range: Range | null;
    url: string;
  } | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  /** Imagem ou vídeo do texto selecionado (clique nele): alinhamento, tamanho e legenda. */
  const [picked, setPicked] = useState<{
    align: "center" | "left" | "right";
    caption: string;
    el: HTMLElement;
    width: number;
  } | null>(null);

  // Abre com o texto guardado uma vez só; depois o editor é a fonte (reescrever o HTML a cada tecla tira o cursor).
  // biome-ignore lint/correctness/useExhaustiveDependencies: só na montagem
  useEffect(() => {
    if (ref.current) ref.current.innerHTML = markdownToHtml(value);
  }, []);

  const inEditor = () => {
    const sel = document.getSelection();
    return Boolean(
      sel?.rangeCount &&
        ref.current?.contains(sel.getRangeAt(0).commonAncestorContainer)
    );
  };

  const refresh = () => {
    if (!inEditor()) return;
    const block = String(document.queryCommandValue("formatBlock") || "")
      .toLowerCase()
      .replace(/[<>]/g, "");
    setActive({
      block: block === "h3" || block === "h4" ? block : block ? "p" : null,
      bold: document.queryCommandState("bold"),
      italic: document.queryCommandState("italic"),
      list: document.queryCommandState("insertUnorderedList"),
      underline: document.queryCommandState("underline"),
    });
  };

  useEffect(() => {
    document.addEventListener("selectionchange", refresh);
    return () => document.removeEventListener("selectionchange", refresh);
  });

  const emit = () => {
    const el = ref.current;
    if (!el) return;
    const md = htmlToMarkdown(el);
    setEmpty(!md.trim());
    onChange(md);
    refresh();
  };

  const run = (command: string, arg?: string) => {
    ref.current?.focus();
    document.execCommand("styleWithCSS", false, "false");
    document.execCommand(command, false, arg);
    emit();
  };

  const setBlock = (tag: Block) => {
    // Lista não vira título: sai da lista antes.
    if (tag !== "p" && document.queryCommandState("insertUnorderedList"))
      run("insertUnorderedList");
    run("formatBlock", tag === "p" ? "<p>" : `<${tag}>`);
  };

  const startLink = () => {
    // Clicar de novo em "Link" fecha o painel.
    if (linking) {
      setLinking(null);
      return;
    }
    setInserting(null);
    const sel = document.getSelection();
    if (!(sel?.rangeCount && inEditor())) {
      ref.current?.focus();
      return;
    }
    const range = sel.getRangeAt(0).cloneRange();
    const anchor = (
      range.commonAncestorContainer instanceof Element
        ? range.commonAncestorContainer
        : range.commonAncestorContainer.parentElement
    )?.closest("a");
    setLinking({ range, url: anchor?.getAttribute("href") ?? "" });
  };

  const applyLink = (remove = false) => {
    if (!linking) return;
    const { range } = linking;
    const url = normalizeLink(linking.url);
    setLinking(null);
    ref.current?.focus();
    const sel = document.getSelection();
    sel?.removeAllRanges();
    sel?.addRange(range);
    if (remove || !url) {
      run("unlink");
      return;
    }
    if (range.collapsed) {
      // Sem texto selecionado: o próprio endereço vira o texto do link.
      const a = document.createElement("a");
      a.href = url;
      a.textContent = url;
      run("insertHTML", a.outerHTML);
      return;
    }
    run("createLink", url);
  };

  /** Abre o painel de imagem/vídeo guardando onde o cursor estava (sem cursor no texto: entra no fim). */
  const startMedia = (kind: "image" | "video") => {
    // Clicar de novo no mesmo botão fecha o painel.
    if (inserting?.kind === kind) {
      setInserting(null);
      return;
    }
    const sel = document.getSelection();
    const range =
      sel?.rangeCount && inEditor() ? sel.getRangeAt(0).cloneRange() : null;
    setLinking(null);
    setInserting({ busy: false, caption: "", error: "", kind, range, url: "" });
  };

  const upload = async (file: File) => {
    if (!(onUpload && inserting)) return;
    setInserting(i => (i ? { ...i, busy: true, error: "" } : i));
    try {
      const url = await onUpload(file);
      setInserting(i => (i ? { ...i, busy: false, url } : i));
    } catch (error) {
      setInserting(i =>
        i
          ? {
              ...i,
              busy: false,
              error:
                error instanceof Error
                  ? error.message
                  : "Não deu para enviar o arquivo.",
            }
          : i
      );
    }
  };

  /** Põe a mídia onde o cursor estava, como um bloco próprio, e deixa uma linha vazia depois para continuar escrevendo. */
  const insertMedia = () => {
    if (!inserting) return;
    const url = inserting.url.trim();
    if (!url) {
      setInserting({
        ...inserting,
        error:
          inserting.kind === "video"
            ? "Envie o vídeo ou cole o link dele."
            : "Envie a imagem ou cole o endereço dela.",
      });
      return;
    }
    const el = ref.current;
    if (!el) return;
    el.focus();
    const sel = document.getSelection();
    sel?.removeAllRanges();
    if (inserting.range) sel?.addRange(inserting.range);
    else {
      const end = document.createRange();
      end.selectNodeContents(el);
      end.collapse(false);
      sel?.addRange(end);
    }
    // Imagem e vídeo não entram dentro de um item de lista: sai da lista antes.
    if (document.queryCommandState("insertUnorderedList"))
      document.execCommand("insertUnorderedList");
    document.execCommand(
      "insertHTML",
      false,
      `${mediaHtml(normalizeLink(url), inserting.caption.trim())}<p><br></p>`
    );
    setInserting(null);
    emit();
  };

  /** Clique numa mídia do texto: seleciona (abre o painel); clicar de novo nela ou no texto fecha. */
  const pickMedia = (target: HTMLElement) => {
    const fig = target.closest<HTMLElement>("figure[data-media]");
    for (const el of Array.from(
      ref.current?.querySelectorAll(".sbe-rte-media.is-selected") ?? []
    ))
      el.classList.remove("is-selected");
    if (!fig || fig === picked?.el) {
      setPicked(null);
      return;
    }
    fig.classList.add("is-selected");
    setLinking(null);
    setInserting(null);
    setPicked({
      align:
        (fig.dataset.align as "center" | "left" | "right" | undefined) ??
        "center",
      caption: fig.dataset.caption ?? "",
      el: fig,
      width: Math.min(100, Math.max(20, Number(fig.dataset.width) || 100)),
    });
  };

  /** Muda a mídia selecionada no próprio editor (o texto guardado sai dela) e na prévia. */
  const updatePicked = (
    patch: Partial<{
      align: "center" | "left" | "right";
      caption: string;
      width: number;
    }>
  ) => {
    if (!picked) return;
    const next = { ...picked, ...patch };
    const { el } = next;
    el.dataset.align = next.align;
    el.dataset.width = String(next.width);
    el.dataset.caption = next.caption;
    el.style.width = next.width < 100 ? `${next.width}%` : "";
    el.style.marginLeft = next.align === "left" ? "" : "auto";
    el.style.marginRight = next.align === "right" ? "" : "auto";
    let cap = el.querySelector("figcaption");
    if (next.caption.trim()) {
      if (!cap) {
        cap = document.createElement("figcaption");
        el.appendChild(cap);
      }
      cap.textContent = next.caption;
    } else cap?.remove();
    setPicked(next);
    emit();
  };

  const removePicked = () => {
    picked?.el.remove();
    setPicked(null);
    emit();
  };

  const tool = (
    on: boolean,
    title: string,
    onClick: () => void,
    content: ReactNode
  ) => (
    <button
      aria-pressed={on}
      className={on ? "on" : ""}
      onClick={onClick}
      // Não tira o foco do texto (senão a seleção some antes do comando).
      onMouseDown={e => e.preventDefault()}
      title={title}
      type="button"
    >
      {content}
    </button>
  );

  return (
    <div className="sbe-field">
      <span>{label}</span>
      <div className="sbe-rte">
        <div aria-label="Formatação" className="sbe-rte-bar" role="toolbar">
          {tool(
            active.block === "h3",
            "Título",
            () => setBlock("h3"),
            "Título"
          )}
          {tool(
            active.block === "h4",
            "Subtítulo",
            () => setBlock("h4"),
            "Subtítulo"
          )}
          {tool(
            active.block === "p" && !active.list,
            "Texto normal",
            () => setBlock("p"),
            "Texto"
          )}
          <i aria-hidden="true" />
          {tool(active.bold, "Negrito (Ctrl+B)", () => run("bold"), <b>B</b>)}
          {tool(
            active.italic,
            "Itálico (Ctrl+I)",
            () => run("italic"),
            <em>I</em>
          )}
          {tool(
            active.underline,
            "Sublinhado (Ctrl+U)",
            () => run("underline"),
            <u>U</u>
          )}
          <i aria-hidden="true" />
          {tool(Boolean(linking), "Link", startLink, "Link")}
          {tool(
            inserting?.kind === "image",
            "Imagem no meio do texto (onde está o cursor)",
            () => startMedia("image"),
            "Imagem"
          )}
          {tool(
            inserting?.kind === "video",
            "Vídeo no meio do texto (arquivo ou link do YouTube, Instagram…)",
            () => startMedia("video"),
            "Vídeo"
          )}
          {tool(
            active.list,
            "Lista com marcadores",
            () => run("insertUnorderedList"),
            "• Lista"
          )}
          {align && onAlign ? (
            <>
              <i aria-hidden="true" />
              {ALIGNS.map(a => (
                <Fragment key={a.value}>
                  {tool(
                    align === a.value,
                    `${a.label} (o texto todo do post)`,
                    () => onAlign(a.value),
                    <AlignIcon lines={a.lines} />
                  )}
                </Fragment>
              ))}
            </>
          ) : null}
        </div>
        {picked ? (
          <div className="sbe-rte-panel">
            <div className="sbe-rte-row">
              <span>Posição</span>
              <div className="sbe-tabs2">
                {(
                  [
                    ["left", "Esquerda"],
                    ["center", "Centro"],
                    ["right", "Direita"],
                  ] as const
                ).map(([value, text]) => (
                  <button
                    aria-pressed={picked.align === value}
                    className={picked.align === value ? "on" : ""}
                    key={value}
                    onClick={() => updatePicked({ align: value })}
                    type="button"
                  >
                    {text}
                  </button>
                ))}
              </div>
            </div>
            <div className="sbe-rte-row">
              <span>Tamanho</span>
              <input
                aria-label="Tamanho da mídia em % da largura do texto"
                max={100}
                min={20}
                onChange={e => updatePicked({ width: Number(e.target.value) })}
                step={5}
                type="range"
                value={picked.width}
              />
              <b className="sbe-rte-size">{picked.width}%</b>
              <div className="sbe-tabs2">
                {[25, 50, 75, 100].map(w => (
                  <button
                    className={picked.width === w ? "on" : ""}
                    key={w}
                    onClick={() => updatePicked({ width: w })}
                    type="button"
                  >
                    {w}%
                  </button>
                ))}
              </div>
            </div>
            <label className="sbe-rte-row">
              <span>Legenda</span>
              <input
                onChange={e => updatePicked({ caption: e.target.value })}
                placeholder="Opcional"
                type="text"
                value={picked.caption}
              />
            </label>
            <div className="sbe-rte-actions">
              <button
                className="sbe-btn danger"
                onClick={removePicked}
                type="button"
              >
                Remover mídia
              </button>
            </div>
          </div>
        ) : null}
        {linking ? (
          <div className="sbe-rte-panel">
            <div className="sbe-rte-row sbe-rte-linkrow">
              <span>Link</span>
              <LinkInput
                autoFocus
                onChange={url => setLinking({ ...linking, url })}
                onEnter={() => applyLink()}
                placeholder="https://site.com.br/pagina"
                value={linking.url}
              />
            </div>
            <div className="sbe-rte-actions">
              <button
                className="sbe-btn"
                onClick={() => applyLink(true)}
                type="button"
              >
                Tirar link
              </button>
              <button
                className="sbe-btn dark"
                onClick={() => applyLink()}
                type="button"
              >
                Aplicar link
              </button>
            </div>
          </div>
        ) : null}
        {inserting ? (
          <div className="sbe-rte-panel">
            <label className="sbe-rte-row">
              <span>Link</span>
              <input
                // biome-ignore lint/a11y/noAutofocus: o campo aparece porque a pessoa clicou em Imagem/Vídeo
                autoFocus
                onChange={e =>
                  setInserting({ ...inserting, error: "", url: e.target.value })
                }
                onKeyDown={e => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    insertMedia();
                  }
                }}
                placeholder={
                  inserting.kind === "video"
                    ? "https://www.youtube.com/watch?v=… (ou Instagram, TikTok, .mp4)"
                    : "https://site.com.br/foto.jpg"
                }
                type="url"
                value={inserting.url}
              />
            </label>
            {onUpload ? (
              <div className="sbe-rte-row">
                <span>ou</span>
                <button
                  className="sbe-btn"
                  disabled={inserting.busy}
                  onClick={() => fileRef.current?.click()}
                  type="button"
                >
                  {inserting.busy
                    ? "Enviando…"
                    : inserting.kind === "video"
                      ? "Enviar vídeo do computador"
                      : "Enviar imagem do computador"}
                </button>
                <input
                  accept={
                    inserting.kind === "video"
                      ? "video/*"
                      : "image/*,.heic,.heif"
                  }
                  hidden
                  onChange={e => {
                    const file = e.target.files?.[0];
                    e.target.value = "";
                    if (file) void upload(file);
                  }}
                  ref={fileRef}
                  type="file"
                />
              </div>
            ) : null}
            <label className="sbe-rte-row">
              <span>Legenda</span>
              <input
                onChange={e =>
                  setInserting({ ...inserting, caption: e.target.value })
                }
                placeholder="Opcional"
                type="text"
                value={inserting.caption}
              />
            </label>
            {inserting.error ? (
              <small className="sbe-error">{inserting.error}</small>
            ) : null}
            <div className="sbe-rte-actions">
              <button
                className="sbe-btn dark"
                disabled={inserting.busy}
                onClick={insertMedia}
                type="button"
              >
                {inserting.kind === "video"
                  ? "Inserir vídeo"
                  : "Inserir imagem"}
              </button>
            </div>
          </div>
        ) : null}
        {/* biome-ignore lint/a11y/useSemanticElements: editor de texto formatado precisa de contentEditable */}
        <div
          aria-label={label}
          aria-multiline="true"
          className="sbe-rte-area"
          contentEditable
          data-empty={empty ? "true" : undefined}
          data-placeholder={placeholder}
          onBlur={emit}
          onClick={e => pickMedia(e.target as HTMLElement)}
          onFocus={() =>
            document.execCommand("defaultParagraphSeparator", false, "p")
          }
          onInput={emit}
          onKeyUp={refresh}
          onPaste={e => {
            // Colar de outro site, do Google Docs ou do Word: ficam os links, negrito, itálico, sublinhado,
            // títulos, listas e parágrafos (o que o site mostra); cores e fontes de lá ficam de fora.
            e.preventDefault();
            const html = e.clipboardData.getData("text/html");
            const md = html ? pastedHtmlToMarkdown(html) : "";
            if (md.trim()) {
              document.execCommand("insertHTML", false, markdownToHtml(md));
              emit();
              return;
            }
            document.execCommand(
              "insertText",
              false,
              e.clipboardData.getData("text/plain")
            );
          }}
          ref={ref}
          role="textbox"
          style={align ? { textAlign: align } : undefined}
          suppressContentEditableWarning
          tabIndex={0}
        />
      </div>
    </div>
  );
}
