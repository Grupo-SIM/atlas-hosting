"use client";

import { type CSSProperties, type DragEvent, useMemo, useState } from "react";
import {
  type FontFile,
  fontStack,
  fontStylesheet,
  SITE_FONTS,
} from "../renderer/fonts.js";
import { UPLOAD_LIMIT_MB } from "../upload-limits.js";
import { type DraggedElement, ELEMENT_DRAG_TYPE } from "./ElementsPanel.js";
import { useFontUpload } from "./font-upload.js";
import { Icon } from "./icons.js";
import {
  matchesText,
  matchFonts,
  TEXT_DEFAULTS,
  TEXT_EFFECTS,
  TEXT_PAIRS,
  TEXT_PLAIN,
  TEXT_PRESETS,
  type TextPreset,
  textInFont,
} from "./text-presets.js";
import type { SavedElement } from "./types.js";

/** Endereço do CSS com estas fontes (só as que o site oferece). */
const sheet = (fonts: readonly string[]) =>
  fonts.length
    ? fontStylesheet({
        sample: fonts.map(fontStack),
        theme: {},
      } as { theme: Record<string, string> })
    : null;

/** O estilo do texto pronto na miniatura, no tamanho que cabe nela. */
const sample = (
  style: Record<string, string | number> | undefined,
  size: number
): CSSProperties => {
  const { fontSize: _size, padding: _pad, ...rest } = style ?? {};
  return { ...(rest as CSSProperties), fontSize: size };
};

/**
 * Aba Texto (como a do Canva): caixa de texto, estilos padrão nas fontes do site, textos com efeito e combinações de
 * fontes. Um clique põe o texto solto no meio da parte visível do site, já em edição; arrastar põe onde soltar.
 */
