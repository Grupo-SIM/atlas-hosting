"use client";

import {
  type CSSProperties,
  type ReactNode,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import type { BlockStyle } from "../model/style.js";
import { type FontFile, fontStack, fontWeights } from "../renderer/fonts.js";
import { UPLOAD_LIMIT_MB } from "../upload-limits.js";
import { useFontSample } from "./font-preview.js";
import {
  documentFonts,
  FONT_STYLES,
  type FontStyleGroup,
  fontsOfStyle,
  POPULAR_FONTS,
  readRecentFonts,
  recommendedFonts,
  saveRecentFont,
  searchFonts,
  WEIGHT_LABELS,
} from "./font-styles.js";
import { useFontUpload } from "./font-upload.js";
import { Icon, type IconName } from "./icons.js";
import {
  DOCUMENT_STYLES,
  TEXT_EFFECTS,
  TEXT_PAIRS,
  type TextPreset,
} from "./text-presets.js";

/** A linha está (ou quase) à vista na lista? Fica `true` depois da primeira vez. */
function useSeen<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  const [seen, setSeen] = useState(false);
  useEffect(() => {
    if (seen || !ref.current) return;
    const watch = new IntersectionObserver(
      hits => {
        if (hits.some(h => h.isIntersecting)) setSeen(true);
      },
      { rootMargin: "160px" }
    );
    watch.observe(ref.current);
    return () => watch.disconnect();
  }, [seen]);
  return [ref, seen] as const;
}

/** Um peso da fonte, desenhado nele mesmo. */
function WeightRow({
  name,
  on,
  onPick,
  own,
  weight,
}: {
  name: string;
  on: boolean;
  onPick: () => void;
  own: boolean;
  weight: number;
}) {
  const label = WEIGHT_LABELS[weight] ?? String(weight);
  const family = useFontSample(name, { extra: label, own, weight });
  return (
    <button
      aria-pressed={on}
      className={on ? "sbf-pick sbf-weight on" : "sbf-pick sbf-weight"}
      onClick={onPick}
      style={{ fontFamily: family, fontWeight: weight }}
      type="button"
    >
      <span>{label}</span>
      {on ? <Icon name="check" size={14} /> : null}
    </button>
  );
}

/** Nome da fonte (tirado do nome da família) desenhado nela, com a amostra "AaBbCc" e a seta dos pesos. */
function FontRow({
  name,
  on,
  onPick,
  own,
  weight,
}: {
  name: string;
  on: boolean;
  onPick: (weight?: number) => void;
  own: boolean;
  /** Peso que o texto mostra agora (marca a linha certa quando é esta fonte). */
  weight?: number;
}) {
  const [ref, seen] = useSeen<HTMLDivElement>();
  const [open, setOpen] = useState(false);
  const family = useFontSample(name, { own, visible: seen });
  const weights = own ? [] : fontWeights(name);
  return (
    <div className="sbf-item" ref={ref}>
      <div className={on ? "sbf-row on" : "sbf-row"}>
        {weights.length > 1 ? (
          <button
            aria-expanded={open}
            aria-label={`Pesos da fonte ${name}`}
            className="sbf-more"
            onClick={() => setOpen(o => !o)}
            title="Ver os pesos"
            type="button"
          >
            <Icon name="chevron-right" size={13} />
          </button>
        ) : (
          <i className="sbf-more" />
        )}
        <button
          aria-pressed={on}
          className="sbf-pick"
          onClick={() => onPick()}
          style={{ fontFamily: family }}
          title={name}
          type="button"
        >
          <span>{name}</span>
          {on ? <Icon name="check" size={14} /> : null}
          <i>AaBbCc</i>
        </button>
      </div>
      {open
        ? weights.map(w => (
            <WeightRow
              key={w}
              name={name}
              on={on && w === weight}
              onPick={() => onPick(w)}
              own={own}
              weight={w}
            />
          ))
        : null}
    </div>
  );
}

function StyleChip({
  group,
  on,
  onPick,
}: {
  group: FontStyleGroup;
  on: boolean;
  onPick: () => void;
}) {
  const family = useFontSample(group.sample, { extra: group.label });
  return (
    <button
      aria-pressed={on}
      className={on ? "on" : ""}
      onClick={onPick}
      style={{ fontFamily: family }}
      type="button"
    >
      {group.label}
    </button>
  );
}

