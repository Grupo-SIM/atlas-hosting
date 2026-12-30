"use client";

import { type ReactNode, useEffect, useRef, useState } from "react";
import type { AdFrame, AdSpec } from "../blocks/ads.js";
import { NetworkGlyph } from "../blocks/helpers.js";
import {
  iconMatches,
  LINK_ICON_GROUPS,
  LINK_ICONS,
  NO_ICON,
} from "../blocks/link-icons.js";
import { type FieldDef, fieldVisible } from "../blocks/types.js";
import {
  isVideoFile,
  isYouTubeChannelId,
  parseMediaSource,
  type YouTubeChannel,
} from "../blocks/youtube.js";
import {
  IMAGE_FORMATS,
  imageFormatError,
  isHeicFile,
  mediaKindOf,
  SHRINK_SOURCE_MB,
  UPLOAD_LIMIT_MB,
  uploadLimitMb,
  uploadSizeError,
  VIDEO_FORMATS,
} from "../upload-limits.js";
import { SHRINK_WIDTH } from "../upload-shrink.js";
import { AdPreviewDialog } from "./AdPreviewDialog.js";
import { ratioLabel } from "./ad-crop.js";
import { Icon } from "./icons.js";
import { ColorField } from "./inspector-controls.js";
import { LinkInput } from "./LinkInput.js";
import { linkProblem, mediaUrlProblem, normalizeLink } from "./link-rules.js";
import { Modal } from "./Modal.js";

/** Confere o canal no YouTube e devolve o ID `UC…` e o nome. Lança `Error` com mensagem para a pessoa. */
export type ResolveChannel = (
  input: string
) => Promise<{ id: string; name: string }>;

type Values = Record<string, unknown>;

