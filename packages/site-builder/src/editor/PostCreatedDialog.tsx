"use client";

import { useRef, useState } from "react";
import { Icon } from "./icons.js";
import { Modal } from "./Modal.js";

/**
 * Aviso de post criado (Novo post → "Criar post"): **Copiar link** (o endereço do post no domínio do site) e **Ir para
 * a página do post** (abre o post no canvas do editor). Sem domínio publicado ainda, só o segundo.
 */
export function PostCreatedDialog({
  onClose,
  onOpen,
  path,
  siteUrl,
  title,
}: {
  onClose: () => void;
  /** Vai para a página do post (fecha o Novo post e abre o post no editor). */
  onOpen: () => void;
  /** Endereço do post no site (`/slug/`). */
  path: string;
  /** `https://dominio` do site publicado. */
  siteUrl?: string;
  title: string;
}) {
  const url = siteUrl ? `${siteUrl.replace(/\/+$/, "")}${path}` : "";
  const [copied, setCopied] = useState<"" | "ok" | "select">("");
  const inputRef = useRef<HTMLInputElement>(null);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(url);
      setCopied("ok");
    } catch {
      // Sem acesso à área de transferência (navegador ou app que bloqueia): deixa o link selecionado para Ctrl+C.
      inputRef.current?.select();
      setCopied("select");
    }
  };

  return (
    <Modal className="sbe-postdone" label="Post criado" onClose={onClose}>
      {({ close }) => (
        <>
          <header>
            <div>
              <h3>Post criado</h3>
              <p>
                “{title}” já aparece no editor. Copie o link ou vá para a página
                dele.
              </p>
            </div>
          </header>
          <div className="sbe-postdone-body">
            {url ? (
              <>
                <label className="sbe-field">
                  <span>Link do post</span>
                  <input
                    onFocus={e => e.currentTarget.select()}
                    readOnly
                    ref={inputRef}
                    type="text"
                    value={url}
                  />
                </label>
                <small className="sbe-hint">
                  {copied === "ok"
                    ? "✓ Link copiado."
                    : copied === "select"
                      ? "Não deu para copiar sozinho: o link está selecionado, use Ctrl+C (⌘+C no Mac)."
                      : "O link abre o post depois que você publicar as alterações (Revisar e publicar)."}
                </small>
              </>
            ) : (
              <small className="sbe-hint">
                O link do post aparece aqui quando o site estiver publicado num
                domínio.
              </small>
            )}
            <div className="sbe-postdone-actions">
              {url ? (
                <button
                  className="sbe-btn"
                  onClick={() => void copy()}
                  type="button"
                >
                  <Icon name="copy" size={15} />
                  {copied === "ok" ? "Link copiado" : "Copiar link"}
                </button>
              ) : null}
              <button className="sbe-btn dark" onClick={onOpen} type="button">
                <Icon name="external-link" size={15} />
                Ir para a página do post
              </button>
            </div>
          </div>
          <footer>
            <button className="sbe-btn" onClick={close} type="button">
              Continuar aqui
            </button>
          </footer>
        </>
      )}
    </Modal>
  );
}
