"use client";

import { useState } from "react";
import { NetworkGlyph } from "../blocks/helpers.js";
import {
  postShareImage,
  postShareText,
  whatsappShareUrl,
} from "../blocks/post-share.js";
import { SOCIAL_NETWORKS } from "../blocks/social-networks.js";
import type { Post } from "../model/index.js";
import { Icon } from "./icons.js";
import { PublishingLabel } from "./PostCreatedDialog.js";

const WHATSAPP = SOCIAL_NETWORKS.find(n => n.id === "whatsapp");

type Status =
  | { kind: "ok"; text: string }
  | { kind: "select"; text: string; value: string }
  | { kind: "cover"; src: string }
  | null;

/** Imagem → PNG (a área de transferência só aceita PNG; as capas ficam em WebP/JPEG). */
async function pngOf(src: string): Promise<Blob> {
  const res = await fetch(src, { mode: "cors" });
  if (!res.ok) throw new Error(String(res.status));
  const bitmap = await createImageBitmap(await res.blob());
  const canvas = document.createElement("canvas");
  canvas.width = bitmap.width;
  canvas.height = bitmap.height;
  canvas.getContext("2d")?.drawImage(bitmap, 0, 0);
  return new Promise((resolve, reject) =>
    canvas.toBlob(b => (b ? resolve(b) : reject(new Error("png"))), "image/png")
  );
}

/**
 * Barra "Divulgar" na página de um post (canvas do editor): copia a matéria no formato do WhatsApp (título em
 * negrito, primeiro parágrafo e link), o link, a capa, ou abre o WhatsApp com o texto. Avisa quando há alterações
 * não publicadas — o link só mostra o post (ou o que mudou nele) depois de "Revisar e publicar". Publicando, mostra a
 * porcentagem e segura o link (copiar, WhatsApp) até terminar: um post novo daria "página não encontrada" antes.
 */
