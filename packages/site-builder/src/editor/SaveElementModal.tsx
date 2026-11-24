"use client";

import { useEffect, useRef, useState } from "react";
import { Tip } from "./fields.js";
import { Modal } from "./Modal.js";

/** "Salvar em Meus elementos": só pede o nome; o elemento fica na conta, para usar em qualquer site. */
export function SaveElementModal({
  defaultName,
  onClose,
  onSave,
  partial,
  rename,
}: {
  defaultName: string;
  /** Renomeando um elemento já salvo (título, botão e dicas próprios). */
  rename?: boolean;
  onClose: () => void;
  /** Grava; lança `Error` com a mensagem para a pessoa. */
  onSave: (name: string) => Promise<void>;
  /** Salvando só alguns itens de um bloco (recorte). */
  partial: boolean;
}) {
  const [name, setName] = useState(defaultName);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);
  useEffect(() => inputRef.current?.select(), []);
  return (
    <Modal
      className="sbe-confirm"
      label={rename ? "Renomear elemento" : "Salvar em Meus elementos"}
      onClose={onClose}
    >
      {({ leave }) => {
        const save = async () => {
          const clean = name.trim();
          if (!clean) {
            setError("Dê um nome para achar depois.");
            return;
          }
          setBusy(true);
          setError("");
          try {
            await onSave(clean.slice(0, 80));
            leave(() => undefined);
          } catch (e) {
            setError(
              e instanceof Error ? e.message : "Não foi possível salvar."
            );
            setBusy(false);
          }
        };
        return (
          <>
            <header>
              <div>
                <h3>
                  {rename ? "Renomear elemento" : "Salvar em Meus elementos"}
                </h3>
                <p>
                  {rename
                    ? "O elemento continua igual; muda só o nome."
                    : "Fica só na sua conta, pronto para usar em qualquer site seu."}
                </p>
              </div>
            </header>
            <div className="body">
              <label className="sbe-field">
                <span>Nome do elemento</span>
                <input
                  maxLength={80}
                  onChange={e => setName(e.target.value)}
                  onKeyDown={e => {
                    if (e.key === "Enter") void save();
                  }}
                  ref={inputRef}
                  type="text"
                  value={name}
                />
              </label>
              {rename ? null : (
                <Tip
                  items={[
                    "Vai com tudo o que você customizou: textos, cores, tamanhos, posições e efeitos.",
                    ...(partial
                      ? [
                          "Só os itens selecionados aparecem; o resto do bloco fica oculto (dá para mostrar de novo nas Camadas).",
                        ]
                      : []),
                    "Para usar: aba Elementos → Meus elementos → clique no elemento. Vale em todos os seus sites e templates.",
                  ]}
                />
              )}
              {error ? <small className="sbe-error">{error}</small> : null}
            </div>
            <footer>
              <button
                className="sbe-btn"
                onClick={() => leave(() => undefined)}
                type="button"
              >
                Cancelar
              </button>
              <button
                className="sbe-btn dark"
                disabled={busy}
                onClick={() => void save()}
                type="button"
              >
                {busy ? "Salvando…" : rename ? "Renomear" : "Salvar"}
              </button>
            </footer>
          </>
        );
      }}
    </Modal>
  );
}
