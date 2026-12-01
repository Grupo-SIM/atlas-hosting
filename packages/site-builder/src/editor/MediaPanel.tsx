"use client";

import {
  type DragEvent,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  formatSize,
  imageFormatError,
  mediaKindOf,
  uploadSizeError,
} from "../upload-limits.js";
import { Icon } from "./icons.js";
import type { MediaItem, MediaLibrary } from "./types.js";

/** Tipo usado no arrastar da biblioteca para o canvas (a URL e o tipo do arquivo, em JSON). */
export const MEDIA_DRAG_TYPE = "application/x-sb-media";

/** O que impede o arquivo de ir para a biblioteca; `null` se pode enviar. */
export function fileProblem(file: File): string | null {
  const kind = mediaKindOf(file);
  if (!kind) return `"${file.name}" não é imagem nem vídeo.`;
  if (kind === "image") {
    const bad = imageFormatError(file);
    if (bad) return bad;
  }
  return uploadSizeError(file, kind);
}

type Filter = "all" | "image" | "video";

interface Sending {
  id: number;
  name: string;
}

let sendSeq = 0;

/**
 * "Minhas mídias": tudo o que a conta enviou (imagens e vídeos), para reusar em qualquer site. Arraste um arquivo
 * para dentro de um bloco no site (ele entra onde foi solto) ou clique para pôr no bloco selecionado.
 */
