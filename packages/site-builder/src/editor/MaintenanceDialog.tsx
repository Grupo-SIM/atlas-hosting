"use client";

import { useEffect, useRef, useState } from "react";
import {
  cleanMaintenanceText,
  MAINTENANCE_TEXT_MAX,
  maintenancePageHtml,
  siteLogo,
} from "../maintenance.js";
import type { Site } from "../model/index.js";
import { Modal } from "./Modal.js";
import type { MaintenanceConfig } from "./types.js";

/**
 * Modal do switch "Manutenção": a mensagem (a do template já vem preenchida e dá para trocar), a prévia da página
 * que vai ao ar (fundo branco, tema azul, logo do site, ícone e a mensagem) e, quando a VPS do usuário pede, a
 * senha SSH. `mode`: "on" liga (ou atualiza a mensagem com a manutenção já ligada); "off" só desliga (aberto
 * quando desligar pediu a senha).
 */
export function MaintenanceDialog({
  config,
  domain,
  mode,
  needPassword: initialNeedPassword = false,
  onClose,
  onDone,
  site,
}: {
  config: MaintenanceConfig;
  /** Endereço publicado; `null` = ainda não publicado (o estado fica salvo e vale ao publicar). */
  domain: string | null;
  mode: "off" | "on";
  needPassword?: boolean;
  onClose: () => void;
  /** Deu certo no servidor: o editor grava o estado no site. */
  onDone: (on: boolean, text: string, applied: boolean) => void;
  site: Site;
}) {
  const alreadyOn = site.theme.maintenance === "on";
  const [text, setText] = useState(
    () => site.theme.maintenanceText?.trim() || config.defaultText
  );
  const [password, setPassword] = useState("");
  const [needPassword, setNeedPassword] = useState(initialNeedPassword);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  // A prévia é a página inteira como numa tela de 960 × 600, reduzida para caber no modal.
  const frameRef = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(0.6);
  useEffect(() => {
    const el = frameRef.current;
    if (!el) return;
    const measure = () => setScale(el.clientWidth / 960 || 0.6);
    measure();
    if (!window.ResizeObserver) return;
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const clean = cleanMaintenanceText(text);
  // A mensagem igual à do template fica guardada vazia: se o template mudar a dele, o site acompanha.
  const stored = clean === config.defaultText ? "" : clean;
  const preview = maintenancePageHtml({
    logo: siteLogo(site),
    siteName: site.name,
    text: clean || config.defaultText,
  });

  const submit = async (close: () => void) => {
    if (needPassword && !password) {
      setError("Informe a senha SSH da VPS.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      const on = mode === "on";
      const result = await config.onSet({
        on,
        password: password || undefined,
        text: on ? stored : (site.theme.maintenanceText ?? ""),
      });
      if (!result.ok) {
        if (result.needPassword) setNeedPassword(true);
        setError(result.error);
        return;
      }
      onDone(
        on,
        on ? stored : (site.theme.maintenanceText ?? ""),
        result.applied
      );
      close();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Não foi possível salvar agora."
      );
    } finally {
      setBusy(false);
    }
  };

  const title =
    mode === "off"
      ? "Desligar a manutenção"
      : alreadyOn
        ? "Mensagem da manutenção"
        : "Ativar o modo manutenção";
  const action =
    mode === "off"
      ? "Desligar manutenção"
      : alreadyOn
        ? "Salvar mensagem"
        : "Ativar manutenção";

  return (
    <Modal className="sbe-maintdlg" label={title} onClose={onClose}>
      {({ close }) => (
        <>
          <header>
            <div>
              <h3>{title}</h3>
              <p>
                {mode === "off"
                  ? `O site volta ao ar${domain ? ` em ${domain}` : ""}, como estava publicado.`
                  : domain
                    ? `Enquanto estiver ligado, quem abrir ${domain} vê esta página no lugar do site. O site e as suas alterações continuam guardados.`
                    : "O site ainda não foi publicado: a manutenção fica salva e vale quando você publicar."}
              </p>
            </div>
          </header>

          <div className="sbe-maint-body">
            {mode === "on" ? (
              <>
                <label className="sbe-field">
                  <span>Mensagem</span>
                  <textarea
                    maxLength={MAINTENANCE_TEXT_MAX}
                    onChange={e => setText(e.target.value)}
                    placeholder={config.defaultText}
                    rows={2}
                    value={text}
                  />
                  <span className="sbe-maint-count">
                    <small>
                      {clean.length}/{MAINTENANCE_TEXT_MAX}
                    </small>
                    {clean !== config.defaultText ? (
                      <button
                        className="sbe-link"
                        onClick={() => setText(config.defaultText)}
                        type="button"
                      >
                        Usar a mensagem do template
                      </button>
                    ) : null}
                  </span>
                </label>
                <div className="sbe-maint-preview">
                  <b>Como fica no site</b>
                  <div className="sbe-maint-frame" ref={frameRef}>
                    <iframe
                      sandbox=""
                      srcDoc={preview}
                      style={{ transform: `scale(${scale})` }}
                      tabIndex={-1}
                      title="Prévia da página de manutenção"
                    />
                  </div>
                </div>
              </>
            ) : null}
            {needPassword ? (
              <label className="sbe-field">
                <span>Senha SSH da sua VPS</span>
                <input
                  autoComplete="off"
                  onChange={e => setPassword(e.target.value)}
                  type="password"
                  value={password}
                />
                <small>
                  Usada só agora, para mudar o site no servidor; não é guardada.
                </small>
              </label>
            ) : null}
            {error ? <small className="sbe-error">{error}</small> : null}
          </div>

          <footer>
            <button
              className="sbe-btn"
              disabled={busy}
              onClick={close}
              type="button"
            >
              Cancelar
            </button>
            <button
              className="sbe-maint-go"
              disabled={
                busy || (mode === "on" && !clean && !config.defaultText)
              }
              onClick={() => void submit(close)}
              type="button"
            >
              {busy ? "Salvando…" : action}
            </button>
          </footer>
        </>
      )}
    </Modal>
  );
}
