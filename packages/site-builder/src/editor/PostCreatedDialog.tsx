"use client";

import { useEffect, useRef, useState } from "react";
import { Icon } from "./icons.js";
import { Modal } from "./Modal.js";
import { publishProgress, publishStage } from "./publish-time.js";

/** Publicação disparada pelo "Criar post". */
export interface PublishRun {
  error?: string;
  expectedMs: number;
  startedAt: number;
  state: "error" | "ok" | "run";
}

/** Porcentagem da publicação em andamento (anda pelo tempo: o servidor não manda o andamento). */
export function usePublishProgress(
  run: { expectedMs: number; startedAt: number } | null | undefined,
  running = Boolean(run)
): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!running) return;
    setNow(Date.now());
    const timer = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(timer);
  }, [running]);
  return run ? publishProgress(now - run.startedAt, run.expectedMs) : 0;
}

/** "Publicando… 45%" com o ícone girando (barra de cima, barra "Divulgar", rodapé do Novo post). */
export function PublishingLabel({
  run,
  short = false,
}: {
  run: { expectedMs: number; startedAt: number };
  /** Só a porcentagem (tela estreita). */
  short?: boolean;
}) {
  const progress = usePublishProgress(run);
  return (
    <>
      <Icon className="sbe-spin" name="loader-circle" size={14} />
      {short ? `${progress}%` : `Publicando… ${progress}%`}
    </>
  );
}

/**
 * Aviso de post criado (Novo post → "Criar post"): o site é publicado na hora, com a porcentagem, e só então aparecem o
 * **link** e o **Copiar link** (antes disso o link dava "página não encontrada"). **Pré-visualizar o post** abre o post
 * no canvas do editor, com a barra "Divulgar". Sem `onPublish` (site sem endereço ou que pede a senha da VPS), mostra o
 * link com o aviso de publicar.
 */
export function PostCreatedDialog({
  onClose,
  onOpen,
  onPublish,
  others = 0,
  path,
  published,
  siteUrl,
  title,
}: {
  onClose: () => void;
  /** Publica agora (e de novo, se falhou). */
  onPublish?: () => void;
  /** Outras alterações pendentes que vão junto ao publicar (aí não publica sozinho). */
  others?: number;
  published?: PublishRun | null;
  /** Pré-visualiza o post (fecha o Novo post e abre o post no editor, com a barra "Divulgar"). */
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
  const running = published?.state === "run";
  const progress = usePublishProgress(published, running);
  // Com publicação automática, o link só aparece depois de a matéria estar no ar.
  const showLink = Boolean(url) && (!onPublish || published?.state === "ok");
  // "Publicar agora" / "Tentar de novo" na tela: ele é o botão principal.
  const askPublish = Boolean(url && onPublish) && !running && !showLink;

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
                “{title}” já aparece no editor. Pré-visualize para copiar a
                matéria, o link e a capa, ou mandar no WhatsApp.
              </p>
            </div>
          </header>
          <div className="sbe-postdone-body">
            {url && onPublish && published?.state !== "ok" ? (
              running ? (
                <div
                  aria-label="Publicando a matéria"
                  aria-valuemax={100}
                  aria-valuemin={0}
                  aria-valuenow={progress}
                  className="sbe-postdone-progress"
                  role="progressbar"
                >
                  <div className="sbe-postdone-progresshead">
                    <span>{publishStage(progress)}</span>
                    <b>{progress}%</b>
                  </div>
                  <span className="sbe-postdone-bar">
                    <i style={{ width: `${progress}%` }} />
                  </span>
                  <small className="sbe-hint">
                    O link aparece aqui assim que a matéria estiver no ar.
                  </small>
                </div>
              ) : (
                <div className="sbe-postdone-progress">
                  {published?.state === "error" ? (
                    <small className="sbe-postdone-error">
                      {published.error}
                    </small>
                  ) : (
                    <small className="sbe-hint">
                      Para o link funcionar, a matéria precisa ir ao ar.{" "}
                      {others
                        ? `Vão junto ${others === 1 ? "1 outra alteração" : `${others} outras alterações`} que ainda não foram publicadas.`
                        : ""}
                    </small>
                  )}
                  <button
                    className="sbe-btn dark"
                    onClick={onPublish}
                    type="button"
                  >
                    <Icon name="rocket" size={15} />
                    {published?.state === "error"
                      ? "Tentar de novo"
                      : "Publicar agora"}
                  </button>
                </div>
              )
            ) : null}
            {showLink ? (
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
                      : onPublish
                        ? "✓ A matéria já está no ar: o link abre."
                        : "O link abre o post depois que você publicar as alterações (Revisar e publicar)."}
                </small>
              </>
            ) : url ? null : (
              <small className="sbe-hint">
                O link do post aparece aqui quando o site estiver publicado num
                domínio.
              </small>
            )}
            <div className="sbe-postdone-actions">
              {showLink ? (
                <button
                  className="sbe-btn"
                  onClick={() => void copy()}
                  type="button"
                >
                  <Icon name="copy" size={15} />
                  {copied === "ok" ? "Link copiado" : "Copiar link"}
                </button>
              ) : null}
              <button
                className={askPublish ? "sbe-btn" : "sbe-btn dark"}
                onClick={onOpen}
                type="button"
              >
                <Icon name="eye" size={15} />
                Pré-visualizar o post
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
