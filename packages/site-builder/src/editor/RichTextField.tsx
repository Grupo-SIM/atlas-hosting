"use client";

import { type ReactNode, useEffect, useRef, useState } from "react";
import {
  htmlToMarkdown,
  markdownToHtml,
  normalizeLink,
  pastedHtmlToMarkdown,
} from "./rich-text.js";

type Block = "h3" | "h4" | "p";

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
 * o que aparece aqui é o que vai para o site. Colar mantém links e a formatação que o site mostra.
 */
export function RichTextField({
  label,
  onChange,
  placeholder,
  value,
}: {
  label: string;
  onChange: (markdown: string) => void;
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

  // Abre com o texto guardado uma vez só; depois o editor é a fonte (reescrever o HTML a cada tecla tira o cursor).
  // biome-ignore lint/correctness/useExhaustiveDependencies: só na montagem
  useEffect(() => {
    if (ref.current) ref.current.innerHTML = markdownToHtml(value);
  }, []);

  const inEditor = () => {
    const sel = document.getSelection();
    return Boolean(
      sel?.rangeCount && ref.current?.contains(sel.getRangeAt(0).commonAncestorContainer)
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

  const tool = (
    on: boolean,
    title: string,
    onClick: () => void,
    content: ReactNode
  ) => (
    <button
      aria-pressed={on}
      className={on ? "on" : ""}
      // Não tira o foco do texto (senão a seleção some antes do comando).
      onMouseDown={e => e.preventDefault()}
      onClick={onClick}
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
          {tool(active.block === "h3", "Título", () => setBlock("h3"), "Título")}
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
          {tool(active.italic, "Itálico (Ctrl+I)", () => run("italic"), <em>I</em>)}
          {tool(
            active.underline,
            "Sublinhado (Ctrl+U)",
            () => run("underline"),
            <u>U</u>
          )}
          <i aria-hidden="true" />
          {tool(Boolean(linking), "Link", startLink, "Link")}
          {tool(
            active.list,
            "Lista com marcadores",
            () => run("insertUnorderedList"),
            "• Lista"
          )}
        </div>
        {linking ? (
          <div className="sbe-rte-link">
            <input
              // biome-ignore lint/a11y/noAutofocus: o campo aparece porque a pessoa clicou em Link
              autoFocus
              onChange={e => setLinking({ ...linking, url: e.target.value })}
              onKeyDown={e => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  applyLink();
                }
              }}
              placeholder="Cole o endereço (ex.: https://site.com.br)"
              type="url"
              value={linking.url}
            />
            <button className="sbe-btn dark" onClick={() => applyLink()} type="button">
              Aplicar
            </button>
            <button className="sbe-btn" onClick={() => applyLink(true)} type="button">
              Tirar link
            </button>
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
          suppressContentEditableWarning
          tabIndex={0}
        />
      </div>
    </div>
  );
}