export function TextPanel({
  custom,
  onAi,
  onDrag,
  onInsert,
  onTheme,
  onUploadFont,
  theme,
}: {
  /** Fontes enviadas pela pessoa ("Minhas fontes"). */
  custom: FontFile[];
  /** Abre a aba IA; sem isso o botão não aparece. */
  onAi?: () => void;
  onDrag?: (item: DraggedElement | null) => void;
  onInsert: (el: SavedElement) => void;
  onTheme: (patch: Record<string, string>, what: string) => void;
  onUploadFont?: (file: File) => Promise<FontFile>;
  /** Fontes do tema já resolvidas: a do título e a do texto. */
  theme: { body: string; heading: string };
}) {
  const [query, setQuery] = useState("");
  const [brand, setBrand] = useState(true);
  const { busy, error, upload } = useFontUpload({
    custom,
    onTheme,
    onUploadFont,
  });
  const q = query.trim();
  const fonts = q ? matchFonts(SITE_FONTS, q) : [];
  const mine = q
    ? matchFonts(
        custom.map(c => c.name),
        q
      )
    : [];
  const shown = (list: TextPreset[]) =>
    q ? list.filter(p => matchesText(p, q)) : list;
  const defaults = shown(TEXT_DEFAULTS);
  const effects = shown(TEXT_EFFECTS);
  const pairs = shown(TEXT_PAIRS);

  const presetSheet = useMemo(
    () => sheet([...new Set(TEXT_PRESETS.flatMap(p => p.fonts))]),
    []
  );
  // As outras fontes só baixam quando a pessoa busca.
  const searchSheet = useMemo(() => (q ? sheet(SITE_FONTS) : null), [q]);

  /** Clique e arrasto de um texto do painel. */
  const use = (p: TextPreset) => ({
    draggable: true,
    onClick: () => onInsert(p.saved),
    onDragEnd: () => onDrag?.(null),
    onDragStart: (e: DragEvent<HTMLElement>) => {
      e.dataTransfer.effectAllowed = "copy";
      e.dataTransfer.setData(ELEMENT_DRAG_TYPE, "1");
      onDrag?.({ saved: p.saved });
    },
    title: `Adicionar: ${p.name} (clique, ou arraste até o site)`,
    type: "button" as const,
  });
  const vars = {
    "--sb-font-body": theme.body,
    "--sb-font-heading": theme.heading,
  } as CSSProperties;
  const fontRow = (name: string) => (
    <button
      {...use(textInFont(name, fontStack(name)))}
      className="sbt-row"
      key={name}
      style={{ fontFamily: fontStack(name), fontSize: 18 }}
    >
      {name}
    </button>
  );
  const none =
    q &&
    !(
      fonts.length ||
      mine.length ||
      defaults.length ||
      effects.length ||
      pairs.length
    );

  return (
    <div className="sbe-scroll">
      {presetSheet ? <link href={presetSheet} rel="stylesheet" /> : null}
      {searchSheet ? <link href={searchSheet} rel="stylesheet" /> : null}
      <div className="sbl sbt" style={vars}>
        <div className="sbl-top">
          <label className="sbl-search">
            <Icon name="search" size={14} />
            <input
              aria-label="Buscar fontes e combinações"
              onChange={e => setQuery(e.target.value)}
              placeholder="Buscar fontes e combinações"
              type="text"
              value={query}
            />
          </label>
          <button {...use(TEXT_PLAIN)} className="sbt-main">
            <Icon name="type" size={16} />
            Adicionar uma caixa de texto
          </button>
          {onAi ? (
            <button className="sbt-ai" onClick={onAi} type="button">
              <Icon name="sparkles" size={15} />
              Escrever com a IA
            </button>
          ) : null}
        </div>

        {none ? (
          <p className="sbl-empty sbt-none">Nenhuma fonte com esse nome.</p>
        ) : null}

        {q ? null : (
          <section className="sbt-sec">
            <button
              aria-expanded={brand}
              className="sbt-brand"
              onClick={() => setBrand(b => !b)}
              type="button"
            >
              Fontes da marca
              <Icon name="chevron-down" size={14} />
            </button>
            {brand ? (
              <>
                {custom.map(c => fontRow(c.name))}
                {onUploadFont ? (
                  <label
                    className="sbt-row sbt-upload"
                    title={`Até ${UPLOAD_LIMIT_MB.font} MB (.woff2, .woff, .ttf ou .otf)`}
                  >
                    {busy ? "Enviando…" : "Adicione as fontes da sua marca"}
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
                ) : null}
                {error ? <p className="sbe-fielderr">{error}</p> : null}
              </>
            ) : null}
          </section>
        )}

        {mine.length + fonts.length > 0 ? (
          <section className="sbt-sec">
            <h4>Fontes</h4>
            {[...mine, ...fonts].map(fontRow)}
          </section>
        ) : null}

        {defaults.length ? (
          <section className="sbt-sec">
            <h4>Estilos de texto padrão</h4>
            {defaults.map(p => (
              <button
                {...use(p)}
                className="sbt-row"
                key={p.id}
                style={{
                  ...sample(
                    p.saved.block.style,
                    p.id === "title" ? 25 : p.id === "subtitle" ? 17 : 13
                  ),
                  textAlign: "left",
                }}
              >
                {p.name}
              </button>
            ))}
          </section>
        ) : null}

        {effects.length ? (
          <section className="sbt-sec">
            <h4>Textos com efeito</h4>
            <div className="sbt-grid">
              {effects.map(p => (
                <button
                  {...use(p)}
                  aria-label={p.name}
                  className={`sbt-card ${p.id}`}
                  key={p.id}
                >
                  <span
                    style={sample(
                      p.saved.block.style,
                      p.id === "fx-marker" ? 15 : 21
                    )}
                  >
                    {String(p.saved.block.props.text)}
                  </span>
                </button>
              ))}
            </div>
          </section>
        ) : null}

        {pairs.length ? (
          <section className="sbt-sec">
            <h4>Combinações de fontes</h4>
            <div className="sbt-grid">
              {pairs.map(p => (
                <button
                  {...use(p)}
                  aria-label={p.name}
                  className="sbt-card pair"
                  key={p.id}
                >
                  <span style={sample(p.saved.block.style, 20)}>
                    {String(p.saved.block.props.text)}
                  </span>
                  <span style={sample(p.saved.block.elStyles?.["1.2"], 10)}>
                    {String(p.saved.block.props.text2)}
                  </span>
                </button>
              ))}
            </div>
          </section>
        ) : null}
      </div>
    </div>
  );
}
