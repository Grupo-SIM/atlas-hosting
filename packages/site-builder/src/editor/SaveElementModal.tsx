"use client";

import { useEffect, useRef, useState } from "react";
import {
  CATEGORY_MAX,
  categoryLabel,
  ELEMENT_GROUPS,
  isPresetCategory,
  MINE_LABEL,
  resolveCategory,
} from "./element-groups.js";
import { Tip } from "./fields.js";
import { Modal } from "./Modal.js";

/** Valor do select que abre o campo "Nova categoria". */
const NEW = "\u0000nova";

/**
 * "Salvar em Meus elementos": pede o nome e a categoria do painel Elementos onde ele vai aparecer (uma pronta, uma
 * criada pela pessoa, uma nova, ou "Meus elementos", o padrão). O elemento fica na conta, para usar em qualquer site.
 */
export function SaveElementModal({
  category: initialCategory,
  categoryChoice = false,
  defaultName,
  loadCategories,
  onClose,
  onSave,
  partial,
  rename,
}: {
  /** Categoria atual (ao editar um elemento salvo); sem ela, "Meus elementos". */
  category?: string;
  /**
   * O que está sendo salvo veio do Layout das categorias (mostra os posts da categoria aberta): aparece o switch
   * "Seguir a categoria da página", para o elemento continuar sendo de categoria ou virar comum nas outras páginas.
   */
  categoryChoice?: boolean;
  defaultName: string;
  /** Categorias que a pessoa já criou (as prontas o modal já conhece). */
  loadCategories?: () => Promise<string[]>;
  /** Renomeando um elemento já salvo (título, botão e dicas próprios). */
  rename?: boolean;
  onClose: () => void;
  /**
   * Grava; lança `Error` com a mensagem para a pessoa. `followCategory` só vale com `categoryChoice`; `category` é a
   * do painel Elementos (`undefined` = "Meus elementos").
   */
  onSave: (
    name: string,
    followCategory: boolean,
    category: string | undefined
  ) => Promise<void>;
  /** Salvando só alguns itens de um bloco (recorte). */
  partial: boolean;
}) {
  const [name, setName] = useState(defaultName);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [follow, setFollow] = useState(true);
  const [custom, setCustom] = useState<string[]>([]);
  const [pick, setPick] = useState(initialCategory ?? "");
  const [newName, setNewName] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);
  const newRef = useRef<HTMLInputElement>(null);
  useEffect(() => inputRef.current?.select(), []);
  useEffect(() => {
    if (!loadCategories) return;
    let alive = true;
    loadCategories()
      .then(list => {
        if (alive) setCustom(list);
      })
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, [loadCategories]);
  useEffect(() => {
    if (pick === NEW) newRef.current?.focus();
  }, [pick]);
  // A categoria atual, se for uma criada pela pessoa, aparece mesmo antes da lista chegar.
  const mine =
    initialCategory &&
    !isPresetCategory(initialCategory) &&
    !custom.includes(initialCategory)
      ? [initialCategory, ...custom]
      : custom;
  const title = rename ? "Editar elemento" : "Salvar em Meus elementos";
  return (
    <Modal className="sbe-confirm" label={title} onClose={onClose}>
      {({ leave }) => {
        const save = async () => {
          const clean = name.trim();
          if (!clean) {
            setError("Dê um nome para achar depois.");
            return;
          }
          if (pick === NEW && !newName.trim()) {
            setError("Dê um nome para a nova categoria.");
            newRef.current?.focus();
            return;
          }
          const category =
            pick === NEW ? resolveCategory(newName, mine) : pick || undefined;
          setBusy(true);
          setError("");
          try {
            await onSave(clean.slice(0, 80), follow, category);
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
                <h3>{title}</h3>
                <p>
                  {rename
                    ? "O elemento continua igual; muda só o nome e a categoria."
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
              <label className="sbe-field">
                <span>Categoria</span>
                <select onChange={e => setPick(e.target.value)} value={pick}>
                  <option value="">{MINE_LABEL} (padrão)</option>
                  <optgroup label="Categorias do painel">
                    {ELEMENT_GROUPS.map(g => (
                      <option key={g.id} value={g.id}>
                        {g.label}
                      </option>
                    ))}
                  </optgroup>
                  {mine.length ? (
                    <optgroup label="Suas categorias">
                      {mine.map(c => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                    </optgroup>
                  ) : null}
                  <option value={NEW}>+ Nova categoria…</option>
                </select>
              </label>
              {pick === NEW ? (
                <label className="sbe-field">
                  <span>Nome da nova categoria</span>
                  <input
                    maxLength={CATEGORY_MAX}
                    onChange={e => setNewName(e.target.value)}
                    onKeyDown={e => {
                      if (e.key === "Enter") void save();
                    }}
                    placeholder="Ex.: Banners de campanha"
                    ref={newRef}
                    type="text"
                    value={newName}
                  />
                </label>
              ) : null}
              {categoryChoice && !rename ? (
                <div className="sbe-field sbe-switch">
                  <div className="sbe-line">
                    <span>Seguir a categoria da página</span>
                    <button
                      aria-checked={follow}
                      aria-label="Seguir a categoria da página"
                      className={follow ? "sbe-toggle on" : "sbe-toggle"}
                      onClick={() => setFollow(f => !f)}
                      role="switch"
                      type="button"
                    >
                      <span />
                    </button>
                  </div>
                  <Tip
                    items={[
                      "Ligado: o elemento continua sendo de categoria — mostra os posts da categoria da página onde for usado.",
                      "Desligado: nas outras páginas ele mostra todos os posts, como um bloco comum.",
                      "Dá para trocar depois em “De onde vêm os posts”, com o elemento selecionado.",
                    ]}
                  />
                </div>
              ) : null}
              {rename ? null : (
                <Tip
                  items={[
                    "Vai com tudo o que você customizou: textos, cores, tamanhos, posições e efeitos.",
                    ...(partial
                      ? [
                          "Só os itens selecionados aparecem; o resto do bloco fica oculto (dá para mostrar de novo nas Camadas).",
                        ]
                      : []),
                    `Para usar: aba Elementos → ${pick === NEW ? newName.trim() || "a nova categoria" : categoryLabel(pick || undefined)} → clique no elemento. Vale em todos os seus sites e templates.`,
                    "A categoria é só sua: as que você cria aparecem como abas novas no painel Elementos.",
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
                {busy ? "Salvando…" : "Salvar"}
              </button>
            </footer>
          </>
        );
      }}
    </Modal>
  );
}
