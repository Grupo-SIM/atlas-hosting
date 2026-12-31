"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { ICONS, iconValueSvg, isIconPath } from "../model/icon-set.js";
import {
  loadIconPacks,
  type PackId,
  type PackRow,
  packValue,
} from "./icon-packs/index.js";
import { Icon, type IconName } from "./icons.js";
import { Modal } from "./Modal.js";
import type { MediaItem } from "./types.js";

/** Ícone guardado no item (`i:<nome>`, `fa:…` ou o endereço de uma imagem) desenhado no painel. */
export function LibIcon({
  size = 18,
  value,
}: {
  size?: number;
  value: string;
}) {
  const svg = useMemo(() => iconValueSvg(value, "currentColor"), [value]);
  if (!svg)
    return value ? (
      // biome-ignore lint/performance/noImgElement: pacote sem Next; é a miniatura de um ícone enviado
      <img
        alt=""
        className="sbe-libicon"
        src={value}
        style={{ height: size, objectFit: "contain", width: size }}
      />
    ) : null;
  return (
    <span
      aria-hidden="true"
      className="sbe-libicon"
      // biome-ignore lint/security/noDangerouslySetInnerHtml: desenho da biblioteca; o traço passa pelo formato fixo de `iconValueSvg`
      dangerouslySetInnerHTML={{ __html: svg }}
      style={{ height: size, width: size }}
    />
  );
}

type Shelf = "" | "linha" | "meus" | PackId;

const SHELVES: { icon: IconName; id: Shelf; label: string }[] = [
  { icon: "list-filter", id: "", label: "Todos os ícones" },
  { icon: "flag", id: "regular", label: "Font Awesome - Regular" },
  { icon: "star", id: "solid", label: "Font Awesome - Sólidos" },
  { icon: "globe", id: "brands", label: "Font Awesome - Marcas" },
  { icon: "pencil", id: "linha", label: "Traço fino" },
];

interface Tile {
  label: string;
  /** Texto da busca, sem acento: nome em português e o original. */
  search: string;
  shelf: Shelf;
  value: string;
}

/** Quantos ícones entram de cada vez na grade: desenhar os 2 mil de uma vez trava a abertura. */
const PAGE = 210;
/** Arquivo da conta que entra em "Minhas bibliotecas": SVG, ou imagem leve (foto fica de fora). */
const OWN_MAX = 80 * 1024;

const plain = (s: string) =>
  s
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();

const LINE: Tile[] = Object.entries(ICONS).map(([name, def]) => ({
  label: def.label,
  search: plain(`${def.label} ${name} ${def.group}`),
  shelf: "linha",
  value: `i:${name}`,
}));

const packTiles = (shelf: PackId, rows: PackRow[]): Tile[] =>
  rows.map(row => ({
    label: row[0],
    search: plain(`${row[0]} ${row[1]}`),
    shelf,
    value: packValue(row),
  }));

const isOwnIcon = (m: MediaItem) =>
  m.kind === "image" && (/\.svg(\?|$)/i.test(m.url) || m.size <= OWN_MAX);

const ownTile = (label: string, url: string): Tile => ({
  label,
  search: plain(label),
  shelf: "meus",
  value: url,
});

const byLabel = (a: Tile, b: Tile) => a.label.localeCompare(b.label, "pt-BR");

/** O nome combina quando tem todas as palavras da busca; o que começa com ela vem antes. */
const searchTiles = (tiles: Tile[], q: string): Tile[] => {
  const words = plain(q.trim()).split(/\s+/).filter(Boolean);
  if (!words.length) return tiles;
  const first = words[0] ?? "";
  const found = tiles.filter(t => words.every(w => t.search.includes(w)));
  return [
    ...found.filter(t => t.search.startsWith(first)),
    ...found.filter(t => !t.search.startsWith(first)),
  ];
};

/**
 * Biblioteca de ícones, no jeito do Elementor: coleções à esquerda, busca e grade à direita. Clicar escolhe, "Inserir"
 * (ou dois cliques) coloca no item.
 */
