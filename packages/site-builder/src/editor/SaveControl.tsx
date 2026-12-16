import { useEffect, useRef, useState } from "react";
import { Tip } from "./fields.js";
import { Icon } from "./icons.js";

type Store = Pick<Storage, "getItem" | "removeItem" | "setItem">;

/** "Salvar automaticamente" deste navegador: só guarda quando está desligado (ligado é o padrão). */
export const AUTOSAVE_KEY = "sbe-autosave";

export function readAutoSave(store: Store): boolean {
  try {
    return store.getItem(AUTOSAVE_KEY) !== "off";
  } catch {
    return true;
  }
}

export function writeAutoSave(store: Store, on: boolean): void {
  try {
    if (on) store.removeItem(AUTOSAVE_KEY);
    else store.setItem(AUTOSAVE_KEY, "off");
  } catch {
    // Sem armazenamento (janela privada): a escolha vale só nesta visita.
  }
}

/**
 * Situação do salvamento na barra de cima. O selo abre o switch "Salvar automaticamente"; desligado, aparece o
 * botão Salvar (o Ctrl+S salva nos dois jeitos).
 */
export function SaveControl({
  autoSave,
  autoSaveLocked = false,
  cls,
  compact,
  error,
  onAutoSave,
  onSave,
  saving,
  text,
  unsaved,
}: {
  autoSave: boolean;
  /** Modo Dev: o automático fica sempre ligado (o switch some e o selo diz por quê). */
  autoSaveLocked?: boolean;
  /** Cor do ponto do selo (`saving`, `unsaved`, `error` ou vazio). */
  cls: string;
  /** Tela estreita: o selo fica só com o ponto, e o Salvar só com o ícone. */
  compact: boolean;
  error?: string;
  onAutoSave: (on: boolean) => void;
  onSave: () => void;
  saving: boolean;
  text: string;
  unsaved: boolean;
}) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const down = (e: PointerEvent) => {
      if (!ref.current?.contains(e.target as Node)) setOpen(false);
    };
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    window.addEventListener("pointerdown", down);
    window.addEventListener("keydown", key);
    return () => {
      window.removeEventListener("pointerdown", down);
      window.removeEventListener("keydown", key);
    };
  }, [open]);

  return (
    <div className="sbe-savectl" ref={ref}>
      <button
        aria-expanded={open}
        aria-label={compact ? `${text} · Salvamento` : undefined}
        className={`sbe-pill sbe-pillbtn ${cls}`}
        onClick={() => setOpen(o => !o)}
        title={error || "Salvamento automático"}
        type="button"
      >
        <i />
        {compact ? null : text}
        <Icon className="chev" name="chevron-down" size={12} />
      </button>
      {autoSave ? null : (
        <button
          aria-label="Salvar"
          className="sbe-btn sbe-savebtn"
          disabled={!unsaved || saving}
          onClick={onSave}
          title="Salvar agora (Ctrl+S)"
          type="button"
        >
          <Icon name="save" size={14} />
          {compact ? null : "Salvar"}
        </button>
      )}
      {open ? (
        <div className="sbe-savepop">
          <div className="sbe-line">
            <span>Salvar automaticamente</span>
            {autoSaveLocked ? (
              <span className="sbe-savelock">Sempre ligado</span>
            ) : (
              <button
                aria-checked={autoSave}
                aria-label="Salvar automaticamente"
                className={autoSave ? "sbe-toggle on" : "sbe-toggle"}
                onClick={() => onAutoSave(!autoSave)}
                role="switch"
                type="button"
              >
                <span />
              </button>
            )}
          </div>
          <Tip
            items={
              autoSaveLocked
                ? [
                    "No modo Dev cada alteração vai sozinha para o rascunho do template, um instante depois.",
                    "Trocar de aba ou sair pelo X salva antes o que faltava.",
                    "Se o salvamento falhar, aparece um aviso vermelho e ele tenta de novo sozinho.",
                  ]
                : [
                    "Ligado (padrão): cada alteração é salva sozinha, um instante depois.",
                    "Desligado: nada vai para o servidor até você clicar em Salvar (ou Ctrl+S). Publicar salva antes.",
                    "Desligado, quem edita junto só vê as suas alterações depois que você salvar.",
                    "Sair com alterações não salvas pede confirmação, e uma cópia fica neste navegador para recuperar.",
                    "A escolha vale para este navegador.",
                  ]
            }
          />
        </div>
      ) : null}
    </div>
  );
}
