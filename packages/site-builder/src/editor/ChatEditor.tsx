"use client";

import {
  type ReactNode,
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";
import type { Site } from "../model/index.js";
import { AiPanel } from "./AiPanel.js";
import { Icon } from "./icons.js";
import { editorCss } from "./styles.js";
import type { AiChatContext, AiConfig } from "./types.js";

/** Larguras da prévia: as do editor de blocos (o celular é o mesmo 390 dos testes do template). */
const DEVICES = [
  { icon: "monitor", id: "desktop", label: "Computador", width: 0 },
  { icon: "tablet", id: "tablet", label: "Tablet", width: 820 },
  { icon: "smartphone", id: "mobile", label: "Celular", width: 390 },
] as const;
type DeviceId = (typeof DEVICES)[number]["id"];

/** Quantas versões anteriores o "Desfazer" guarda (uma por pedido à IA). */
const UNDO_MAX = 20;

export interface ChatEditorControl {
  /** Grava o que ainda não foi salvo; `true` se ficou tudo salvo. */
  save: () => Promise<boolean>;
}

export interface ChatEditorProps {
  ai: AiConfig;
  /** Faixa de cima (a do modo Dev, com publicar e descartar). */
  banner?: ReactNode;
  /** Acesso ao salvamento, para quem hospeda publicar só depois de salvar. */
  controlRef?: { current: ChatEditorControl | null };
  initialSite: Site;
  /** Avisa quando há alteração da IA ainda não gravada. */
  onUnsavedChange?: (unsaved: boolean) => void;
  /**
   * Grava o site. A prévia recarrega depois de gravar, porque ela mostra a versão do servidor. `false` (ou erro)
   * mantém a alteração para a próxima tentativa; a mensagem aparece na barra da prévia.
   */
  onSave: (site: Site) => Promise<{ ok: true } | { error: string; ok: false }>;
  onUploadImage?: (file: File) => Promise<string>;
  /**
   * Endereço da página que desenha o site gravado como o visitante vê (com o JavaScript e a cena 3D). Vai num iframe:
   * o site roda isolado do app, com a rolagem, o `<html>` e o teclado dele.
   */
  previewUrl: string;
  /** Guarda a conversa no navegador. */
  storageKey?: string;
  /** Pedidos de exemplo da conversa vazia. */
  suggestions?: string[];
}

const withParams = (url: string, params: Record<string, string>) =>
  `${url}${url.includes("?") ? "&" : "?"}${new URLSearchParams(params)}`;

/**
 * Edição por conversa, no formato dos criadores com IA: a conversa à esquerda e, à direita, o site funcionando de
 * verdade (rola, abre janelas, roda a cena 3D). Serve para templates em que o editor de blocos não mostra o site como
 * ele é, como o Magma: a cena 3D só existe no site ao vivo. Cada pedido à IA é gravado quando ela termina e a prévia
 * recarrega; "Desfazer" volta o site ao estado de antes do último pedido.
 */
export function ChatEditor({
  ai,
  banner,
  controlRef,
  initialSite,
  onSave,
  onUnsavedChange,
  onUploadImage,
  previewUrl,
  storageKey,
  suggestions,
}: ChatEditorProps) {
  const siteRef = useRef(initialSite);
  /** Versão gravada mais recente (o desfazer volta a ela antes de um pedido). */
  const savedRef = useRef(initialSite);
  const undoRef = useRef<Site[]>([]);
  const turnRef = useRef<string | null>(null);
  const [undoCount, setUndoCount] = useState(0);
  const [busy, setBusy] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [version, setVersion] = useState(0);
  const [device, setDevice] = useState<DeviceId>("desktop");

  useEffect(() => onUnsavedChange?.(dirty), [dirty, onUnsavedChange]);

  const reload = useCallback(() => {
    setLoading(true);
    setVersion(v => v + 1);
  }, []);

  /** Grava o site de agora, se mudou; recarrega a prévia quando gravou. */
  const save = useCallback(async (): Promise<boolean> => {
    const site = siteRef.current;
    if (site === savedRef.current) return true;
    setSaving(true);
    try {
      const result = await onSave(site);
      if (!result.ok) {
        setError(result.error);
        return false;
      }
      savedRef.current = site;
      setError(null);
      // Outro pedido pode ter mudado o site enquanto gravava: continua sujo.
      setDirty(siteRef.current !== site);
      reload();
      return true;
    } catch (e) {
      setError(e instanceof Error ? e.message : "Não foi possível salvar.");
      return false;
    } finally {
      setSaving(false);
    }
  }, [onSave, reload]);

  useEffect(() => {
    if (controlRef) controlRef.current = { save };
  }, [controlRef, save]);

  // Fechar a aba com alteração não gravada: o navegador pergunta antes.
  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  const undo = async () => {
    const previous = undoRef.current.pop();
    setUndoCount(undoRef.current.length);
    if (!previous) return;
    siteRef.current = previous;
    setDirty(true);
    await save();
  };

  // A IA trabalha num bloco: o primeiro da página inicial (no Magma, o portfólio inteiro).
  const getContext = (): AiChatContext => {
    const site = siteRef.current;
    const home = site.pages.find(p => p.slug === "") ?? site.pages[0];
    const block = home?.blocks.length === 1 ? home.blocks[0] : undefined;
    return {
      currentRoot: home ? `page:${home.id}` : undefined,
      currentTitle: home?.title,
      selected: block ? { id: block.id, type: block.type } : undefined,
    };
  };

  const width = DEVICES.find(d => d.id === device)?.width ?? 0;
  const status = error
    ? { state: "error", text: `Não salvo: ${error}` }
    : busy
      ? { state: "saving", text: "A Atlas IA está mexendo no site…" }
      : saving
        ? { state: "saving", text: "Salvando e atualizando a prévia…" }
        : dirty
          ? { state: "saving", text: "Alteração ainda não salva" }
          : loading
            ? { state: "saving", text: "Carregando o site…" }
            : { state: "clean", text: "Prévia ao vivo: o site funciona aqui" };

  return (
    <div className="sbe sbe-chat">
      <style>{editorCss + CHAT_CSS}</style>
      {banner ? <div className="sbe-banner">{banner}</div> : null}
      <div className="sbe-chat-main">
        <aside className="sbe-chat-side">
          <AiPanel
            ai={ai}
            getContext={getContext}
            getSite={() => siteRef.current}
            onApply={(next, _change, turn) => {
              // Um "Desfazer" por pedido: guarda o site de antes da primeira alteração do pedido.
              if (turnRef.current !== turn) {
                turnRef.current = turn;
                undoRef.current = [
                  ...undoRef.current.slice(-(UNDO_MAX - 1)),
                  siteRef.current,
                ];
                setUndoCount(undoRef.current.length);
              }
              siteRef.current = next;
              setDirty(true);
            }}
            onBusy={value => {
              setBusy(value);
              // A prévia mostra o que está gravado: grava ao fim do pedido (não a cada passo, que recarregaria a
              // cena 3D várias vezes no meio).
              if (!value) void save();
            }}
            onUploadImage={onUploadImage}
            storageKey={storageKey}
            suggestions={suggestions}
          />
        </aside>
        <section className="sbe-chat-stage">
          <div className="sbe-chat-bar">
            <fieldset
              aria-label="Tamanho da prévia"
              className="sbe-chat-devices"
            >
              {DEVICES.map(d => (
                <button
                  aria-pressed={device === d.id}
                  className={device === d.id ? "on" : ""}
                  key={d.id}
                  onClick={() => setDevice(d.id)}
                  title={d.label}
                  type="button"
                >
                  <Icon name={d.icon} size={15} />
                  <span>{d.label}</span>
                </button>
              ))}
            </fieldset>
            <span
              aria-live="polite"
              className="sbe-chat-status"
              data-state={status.state}
            >
              {status.state === "saving" ? (
                <Icon name="loader-circle" size={13} />
              ) : null}
              {status.text}
            </span>
            <div className="sbe-chat-tools">
              {error ? (
                <button
                  className="sbe-btn"
                  disabled={saving || busy}
                  onClick={() => void save()}
                  type="button"
                >
                  Tentar salvar de novo
                </button>
              ) : null}
              <button
                className="sbe-btn"
                disabled={undoCount === 0 || busy || saving}
                onClick={() => void undo()}
                title="Volta o site ao que era antes do último pedido à IA"
                type="button"
              >
                Desfazer
              </button>
              <button
                className="sbe-btn"
                disabled={busy || saving}
                onClick={reload}
                title="Abre o site de novo, do começo"
                type="button"
              >
                Recarregar
              </button>
              <a
                className="sbe-btn"
                href={previewUrl}
                rel="noreferrer"
                target="_blank"
                title="Abre a prévia em outra aba"
              >
                <Icon name="external-link" size={13} />
              </a>
            </div>
          </div>
          <div className="sbe-chat-view">
            <div
              className="sbe-chat-frame"
              data-device={device}
              style={width ? { maxWidth: width } : undefined}
            >
              <iframe
                key={version}
                onLoad={() => setLoading(false)}
                src={withParams(previewUrl, { embed: "1", v: String(version) })}
                title="Site ao vivo"
              />
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}

const CHAT_CSS = `
.sbe.sbe-chat{flex-direction:column}
.sbe-chat-main{display:flex;flex:1;min-height:0}
.sbe-chat-side{display:flex;flex-direction:column;flex:none;width:400px;max-width:42vw;min-height:0;background:var(--panel);border-right:1px solid var(--line)}
.sbe-chat-stage{display:flex;flex-direction:column;flex:1;min-width:0;min-height:0}
.sbe-chat-bar{display:flex;align-items:center;gap:10px;flex-wrap:wrap;padding:8px 12px;border-bottom:1px solid var(--line);background:var(--panel)}
.sbe-chat-devices{display:flex;gap:2px;margin:0;min-width:0;border:0;padding:2px;border-radius:8px;background:var(--chip)}
.sbe-chat-devices button{display:flex;align-items:center;gap:5px;padding:4px 9px;border:0;border-radius:6px;background:none;color:var(--mute);font:inherit;font-size:12px;cursor:pointer}
.sbe-chat-devices button.on{background:#fff;color:var(--ink);box-shadow:0 1px 2px rgba(0,0,0,.08)}
.sbe-chat-status{display:flex;align-items:center;gap:6px;flex:1;min-width:0;font-size:12px;color:var(--mute);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.sbe-chat-status[data-state=error]{color:var(--danger);font-weight:600}
.sbe-chat-status[data-state=saving] svg{animation:sbe-chat-spin 1s linear infinite}
@keyframes sbe-chat-spin{to{transform:rotate(360deg)}}
.sbe-chat-tools{display:flex;align-items:center;gap:6px}
.sbe-chat-tools .sbe-btn{padding:3px 10px;font-size:12px}
.sbe-chat-tools .sbe-btn:disabled{opacity:.45;cursor:not-allowed}
.sbe-chat-view{flex:1;min-height:0;display:flex;justify-content:center;padding:12px;background:#e9e7e1}
.sbe-chat-frame{flex:1;display:flex;min-width:0;border-radius:10px;overflow:hidden;background:#111;box-shadow:0 1px 3px rgba(0,0,0,.12),0 8px 30px rgba(0,0,0,.08)}
.sbe-chat-frame[data-device=mobile]{flex:none;width:390px;border-radius:22px}
.sbe-chat-frame[data-device=tablet]{flex:none;width:820px;max-width:100%}
.sbe-chat-frame iframe{flex:1;width:100%;height:100%;border:0;display:block}
@media (max-width:900px){.sbe-chat-main{flex-direction:column}.sbe-chat-side{width:auto;max-width:none;height:45%;border-right:0;border-bottom:1px solid var(--line)}.sbe-chat-devices span{display:none}}
@media (prefers-reduced-motion:reduce){.sbe-chat-status[data-state=saving] svg{animation:none}}
`;
