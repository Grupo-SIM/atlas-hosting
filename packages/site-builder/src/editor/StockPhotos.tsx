"use client";

import {
  type DragEvent,
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";
import { Tip } from "./fields.js";
import { Icon } from "./icons.js";
import type {
  MediaItem,
  StockLibrary,
  StockPhoto,
  StockSource,
} from "./types.js";

const asItem = (source: StockSource, photo: StockPhoto): MediaItem => ({
  at: "",
  copy: source.copy,
  key: `${source.id}:${photo.id}`,
  kind: "image",
  name: photo.title,
  size: 0,
  url: photo.url,
});

/**
 * Banco de fotos grátis dentro da aba Mídia (as grátis, Pexels, Unsplash): busca, clique ou arraste para o site, como as mídias da
 * conta. A busca só sai no Enter ou na lupa: os bancos limitam quantas podem ser feitas por hora, somando todo mundo.
 */
export function StockPhotos({
  onDragStart,
  onDragEnd,
  onPick,
  source,
  stock,
}: {
  onDragEnd: () => void;
  onDragStart: (e: DragEvent<HTMLElement>, item: MediaItem) => void;
  onPick: (item: MediaItem) => void;
  source: StockSource;
  stock: StockLibrary;
}) {
  const [text, setText] = useState("");
  const [query, setQuery] = useState("");
  const [items, setItems] = useState<StockPhoto[]>([]);
  const [page, setPage] = useState(1);
  const [more, setMore] = useState(false);
  const [busy, setBusy] = useState(true);
  const [error, setError] = useState("");
  // Só a última busca pedida vale: a de antes pode chegar depois.
  const turn = useRef(0);

  const load = useCallback(
    async (q: string, n: number) => {
      const mine = ++turn.current;
      setBusy(true);
      setError("");
      try {
        const res = await stock.search(source.id, q, n);
        if (mine !== turn.current) return;
        setItems(list => {
          if (n === 1) return res.items;
          const seen = new Set(list.map(p => p.id));
          return [...list, ...res.items.filter(p => !seen.has(p.id))];
        });
        setPage(n);
        setMore(res.more);
      } catch (e) {
        if (mine !== turn.current) return;
        if (n === 1) setItems([]);
        setError(
          e instanceof Error ? e.message : "Não foi possível buscar as fotos."
        );
      } finally {
        if (mine === turn.current) setBusy(false);
      }
    },
    [source.id, stock]
  );

  // Ao abrir (e ao trocar de banco), as fotos em alta ou a mesma busca.
  useEffect(() => {
    void load(query, 1);
    return () => {
      turn.current++;
    };
  }, [load, query]);

  const free = source.id === "livres";
  const prompt = free ? "Buscar fotos grátis" : `Buscar no ${source.label}`;

  return (
    <>
      <form
        className="sbe-search"
        onSubmit={e => {
          e.preventDefault();
          const next = text.trim();
          if (next === query) void load(next, 1);
          else setQuery(next);
        }}
      >
        <button aria-label="Buscar" className="sbe-stock-go" type="submit">
          <Icon name="search" size={14} />
        </button>
        <input
          aria-label={prompt}
          enterKeyHint="search"
          maxLength={80}
          onChange={e => {
            setText(e.target.value);
            // Limpou o campo (o × do navegador): volta para as fotos em alta.
            if (!e.target.value) setQuery("");
          }}
          placeholder={prompt}
          type="search"
          value={text}
        />
      </form>
      <Tip
        items={[
          "Escreva o que procura e aperte Enter.",
          "Clique na foto para pôr no bloco selecionado, ou arraste até o lugar.",
          "Com uma foto do site selecionada, clicar troca ela.",
          ...(free
            ? [
                "São de domínio livre: use à vontade, sem pagar e sem precisar dar crédito.",
                "A foto que você usa fica guardada em Minhas.",
              ]
            : []),
          ...(source.id === "unsplash"
            ? ["No Unsplash, buscar em inglês traz mais resultados."]
            : []),
        ]}
      />
      {error ? <p className="sbe-fielderr">{error}</p> : null}
      <div className="sbe-media-grid">
        {items.map(photo => {
          const item = asItem(source, photo);
          return (
            // biome-ignore lint/a11y/noStaticElementInteractions: o cartão só é arrastável; o clique é no botão de dentro
            <div
              className="sbe-media-item"
              draggable
              key={photo.id}
              onDragEnd={e => {
                onDragEnd();
                if (e.dataTransfer.dropEffect !== "none")
                  stock.used(source.id, photo);
              }}
              onDragStart={e => onDragStart(e, item)}
              title={photo.title}
            >
              <button
                className="sbe-media-pick"
                onClick={() => {
                  onPick(item);
                  stock.used(source.id, photo);
                }}
                type="button"
              >
                <img
                  alt={photo.title}
                  draggable={false}
                  loading="lazy"
                  src={photo.thumb}
                />
              </button>
              <a
                className="sbe-stock-by"
                draggable={false}
                href={photo.authorUrl}
                rel="noopener noreferrer"
                target="_blank"
                title={
                  photo.author
                    ? `Foto de ${photo.author} no ${source.label}`
                    : `Ver a foto no ${source.by ?? source.label}`
                }
              >
                {photo.author ?? photo.title}
              </a>
            </div>
          );
        })}
      </div>
      {busy ? (
        <p className="sbe-media-note">Buscando fotos…</p>
      ) : items.length === 0 && !error ? (
        <p className="sbe-media-note">Nenhuma foto encontrada.</p>
      ) : more ? (
        <button
          className="sbe-stock-more"
          onClick={() => void load(query, page + 1)}
          type="button"
        >
          Carregar mais
        </button>
      ) : null}
      <a
        className="sbe-stock-src"
        href={source.url}
        rel="noopener noreferrer"
        target="_blank"
      >
        Fotos do {source.by ?? source.label}
        <Icon name="external-link" size={11} />
      </a>
    </>
  );
}