/** Campo genérico do painel de propriedades, dirigido pelo `FieldDef` do bloco. */
/** Texto corrido → tópicos (uma frase ou uma linha por tópico). */
export function splitTopics(text: string): string[] {
  return text
    .split(/\n+|(?<=[.!?])\s+(?=[A-ZÁÉÍÓÚÂÊÔÃÕÇ0-9“"(])/)
    .map(t => t.trim())
    .filter(Boolean);
}

/**
 * Explicação recolhida atrás de um ⓘ: o painel mostra só o título e o campo; quem precisa do detalhe abre e lê
 * em tópicos. Texto simples vira tópicos sozinho (uma frase por tópico); `items` dá os tópicos prontos.
 */
export function Tip({
  children,
  items,
  label = "Como funciona",
  open,
}: {
  children?: ReactNode;
  items?: ReactNode[];
  label?: string;
  open?: boolean;
}) {
  const list =
    items ?? (typeof children === "string" ? splitTopics(children) : null);
  return (
    <details className="sbe-tip" open={open}>
      <summary>
        <Icon name="info" size={13} />
        {label}
        <Icon className="chev" name="chevron-down" size={11} />
      </summary>
      {list ? (
        <ol>
          {list.map((t, i) => (
            // biome-ignore lint/suspicious/noArrayIndexKey: lista fixa de tópicos, a ordem é a do texto
            <li key={i}>{t}</li>
          ))}
        </ol>
      ) : (
        <div>{children}</div>
      )}
    </details>
  );
}

/** Altura máxima da caixa de texto (px): acima disso, rolagem dentro dela. */
const TEXTAREA_MAX = 360;

/** Caixa de texto que abre do tamanho do texto (até `TEXTAREA_MAX`, depois rola por dentro) e cresce ao digitar. */
function AutoTextarea({
  label,
  onChange,
  value,
}: {
  label?: string;
  onChange: (value: string) => void;
  value: string;
}) {
  const ref = useRef<HTMLTextAreaElement>(null);
  const fit = () => {
    const el = ref.current;
    // Escondida (seção do painel fechada): mede quando aparecer (o observador abaixo chama de novo).
    if (!el?.offsetParent) return;
    el.style.height = "auto";
    // +2 = a borda (o scrollHeight não conta).
    const full = el.scrollHeight + 2;
    el.style.height = `${Math.min(full, TEXTAREA_MAX)}px`;
    el.style.overflowY = full > TEXTAREA_MAX ? "auto" : "hidden";
  };
  // biome-ignore lint/correctness/useExhaustiveDependencies: mede de novo quando o texto muda
  useEffect(fit, [value]);
  // Painel aberto ou com outra largura: o texto quebra em outras linhas, então mede de novo.
  // biome-ignore lint/correctness/useExhaustiveDependencies: um observador só, na montagem
  useEffect(() => {
    const el = ref.current;
    if (!(el && typeof ResizeObserver !== "undefined")) return;
    let width = -1;
    const ro = new ResizeObserver(([entry]) => {
      const w = Math.round(entry?.contentRect.width ?? 0);
      if (w === width) return;
      width = w;
      fit();
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return (
    <textarea
      aria-label={label}
      onChange={e => onChange(e.target.value)}
      ref={ref}
      rows={2}
      value={value}
    />
  );
}

export function FieldInput({
  adSpec,
  field,
  frame,
  hideLabel,
  ideal,
  onChange,
  onFramed,
  onProp,
  onResolveChannel,
  onUpload,
  value,
  values,
}: {
  /** Mídia de espaço de anúncio: mostra o tamanho ideal e a prévia do corte antes de enviar. */
  adSpec?: AdSpec;
  field: FieldDef;
  /** Mídia de anúncio: enquadramento (zoom e posição) guardado no item. */
  frame?: AdFrame;
  /** Sem o título em cima (ex.: o texto do post em "Conteúdo do item", onde a caixa já diz o que é). */
  hideLabel?: boolean;
  /** Imagem: tamanho (px) do lugar onde ela aparece no canvas — o ⓘ "Tamanho e formatos" diz o ideal para ele. */
  ideal?: { h: number; w: number };
  onChange: (value: unknown) => void;
  /** Mídia de anúncio: grava a mídia e o enquadramento juntos (sem isso, o modal da prévia não ajusta o zoom). */
  onFramed?: (src: string, frame: AdFrame | undefined) => void;
  /** Campo `modal`: grava outro campo do bloco (os do modal). Sem isso (e `values`), o botão do modal não aparece. */
  onProp?: (key: string, value: unknown) => void;
  onResolveChannel?: ResolveChannel;
  onUpload?: (file: File) => Promise<string>;
  value: unknown;
  /** Campo `modal`: todos os valores do bloco (com os padrões). */
  values?: Values;
}) {
  const str =
    typeof value === "string" ? value : value == null ? "" : String(value);

  if (field.kind === "switch") {
    const on = str === "yes";
    return (
      <div className="sbe-field sbe-switch">
        <div className="sbe-line">
          <span>{field.label}</span>
          <button
            aria-checked={on}
            aria-label={field.label}
            className={on ? "sbe-toggle on" : "sbe-toggle"}
            onClick={() => onChange(on ? "no" : "yes")}
            role="switch"
            type="button"
          >
            <span />
          </button>
        </div>
        {field.help ? <Tip>{field.help}</Tip> : null}
      </div>
    );
  }

  if (field.kind === "modal") {
    return onProp && values ? (
      <FieldsModal
        field={field}
        onProp={onProp}
        onResolveChannel={onResolveChannel}
        onUpload={onUpload}
        values={values}
      />
    ) : null;
  }

  if (field.kind === "list") {
    return (
      <ListField
        adSpec={adSpec}
        field={field}
        onChange={onChange}
        onResolveChannel={onResolveChannel}
        onUpload={onUpload}
        value={value}
      />
    );
  }

  if (field.kind === "checklist") {
    const options = field.options ?? [];
    const known = new Set(options.map(o => o.value));
    // Só conta o que ainda é opção (ex.: página excluída sai da lista sozinha).
    const picked = Array.isArray(value)
      ? (value as unknown[]).filter(
          (v): v is string => typeof v === "string" && known.has(v)
        )
      : [];
    const toggle = (v: string) =>
      onChange(
        picked.includes(v) ? picked.filter(p => p !== v) : [...picked, v]
      );
    return (
      <fieldset className="sbe-field sbe-checklist">
        <legend>{field.label}</legend>
        <label>
          <input
            checked={picked.length === 0}
            onChange={() => onChange([])}
            type="checkbox"
          />
          {field.allLabel ?? "Todas"}
        </label>
        {options.map(o => (
          <label key={o.value}>
            <input
              checked={picked.includes(o.value)}
              onChange={() => toggle(o.value)}
              type="checkbox"
            />
            {o.label}
          </label>
        ))}
        {field.help ? <small>{field.help}</small> : null}
      </fieldset>
    );
  }

  if (field.kind === "icon")
    return <IconField field={field} onChange={onChange} value={str} />;

  if (field.kind === "youtubeChannel") {
    const channel =
      value && typeof value === "object"
        ? (value as Partial<YouTubeChannel>)
        : {};
    return (
      <ChannelField
        field={field}
        onChange={onChange}
        onResolve={onResolveChannel}
        value={{
          id: channel.id ?? "",
          input: channel.input ?? "",
          name: channel.name ?? "",
        }}
      />
    );
  }

  if (field.kind === "image" || field.kind === "media") {
    return (
      <ImageField
        adSpec={adSpec}
        field={field}
        frame={frame}
        ideal={ideal}
        media={field.kind === "media" || field.key !== "favicon"}
        onChange={onChange}
        onFramed={onFramed}
        onUpload={onUpload}
        value={str}
      />
    );
  }

  // Link de navegação: `div` (não `label`), senão clicar no título do campo ligaria/desligaria o switch.
  if (field.kind === "url" && isNavLink(field))
    return (
      <div className="sbe-field">
        <span>{field.label}</span>
        <LinkInput onChange={onChange} value={str} />
        {field.help ? <Tip label="Ajuda">{field.help}</Tip> : null}
      </div>
    );

  // Cor: nome e um quadradinho só, como em todo o painel (`div`, senão clicar no nome abriria o seletor).
  if (field.kind === "color")
    return (
      <div className="sbe-field">
        <ColorField
          label={field.label}
          onChange={onChange}
          reset="Tirar a cor"
          value={str}
        />
        {field.help ? <Tip label="Ajuda">{field.help}</Tip> : null}
      </div>
    );

  return (
    // biome-ignore lint/a11y/noLabelWithoutControl: o controle muda conforme o tipo do campo
    <label className="sbe-field">
      {hideLabel ? null : <span>{field.label}</span>}
      {field.kind === "textarea" ? (
        <AutoTextarea
          label={hideLabel ? field.label : undefined}
          onChange={onChange}
          value={str}
        />
      ) : field.kind === "select" ? (
        <select onChange={e => onChange(e.target.value)} value={str}>
          {field.options?.map(o => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
          {field.customLabel && !field.options?.some(o => o.value === str) ? (
            <option value={str}>{field.customLabel}</option>
          ) : null}
        </select>
      ) : field.kind === "number" ? (
        <input
          onChange={e => onChange(Number(e.target.value))}
          type="number"
          value={str}
        />
      ) : field.kind === "url" ? (
        <>
          <input
            aria-invalid={Boolean(linkProblem(str))}
            onBlur={() => {
              const fixed = normalizeLink(str);
              if (fixed !== str) onChange(fixed);
            }}
            onChange={e => onChange(e.target.value)}
            type="text"
            value={str}
          />
          {linkProblem(str) ? (
            <small className="sbe-fielderr">{linkProblem(str)}</small>
          ) : null}
        </>
      ) : (
        <input
          onChange={e => onChange(e.target.value)}
          type="text"
          value={str}
        />
      )}
      {field.help ? <Tip label="Ajuda">{field.help}</Tip> : null}
      {field.optionHelp?.[str] ? (
        <Tip items={field.optionHelp[str].split("\n").filter(Boolean)} />
      ) : null}
    </label>
  );
}

/**
 * Campo `icon`: o ícone escolhido e, ao clicar, a galeria (redes e ícones gerais, `blocks/link-icons.ts`) com busca.
 * Vazio = automático (a rede pelo link do item); `none` = sem ícone. Escolher fecha a galeria.
 */
function IconField({
  field,
  onChange,
  value,
}: {
  field: FieldDef;
  onChange: (value: unknown) => void;
  value: string;
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const current = LINK_ICONS.find(i => i.id === value);
  const pick = (id: string) => {
    onChange(id);
    setOpen(false);
    setQuery("");
  };
  return (
    <div className="sbe-field sbe-iconfield">
      <span>{field.label}</span>
      <button
        aria-expanded={open}
        className="sbe-iconpick"
        onClick={() => setOpen(o => !o)}
        type="button"
      >
        <i>
          {current ? (
            <NetworkGlyph net={current} size={16} />
          ) : value === NO_ICON ? (
            <Icon name="x" size={14} />
          ) : (
            <Icon name="sparkles" size={14} />
          )}
        </i>
        <span>
          {current?.label ??
            (value === NO_ICON ? "Sem ícone" : "Automático (pelo link)")}
        </span>
        <Icon name={open ? "chevron-down" : "chevron-right"} size={13} />
      </button>
      {open ? (
        <div className="sbe-icongal">
          <input
            aria-label="Buscar ícone"
            onChange={e => setQuery(e.target.value)}
            placeholder="Buscar (ex.: instagram, agenda, loja)"
            type="text"
            value={query}
          />
          <div className="sbe-icongal-opts">
            <button
              className={!current && value !== NO_ICON ? "on" : ""}
              onClick={() => pick("")}
              type="button"
            >
              Automático
            </button>
            <button
              className={value === NO_ICON ? "on" : ""}
              onClick={() => pick(NO_ICON)}
              type="button"
            >
              Sem ícone
            </button>
          </div>
          {LINK_ICON_GROUPS.map(g => {
            const icons = g.icons.filter(i => iconMatches(i, query));
            if (!icons.length) return null;
            return (
              <div key={g.label}>
                <small>{g.label}</small>
                <div className="sbe-icongrid">
                  {icons.map(i => (
                    <button
                      aria-label={i.label}
                      className={i.id === value ? "on" : ""}
                      key={i.id}
                      onClick={() => pick(i.id)}
                      style={{ color: i.color }}
                      title={i.label}
                      type="button"
                    >
                      <NetworkGlyph net={i} size={18} />
                    </button>
                  ))}
                </div>
              </div>
            );
          })}
          {LINK_ICON_GROUPS.every(
            g => !g.icons.some(i => iconMatches(i, query))
          ) ? (
            <p className="sbe-hint">Nenhum ícone com esse nome.</p>
          ) : null}
        </div>
      ) : null}
      {field.help ? <Tip label="Ajuda">{field.help}</Tip> : null}
    </div>
  );
}

/**
 * Campo `url` que é um link de navegação (botão, logo, card, banner…): ganha o switch "Página ou categoria do site".
 * Endereços que não são para onde o visitante vai — vídeo do YouTube/Vimeo, a URL que recebe um formulário, mapa
 * incorporado, telefone, endereço de busca — continuam só texto.
 */
export function isNavLink(field: Pick<FieldDef, "key" | "label">): boolean {
  // Vídeo (YouTube/Vimeo, .mp4), destino de formulário, mapa incorporado, telefone e busca não são páginas.
  if (/video|loader|action|embed|phone/i.test(field.key)) return false;
  return !/^(v[ií]deo|link do v[ií]deo|telefone)|recebe|formul[áa]rio envia/i.test(
    field.label.trim()
  );
}

/** Imagem: arrastar e soltar ou clicar para enviar, ou colar a URL. */
/** Nome de um item da lista quando fechado: o primeiro texto preenchido (título, nome…), senão "Item N". */
function itemTitle(item: Values, fields: FieldDef[], index: number): string {
  for (const f of fields) {
    if (f.kind !== "text" && f.kind !== "textarea") continue;
    const v = item[f.key];
    if (typeof v === "string" && v.trim())
      return v.replace(/\s+/g, " ").trim().slice(0, 60);
  }
  return `Item ${index + 1}`;
}

/**
 * Campo `list`: cada item começa fechado, só com o nome (o painel não vira uma parede de campos); clicar abre os
 * campos e os botões de ordem, duplicar e remover. Item novo ou duplicado já abre; ao mover, continua aberto.
 */
function ListField({
  adSpec,
  field,
  onChange,
  onResolveChannel,
  onUpload,
  value,
}: {
  adSpec?: AdSpec;
  field: FieldDef;
  onChange: (value: unknown) => void;
  onResolveChannel?: ResolveChannel;
  onUpload?: (file: File) => Promise<string>;
  value: unknown;
}) {
  const items = Array.isArray(value) ? (value as Values[]) : [];
  const itemFields = field.itemFields ?? [];
  const [open, setOpen] = useState<Set<number>>(() => new Set());
  const toggle = (index: number) =>
    setOpen(prev => {
      const next = new Set(prev);
      if (next.has(index)) next.delete(index);
      else next.add(index);
      return next;
    });
  /** Reposiciona os itens abertos depois de mover/inserir/remover (`map`: índice antigo → novo, ou -1). */
  const remap = (map: (i: number) => number, extra?: number) =>
    setOpen(prev => {
      const next = new Set<number>();
      for (const i of prev) {
        const j = map(i);
        if (j >= 0) next.add(j);
      }
      if (extra !== undefined) next.add(extra);
      return next;
    });
  const update = (index: number, key: string, v: unknown) =>
    onChange(items.map((it, i) => (i === index ? { ...it, [key]: v } : it)));
  const patch = (index: number, p: Values) =>
    onChange(items.map((it, i) => (i === index ? { ...it, ...p } : it)));
  const move = (index: number, by: -1 | 1) => {
    const copy = [...items];
    const [moved] = copy.splice(index, 1);
    if (moved) copy.splice(index + by, 0, moved);
    onChange(copy);
    remap(i => (i === index ? index + by : i === index + by ? index : i));
  };
  return (
    <div className="sbe-list">
      {items.map((item, index) => {
        const isOpen = open.has(index);
        return (
          <div
            className={isOpen ? "sbe-list-item open" : "sbe-list-item"}
            // biome-ignore lint/suspicious/noArrayIndexKey: itens da lista não têm id estável
            key={index}
          >
            <button
              aria-expanded={isOpen}
              className="sbe-list-head"
              onClick={() => toggle(index)}
              type="button"
            >
              <span>{itemTitle(item, itemFields, index)}</span>
              <Icon
                name={isOpen ? "chevron-down" : "chevron-right"}
                size={13}
              />
            </button>
            {isOpen ? (
              <>
                {itemFields
                  .filter(f => fieldVisible(f, item))
                  .map(f => (
                    <FieldInput
                      adSpec={adSpec}
                      field={f}
                      frame={
                        adSpec && f.kind === "media"
                          ? (item.frame as AdFrame | undefined)
                          : undefined
                      }
                      key={f.key}
                      onChange={v => update(index, f.key, v)}
                      onFramed={
                        adSpec && f.kind === "media"
                          ? (src, frame) =>
                              patch(index, { [f.key]: src, frame })
                          : undefined
                      }
                      onResolveChannel={onResolveChannel}
                      onUpload={onUpload}
                      value={item[f.key]}
                    />
                  ))}
                <div className="sbe-row">
                  <button
                    disabled={index === 0}
                    onClick={() => move(index, -1)}
                    type="button"
                  >
                    ↑
                  </button>
                  <button
                    disabled={index === items.length - 1}
                    onClick={() => move(index, 1)}
                    type="button"
                  >
                    ↓
                  </button>
                  <button
                    onClick={() => {
                      onChange([
                        ...items.slice(0, index + 1),
                        structuredClone(item),
                        ...items.slice(index + 1),
                      ]);
                      remap(i => (i > index ? i + 1 : i), index + 1);
                    }}
                    type="button"
                  >
                    Duplicar
                  </button>
                  <button
                    onClick={() => {
                      onChange(items.filter((_, i) => i !== index));
                      remap(i => (i === index ? -1 : i > index ? i - 1 : i));
                    }}
                    type="button"
                  >
                    Remover
                  </button>
                </div>
              </>
            ) : null}
          </div>
        );
      })}
      <button
        onClick={() => {
          onChange([
            ...items,
            Object.fromEntries(
              itemFields.map(f => [
                f.key,
                f.kind === "number"
                  ? 0
                  : f.kind === "checklist"
                    ? []
                    : f.kind === "youtubeChannel"
                      ? { id: "", input: "", name: "" }
                      : f.kind === "select"
                        ? (f.options?.[0]?.value ?? "")
                        : "",
              ])
            ),
          ]);
          remap(i => i, items.length);
        }}
        type="button"
      >
        + Adicionar item
      </button>
    </div>
  );
}

/** Campo `modal`: botão que abre um modal com explicações (`guide`) e outros campos do bloco (`itemFields`). */
function FieldsModal({
  field,
  onProp,
  onResolveChannel,
  onUpload,
  values,
}: {
  field: FieldDef;
  onProp: (key: string, value: unknown) => void;
  onResolveChannel?: ResolveChannel;
  onUpload?: (file: File) => Promise<string>;
  values: Values;
}) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button
        className="sbe-btn sbe-modal-open"
        onClick={() => setOpen(true)}
        type="button"
      >
        {field.label}
      </button>
      {open ? (
        <Modal
          className="sbe-confirm sbe-fieldsmodal"
          label={field.label}
          onClose={() => setOpen(false)}
        >
          {({ leave }) => (
            <>
              <header>
                <div>
                  <h3>{field.label}</h3>
                  {field.help ? <p>{field.help}</p> : null}
                </div>
              </header>
              <div className="body">
                {(field.guide ?? []).map(g => (
                  <section className="sbe-fieldguide" key={g.title}>
                    <h4>{g.title}</h4>
                    <ul>
                      {g.items.map(item => (
                        <li key={item}>{item}</li>
                      ))}
                    </ul>
                  </section>
                ))}
                {(field.itemFields ?? [])
                  .filter(f => fieldVisible(f, values))
                  .map(f => (
                    <FieldInput
                      field={f}
                      key={f.key}
                      onChange={v => onProp(f.key, v)}
                      onResolveChannel={onResolveChannel}
                      onUpload={onUpload}
                      value={values[f.key]}
                    />
                  ))}
              </div>
              <footer>
                <button
                  className="sbe-btn"
                  onClick={() => leave(() => undefined)}
                  type="button"
                >
                  Pronto
                </button>
              </footer>
            </>
          )}
        </Modal>
      ) : null}
    </>
  );
}

/**
 * Tamanho para enviar: o dobro do lugar (telas de alta densidade), até 2000 px de largura, na mesma proporção,
 * arredondado de 10 em 10.
 */
export function idealPx(size: { h: number; w: number }): {
  h: number;
  w: number;
} {
  const k = Math.min(2, 2000 / Math.max(1, size.w));
  const r = (v: number) => Math.max(10, Math.round((v * k) / 10) * 10);
  return { h: r(size.h), w: r(size.w) };
}

function ImageField({
  adSpec,
  field,
  frame,
  ideal,
  media = false,
  onChange,
  onFramed,
  onUpload,
  value,
}: {
  /** Espaço de anúncio: tamanho ideal embaixo do campo e prévia do corte antes de enviar. */
  adSpec?: AdSpec;
  field: FieldDef;
  /** Enquadramento (zoom e posição) da mídia de anúncio. */
  frame?: AdFrame;
  ideal?: { h: number; w: number };
  /** Grava mídia + enquadramento; trocar a mídia (colar outra URL, remover) volta ao enquadramento padrão. */
  onFramed?: (src: string, frame: AdFrame | undefined) => void;
  /** Aceita também vídeo (anúncios). */
  media?: boolean;
  onChange: (value: unknown) => void;
  onUpload?: (file: File) => Promise<string>;
  value: string;
}) {
  const [uploading, setUploading] = useState(false);
  const [over, setOver] = useState(false);
  const [error, setError] = useState("");
  const picker = useRef<HTMLInputElement>(null);
  // Mídia de anúncio escolhida e ainda não enviada: a prévia do corte pergunta se a pessoa quer usar.
  const [staged, setStaged] = useState<{ file: File; url: string } | null>(
    null
  );
  const [viewing, setViewing] = useState(false);
  useEffect(
    () => () => {
      if (staged) URL.revokeObjectURL(staged.url);
    },
    [staged]
  );

  const setSrc = (src: string, framed?: AdFrame) =>
    onFramed ? onFramed(src, framed) : onChange(src);

  /** Envia e grava; `true` se deu certo. */
  const upload = async (file: File, framed?: AdFrame): Promise<boolean> => {
    if (!onUpload) return false;
    setUploading(true);
    setError("");
    try {
      setSrc(await onUpload(file), framed);
      return true;
    } catch (err) {
      setError(err instanceof Error ? err.message : "Falha no envio");
      return false;
    } finally {
      setUploading(false);
    }
  };

  const send = async (file: File | undefined) => {
    if (!(file && onUpload)) return;
    const kind = mediaKindOf(file);
    if (!kind || (kind === "video" && !media)) {
      setError(
        media ? "Envie uma imagem ou um vídeo." : "Envie um arquivo de imagem."
      );
      return;
    }
    const badFormat = kind === "image" ? imageFormatError(file) : null;
    if (badFormat) {
      setError(badFormat);
      return;
    }
    // Passou do limite: avisa agora, sem gastar o envio (o servidor também recusa).
    const tooBig = uploadSizeError(file, kind);
    if (tooBig) {
      setError(tooBig);
      return;
    }
    // Espaço de anúncio com foto HEIC (iPhone): o navegador não mostra o arquivo antes do envio. Envia primeiro (o
    // servidor converte) e abre a prévia do corte com a imagem já convertida.
    if (adSpec && isHeicFile(file)) {
      if (await upload(file)) setViewing(true);
      return;
    }
    // Espaço de anúncio: mostra como a mídia fica cortada antes de enviar.
    if (adSpec) {
      setError("");
      setStaged({ file, url: URL.createObjectURL(file) });
      return;
    }
    await upload(file);
  };

  return (
    <div className="sbe-field">
      <span>{field.label}</span>
      {onUpload ? (
        <>
          {/* Com imagem: ela própria é o alvo (hover ou clique troca). Sem imagem: área de envio. */}
          <button
            className={[
              value ? "sbe-imgdrop has" : "sbe-drop",
              over ? "over" : "",
            ].join(" ")}
            onClick={() => picker.current?.click()}
            onDragLeave={() => setOver(false)}
            onDragOver={e => {
              e.preventDefault();
              setOver(true);
            }}
            onDrop={e => {
              e.preventDefault();
              setOver(false);
              void send(e.dataTransfer.files[0]);
            }}
            type="button"
          >
            {value && media && isVideoFile(value) ? (
              <video
                className="sbe-thumb"
                muted
                preload="metadata"
                src={value}
              />
            ) : value && media && parseMediaSource(value) ? (
              <span
                className="sbe-thumb"
                style={{
                  alignItems: "center",
                  display: "flex",
                  justifyContent: "center",
                }}
              >
                {(() => {
                  const m = parseMediaSource(value);
                  return m?.kind === "embed" ? `Vídeo do ${m.title}` : "Vídeo";
                })()}
              </span>
            ) : value ? (
              <img alt="" className="sbe-thumb" src={value} />
            ) : null}
            {value ? (
              <span className="cover">
                <Icon name="upload" size={18} />
                <b>
                  {uploading
                    ? "Enviando..."
                    : media
                      ? "Trocar mídia"
                      : "Trocar imagem"}
                </b>
              </span>
            ) : (
              <>
                <Icon name="upload" size={20} />
                <b>
                  {uploading
                    ? "Enviando..."
                    : over
                      ? "Solte para enviar"
                      : "Arraste e solte aqui"}
                </b>
                <small>ou clique para enviar</small>
              </>
            )}
          </button>
          <input
            accept={
              media ? "image/*,.heic,.heif,video/*" : "image/*,.heic,.heif"
            }
            hidden
            onChange={e => {
              const file = e.target.files?.[0];
              e.target.value = "";
              void send(file);
            }}
            ref={picker}
            type="file"
          />
          <Tip
            items={[
              ...(adSpec
                ? [
                    <>
                      Tamanho ideal:{" "}
                      <b>
                        {adSpec.w} × {adSpec.h} px
                      </b>{" "}
                      ({ratioLabel(adSpec.w, adSpec.h)})
                    </>,
                    ...(adSpec.note ? [adSpec.note] : []),
                    "O que passar das bordas é cortado, a partir do centro.",
                  ]
                : ideal
                  ? [
                      <>
                        Tamanho ideal aqui:{" "}
                        <b>
                          {idealPx(ideal).w} × {idealPx(ideal).h} px
                        </b>{" "}
                        ({ratioLabel(ideal.w, ideal.h)})
                      </>,
                      "Medido no lugar onde a imagem aparece, nesta tela. Outra proporção é cortada; o enquadramento escolhe a parte que aparece.",
                    ]
                  : []),
              `Imagens: ${IMAGE_FORMATS}`,
              `Fotos JPG, PNG e WebP: até ${SHRINK_SOURCE_MB} MB (sobem reduzidas para ${SHRINK_WIDTH}px de largura, como ficam no site) · GIF, SVG e HEIC: até ${UPLOAD_LIMIT_MB.image} MB`,
              ...(media
                ? [`Vídeos: até ${UPLOAD_LIMIT_MB.video} MB · ${VIDEO_FORMATS}`]
                : []),
            ]}
            label="Tamanho e formatos"
          />
        </>
      ) : null}
      <input
        onChange={e => setSrc(e.target.value)}
        placeholder={
          media
            ? "ou cole a URL da imagem/vídeo (ou link do Instagram, TikTok, YouTube…)"
            : "ou cole a URL da imagem"
        }
        type="text"
        value={value}
      />
      {mediaUrlProblem(value) ? (
        <small className="sbe-fielderr">{mediaUrlProblem(value)}</small>
      ) : null}
      {value ? (
        <div className="sbe-row" style={{ justifyContent: "flex-start" }}>
          {adSpec && !parseMediaSource(value)?.kind?.startsWith("embed") ? (
            <button
              className="sbe-btn"
              onClick={() => setViewing(true)}
              type="button"
            >
              <Icon name="eye" size={13} />
              {onFramed ? "Ajustar zoom e posição" : "Ver como fica o corte"}
            </button>
          ) : null}
          <button
            className="sbe-btn danger"
            onClick={() => setSrc("")}
            type="button"
          >
            <Icon name="trash-2" size={13} />
            {media ? "Remover mídia" : "Remover imagem"}
          </button>
        </div>
      ) : null}
      {error ? <small className="sbe-error">{error}</small> : null}
      {adSpec && staged ? (
        <AdPreviewDialog
          busy={uploading}
          fileLimitMb={uploadLimitMb(
            staged.file,
            mediaKindOf(staged.file) === "video" ? "video" : "image"
          )}
          fileSize={staged.file.size}
          isVideo={mediaKindOf(staged.file) === "video"}
          mode="confirm"
          onClose={() => setStaged(null)}
          onConfirm={async framed => {
            await upload(staged.file, framed);
            setStaged(null);
          }}
          spec={adSpec}
          src={staged.url}
        />
      ) : null}
      {adSpec && viewing && value ? (
        <AdPreviewDialog
          frame={frame}
          isVideo={isVideoFile(value)}
          mode="view"
          onClose={() => setViewing(false)}
          onSave={onFramed ? framed => onFramed(value, framed) : undefined}
          spec={adSpec}
          src={value}
        />
      ) : null}
    </div>
  );
}

/** Canal do YouTube: cola o link, @usuario ou ID e o editor confere e mostra o nome do canal. */
/** Campo do canal do YouTube (link, @usuario ou ID): confere no YouTube e guarda ID e nome. */
export function ChannelField({
  field,
  onChange,
  onResolve,
  value,
}: {
  field: FieldDef;
  onChange: (value: unknown) => void;
  onResolve?: ResolveChannel;
  value: YouTubeChannel;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const resolve = async (raw: string) => {
    const input = raw.trim();
    if (!input) return;
    setBusy(true);
    setError("");
    try {
      if (onResolve) {
        const found = await onResolve(input);
        onChange({ id: found.id, input, name: found.name });
      } else if (isYouTubeChannelId(input)) {
        onChange({ id: input, input, name: "" });
      } else {
        throw new Error("Cole o ID do canal (começa com UC).");
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Não achei esse canal.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="sbe-field">
      <span>{field.label}</span>
      <div className="sbe-row">
        <input
          onChange={e => {
            setError("");
            onChange({ id: "", input: e.target.value, name: "" });
          }}
          onKeyDown={e => {
            if (e.key !== "Enter") return;
            e.preventDefault();
            void resolve(value.input);
          }}
          onPaste={e => {
            const text = e.clipboardData.getData("text");
            if (!text.trim()) return;
            e.preventDefault();
            onChange({ id: "", input: text.trim(), name: "" });
            void resolve(text);
          }}
          placeholder="Cole o link do canal ou @usuario"
          style={{ flex: 1 }}
          type="text"
          value={value.input}
        />
        <button
          className="sbe-btn"
          disabled={busy || !value.input.trim()}
          onClick={() => void resolve(value.input)}
          type="button"
        >
          {busy ? "Buscando..." : "Buscar"}
        </button>
      </div>
      {value.id ? (
        <small className="sbe-chan-ok">
          ✓ {value.name || "Canal encontrado"}
        </small>
      ) : null}
      {error ? <small className="sbe-error">{error}</small> : null}
    </div>
  );
}