export function MediaPanel({
  library,
  onConfirm,
  onDragItem,
  onPick,
  version = 0,
}: {
  library?: MediaLibrary;
  onConfirm: (req: {
    confirmLabel: string;
    message: string;
    onConfirm: () => void;
    title: string;
  }) => void;
  /** Começou (ou terminou, com `null`) a arrastar um arquivo: o editor mostra a prévia ao encaixar num card. */
  onDragItem?: (item: MediaItem | null) => void;
  onPick: (item: MediaItem) => void;
  /** Muda quando entrou arquivo por fora do painel: recarrega a lista. */
  version?: number;
}) {
  const [items, setItems] = useState<MediaItem[] | null>(null);
  const [error, setError] = useState("");
  const [filter, setFilter] = useState<Filter>("all");
  const [sending, setSending] = useState<Sending[]>([]);
  const [over, setOver] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  const load = useCallback(async () => {
    if (!library) return;
    setError("");
    try {
      setItems(await library.list());
    } catch (e) {
      setItems([]);
      setError(
        e instanceof Error ? e.message : "Não foi possível abrir suas mídias."
      );
    }
  }, [library]);

  // `version` muda quando entrou arquivo por fora do painel: recarrega.
  useEffect(() => {
    void load();
  }, [load, version]);

  const send = async (files: File[]) => {
    if (!library) return;
    const problems: string[] = [];
    for (const file of files) {
      const problem = fileProblem(file);
      if (problem) {
        problems.push(problem);
        continue;
      }
      const job = { id: ++sendSeq, name: file.name };
      setSending(s => [...s, job]);
      try {
        const item = await library.upload(file);
        setItems(list => [
          item,
          ...(list ?? []).filter(i => i.key !== item.key),
        ]);
      } catch (e) {
        problems.push(
          e instanceof Error
            ? e.message
            : `Não foi possível enviar "${file.name}".`
        );
      } finally {
        setSending(s => s.filter(j => j.id !== job.id));
      }
    }
    setError(problems.join(" "));
  };

  const remove = (item: MediaItem) =>
    onConfirm({
      confirmLabel: "Excluir",
      message: `“${item.name}” sai da sua biblioteca. Se ele estiver em algum site, lá ele deixa de aparecer (publique de novo depois de trocar).`,
      onConfirm: async () => {
        try {
          await library?.remove(item.key);
          setItems(list => (list ?? []).filter(i => i.key !== item.key));
        } catch (e) {
          setError(
            e instanceof Error ? e.message : "Não foi possível excluir."
          );
        }
      },
      title: "Excluir da biblioteca?",
    });

  const shown = useMemo(
    () => (items ?? []).filter(i => filter === "all" || i.kind === filter),
    [items, filter]
  );

  const onDrop = (e: DragEvent<HTMLDivElement>) => {
    setOver(false);
    if (!e.dataTransfer.files.length) return;
    e.preventDefault();
    void send(Array.from(e.dataTransfer.files));
  };

  if (!library)
    return (
      <div className="sbe-media">
        <p className="sbe-media-note">
          A biblioteca de mídias aparece quando o site é aberto pelo painel do
          Atlas.
        </p>
      </div>
    );

  return (
    <div
      className={over ? "sbe-media over" : "sbe-media"}
      onDragLeave={e => {
        if (!e.currentTarget.contains(e.relatedTarget as Node)) setOver(false);
      }}
      onDragOver={e => {
        if (!e.dataTransfer.types.includes("Files")) return;
        e.preventDefault();
        setOver(true);
      }}
      onDrop={onDrop}
    >
      <button
        className="sbe-media-up"
        onClick={() => inputRef.current?.click()}
        type="button"
      >
        <Icon name="upload" size={15} />
        Enviar imagens ou vídeos
      </button>
      <input
        accept="image/jpeg,image/png,image/webp,image/gif,image/svg+xml,image/avif,image/heic,image/heif,.heic,.heif,video/mp4,video/webm"
        hidden
        multiple
        onChange={e => {
          const files = Array.from(e.target.files ?? []);
          e.target.value = "";
          void send(files);
        }}
        ref={inputRef}
        type="file"
      />
      <p className="sbe-media-note">
        Ou arraste do computador para cá. Depois, arraste da lista para dentro
        de um bloco no site: ele entra onde você soltar. Clicar põe no bloco
        selecionado.
      </p>

      <div className="sbe-seg sbe-media-filter">
        {(
          [
            ["all", "Tudo"],
            ["image", "Imagens"],
            ["video", "Vídeos"],
          ] as const
        ).map(([value, label]) => (
          <button
            className={filter === value ? "on" : ""}
            key={value}
            onClick={() => setFilter(value)}
            type="button"
          >
            {label}
          </button>
        ))}
      </div>

      {error ? <p className="sbe-fielderr">{error}</p> : null}

      <div className="sbe-media-grid">
        {sending.map(job => (
          <div className="sbe-media-item sending" key={`s${job.id}`}>
            <span>Enviando…</span>
            <b>{job.name}</b>
          </div>
        ))}
        {shown.map(item => (
          // biome-ignore lint/a11y/noStaticElementInteractions: o cartão só é arrastável; o clique é no botão de dentro
          <div
            className="sbe-media-item"
            draggable
            key={item.key}
            onDragEnd={() => onDragItem?.(null)}
            onDragStart={e => {
              onDragItem?.(item);
              e.dataTransfer.effectAllowed = "copy";
              e.dataTransfer.setData(
                MEDIA_DRAG_TYPE,
                JSON.stringify({ kind: item.kind, url: item.url })
              );
              e.dataTransfer.setData("text/uri-list", item.url);
            }}
            title={`${item.name} · ${formatSize(item.size)} — arraste para um bloco ou clique`}
          >
            <button
              className="sbe-media-pick"
              onClick={() => onPick(item)}
              type="button"
            >
              {item.kind === "video" ? (
                <video
                  muted
                  playsInline
                  preload="metadata"
                  src={`${item.url}#t=0.1`}
                />
              ) : (
                <img
                  alt={item.name}
                  draggable={false}
                  loading="lazy"
                  src={item.url}
                />
              )}
              {item.kind === "video" ? (
                <i className="sbe-media-badge">Vídeo</i>
              ) : null}
            </button>
            <button
              aria-label={`Excluir ${item.name}`}
              className="sbe-media-del"
              onClick={() => remove(item)}
              title="Excluir da biblioteca"
              type="button"
            >
              <Icon name="x" size={12} />
            </button>
          </div>
        ))}
      </div>

      {items === null ? (
        <p className="sbe-media-note">Carregando suas mídias…</p>
      ) : items.length === 0 && sending.length === 0 ? (
        <p className="sbe-media-note">
          Nada aqui ainda. Tudo o que você enviar fica guardado na sua conta
          para usar em qualquer site.
        </p>
      ) : shown.length === 0 && sending.length === 0 ? (
        <p className="sbe-media-note">Nenhum arquivo deste tipo.</p>
      ) : null}
    </div>
  );
}