export function PostShareBar({
  compact,
  onReview,
  pending,
  post,
  publishing,
  siteUrl,
}: {
  /** Tela estreita: só os ícones nos botões. */
  compact?: boolean;
  /** Abre o "Revisar e publicar"; ausente = o site não publica por aqui. */
  onReview?: () => void;
  /** Alterações ainda não publicadas no site. */
  pending: number;
  post: Post;
  /** Publicação em andamento (início e tempo esperado), para a porcentagem. */
  publishing?: { expectedMs: number; startedAt: number } | null;
  /** `https://dominio` do site publicado. */
  siteUrl?: string;
}) {
  const [status, setStatus] = useState<Status>(null);
  const url = siteUrl ? `${siteUrl.replace(/\/+$/, "")}/${post.slug}/` : "";
  const cover = postShareImage(post);
  const text = postShareText(post, url);

  const copyText = async (value: string, done: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setStatus({ kind: "ok", text: done });
    } catch {
      // Sem acesso à área de transferência: mostra o texto selecionado para Ctrl+C.
      setStatus({ kind: "select", text: done, value });
    }
  };

  const copyCover = async () => {
    if (!cover) return;
    try {
      if (typeof ClipboardItem === "undefined" || !navigator.clipboard?.write)
        throw new Error("clipboard");
      // A promessa vai direto no ClipboardItem: o Safari só aceita a cópia dentro do clique.
      await navigator.clipboard.write([
        new ClipboardItem({ "image/png": pngOf(cover) }),
      ]);
      setStatus({ kind: "ok", text: "Capa copiada: cole na conversa." });
    } catch {
      setStatus({ kind: "cover", src: cover });
    }
  };

  const label = (full: string) => (compact ? null : full);
  const wait = publishing
    ? "Publicando: o link abre quando terminar (em instantes)"
    : "";

  return (
    <div aria-label="Divulgar o post" className="sbe-share" role="toolbar">
      <strong className="sbe-share-title">Divulgar</strong>
      <button
        className="sbe-btn"
        disabled={Boolean(publishing)}
        onClick={() =>
          void copyText(
            text,
            url
              ? "Matéria copiada (título, primeiro parágrafo e link)."
              : "Matéria copiada (título e primeiro parágrafo; o link entra quando o site tiver domínio)."
          )
        }
        title={
          wait ||
          "Copia o título em negrito, o primeiro parágrafo e o link, no formato do WhatsApp"
        }
        type="button"
      >
        <Icon name="file-text" size={14} />
        {label("Copiar matéria")}
      </button>
      <button
        className="sbe-btn"
        disabled={!url || Boolean(publishing)}
        onClick={() => void copyText(url, "Link copiado.")}
        title={
          wait ||
          (url
            ? url
            : "O link aparece quando o site estiver publicado num domínio")
        }
        type="button"
      >
        <Icon name="link" size={14} />
        {label("Copiar link")}
      </button>
      <button
        className="sbe-btn"
        disabled={!cover}
        onClick={() => void copyCover()}
        title={cover ? "Copia a imagem de capa" : "Este post não tem capa"}
        type="button"
      >
        <Icon name="image" size={14} />
        {label("Copiar capa")}
      </button>
      {publishing ? (
        <button
          className="sbe-btn sbe-share-wa"
          disabled
          title={wait}
          type="button"
        >
          {WHATSAPP ? <NetworkGlyph net={WHATSAPP} size={14} /> : null}
          {label("Enviar no WhatsApp")}
        </button>
      ) : (
        <a
          className="sbe-btn sbe-share-wa"
          href={whatsappShareUrl(text)}
          rel="noopener noreferrer"
          target="_blank"
          title="Abre o WhatsApp com a matéria escrita, para escolher a conversa ou o canal"
        >
          {WHATSAPP ? <NetworkGlyph net={WHATSAPP} size={14} /> : null}
          {label("Enviar no WhatsApp")}
        </a>
      )}

      <span className="sbe-share-msg" role="status">
        {publishing ? (
          <span className="sbe-share-pub" title={wait}>
            <PublishingLabel run={publishing} />
          </span>
        ) : status?.kind === "ok" ? (
          <span className="ok">
            <Icon name="circle-check" size={14} />
            {status.text}
          </span>
        ) : status?.kind === "select" ? (
          <span className="sbe-share-manual">
            Não deu para copiar sozinho: use Ctrl+C (⌘+C no Mac).
            <textarea
              // biome-ignore lint/a11y/noAutofocus: o texto já vem selecionado para a pessoa copiar
              autoFocus
              onFocus={e => e.currentTarget.select()}
              readOnly
              rows={1}
              value={status.value}
            />
          </span>
        ) : status?.kind === "cover" ? (
          <span>
            Não deu para copiar a imagem aqui.{" "}
            <a href={status.src} rel="noopener noreferrer" target="_blank">
              Abrir a capa
            </a>{" "}
            e copiar com o botão direito (Copiar imagem).
          </span>
        ) : !url ? (
          <span className="warn">
            <Icon name="info" size={14} />O link do post existe quando o site
            for publicado num domínio.
            {onReview ? (
              <button className="sbe-link" onClick={onReview} type="button">
                Publicar
              </button>
            ) : null}
          </span>
        ) : post.status === "draft" ? (
          <span className="warn">
            <Icon name="info" size={14} />
            Post em rascunho: o link só abre depois de trocar a Situação para
            Publicado (painel Páginas) e publicar o site.
          </span>
        ) : pending > 0 ? (
          <span className="warn">
            <Icon name="info" size={14} />
            {pending === 1
              ? "1 alteração não publicada"
              : `${pending} alterações não publicadas`}
            : o post só fica assim no link depois de publicar.
            {onReview ? (
              <button className="sbe-link" onClick={onReview} type="button">
                Revisar e publicar
              </button>
            ) : null}
          </span>
        ) : (
          <span className="ok">
            <Icon name="circle-check" size={14} />
            Publicado: o link já abre o post.
          </span>
        )}
      </span>
    </div>
  );
}