/** Texto do estilo na letra dele. As fontes fora do site vêm como amostra. */
function StyleRow({
  onPick,
  preset,
  second,
  size,
}: {
  onPick: () => void;
  preset: TextPreset;
  /** Combinação: a segunda linha, na fonte do texto. */
  second?: string;
  size: number;
}) {
  const text = second ? preset.name : String(preset.saved.block.props.text);
  const shown = second ? text.split(" + ")[0] : preset.name;
  const [title, body] = preset.fonts;
  const st = preset.saved.block.style ?? {};
  const weight = Number(st.fontWeight ?? 400);
  const a = useFontSample(title ?? "", {
    extra: `${text}${shown}`,
    visible: Boolean(title),
    weight,
  });
  const b = useFontSample(body ?? title ?? "", {
    extra: second,
    visible: Boolean(second),
  });
  const { fontSize: _s, lineHeight: _l, padding: _p, ...rest } = st;
  return (
    <button
      className={`sbf-style ${preset.id}`}
      onClick={onPick}
      title={preset.name}
      type="button"
    >
      <span
        style={{
          ...(rest as CSSProperties),
          fontFamily: title ? a : String(st.fontFamily),
          fontSize: size,
          textAlign: "left",
        }}
      >
        {shown}
      </span>
      {second ? <small style={{ fontFamily: b }}>{second}</small> : null}
    </button>
  );
}

const Group = ({
  children,
  icon,
  title,
}: {
  children: ReactNode;
  icon: IconName;
  title: string;
}) => (
  <section className="sbf-sec">
    <h4>
      <Icon name={icon} size={14} />
      {title}
    </h4>
    {children}
  </section>
);

/**
 * Painel "Fonte", como o do Canva: busca por nome ou estilo, estilos em botões e as fontes do documento, recomendadas,
 * usadas recentemente e populares, cada uma desenhada nela mesma. Vale para o texto selecionado (`target: "item"`) ou
 * para o site inteiro (`"site"`).
 */
