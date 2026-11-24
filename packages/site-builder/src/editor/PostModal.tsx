"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Img } from "../blocks/helpers.js";
import type { Site } from "../model/index.js";
import { FieldInput } from "./fields.js";
import {
  POST_FORMATS,
  type PostForm,
  type PostFormat,
  postFormError,
} from "./site-ops.js";

/**
 * Modal "Novo post": a página (aba) onde ele entra e o que ele mostra (título opcional, descrição, imagem ou
 * vídeo). Só depois de criar o editor vai para a página, onde o post pode ser movido para cima ou para baixo.
 * Abre por cima de tudo (fundo escuro na tela toda); com `container` (a coluna do meio do editor), a janela tem o
 * tamanho dela: campos de um lado, prévia do outro. Abre e fecha com animação.
 */
export function PostModal({
  container,
  initialPageId,
  onClose,
  onCreate,
  onUploadImage,
  site,
}: {
  /** A coluna do meio: a janela fica do tamanho dela. Sem isso, abre no meio da tela. */
  container?: HTMLElement | null;
  initialPageId?: string;
  onClose: () => void;
  onCreate: (form: PostForm) => void;
  onUploadImage?: (file: File) => Promise<string>;
  site: Site;
}) {
  const pages = site.pages.filter(p => p.slug !== "404");
  const [pageId, setPageId] = useState(
    pages.find(p => p.id === initialPageId)?.id ?? pages[0]?.id ?? ""
  );
  const [format, setFormat] = useState<PostFormat>("text");
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [media, setMedia] = useState("");
  const [tried, setTried] = useState(false);
  const firstRef = useRef<HTMLSelectElement>(null);
  const spec = POST_FORMATS.find(f => f.value === format) ?? POST_FORMATS[0];

  // Fecha com animação (o modal some antes de sair da tela); sem animação para quem pediu menos movimento.
  const [closing, setClosing] = useState(false);
  const closingRef = useRef(false);
  const leave = (then: () => void) => {
    if (closingRef.current) return;
    closingRef.current = true;
    setClosing(true);
    const reduced =
      typeof window !== "undefined" &&
      window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    setTimeout(then, reduced ? 0 : 170);
  };
  const close = () => leave(onClose);

  // A janela fica do tamanho da área do meio do editor; o fundo escuro cobre a tela toda (painéis inclusive).
  const [area, setArea] = useState<DOMRect | null>(
    () => container?.getBoundingClientRect() ?? null
  );
  useEffect(() => {
    if (!container) return;
    const measure = () => setArea(container.getBoundingClientRect());
    window.addEventListener("resize", measure);
    return () => window.removeEventListener("resize", measure);
  }, [container]);

  useEffect(() => firstRef.current?.focus(), []);
  const closeRef = useRef(close);
  closeRef.current = close;
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") closeRef.current();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const form: PostForm = { description, format, media, pageId, title };
  const error = postFormError(form, site);

  const submit = () => {
    setTried(true);
    if (error) return;
    leave(() => onCreate(form));
  };

  const paragraphs = description
    .split(/\n{2,}/)
    .map(t => t.trim())
    .filter(Boolean);

  const modal = (
    // biome-ignore lint/a11y/noStaticElementInteractions: clicar no fundo fecha o modal
    <div
      className={[
        "sbe-modal",
        area ? "sbe-modal-area" : "",
        closing ? "closing" : "",
      ]
        .filter(Boolean)
        .join(" ")}
      onClick={e => e.target === e.currentTarget && close()}
    >
      <div
        aria-label="Novo post"
        aria-modal="true"
        className="sbe-dialog sbe-postdialog"
        role="dialog"
        style={
          area
            ? {
                height: Math.max(420, area.height - 24),
                left: area.left + 12,
                top: area.top + 12,
                width: Math.max(360, area.width - 24),
              }
            : undefined
        }
      >
        <header>
          <div>
            <h3>Novo post</h3>
            <p>
              Escolha a página e o conteúdo. Depois você coloca o post onde
              quiser nela.
            </p>
          </div>
        </header>
        <div className="body">
          <div className="sbe-post-form">
            <label className="sbe-field">
              <span>Página (a aba onde o post vai ficar)</span>
              <select
                onChange={e => setPageId(e.target.value)}
                ref={firstRef}
                value={pageId}
              >
                {pages.map(p => (
                  <option key={p.id} value={p.id}>
                    {p.title}
                  </option>
                ))}
              </select>
            </label>

            <div className="sbe-field">
              <span>O que o post tem</span>
              <div className="sbe-tabs2">
                {POST_FORMATS.map(f => (
                  <button
                    aria-pressed={format === f.value}
                    className={format === f.value ? "on" : ""}
                    key={f.value}
                    onClick={() => setFormat(f.value)}
                    type="button"
                  >
                    {f.label}
                  </button>
                ))}
              </div>
            </div>

            <label className="sbe-field">
              <span>Título (opcional)</span>
              <input
                onChange={e => setTitle(e.target.value)}
                type="text"
                value={title}
              />
            </label>
            {spec?.text ? (
              <FieldInput
                field={{
                  key: "description",
                  kind: "textarea",
                  label: "Descrição",
                }}
                onChange={v => setDescription(String(v ?? ""))}
                value={description}
              />
            ) : null}
            {spec?.media ? (
              <FieldInput
                field={{
                  key: "media",
                  kind: spec.media === "video" ? "media" : "image",
                  label:
                    spec.media === "video"
                      ? "Vídeo (envie o arquivo ou cole o link do YouTube, Instagram…)"
                      : "Imagem",
                }}
                onChange={v => setMedia(String(v ?? ""))}
                onUpload={onUploadImage}
                value={media}
              />
            ) : null}
            {tried && error ? (
              <small className="sbe-error">{error}</small>
            ) : null}
          </div>
          <section aria-label="Prévia do post" className="sbe-post-preview">
            <b>Prévia</b>
            <article>
              {spec?.media ? (
                media ? (
                  <Img
                    alt={title}
                    className="sbe-post-preview-media"
                    src={media}
                  />
                ) : (
                  <div className="sbe-post-preview-empty">
                    {spec.media === "video"
                      ? "O vídeo aparece aqui"
                      : "A imagem aparece aqui"}
                  </div>
                )
              ) : null}
              {title.trim() ? <h4>{title}</h4> : null}
              {paragraphs.length ? (
                paragraphs.map((t, i) => (
                  // biome-ignore lint/suspicious/noArrayIndexKey: prévia só de leitura; a ordem é a do texto
                  <p key={`${i}:${t.slice(0, 12)}`}>{t}</p>
                ))
              ) : spec?.text ? (
                <p className="sbe-post-preview-hint">
                  A descrição aparece aqui. Deixe uma linha em branco para
                  separar parágrafos.
                </p>
              ) : null}
            </article>
          </section>
        </div>
        <footer>
          <button className="sbe-btn" onClick={close} type="button">
            Cancelar
          </button>
          <button className="sbe-btn dark" onClick={submit} type="button">
            Criar post
          </button>
        </footer>
      </div>
    </div>
  );
  // Na página inteira (fora do editor), para ficar por cima de tudo; o `sbe` mantém as cores e fontes do editor.
  return typeof document === "undefined"
    ? modal
    : createPortal(<div className="sbe sbe-layer">{modal}</div>, document.body);
}