export function IconLibrary({
  loadOwn,
  onClose,
  onPick,
  onUpload,
  value = "",
}: {
  /** Arquivos da conta: os que servem de ícone aparecem em "Minhas bibliotecas". */
  loadOwn?: () => Promise<MediaItem[]>;
  onClose: () => void;
  onPick: (value: string) => void;
  onUpload?: (file: File) => Promise<string>;
  value?: string;
}) {
  const [q, setQ] = useState("");
  const [shelf, setShelf] = useState<Shelf>(
    value && !value.startsWith("i:") && !isIconPath(value) ? "meus" : ""
  );
  const [picked, setPicked] = useState(value);
  const [packs, setPacks] = useState<Tile[] | null>(null);
  const [own, setOwn] = useState<Tile[]>([]);
  const [error, setError] = useState("");
  const [sending, setSending] = useState(false);
  const [shown, setShown] = useState(PAGE);
  const grid = useRef<HTMLDivElement>(null);
  const loadOwnRef = useRef(loadOwn);

  useEffect(() => {
    let on = true;
    loadIconPacks().then(
      p =>
        on &&
        setPacks([
          ...packTiles("solid", p.solid),
          ...packTiles("regular", p.regular),
          ...packTiles("brands", p.brands),
        ]),
      () => {
        if (!on) return;
        setPacks([]);
        setError("Não deu para carregar os ícones do Font Awesome.");
      }
    );
    loadOwnRef.current?.().then(
      items =>
        on &&
        setOwn(now => [
          ...now,
          ...items.filter(isOwnIcon).map(m => ownTile(m.name, m.url)),
        ]),
      () => undefined
    );
    return () => {
      on = false;
    };
  }, []);

  const all = useMemo(() => [...LINE, ...(packs ?? [])].sort(byLabel), [packs]);
  const list = useMemo(
    () =>
      searchTiles(
        shelf === "meus" ? own : all.filter(t => !shelf || t.shelf === shelf),
        q
      ),
    [all, own, q, shelf]
  );

  const restart = () => {
    setShown(PAGE);
    if (grid.current) grid.current.scrollTop = 0;
  };
  const openShelf = (id: Shelf) => {
    setShelf(id);
    restart();
  };

  const upload = async (file: File) => {
    if (!onUpload) return;
    setError("");
    setSending(true);
    try {
      const url = await onUpload(file);
      setOwn(now => [
        ownTile(file.name.replace(/\.[^.]+$/, ""), url),
        ...now.filter(t => t.value !== url),
      ]);
      setQ("");
      openShelf("meus");
      setPicked(url);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Não deu para enviar o ícone."
      );
    } finally {
      setSending(false);
    }
  };

  return (
    <Modal
      className="sbe-iconlib"
      label="Biblioteca de ícones"
      onClose={onClose}
    >
      {({ close, leave }) => {
        const insert = (v: string) => leave(() => onPick(v));
        return (
          <>
            <header>
              <h3>
                <Icon name="library-big" size={17} />
                Biblioteca de ícones
              </h3>
              <button aria-label="Fechar" onClick={close} type="button">
                <Icon name="x" size={18} />
              </button>
            </header>
            <div className="sbe-iconlib-main">
              <nav className="sbe-iconlib-side">
                {SHELVES.map(s => (
                  <button
                    className={shelf === s.id ? "on" : ""}
                    key={s.id || "todos"}
                    onClick={() => openShelf(s.id)}
                    type="button"
                  >
                    <Icon name={s.icon} size={15} />
                    {s.label}
                  </button>
                ))}
                {onUpload || loadOwn ? (
                  <div className="own">
                    <button
                      className={shelf === "meus" ? "on" : ""}
                      onClick={() => openShelf("meus")}
                      type="button"
                    >
                      Minhas bibliotecas
                    </button>
                    {onUpload ? (
                      <label
                        className={sending ? "send busy" : "send"}
                        title="SVG, PNG ou WebP"
                      >
                        {sending ? "Enviando…" : "Enviar"}
                        <input
                          accept="image/svg+xml,image/png,image/webp"
                          disabled={sending}
                          hidden
                          onChange={e => {
                            const file = e.target.files?.[0];
                            e.target.value = "";
                            if (file) void upload(file);
                          }}
                          type="file"
                        />
                      </label>
                    ) : null}
                  </div>
                ) : null}
              </nav>
              <div className="sbe-iconlib-find">
                <label className="sbe-iconlib-search">
                  <input
                    aria-label="Buscar ícone"
                    // biome-ignore lint/a11y/noAutofocus: a busca é o que se usa primeiro ao abrir a biblioteca
                    autoFocus
                    onChange={e => {
                      setQ(e.target.value);
                      restart();
                    }}
                    placeholder="Buscar pelo nome…"
                    type="text"
                    value={q}
                  />
                  <Icon name="search" size={15} />
                </label>
                {error ? <p className="sbe-hint">{error}</p> : null}
                <div
                  className="sbe-iconlib-grid"
                  onScroll={e => {
                    const el = e.currentTarget;
                    if (el.scrollHeight - el.scrollTop - el.clientHeight < 600)
                      setShown(n => (n < list.length ? n + PAGE : n));
                  }}
                  ref={grid}
                >
                  {list.slice(0, shown).map(t => (
                    <button
                      aria-pressed={picked === t.value}
                      className={picked === t.value ? "on" : ""}
                      key={`${t.shelf}-${t.search}-${t.value.slice(0, 60)}`}
                      onClick={() => setPicked(t.value)}
                      onDoubleClick={() => insert(t.value)}
                      title={t.label}
                      type="button"
                    >
                      <LibIcon size={24} value={t.value} />
                      <small>{t.label}</small>
                    </button>
                  ))}
                  {list.length ? null : (
                    <p className="sbe-hint">
                      {packs || shelf === "meus" || shelf === "linha"
                        ? "Nenhum ícone aqui."
                        : "Carregando ícones…"}
                    </p>
                  )}
                </div>
              </div>
            </div>
            <footer>
              <button
                className="sbe-btn dark"
                disabled={!picked}
                onClick={() => insert(picked)}
                type="button"
              >
                Inserir
              </button>
            </footer>
          </>
        );
      }}
    </Modal>
  );
}