export function FontPanel({
  current,
  custom,
  onClose,
  onPick,
  onPickPair,
  onPickStyle,
  onReset,
  onTheme,
  onUploadFont,
  ready,
  site,
  target,
  theme,
  weight,
}: {
  /** Fonte que o texto (ou o site) mostra agora. */
  current?: string;
  custom: FontFile[];
  onClose: () => void;
  onPick: (family: string, weight?: number) => void;
  /** Site inteiro: fonte dos títulos e a dos textos. */
  onPickPair: (heading: string, body: string) => void;
  /** Texto selecionado: estilo pronto (fonte, tamanho, peso, efeito). */
  onPickStyle: (style: BlockStyle, name: string) => void;
  /** O texto tem uma fonte só dele: volta à do site. */
  onReset?: () => void;
  onTheme: (patch: Record<string, string>, what: string) => void;
  onUploadFont?: (file: File) => Promise<FontFile>;
  /** Há um texto para mudar? Sem ele a lista fica à vista, com o aviso. */
  ready: boolean;
  site: { theme: Record<string, string> };
  target: "item" | "site";
  theme: { body: string; heading: string };
  weight?: number;
}) {
  const [tab, setTab] = useState<"fonts" | "styles">("fonts");
  const [query, setQuery] = useState("");
  const [style, setStyle] = useState("");
  const [recent, setRecent] = useState<string[]>([]);
  // Depois de montar: no servidor não há `localStorage`.
  useEffect(() => setRecent(readRecentFonts()), []);
  const own = useMemo(() => new Set(custom.map(c => c.name)), [custom]);
  const pick = (name: string, w?: number) => {
    onPick(fontStack(name), w);
    setRecent(saveRecentFont(name));
  };
  const { busy, error, upload } = useFontUpload({
    custom,
    onDone: name => {
      if (ready) pick(name);
    },
    onTheme,
    onUploadFont,
  });
  const inDocument = useMemo(
    () => documentFonts(site, theme, custom),
    [site, theme.body, theme.heading, custom]
  );
  const found = useMemo(
    () =>
      query.trim()
        ? searchFonts(query, custom)
        : style
          ? fontsOfStyle(style)
          : null,
    [query, style, custom]
  );
  const known = new Set(POPULAR_FONTS);
  const row = (group: string) => (name: string) => (
    <FontRow
      key={`${group}-${name}`}
      name={name}
      on={name === current}
      onPick={w => pick(name, w)}
      own={own.has(name)}
      weight={weight}
    />
  );
  const vars = {
    "--sb-font-body": theme.body,
    "--sb-font-heading": theme.heading,
  } as CSSProperties;

  return (
    <div className="sbf" style={vars}>
      <div className="sbf-head">
        <h3>{target === "site" ? "Fonte do site" : "Fonte"}</h3>
        <button aria-label="Fechar" onClick={onClose} type="button">
          <Icon name="x" size={16} />
        </button>
      </div>
      <div className="sbf-tabs" role="tablist">
        {(
          [
            ["fonts", "Fonte"],
            ["styles", target === "site" ? "Combinações" : "Estilos de texto"],
          ] as const
        ).map(([id, label]) => (
          <button
            aria-selected={tab === id}
            className={tab === id ? "on" : ""}
            key={id}
            onClick={() => setTab(id)}
            role="tab"
            type="button"
          >
            {label}
          </button>
        ))}
      </div>
      {ready ? null : (
        <p className="sbf-hint">Selecione um texto no site para mudar.</p>
      )}
      {tab === "fonts" ? (
        <>
          <div className="sbf-top">
            <label className="sbl-search">
              <Icon name="search" size={14} />
              <input
                aria-label="Buscar fonte por nome ou estilo"
                onChange={e => setQuery(e.target.value)}
                placeholder="Experimente “Caligrafia” ou “Open Sans”"
                spellCheck={false}
                type="text"
                value={query}
              />
              {query ? (
                <button
                  aria-label="Limpar a busca"
                  className="sbf-clear"
                  onClick={() => setQuery("")}
                  type="button"
                >
                  <Icon name="x" size={13} />
                </button>
              ) : null}
            </label>
            <div className="sbf-chips">
              {FONT_STYLES.map(g => (
                <StyleChip
                  group={g}
                  key={g.id}
                  on={!query.trim() && style === g.id}
                  onPick={() => {
                    setQuery("");
                    setStyle(s => (s === g.id && !query.trim() ? "" : g.id));
                  }}
                />
              ))}
            </div>
          </div>
          <div className="sbf-list" key={found ? "busca" : "tudo"}>
            {onReset && !found ? (
              <button className="sbf-reset" onClick={onReset} type="button">
                <Icon name="undo-2" size={12} />
                Voltar à fonte do site
              </button>
            ) : null}
            {found ? (
              found.length ? (
                found.map(row("busca"))
              ) : (
                <p className="sbl-empty">Nenhuma fonte com esse nome.</p>
              )
            ) : (
              <>
                {inDocument.length ? (
                  <Group icon="file-text" title="Fontes do documento">
                    {inDocument.map(row("doc"))}
                  </Group>
                ) : null}
                <Group icon="sparkles" title="Fontes recomendadas">
                  {recommendedFonts(inDocument).map(row("rec"))}
                </Group>
                {recent.some(f => known.has(f) || own.has(f)) ? (
                  <Group icon="clock" title="Usadas recentemente">
                    {recent
                      .filter(f => known.has(f) || own.has(f))
                      .map(row("uso"))}
                  </Group>
                ) : null}
                <Group icon="star" title="Fontes populares">
                  {POPULAR_FONTS.map(row("pop"))}
                </Group>
              </>
            )}
          </div>
          {onUploadFont ? (
            <div className="sbf-foot">
              <label
                className="sbe-btn"
                title={`Até ${UPLOAD_LIMIT_MB.font} MB (.woff2, .woff, .ttf ou .otf)`}
              >
                <Icon name="upload" size={14} />
                {busy ? "Enviando…" : "Enviar uma fonte"}
                <input
                  accept=".woff2,.woff,.ttf,.otf"
                  disabled={busy}
                  hidden
                  onChange={e => {
                    void upload(e.target.files?.[0]);
                    e.target.value = "";
                  }}
                  type="file"
                />
              </label>
              {error ? <p className="sbe-fielderr">{error}</p> : null}
            </div>
          ) : null}
        </>
      ) : (
        <div className="sbf-list">
          {target === "site" ? (
            <Group icon="type" title="Título e texto">
              {TEXT_PAIRS.map(p => (
                <StyleRow
                  key={p.id}
                  onPick={() => {
                    const [a = "", b = a] = p.fonts;
                    onPickPair(fontStack(a), fontStack(b));
                  }}
                  preset={p}
                  second={`Textos em ${p.fonts[1] ?? p.fonts[0]}`}
                  size={22}
                />
              ))}
            </Group>
          ) : (
            <>
              <Group icon="file-text" title="Estilos do documento">
                {DOCUMENT_STYLES.map(p => (
                  <StyleRow
                    key={p.id}
                    onPick={() =>
                      onPickStyle(p.saved.block.style as BlockStyle, p.name)
                    }
                    preset={p}
                    size={Math.min(
                      28,
                      Math.max(12, Number(p.saved.block.style?.fontSize) * 0.6)
                    )}
                  />
                ))}
              </Group>
              <Group icon="sparkles" title="Com efeito">
                {TEXT_EFFECTS.map(p => (
                  <StyleRow
                    key={p.id}
                    onPick={() =>
                      onPickStyle(p.saved.block.style as BlockStyle, p.name)
                    }
                    preset={p}
                    size={22}
                  />
                ))}
              </Group>
            </>
          )}
        </div>
      )}
    </div>
  );
}

/** Botão que abre o painel "Fonte": o nome da fonte de agora, desenhado nela. */
export function FontButton({
  className = "sbf-open",
  name,
  on,
  onClick,
  own,
}: {
  className?: string;
  name: string;
  /** O painel está aberto. */
  on?: boolean;
  onClick: () => void;
  own?: boolean;
}) {
  const family = useFontSample(name, { own });
  return (
    <button
      aria-expanded={on}
      aria-label={`Fonte: ${name}`}
      className={className}
      onClick={onClick}
      title="Escolher a fonte"
      type="button"
    >
      <span style={{ fontFamily: family }}>{name}</span>
      <Icon name="chevron-down" size={12} />
    </button>
  );
}
