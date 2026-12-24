"use client";

import {
  createContext,
  Fragment,
  type ReactNode,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  AD_KEYS,
  type AdKey,
  adItemFields,
  adSpec,
  SIDE_COUNT_OPTIONS,
  sideAdCount,
} from "../blocks/ads.js";
import { postPath } from "../blocks/helpers.js";
import { getBlockDefinition } from "../blocks/registry.js";
import { type FieldDef, fieldVisible } from "../blocks/types.js";
import {
  altNameOf,
  type ColorBase,
  type ColorMode,
  colorModeOf,
} from "../model/color-mode.js";
import {
  BLOCK_ANCHOR,
  type Block,
  type Category,
  ENTER_EFFECTS,
  ENTER_LABELS,
  type EnterScreen,
  type Fx,
  HOVER_EFFECTS,
  HOVER_LABELS,
  HOVER_MS,
  type MenuItem,
  type Page,
  POST_SUBTITLE_MAX,
  type Post,
  type PostSource,
  type Site,
  TILT,
} from "../model/index.js";
import {
  FRAME_ZOOM_MAX,
  FRAME_ZOOM_MIN,
  type Frame,
  formatFrame,
  isDefaultFrame,
  parseFrame,
} from "../model/style.js";
import {
  customFonts,
  fontStack,
  SITE_FONTS,
  themeFont,
} from "../renderer/fonts.js";

import { themeVars } from "../renderer/styles.js";
import { VARIANT_TOKENS } from "../renderer/variant-tokens.js";
import { UPLOAD_LIMIT_MB, uploadSizeError } from "../upload-limits.js";
import { ColorPickerButton } from "./ColorPicker.js";
import {
  AnimationControl,
  borderColorPatch,
  ShadowControls,
  VisibilityControls,
} from "./EffectsControls.js";
import { FieldInput, type ResolveChannel, Tip } from "./fields.js";
import { formatTranslate, parseTranslate } from "./free-move.js";
import type { AlignTo } from "./groups.js";
import { Icon, type IconName } from "./icons.js";
import {
  ColorField,
  IconLibrary,
  LibIcon,
  PopRow,
  SidesField,
  StateTabs,
} from "./inspector-controls.js";
import { type ItemLink, LinkField } from "./LinkField.js";
import { LAYER_OPS, type LayerOp } from "./layer-order.js";
import type { LiveColors } from "./live-colors.js";
import { PostSourceControls } from "./PostSourceControls.js";
import { PropField, typedNumber } from "./prop-field.js";
import {
  ALIGNS,
  type Arrange,
  FrameControls,
  type QuickMedia,
} from "./QuickBar.js";
import {
  resetSections,
  setSection,
  usePickedSections,
} from "./section-state.js";
import { resolveSiteItem } from "./site-items.js";
import {
  LETTER_MAX,
  LETTER_MIN,
  LINE_MAX,
  LINE_MIN,
  letterValue,
  lineValue,
  spacingOf,
} from "./text-spacing.js";
import { hasElementOrders } from "./tree.js";

type StyleValue = string | number | undefined;

/** Propriedades da janelinha "Tipografia" (o ↺ dela limpa todas). */
const TYPO_KEYS = [
  "fontFamily",
  "fontSize",
  "fontWeight",
  "letterSpacing",
  "lineHeight",
  "textAlign",
  "textTransform",
] as const;

/** "Tipo de borda", como no Elementor. Padrão = a do modelo. */
const BORDER_TYPES = [
  { label: "Padrão", value: "" },
  { label: "Nenhuma", value: "none" },
  { label: "Sólida", value: "solid" },
  { label: "Dupla", value: "double" },
  { label: "Pontilhada", value: "dotted" },
  { label: "Tracejada", value: "dashed" },
  { label: "Ranhura", value: "groove" },
];

/** Formas da Máscara (Avançado): recortam o item (`clip-path`). */
const MASK_SHAPES = [
  { label: "Nenhuma", value: "" },
  { label: "Círculo", value: "circle(50% at 50% 50%)" },
  { label: "Elipse", value: "ellipse(50% 50% at 50% 50%)" },
  { label: "Losango", value: "polygon(50% 0%, 100% 50%, 50% 100%, 0% 50%)" },
  { label: "Triângulo", value: "polygon(50% 0%, 100% 100%, 0% 100%)" },
  {
    label: "Hexágono",
    value: "polygon(25% 0%, 75% 0%, 100% 50%, 75% 100%, 25% 100%, 0% 50%)",
  },
  {
    label: "Pentágono",
    value: "polygon(50% 0%, 100% 38%, 82% 100%, 18% 100%, 0% 38%)",
  },
  {
    label: "Estrela",
    value:
      "polygon(50% 0%, 61% 35%, 98% 35%, 68% 57%, 79% 91%, 50% 70%, 21% 91%, 32% 57%, 2% 35%, 39% 35%)",
  },
  {
    label: "Cantos cortados",
    value:
      "polygon(12% 0%, 88% 0%, 100% 12%, 100% 88%, 88% 100%, 12% 100%, 0% 88%, 0% 12%)",
  },
];

/** Espelhado (`scale: -1 1`) em cada eixo. */
const parseFlip = (v: unknown) => {
  const [x = "1", y = x] = String(v ?? "")
    .trim()
    .split(/\s+/);
  return { x: Number(x) < 0, y: Number(y) < 0 };
};
const formatFlip = (f: { x: boolean; y: boolean }) =>
  f.x || f.y ? `${f.x ? -1 : 1} ${f.y ? -1 : 1}` : undefined;

/** Aparelhos em que o item some (`hideOn`). */
const hideList = (v: unknown) =>
  String(v ?? "")
    .split(/\s+/)
    .filter((d): d is "desktop" | "mobile" | "tablet" =>
      ["desktop", "mobile", "tablet"].includes(d)
    );

/** Tokens do tema aparecem como swatches; o valor gravado é a variável CSS do site. */
const TOKEN_COLORS = [
  "var(--sb-accent)",
  "var(--sb-fg)",
  "var(--sb-bg)",
  "var(--sb-card)",
  "var(--sb-muted)",
];
const BASE_COLORS = [
  "#ffffff",
  "#0f172a",
  "#94a3b8",
  "#38bdf8",
  "#FFB800",
  "#34d399",
  "#f43f5e",
];
const TEXT_PALETTE = [...TOKEN_COLORS, ...BASE_COLORS];
const BOX_PALETTE = [...TEXT_PALETTE, "transparent"];

const THEME_SWATCHES = {
  accent: ["#5ce1f5", "#22c55e", "#8b5cf6", "#f97316", "#e11d48", "#eab308"],
  bg: ["#030712", "#0b1220", "#111111", "#0f1a14", "#1a1022", "#ffffff"],
  card: ["#0b1437", "#111827", "#1c1c1c", "#13221a", "#24152f", "#f3f4f6"],
  fg: ["#ffffff", "#e5e7eb", "#111827", "#1d1c1a"],
  muted: ["#9fb0d0", "#94a3b8", "#6b7280", "#a8a29e"],
} as const;

/** Ordem no painel: o fundo da página primeiro. */
const THEME_ORDER = ["bg", "fg", "muted", "card", "accent"] as const;

const THEME_LABELS: Record<keyof typeof THEME_SWATCHES, string> = {
  accent: "Cor principal",
  bg: "Fundo da página",
  card: "Superfície (cartões)",
  fg: "Texto",
  muted: "Texto secundário",
};

const num = (v: StyleValue) => {
  const n = typeof v === "number" ? v : Number.parseFloat(String(v ?? ""));
  return Number.isFinite(n) ? n : 0;
};

function Swatches({
  active,
  big,
  colors,
  gradient = false,
  onPick,
  resolve,
}: {
  active?: string;
  big?: boolean;
  colors: readonly string[];
  /** O "+" abre o seletor com a aba "Gradiente". */
  gradient?: boolean;
  onPick: (value: string) => void;
  resolve: (value: string) => string;
}) {
  return (
    <div className={big ? "sbe-sw big" : "sbe-sw"}>
      <ColorPickerButton
        gradient={gradient}
        onPick={onPick}
        raw={active}
        value={active ? resolve(active) : undefined}
        variant="add"
      />
      {colors.map(c => (
        <button
          className={[
            active === c ? "on" : "",
            c === "transparent" ? "none" : "",
          ]
            .join(" ")
            .trim()}
          key={c}
          onClick={() => onPick(c)}
          style={c === "transparent" ? undefined : { background: resolve(c) }}
          title={c}
          type="button"
        />
      ))}
    </div>
  );
}

const FONT_WEIGHTS = [
  { label: "Fino", value: 300 },
  { label: "Normal", value: 400 },
  { label: "Médio", value: 500 },
  { label: "Negrito", value: 700 },
  { label: "Black", value: 900 },
];

const fontLabel = (v: string) => /^'([^']+)'/.exec(v)?.[1] ?? v;

/** Fonte do texto: lista do Google Fonts, fontes enviadas pelo usuário e envio de arquivo novo. */
function FontPicker({
  aside,
  custom,
  onPick,
  onTheme,
  onUploadFont,
  value,
}: {
  /** Fica ao lado da lista de fontes (o alinhamento). */
  aside?: ReactNode;
  custom: { name: string; url: string }[];
  onPick: (v: string | undefined) => void;
  onTheme: (patch: Record<string, string>, what: string) => void;
  onUploadFont?: (file: File) => Promise<{ name: string; url: string }>;
  value: string | undefined;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const known = value
    ? [...SITE_FONTS, ...custom.map(c => c.name)].some(
        f => fontLabel(value) === f
      )
    : true;

  const upload = async (file: File | undefined) => {
    if (!(file && onUploadFont)) return;
    const tooBig = uploadSizeError(file, "font");
    if (tooBig) {
      setError(tooBig);
      return;
    }
    setBusy(true);
    setError("");
    try {
      const { name, url } = await onUploadFont(file);
      const next = [
        ...custom.filter(c => c.name !== name),
        { name, url },
      ].slice(-20);
      onTheme({ fontFiles: JSON.stringify(next) }, `Fonte ${name}`);
      onPick(fontStack(name));
    } catch (e) {
      setError(e instanceof Error ? e.message : "Não foi possível enviar.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="sbe-field">
      <div className="sbe-props">
        <select
          aria-label="Fonte"
          onChange={e => onPick(e.target.value || undefined)}
          title="Fonte"
          value={value ?? ""}
        >
          <option value="">Herdar do tema</option>
          {!known && value ? (
            <option value={value}>{fontLabel(value)}</option>
          ) : null}
          {custom.length ? (
            <optgroup label="Minhas fontes">
              {custom.map(c => (
                <option key={c.name} value={fontStack(c.name)}>
                  {c.name}
                </option>
              ))}
            </optgroup>
          ) : null}
          <optgroup label="Google Fonts">
            {SITE_FONTS.map(f => (
              <option key={f} value={fontStack(f)}>
                {f}
              </option>
            ))}
          </optgroup>
        </select>
        {aside}
      </div>
      {onUploadFont ? (
        <label className="sbe-btn" style={{ cursor: "pointer" }}>
          {busy ? "Enviando..." : "+ Enviar arquivo de fonte"}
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
      {onUploadFont ? (
        <small className="sbe-spec">
          Fontes até {UPLOAD_LIMIT_MB.font} MB (.woff2, .woff, .ttf ou .otf).
        </small>
      ) : null}
      {error ? <p className="sbe-hint">{error}</p> : null}
    </div>
  );
}

function Seg<T extends string | number>({
  options,
  value,
  onPick,
}: {
  onPick: (v: T) => void;
  options: { icon?: IconName; label?: string; title?: string; value: T }[];
  value: T | undefined;
}) {
  return (
    <div className="sbe-seg mini">
      {options.map(o => (
        <button
          className={value === o.value ? "on" : ""}
          key={String(o.value)}
          onClick={() => onPick(o.value)}
          title={o.title}
          type="button"
        >
          {o.icon ? <Icon name={o.icon} size={14} /> : o.label}
        </button>
      ))}
    </div>
  );
}

function Slider({
  label,
  max,
  min = 0,
  onChange,
  suffix,
  value,
}: {
  label: string;
  max: number;
  min?: number;
  onChange: (v: number) => void;
  suffix?: string;
  value: number;
}) {
  return (
    <div className="sbe-line">
      <span>{label}</span>
      <input
        max={max}
        min={min}
        onChange={e => onChange(Number(e.target.value))}
        type="range"
        value={value}
      />
      {suffix ? (
        <span style={{ flex: "none", textAlign: "right", width: 36 }}>
          {value}
          {suffix}
        </span>
      ) : (
        <input
          className="sbe-num"
          onChange={e => onChange(Number(e.target.value) || 0)}
          type="text"
          value={value}
        />
      )}
    </div>
  );
}

/** Seção recolhível (dropdown) do painel. Só o conteúdo começa aberto. */
const sameColors = (a?: LiveColors, b?: LiveColors) =>
  JSON.stringify(a ?? null) === JSON.stringify(b ?? null);

/**
 * Uma cor do item (fundo ou texto): mostra de cara a cor que está no canvas (`live`, a do modelo) e deixa trocar.
 * `override` é o que o usuário definiu à mão (vazio = vale a do modelo); "Voltar ao padrão" limpa.
 */
function ColorRow({
  colors,
  gradient = false,
  label,
  live,
  onChange,
  override,
  placeholder,
  resolve,
}: {
  colors: readonly string[];
  /** O seletor ganha a aba "Gradiente" (degradê com quantas cores quiser, linear ou radial). */
  gradient?: boolean;
  label: string;
  live?: string;
  onChange: (value: string) => void;
  override?: string;
  placeholder: string;
  resolve: (value: string) => string;
}) {
  const resolved = override ? resolve(override) : undefined;
  const picker = /^#[0-9a-f]{6}$/i.test(resolved ?? "")
    ? (resolved as string)
    : /^#[0-9a-f]{6}$/i.test(live ?? "")
      ? (live as string)
      : "#000000";
  return (
    <div className="sbe-field">
      <span>
        {label}
        {override ? (
          <button
            className="sbe-link"
            onClick={() => onChange("")}
            type="button"
          >
            Voltar ao padrão
          </button>
        ) : live ? (
          <small> · cor do modelo</small>
        ) : null}
      </span>
      <div className="sbe-colorrow">
        <ColorPickerButton
          gradient={gradient}
          onPick={onChange}
          raw={override}
          value={picker}
        />
        <input
          className="sbe-mono"
          onChange={e => onChange(e.target.value)}
          placeholder={placeholder}
          type="text"
          value={override ?? live ?? ""}
        />
      </div>
      <Swatches
        active={override ?? live}
        colors={live && !colors.includes(live) ? [live, ...colors] : colors}
        gradient={gradient}
        onPick={onChange}
        resolve={resolve}
      />
    </div>
  );
}

/**
 * Abas do painel do item selecionado, como no Elementor: Conteúdo (textos, imagens, links, de onde vêm os posts),
 * Estilo (alinhar, tamanho e posição, espaçamento, tipografia, cores, caixa, borda e sombra) e Avançado (efeitos,
 * âncora).
 */
export type InspectorTab = "advanced" | "content" | "style";

const INSPECTOR_TABS: { id: InspectorTab; label: string }[] = [
  { id: "content", label: "Conteúdo" },
  { id: "style", label: "Estilo" },
  { id: "advanced", label: "Avançado" },
];

/** Aba aberta agora; `null` = painel sem abas (o tema, sem nada selecionado): toda seção aparece. */
const TabContext = createContext<InspectorTab | null>(null);

function Section({
  children,
  defaultOpen = false,
  scope = "block",
  tab,
  title,
}: {
  children: ReactNode;
  /** Começa aberta quando algo é selecionado. */
  defaultOpen?: boolean;
  scope?: string;
  /** Em que aba a seção fica (no painel do item selecionado). */
  tab?: InspectorTab;
  title: string;
}) {
  const id = `${scope}:${title}`;
  const picked = usePickedSections().get(id);
  const open = picked ?? defaultOpen;
  const current = useContext(TabContext);
  if (tab && current && tab !== current) return null;
  return (
    <div
      className={open ? "sbe-sec open" : "sbe-sec closed"}
      data-picked={picked ? "" : undefined}
    >
      <button
        aria-expanded={open}
        className="sbe-sec-head"
        onClick={() => setSection(id, !open)}
        type="button"
      >
        <h4 className="sbe-sectitle">{title}</h4>
        <Icon name="chevron-down" size={14} />
      </button>
      {open ? <div className="sbe-sec-body">{children}</div> : null}
    </div>
  );
}

/** Linha que abre e fecha: mostra o nome do campo e, recolhida, um resumo do valor. */
function Fold({
  children,
  defaultOpen = false,
  label,
  preview,
}: {
  children: ReactNode;
  defaultOpen?: boolean;
  label: string;
  preview?: string;
}) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <div className={open ? "sbe-fold open" : "sbe-fold"}>
      <button
        aria-expanded={open}
        onClick={() => setOpen(o => !o)}
        type="button"
      >
        <b>{label}</b>
        {open ? null : <span>{preview}</span>}
        <Icon name={open ? "chevron-down" : "chevron-right"} size={13} />
      </button>
      {open ? <div className="sbe-fold-body">{children}</div> : null}
    </div>
  );
}

/** Campo (ou item de lista) do bloco que mostra o texto/imagem do elemento clicado. */
/** `other`: campo de outro item no mesmo ponto (a imagem de fundo atrás do item clicado), não do item em si. */
export type FieldMatch =
  | { field: FieldDef; kind: "field"; other?: boolean }
  | { field: FieldDef; index: number; kind: "item"; other?: boolean };

const norm = (v: unknown) =>
  String(v ?? "")
    .replace(/\s+/g, " ")
    .trim();

/** Texto como aparece na tela: sem a marcação de negrito, link, título e lista que o bloco converte em HTML. */
const plain = (v: unknown) =>
  norm(
    String(v ?? "")
      .replace(/\[([^\]]*)\]\([^)]*\)/g, "$1")
      .replace(/\*|__|`|\{\{|\}\}|\[\[|\]\]/g, "")
      .replace(/^\s{0,3}#{1,6}\s+/gm, "")
      .replace(/^\s*(?:[-*+]|\d+[.)])\s+/gm, "")
  );

/** Algum campo do item (inclusive de listas dentro do item, como as opções de um cartão) passa no teste. */
function hasValue(
  item: Record<string, unknown>,
  fields: FieldDef[],
  test: (v: unknown) => boolean
): boolean {
  return fields.some(f => {
    const v = item?.[f.key];
    if (f.kind !== "list") return test(v);
    return (
      Array.isArray(v) &&
      v.some(sub =>
        hasValue(sub as Record<string, unknown>, f.itemFields ?? [], test)
      )
    );
  });
}

/** Acha, pelo texto/imagem que o elemento mostra, quais campos do bloco pertencem a ele. */
function matchFields(
  fields: FieldDef[],
  props: Record<string, unknown>,
  defaults: Record<string, unknown>,
  hint: string,
  exactOnly = false
): FieldMatch[] {
  const want = norm(hint);
  if (!want) return [];
  const valueOf = (key: string) => props[key] ?? defaults[key];
  // O texto da tela também pode trazer marcação que sobrou (ex.: `***` sem par), então compara sem ela dos dois lados.
  const wantPlain = plain(hint);
  const same = (v: unknown) =>
    norm(v) === want || plain(v) === want || plain(v) === wantPlain;
  const loose = (v: unknown) => {
    const n = norm(v);
    const pl = plain(v);
    return (
      (n.length >= 3 && (want.includes(n) || n.includes(want))) ||
      (pl.length >= 3 &&
        (want.includes(pl) ||
          pl.includes(want) ||
          wantPlain.includes(pl) ||
          pl.includes(wantPlain)))
    );
  };
  const scan = (test: (v: unknown) => boolean): FieldMatch[] => {
    const out: FieldMatch[] = [];
    for (const field of fields) {
      if (field.kind === "list") {
        const items = valueOf(field.key);
        if (!Array.isArray(items)) continue;
        items.forEach((item, index) => {
          const hit = hasValue(
            item as Record<string, unknown>,
            field.itemFields ?? [],
            test
          );
          if (hit) out.push({ field, index, kind: "item" });
        });
      } else if (test(valueOf(field.key))) {
        out.push({ field, kind: "field" });
      }
    }
    return out;
  };
  const exact = scan(same);
  if (exact.length > 0 || exactOnly) return exact;
  const near = scan(loose);
  if (near.length > 0) return near;
  // Contador composto ("10K+", "+420%", "1,119+"): o número, o prefixo e o sufixo são campos separados.
  if (want.length <= 12 && /\d/.test(want)) {
    const piece = (v: unknown) => {
      const n = norm(v);
      return n.length >= 1 && n.length <= 6 && want.includes(n);
    };
    const hits = scan(piece);
    return hits.length <= 3 ? hits : [];
  }
  return near;
}

/** Resolve `data-sb-field` ("logo", "wall.3", "logo logoUrl") nos campos do bloco; o que não existe é ignorado. */
function declaredFields(
  fields: FieldDef[],
  props: Record<string, unknown>,
  spec: string
): FieldMatch[] {
  const out: FieldMatch[] = [];
  for (const part of spec.split(/\s+/).filter(Boolean)) {
    const [key, at] = part.split(".");
    const field = fields.find(f => f.key === key);
    if (!field) continue;
    if (at === undefined) {
      out.push({ field, kind: "field" });
      continue;
    }
    const index = Number(at);
    const items = props[key];
    if (Number.isInteger(index) && Array.isArray(items) && index < items.length)
      out.push({ field, index, kind: "item" });
  }
  return out;
}

/** Campos do item: os que guardam o texto/imagem dele e, num link, o que guarda o endereço. */
export function matchItem(
  fields: FieldDef[],
  props: Record<string, unknown>,
  defaults: Record<string, unknown>,
  hint: FocusHint | undefined
): FieldMatch[] {
  if (hint?.ad) return adFields(fields);
  const forced = hint?.field ? declaredFields(fields, props, hint.field) : [];
  if (forced.length > 0) return forced;
  let out = matchFields(fields, props, defaults, hint?.value ?? "");
  // Trecho em destaque dentro de um título (<span>): o campo guarda o título inteiro, que é o texto do pai.
  if (out.length === 0 && hint?.parentText)
    out = matchFields(fields, props, defaults, hint.parentText);
  // Sem texto próprio (o ícone de um cartão): vale o item da lista cujo cartão em volta é este — só se der um item só.
  if (out.length === 0 && !norm(hint?.value) && hint?.context) {
    const ctx = hint.context;
    for (let i = 0; i < Math.min(3, ctx.length); i++) {
      const items = narrowItems(
        matchFields(fields, props, defaults, ctx[i] ?? ""),
        props,
        defaults,
        ctx.slice(i),
        hint.inner
      );
      if (items.length === 1 && items[0]?.kind === "item") {
        out = items;
        break;
      }
      if (items.length > 0) break;
    }
  }
  // Imagens e fundos empilhados no ponto clicado (seção com imagem de fundo, véu, imagem coberta): o campo
  // delas vale junto com o texto do item. Só entra o que bate exatamente com o valor guardado. Com o item já
  // achado (o vídeo, o título), são de outro item (`other`): o painel os mostra separados.
  const own = out.length;
  if (hint?.under) {
    const have = new Set(
      out.map(m =>
        m.kind === "item" ? `${m.field.key}#${m.index}` : m.field.key
      )
    );
    for (const u of hint.under) {
      for (const m of matchFields(fields, props, defaults, u, true)) {
        const k = m.kind === "item" ? `${m.field.key}#${m.index}` : m.field.key;
        if (!have.has(k)) {
          have.add(k);
          out.push(own ? { ...m, other: true } : m);
        }
      }
    }
  }
  const key = (m: FieldMatch) =>
    m.kind === "item" ? `${m.field.key}#${m.index}` : m.field.key;
  const seen = new Set(out.map(key));
  if (hint?.href && hint.href !== "#") {
    for (const m of matchFields(fields, props, defaults, hint.href, true)) {
      if (!seen.has(key(m))) out.push(m);
    }
  }
  return withRelated(
    fields,
    narrowItems(
      out,
      props,
      defaults,
      [hint?.value ?? "", ...(hint?.context ?? [])],
      hint?.inner
    ),
    seen
  );
}

const isUrlish = (t: string) =>
  /^(https?:|\/|#|data:|mailto:|tel:|www\.)/i.test(t) ||
  /^[\w.-]+\.(jpe?g|png|webp|gif|svg|avif|mp4)$/i.test(t);

/** Textos que um item de lista mostra (campos e sublistas), sem endereço, cor nem caminho de imagem. */
function itemTexts(value: unknown, out: string[] = []): string[] {
  if (typeof value === "string") {
    const t = plain(value);
    if (t.length >= 2 && !isUrlish(t)) out.push(t);
  } else if (Array.isArray(value)) {
    for (const v of value) itemTexts(v, out);
  } else if (value && typeof value === "object") {
    for (const v of Object.values(value)) itemTexts(v, out);
  }
  return out;
}

/** Endereços que um item guarda (imagem, vídeo, link), sem `#âncora`. */
function itemUrls(value: unknown, out: string[] = []): string[] {
  if (typeof value === "string") {
    const t = value.trim();
    if (t.length >= 4 && isUrlish(t) && !t.startsWith("#")) out.push(t);
  } else if (Array.isArray(value)) {
    for (const v of value) itemUrls(v, out);
  } else if (value && typeof value === "object") {
    for (const v of Object.values(value)) itemUrls(v, out);
  }
  return out;
}

/** O endereço guardado é o que está na tela (a tela pode ter o endereço inteiro, ou com `?w=` de redimensionar). */
const sameUrl = (stored: string, shown: string) =>
  stored === shown ||
  (stored.length >= 8 && shown.includes(stored)) ||
  (shown.length >= 8 && stored.includes(shown));

/**
 * Vários itens da mesma lista casaram (o texto clicado existe em todos — o botão "Assinar" de cada cartão, ou uma
 * caixa cujo texto inclui esse botão): fica o item que mais "cobre" o texto clicado e, se não der para decidir, o
 * texto dos contêineres em volta, do mais próximo ao bloco. Cobertura = quanto do texto próprio do item (o que os
 * outros não têm) aparece ali. Uma caixa com a lista inteira cobre todos por igual e continua mostrando todos.
 */
function narrowItems(
  matches: FieldMatch[],
  props: Record<string, unknown>,
  defaults: Record<string, unknown>,
  texts: string[],
  /** Endereços dentro do item clicado: testados logo depois do próprio texto dele. */
  inner?: string[]
): FieldMatch[] {
  const groups = new Map<string, number[]>();
  for (const m of matches)
    if (m.kind === "item" && !m.other)
      groups.set(m.field.key, [...(groups.get(m.field.key) ?? []), m.index]);
  const drop = new Set<string>();
  for (const [key, indexes] of groups) {
    if (indexes.length < 2) continue;
    const items = (props[key] ?? defaults[key]) as unknown[];
    if (!Array.isArray(items)) continue;
    // Só o que distingue os itens conta: o "Assinar" que todos têm não diz qual é.
    const all = indexes.map(i => itemTexts(items[i]));
    const own = all.map(list =>
      list.filter(t => !all.every(other => other.includes(t)))
    );
    // Pelo que o item clicado mostra de imagem/link: o item cujas imagens/links próprios estão ali.
    const byUrl = (): number[] | undefined => {
      if (!inner?.length) return undefined;
      const urls = indexes.map(i => itemUrls(items[i]));
      const mine = urls.map(list =>
        list.filter(u => !urls.every(other => other.includes(u)))
      );
      const score = mine.map(
        list => list.filter(u => inner.some(w => sameUrl(u, w))).length
      );
      const best = Math.max(...score);
      if (best <= 0) return undefined;
      const keep = indexes.filter((_, k) => score[k] === best);
      return keep.length < indexes.length ? keep : undefined;
    };
    const passes: (string | "urls")[] = [
      texts[0] ?? "",
      "urls",
      ...texts.slice(1),
    ];
    for (const raw of passes) {
      if (raw === "urls") {
        const keep = byUrl();
        if (!keep) continue;
        for (const i of indexes) if (!keep.includes(i)) drop.add(`${key}#${i}`);
        break;
      }
      const text = plain(raw);
      if (!text) continue;
      const score = own.map(list => {
        const total = list.reduce((n, t) => n + t.length, 0);
        const hit = list
          .filter(t => text.includes(t))
          .reduce((n, t) => n + t.length, 0);
        return total ? hit / total : 0;
      });
      const best = Math.max(...score);
      if (best <= 0) continue;
      const keep = indexes.filter((_, k) => (score[k] ?? 0) >= best - 0.05);
      if (keep.length === indexes.length) continue;
      for (const i of indexes) if (!keep.includes(i)) drop.add(`${key}#${i}`);
      break;
    }
  }
  return drop.size
    ? matches.filter(
        m => !(m.kind === "item" && drop.has(`${m.field.key}#${m.index}`))
      )
    : matches;
}

/**
 * Junta os campos `related` dos campos achados (ex.: clicar na foto do hero abre também a foto do
 * hover, que fica vazia ou escondida até passar o mouse). O grupo segue a ordem da definição.
 */
function withRelated(
  fields: FieldDef[],
  matches: FieldMatch[],
  seen: Set<string>
): FieldMatch[] {
  const order = (f: FieldDef) => fields.indexOf(f);
  return matches.flatMap(m => {
    if (m.kind !== "field" || !m.field.related) return [m];
    const extra = m.field.related
      .filter(k => !seen.has(k))
      .map(k => fields.find(f => f.key === k))
      .filter((f): f is FieldDef => Boolean(f));
    for (const f of extra) seen.add(f.key);
    return [m.field, ...extra]
      .sort((a, b) => order(a) - order(b))
      .map(field => ({
        field,
        kind: "field" as const,
        ...(m.other ? { other: true } : {}),
      }));
  });
}

/**
 * Campos do anúncio do bloco: no bloco "Anúncio" são todos; nos blocos com anúncio embutido (ex.:
 * coluna lateral do feed), a lista de mídia (`adItemFields`) e os campos `adXxx` que a acompanham.
 */
function adFields(fields: FieldDef[]): FieldMatch[] {
  const isAdSlot = fields.some(
    f => f.key === "items" && f.itemFields === adItemFields
  );
  return fields
    .filter(
      f => isAdSlot || f.itemFields === adItemFields || /^ad[A-Z]/.test(f.key)
    )
    .map(field => ({ field, kind: "field" as const }));
}

/** Os campos de UM item de uma lista (ex.: um card), sem mostrar a lista inteira. */
function ItemFields({
  ideal,
  index,
  list,
  onChange,
  onResolveChannel,
  onUpload,
  value,
}: {
  ideal?: { h: number; w: number };
  index: number;
  list: FieldDef;
  onChange: (value: unknown) => void;
  onResolveChannel?: ResolveChannel;
  onUpload?: (file: File) => Promise<string>;
  value: unknown;
}) {
  const items = Array.isArray(value)
    ? (value as Record<string, unknown>[])
    : [];
  const item = items[index];
  if (!item) return null;
  return (
    <div className="sbe-list-item">
      <p className="sbe-hint">
        {list.label}: item {index + 1}
      </p>
      {(list.itemFields ?? [])
        .filter(f => fieldVisible(f, item))
        .map(f => (
          <FieldInput
            field={f}
            ideal={f.kind === "image" ? ideal : undefined}
            key={f.key}
            onChange={v =>
              onChange(
                items.map((it, i) => (i === index ? { ...it, [f.key]: v } : it))
              )
            }
            onResolveChannel={onResolveChannel}
            onUpload={onUpload}
            value={item[f.key]}
          />
        ))}
      <div className="sbe-row">
        <button
          onClick={() =>
            onChange([
              ...items.slice(0, index + 1),
              structuredClone(item),
              ...items.slice(index + 1),
            ])
          }
          type="button"
        >
          Duplicar
        </button>
        <button
          onClick={() => onChange(items.filter((_, i) => i !== index))}
          type="button"
        >
          Remover
        </button>
      </div>
    </div>
  );
}

/**
 * Item repetido que vem do conteúdo do site (linhas de um feed de notícias, cards de posts). Num post,
 * "+1" duplica o post clicado (a cópia aparece logo abaixo dele); sem post, só aumenta a quantidade.
 */
function RepeatCount({
  field,
  onAdd,
  onChange,
  post,
  value,
}: {
  field: FieldDef;
  onAdd: () => void;
  onChange: (value: number) => void;
  post?: Post;
  value: number;
}) {
  return (
    <div className="sbe-list-item">
      <p className="sbe-hint">
        {field.label}: <b>{value}</b>
      </p>
      <div className="sbe-row">
        <button onClick={onAdd} type="button">
          {post ? "+ Duplicar este item" : "+ Adicionar mais um"}
        </button>
        <button
          disabled={value <= 1}
          onClick={() => onChange(value - 1)}
          type="button"
        >
          − Um a menos
        </button>
      </div>
      <Tip label="Como funciona">
        {post
          ? `Cria uma cópia de “${post.title}” logo abaixo. A cópia é um post novo: edite título, imagem e resumo aqui no painel e o texto completo no próprio post.`
          : "O novo item mostra o próximo conteúdo do site. Se não aparecer, não há mais."}
      </Tip>
    </div>
  );
}

export interface FocusHint {
  /** O item clicado está dentro de um espaço de anúncio: mostra os campos do anúncio do bloco. */
  ad?: boolean;
  /**
   * Campos que o próprio bloco aponta (`data-sb-field` no HTML): `chave` (campo do bloco) ou `chave.N` (item N,
   * a partir de 0, de uma lista), separados por espaço. Serve para o que não tem texto nem `src` para achar o
   * campo, como o logo desenhado em SVG, ou quando a mesma imagem aparece em mais de um item.
   */
  field?: string;
  /** Qual espaço publicitário global é (1 = faixas, 2 = lateral). */
  adKind?: AdKey;
  /** Endereço do link clicado, quando o item é (ou está dentro de) um link. */
  href?: string;
  /** Num item repetido, o endereço do primeiro link dele (o post ou a categoria que ele mostra). */
  itemHref?: string;
  /** Imagens e fundos empilhados no ponto clicado (de cima para baixo): acham o campo da imagem de uma seção ou de uma capa coberta. */
  under?: string[];
  /** Texto do elemento pai (um trecho em destaque dentro de um título só acha o campo pelo título inteiro). */
  parentText?: string;
  /** Links de cada contêiner acima do item (do mais próximo ao bloco): acham o post/categoria que ele mostra. */
  levels?: string[][];
  /**
   * Texto de cada contêiner acima do item (do mais próximo ao bloco): quando o texto clicado se repete em vários
   * itens de uma lista ("Assinar" em todos os cartões), o cartão em volta diz qual é.
   */
  context?: string[];
  /** Endereços de imagem, vídeo e link dentro do item clicado: desempatam itens com o mesmo texto (o "Ver mais"). */
  inner?: string[];
  /** O item está numa lista cuja quantidade vem do campo `limit` do bloco (`data-repeat-list`). */
  repeat?: boolean;
  n: number;
  value: string;
}

interface Props {
  crumbs: { id?: string; label: string }[];
  /** Tamanho (px) do lugar da imagem que o item selecionado mostra: o tamanho ideal no ⓘ do campo da imagem. */
  mediaIdeal?: { h: number; w: number };
  /**
   * A imagem do item clicado (a mesma da barra flutuante: a dele, a do cartão ou a de fundo da caixa). Vai primeiro em
   * "Conteúdo do item" — antes dos textos e da imagem de trás que o clique também acha.
   */
  itemMedia?: QuickMedia;
  /** O bloco está numa parte que se repete (cabeçalho, rodapé, layout dos posts…): o aviso de onde mais muda. */
  sharedNote?: string;
  elLabel?: string;
  elPath?: string;
  onMenu: (menu: Site["menu"]) => void;
  /** Muda uma prop de um bloco do conteúdo de um post (o corpo do post é desenhado pelo bloco do layout, sem camada própria). */
  onBlockProp: (blockId: string, key: string, value: unknown) => void;
  /** Post da página aberta no canvas (datas e capa do cabeçalho do post não têm link para ele). */
  currentPost?: Post;
  /** Muda título, capa, resumo, categoria ou data do post que o item clicado mostra. */
  onPost: (postId: string, patch: Partial<Post>, what: string) => void;
  /** Renomeia a categoria que o item clicado mostra. */
  onCategory: (categoryId: string, name: string) => void;
  /** Abre uma página/post do site no canvas (ex.: o post inteiro, para editar o texto). */
  onOpenPath: (path: string) => void;
  onAction: (
    action: "copy" | "delete" | "down" | "duplicate" | "hide" | "save" | "up"
  ) => void;
  /** Mostra o botão "Salvar em Meus elementos". */
  canSaveElement?: boolean;
  onAnchor: (anchor: string) => void;
  /** Muda a camada (z-index) do elemento selecionado entre os que se sobrepõem a ele. */
  onLayer?: (op: LayerOp) => void;
  onFx: (patch: Partial<Record<keyof Fx, Fx[keyof Fx]>>, what: string) => void;
  onProp: (key: string, value: unknown) => void;
  /** Volta os itens do bloco à ordem do modelo (aparece quando algum item teve a ordem trocada). */
  onResetOrder?: () => void;
  /** O bloco selecionado lista posts: quadro "De onde vêm os posts" no topo do painel. */
  postSource?: {
    /** Coluna selecionada (bloco com colunas por categoria): muda só ela. */
    item?: string;
    onChange: (next: PostSource | undefined) => void;
    pages?: number;
    /** Categoria aberta, num bloco do Layout das categorias: a escolha vale só para ela. */
    scope?: string;
    shown?: number;
    value?: PostSource;
  };
  onSelect: (id: string) => void;
  onSiteName: (name: string) => void;
  /** Claro ou escuro, medido no canvas: o modo em que o template é desenhado (ver `model/color-mode.ts`). */
  colorBase?: ColorBase;
  /** Abre a janela de edição das cores do outro modo. */
  onColorMode?: () => void;
  onStyle: (patch: Record<string, StyleValue>, what: string) => void;
  onTheme: (patch: Record<string, string>, what: string) => void;
  onResolveChannel?: ResolveChannel;
  onUploadImage?: (file: File) => Promise<string>;
  /** Abre o modal dos anúncios no espaço da posição `kind` do bloco (sem bloco: o 1º espaço da página). */
  onOpenAd?: (kind: AdKey, blockId?: string) => void;
  onUploadFont?: (file: File) => Promise<{ name: string; url: string }>;
  /** Alteração neste bloco de post que pode ir para os outros posts: mostra o botão de replicar. */
  onReplicate?: { run: () => void; targets: number };
  /** Duplica o post e muda a quantidade do bloco selecionado, num passo só (um Ctrl+Z desfaz). */
  onDuplicatePost: (postId: string, countKey: string, count: number) => void;
  focusHint?: FocusHint;
  /** Lê do canvas as cores que o elemento mostra de verdade (a do modelo, não só a definida à mão). */
  getLiveColors?: (blockId: string, elPath: string) => LiveColors | undefined;
  /** Lê do canvas o espaçamento entre letras e entre linhas que o texto mostra (o ponto de partida dos controles). */
  /**
   * Link do item selecionado (o mesmo do botão "Link" da barra): botão, texto, imagem, ícone… Sem ele, a seção Link
   * não aparece.
   */
  itemLink?: ItemLink;
  /** Copiar estilo / Colar estilo do item ou bloco selecionado (o mesmo da barra junto do item). */
  styleClip?: Arrange["styleClip"];
  /** Alinha o item no espaço dele, como na barra (Posição); sem isso, a parte "Alinhar" não aparece. */
  onAlign?: (to: AlignTo) => void;
  getLiveSpacing?: (
    blockId: string,
    elPath: string
  ) => { letters: number; lines: number } | undefined;
  selected?: Block;
  site: Site;
  /** Página aberta no editor: a seção "Cores desta página" edita as cores dela. */
  currentPage?: Page;
  onPage?: (patch: Partial<Page>, what: string) => void;
  /** Caminho onde o estilo do item fica (com `*` num item de lista repetida, valendo para todos). */
  stylePath?: string;
}

/**
 * Nome do bloco para links `#nome` (ex.: botão "Saber mais" com link `#sabermais`). Grava ao sair do
 * campo; o que não for válido (`BLOCK_ANCHOR`) é avisado e não é salvo.
 */
/** ID de um item ("ID do botão"): mesma regra da âncora do bloco; grava ao sair do campo. */
function IdInput({
  label,
  onCommit,
  value,
}: {
  label: string;
  onCommit: (id: string) => void;
  value: string;
}) {
  const [draft, setDraft] = useState(value);
  const clean = draft.trim();
  const ok = clean === "" || BLOCK_ANCHOR.test(clean);
  return (
    <label className="sbe-field">
      <span>{label}</span>
      <input
        onBlur={() => ok && clean !== value && onCommit(clean)}
        onChange={e => setDraft(e.target.value)}
        onKeyDown={e => {
          if (e.key === "Enter" && ok) onCommit(clean);
        }}
        placeholder="ex.: botao-comprar"
        type="text"
        value={draft}
      />
      {ok ? null : (
        <small>Use letras, números, - ou _, começando com letra.</small>
      )}
      <Tip
        items={[
          "Único na página: links para #este-id rolam até o item.",
          "Serve também para rastrear cliques (Google Tag Manager, Meta Pixel).",
          "Use letras, números, - ou _, começando com letra.",
        ]}
      />
    </label>
  );
}

function AnchorInput({
  onCommit,
  value,
}: {
  onCommit: (anchor: string) => void;
  value: string;
}) {
  const [draft, setDraft] = useState(value);
  const clean = draft.trim();
  const ok = clean === "" || BLOCK_ANCHOR.test(clean);
  return (
    <label className="sbe-field">
      <span>ID do bloco (âncora #)</span>
      <input
        onBlur={() => ok && clean !== value && onCommit(clean)}
        onChange={e => setDraft(e.target.value)}
        placeholder="ex.: sabermais"
        type="text"
        value={draft}
      />
      <small>
        {ok
          ? clean
            ? `Links para #${clean} rolam até este bloco.`
            : "Vazio = sem âncora."
          : "Use letras, números, - ou _, começando com letra."}
      </small>
    </label>
  );
}

/**
 * Campos do post (e da categoria) que o item clicado mostra: o texto e a imagem dos cards vêm do post, não
 * do bloco, então são editados aqui (mesmos campos de Páginas → Posts).
 */
function SiteItemFields({
  category,
  focus,
  onCategory,
  onOpenPath,
  onPost,
  onUpload,
  post,
  site,
}: {
  category?: Category;
  /** Texto ou endereço do item clicado: abre a linha do campo que o guarda. */
  focus?: string;
  onCategory: (id: string, name: string) => void;
  onOpenPath: (path: string) => void;
  onPost: (id: string, patch: Partial<Post>, what: string) => void;
  onUpload?: (file: File) => Promise<string>;
  post?: Post;
  site: Site;
}) {
  const hit = (v: string | null | undefined) =>
    Boolean(focus && v && norm(v) === norm(focus));
  const bare = (key: string, kind: "select" | "text" | "textarea" | "image") =>
    ({ key, kind, label: "" }) as const;
  const tail = (url: string | null | undefined) =>
    url ? (url.split("/").pop() ?? url) : "sem imagem";
  return (
    <>
      {post ? (
        <div className="sbe-list-item">
          <Tip label="Como funciona">
            O texto e a imagem deste item vêm do post. Editar aqui muda em todos
            os lugares do site que mostram ele.
          </Tip>
          <Fold
            defaultOpen={
              hit(post.title) ||
              !(
                hit(post.coverImage) ||
                hit(post.excerpt) ||
                hit(post.title) ||
                hit(post.subtitle)
              )
            }
            label="Título"
            preview={post.title}
          >
            <FieldInput
              field={bare("title", "text")}
              onChange={v => onPost(post.id, { title: String(v) }, "Título")}
              value={post.title}
            />
          </Fold>
          <Fold
            defaultOpen={hit(post.subtitle)}
            label="Subtítulo (embaixo do título)"
            preview={post.subtitle ?? ""}
          >
            <FieldInput
              field={bare("subtitle", "textarea")}
              onChange={v =>
                onPost(
                  post.id,
                  {
                    subtitle:
                      String(v ?? "")
                        .replace(/\n/g, " ")
                        .slice(0, POST_SUBTITLE_MAX) || undefined,
                  },
                  "Subtítulo"
                )
              }
              value={post.subtitle ?? ""}
            />
          </Fold>
          <Fold
            defaultOpen={hit(post.coverImage)}
            label="Imagem de capa"
            preview={tail(post.coverImage)}
          >
            <FieldInput
              field={bare("coverImage", "image")}
              onChange={v =>
                onPost(post.id, { coverImage: v ? String(v) : null }, "Capa")
              }
              onUpload={onUpload}
              value={post.coverImage ?? ""}
            />
          </Fold>
          <Fold
            defaultOpen={hit(post.excerpt)}
            label="Resumo"
            preview={post.excerpt}
          >
            <FieldInput
              field={bare("excerpt", "textarea")}
              onChange={v => onPost(post.id, { excerpt: String(v) }, "Resumo")}
              value={post.excerpt}
            />
          </Fold>
          <Fold
            label="Categoria e data"
            preview={
              site.categories.find(c => c.id === post.categoryId)?.name ??
              "Sem categoria"
            }
          >
            <FieldInput
              field={{
                ...bare("categoryId", "select"),
                options: [
                  { label: "Sem categoria", value: "" },
                  ...site.categories.map(c => ({ label: c.name, value: c.id })),
                ],
              }}
              onChange={v =>
                onPost(
                  post.id,
                  { categoryId: v ? String(v) : null },
                  "Categoria"
                )
              }
              value={post.categoryId ?? ""}
            />
            <label className="sbe-field">
              <input
                onChange={e =>
                  onPost(
                    post.id,
                    { publishedAt: e.target.value || null },
                    "Data"
                  )
                }
                type="date"
                value={post.publishedAt ?? ""}
              />
            </label>
          </Fold>
          <div className="sbe-row">
            <button onClick={() => onOpenPath(postPath(post))} type="button">
              Abrir o post inteiro
            </button>
          </div>
        </div>
      ) : null}
      {category ? (
        <div className="sbe-list-item">
          <Tip label="Como funciona">
            O nome vale para o menu, os cards e a página da categoria.
          </Tip>
          <FieldInput
            field={{ key: "name", kind: "text", label: "Nome da categoria" }}
            onChange={v => onCategory(category.id, String(v))}
            value={category.name}
          />
        </div>
      ) : null}
    </>
  );
}

/** Campos de mídia própria dos blocos de anúncio (ignorados no portal, onde vale o espaço numerado). */
const OWN_AD_FIELDS: Record<string, Set<string>> = {
  adSlot: new Set(["items", "link", "seconds"]),
  newsFeed: new Set(["adItems", "adLink", "adSeconds", "sideAds"]),
};
const isOwnAdField = (type: string, key: string) =>
  OWN_AD_FIELDS[type]?.has(key) ?? false;

/** Espaços publicitários que um bloco mostra (para editar a mídia global dele no painel do bloco). */
function blockAdKeys(
  type: string,
  props: Record<string, unknown>,
  sideCount: number
): AdKey[] {
  if (type === "adSlot") {
    const slot = String(props.slot ?? "auto");
    return [
      /^[1-4]$/.test(slot)
        ? AD_KEYS[Number(slot) - 1]
        : props.size === "side" || props.size === "square"
          ? "side"
          : "banner",
    ];
  }
  const side = AD_KEYS.find(k => k === props.sideAd);
  if (type === "shortVideos") return side ? [side] : [];
  if (type === "newsFeed")
    return props.showSide === "no"
      ? side
        ? [side]
        : []
      : (AD_KEYS.slice(1, 1 + sideCount) as AdKey[]);
  return [];
}
/**
 * Forma dos anúncios da coluna lateral (retângulo, quadrado grande ou quadrado): uma escolha do site inteiro, igual
 * em todas as páginas. A quantidade se ajusta sozinha à altura de cada página.
 */
function SideCountField({
  onTheme,
  site,
}: {
  onTheme: (patch: Record<string, string>, what: string) => void;
  site: Site;
}) {
  return (
    <>
      <FieldInput
        field={{
          key: "adsSide",
          kind: "select",
          label: "Anúncios da lateral direita (todas as páginas)",
          options: SIDE_COUNT_OPTIONS,
        }}
        onChange={v => onTheme({ adsSide: String(v) }, "Anúncios da lateral")}
        value={String(sideAdCount(site.theme, 1))}
      />
      <Tip
        items={[
          "A quantidade se ajusta à página: numa página longa cabem mais anúncios; numa curta, menos — os que não cabem não aparecem.",
          "Os espaços vazios do template (coluna sem “mais lidas”, ao lado dos vídeos curtos, vitrine com menos matérias, faixa de jogos sem jogos) também recebem anúncios.",
          "Onde só cabe o quadrado, só entra o quadrado.",
        ]}
        label="Quantos aparecem?"
      />
    </>
  );
}

/** Nome de cada anúncio de um bloco no painel (a faixa e os da coluna lateral, na ordem). */
const BLOCK_AD_LABELS: Record<AdKey, string> = {
  banner: "Faixa larga",
  side: "Lateral · 1º anúncio",
  side2: "Lateral · 2º anúncio",
  side3: "Lateral · 3º anúncio",
};

/**
 * Uma linha por anúncio do bloco selecionado (ou o atalho do tema): o nome e o botão que abre o modal no espaço dele.
 * Cada espaço de cada página tem a sua mídia (`adSpotId`).
 */
function AdButton({
  blockId,
  kind,
  label,
  onOpenAd,
}: {
  blockId?: string;
  kind: AdKey;
  label: string;
  onOpenAd?: (kind: AdKey, blockId?: string) => void;
}) {
  return (
    <div className="sbe-adrow">
      <span>
        <b>{label}</b>
        <small>Criar anúncio, meus anúncios e tipos de espaço</small>
      </span>
      <button
        className="sbe-btn"
        disabled={!onOpenAd}
        onClick={() => onOpenAd?.(kind, blockId)}
        type="button"
      >
        Editar
      </button>
    </div>
  );
}

/** Cores e conteúdo do tema que só existem em certos templates (`VARIANT_TOKENS`). */
function VariantSettings({
  onTheme,
  onUpload,
  site,
}: {
  onTheme: (patch: Record<string, string>, what: string) => void;
  onUpload?: (file: File) => Promise<string>;
  site: Site;
}) {
  const tokens = VARIANT_TOKENS[site.theme.variant ?? ""] ?? [];
  const colors = tokens.filter(t => t.kind === "color");
  const content = tokens.filter(t => t.kind !== "color");
  return (
    <>
      {colors.length > 0 ? (
        <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
          <h4 className="sbe-h">Cores do modelo</h4>
          <Tip
            items={[
              "Cores próprias deste template: fundos, bordas, títulos…",
              "Deixe vazio para voltar ao padrão.",
            ]}
          />
          {colors.map(tok => {
            const value = site.theme[tok.key] ?? "";
            const shown = value || tok.fallback;
            return (
              <div className="sbe-line" key={tok.key}>
                <span>{tok.label}</span>
                <ColorPickerButton
                  onPick={c => onTheme({ [tok.key]: c }, tok.label)}
                  value={
                    /^#[0-9a-f]{6}/i.test(shown) ? shown.slice(0, 7) : undefined
                  }
                />
                <input
                  className="sbe-mono"
                  onChange={e =>
                    onTheme({ [tok.key]: e.target.value }, tok.label)
                  }
                  placeholder={tok.fallback}
                  type="text"
                  value={value}
                />
              </div>
            );
          })}
        </div>
      ) : null}
      {content.map(tok => (
        <FieldInput
          field={{
            key: tok.key,
            kind:
              tok.kind === "image" || tok.kind === "select" ? tok.kind : "text",
            label: tok.label,
            options: tok.options,
          }}
          key={tok.key}
          onChange={v => onTheme({ [tok.key]: String(v ?? "") }, tok.label)}
          onUpload={onUpload}
          value={site.theme[tok.key] ?? tok.fallback}
        />
      ))}
    </>
  );
}

/** Painel direito: propriedades do bloco selecionado ou, sem seleção, o tema do site. */
export function Inspector({
  crumbs,
  sharedNote,
  elLabel,
  elPath,
  focusHint,
  onAction,
  onAlign,
  onAnchor,
  onLayer,
  onFx,
  onMenu,
  onBlockProp,
  currentPost,
  onCategory,
  onOpenPath,
  onPost,
  onProp,
  onResetOrder,
  postSource,
  onSelect,
  onSiteName,
  colorBase = "light",
  onColorMode,
  onStyle,
  onPage,
  currentPage,
  stylePath,
  onTheme,
  onResolveChannel,
  onUploadImage,
  onUploadFont,
  onOpenAd,
  canSaveElement,
  onDuplicatePost,
  onReplicate,
  getLiveColors,
  getLiveSpacing,
  itemLink,
  styleClip,
  mediaIdeal,
  itemMedia,
  selected,
  site,
}: Props) {
  const root = useRef<HTMLDivElement>(null);
  // Cores que o item selecionado mostra no canvas. Lê depois de o canvas redesenhar (uma edição acabou de mudar o estilo).
  const [live, setLive] = useState<LiveColors | undefined>();
  useEffect(() => {
    if (!(selected && getLiveColors)) {
      setLive(undefined);
      return;
    }
    const frame = requestAnimationFrame(() => {
      const next = getLiveColors(selected.id, elPath ?? "");
      setLive(prev => (sameColors(prev, next) ? prev : next));
    });
    return () => cancelAnimationFrame(frame);
  }, [selected, elPath, site.theme, getLiveColors]);
  const pickedSections = usePickedSections();
  // Abas Normal / Ao passar o mouse das cores do item (Estilo) e a biblioteca de ícones (Conteúdo).
  const [colorState, setColorState] = useState<"hover" | "normal">("normal");
  const [iconLib, setIconLib] = useState(false);
  const [iconError, setIconError] = useState("");
  // Aba escolhida para o que está selecionado; outro bloco ou item recomeça na aba padrão (`defaultTab`).
  const selKey = `${selected?.id ?? ""}:${elPath ?? ""}`;
  const [tabPick, setTabPick] = useState<{
    key: string;
    tab: InspectorTab;
  } | null>(null);
  // Outro bloco ou item selecionado: o painel recomeça com as seções como no começo.
  useEffect(() => {
    resetSections();
  }, [selected?.id, elPath]);

  // Clique num item do site: leva o foco ao campo que guarda aquele texto/imagem/link.
  useEffect(() => {
    if (!focusHint?.value) return;
    // Escrevendo direto no texto do canvas: o foco fica lá, não vai para o campo do painel.
    const active = document.activeElement;
    if (active instanceof HTMLElement && active.isContentEditable) return;
    const fields = root.current?.querySelectorAll<
      HTMLInputElement | HTMLTextAreaElement
    >(".sbe-field input[type=text], .sbe-field textarea");
    const norm = (v: string) => v.replace(/\s+/g, " ").trim();
    const want = norm(focusHint.value);
    // Seção que já começa aberta não puxa o foco: ele fica no canvas (Delete, setas e Ctrl+C valem para o item).
    const hit = Array.from(fields ?? []).find(f => {
      const section = f.closest<HTMLElement>(".sbe-sec");
      return (
        norm(f.value) === want && (!section || "picked" in section.dataset)
      );
    });
    if (!hit) return;
    hit.scrollIntoView({ block: "center" });
    hit.focus();
    hit.select();
    // Ao abrir a seção do conteúdo, o campo do item clicado recebe o foco.
  }, [focusHint?.n, pickedSections]);

  // Campos que pertencem ao item clicado: decididos no clique (o texto muda enquanto se digita).
  const itemDef = selected ? getBlockDefinition(selected.type) : undefined;
  // No portal só vale o espaço numerado: a mídia própria do bloco é ignorada, então nem aparece aqui.
  const numberedAds = site.theme.variant === "portal";
  const itemMatches = useMemo(
    () =>
      elPath && selected && itemDef
        ? matchItem(
            numberedAds
              ? itemDef.fields.filter(f => !isOwnAdField(itemDef.type, f.key))
              : itemDef.fields,
            selected.props,
            itemDef.defaults,
            focusHint
          )
        : [],
    [focusHint?.n, selected?.id, elPath]
  );

  // Texto/imagem que vem de um post ou categoria do site (cards, destaques, listas): editados aqui mesmo.
  const siteItem = useMemo(
    () =>
      elPath
        ? resolveSiteItem(
            site,
            focusHint,
            itemMatches.length === 0,
            currentPost
          )
        : {},
    [
      focusHint?.n,
      selected?.id,
      elPath,
      site.posts,
      site.categories,
      currentPost?.id,
    ]
  );

  // Texto do corpo do post (parágrafos, títulos, listas): o bloco do layout o desenha sem camada própria,
  // então o campo vem do bloco de texto do próprio post.
  const postBlockHit = useMemo(() => {
    if (
      !(elPath && currentPost && focusHint?.value) ||
      siteItem.post ||
      siteItem.category
    )
      return undefined;
    const want = plain(focusHint.value);
    const walk = (
      blocks: Block[]
    ): { block: Block; matches: FieldMatch[] } | undefined => {
      for (const b of blocks) {
        const d = getBlockDefinition(b.type);
        if (d) {
          // Com campos do próprio bloco já achados, só vale o texto que está dentro de um trecho do post.
          const inside =
            want.length >= 8 &&
            d.fields.some(
              f =>
                f.kind !== "list" &&
                plain(b.props[f.key] ?? d.defaults[f.key]).includes(want)
            );
          if (inside || itemMatches.length === 0) {
            const matches = matchItem(d.fields, b.props, d.defaults, focusHint);
            if (matches.length > 0) return { block: b, matches };
          }
        }
        const deep = walk(b.children ?? []);
        if (deep) return deep;
      }
      return undefined;
    };
    return walk(currentPost.blocks);
  }, [
    focusHint?.n,
    selected?.id,
    elPath,
    currentPost,
    siteItem.post,
    siteItem.category,
  ]);

  // O texto clicado é o nome de um item do menu (ou de um subitem): vale o painel "Menu do site".
  const menuHit = (() => {
    const want = (focusHint?.value ?? "")
      .replace(/\s+/g, " ")
      .trim()
      .toLowerCase();
    if (!(elPath && want)) return false;
    return site.menu.some(m =>
      [m.label, ...(m.children ?? []).map(c => c.label)].some(
        l => l.replace(/\s+/g, " ").trim().toLowerCase() === want
      )
    );
  })();

  // Quais itens do menu são o link clicado (pelo nome; o endereço desempata quando há nomes repetidos).
  const menuActive = (() => {
    if (!(elPath && menuHit)) return [] as number[];
    const want = norm(focusHint?.value);
    const byName = site.menu.flatMap((m, i) =>
      norm(m.label) === want ? [i] : []
    );
    const exact = byName.filter(i => site.menu[i]?.href === focusHint?.href);
    return exact.length ? exact : byName;
  })();

  // Item repetido que não vem de uma lista do bloco: oferece mudar a quantidade (campo `limit`).
  const countField = itemDef?.fields.find(
    f => f.key === "limit" && f.kind === "number"
  );
  const countValue = Number(
    selected?.props.limit ?? itemDef?.defaults.limit ?? 0
  );
  const repeatCount =
    elPath &&
    focusHint?.repeat &&
    countField &&
    countValue > 0 &&
    !itemMatches.some(m => m.kind === "item")
      ? {
          field: countField,
          post: site.posts.find(p => postPath(p) === focusHint.itemHref),
          value: countValue,
        }
      : undefined;

  /** Tamanho ideal e prévia de corte para a lista de mídia de um espaço de anúncio do bloco selecionado. */
  const adSpecFor = (field: FieldDef) => {
    if (!selected || field.itemFields !== adItemFields) return undefined;
    const own = selected.props.size;
    const size =
      selected.type === "adSlot" && (own === "side" || own === "square")
        ? own
        : selected.type === "adSlot"
          ? "banner"
          : "side";
    const count = sideAdCount(
      site.theme,
      (selected.props.sideAds as string | number | undefined) ?? 1
    );
    return adSpec(size, site.theme, count);
  };

  const vars = themeVars(site.theme);
  const resolve = (c: string) => {
    const m = /^var\((--sb-[a-z-]+)\)$/.exec(c);
    return m?.[1] ? (vars[m[1]] ?? c) : c;
  };

  if (!selected) {
    return (
      <>
        <div className="sbe-selhead">
          <div className="row">
            <Icon name="palette" size={15} style={{ color: "#6a5ad8" }} />
            <div className="name">Página inteira</div>
            <span className="sbe-chip">Tema</span>
          </div>
        </div>
        <div className="sbe-scroll">
          <Section scope="page" title="Identidade do site">
            <div className="sbe-field">
              <span>Nome do site</span>
              <input
                onChange={e => onSiteName(e.target.value)}
                type="text"
                value={site.name}
              />
            </div>
            <FieldInput
              field={{
                key: "favicon",
                kind: "image",
                label: "Favicon (ícone da aba)",
              }}
              onChange={v => onTheme({ favicon: String(v ?? "") }, "Favicon")}
              onUpload={onUploadImage}
              value={site.theme.favicon ?? ""}
            />
          </Section>
          <Section scope="page" title="Fundo e cores">
            {THEME_ORDER.map(key => (
              <div
                key={key}
                style={{ display: "flex", flexDirection: "column", gap: 8 }}
              >
                <h4 className="sbe-h">{THEME_LABELS[key]}</h4>
                <Swatches
                  active={site.theme[key]}
                  big
                  colors={THEME_SWATCHES[key]}
                  onPick={c => onTheme({ [key]: c }, THEME_LABELS[key])}
                  resolve={c => c}
                />
                <input
                  className="sbe-mono"
                  onChange={e =>
                    onTheme({ [key]: e.target.value }, THEME_LABELS[key])
                  }
                  type="text"
                  value={site.theme[key] ?? ""}
                />
              </div>
            ))}
            <h4 className="sbe-h">Cor de tudo no site</h4>
            <Tip
              items={[
                "Vale para todas as páginas, por cima das cores do modelo.",
                'Bloco ou item com cor própria continua com a dele; a cor de uma página ("Cores desta página") vence esta.',
              ]}
            />
            <ColorRow
              colors={BOX_PALETTE}
              gradient
              label="Fundo de todas as páginas"
              onChange={v => onTheme({ allBg: v }, "Fundo do site inteiro")}
              override={site.theme.allBg || undefined}
              placeholder="o do modelo"
              resolve={c => c}
            />
            <ColorRow
              colors={TEXT_PALETTE}
              gradient
              label="Letras de todas as páginas"
              onChange={v => onTheme({ allText: v }, "Letras do site inteiro")}
              override={site.theme.allText || undefined}
              placeholder="as do modelo"
              resolve={c => c}
            />
          </Section>
          <Section scope="page" title="Modo claro e escuro">
            {(() => {
              const altName = altNameOf(colorBase);
              const baseName = colorBase === "light" ? "claro" : "escuro";
              const mode = colorModeOf(site.theme);
              const pick = (next: ColorMode) =>
                onTheme(
                  { colorBase, colorMode: next },
                  next === "both"
                    ? "Modo claro e escuro"
                    : `Só o modo ${next ? altName : baseName}`
                );
              return (
                <>
                  <Tip
                    items={[
                      `O template é desenhado no modo ${baseName}. O modo ${altName} sai dele sozinho: fundos, letras, bordas e botões trocam de cor; fotos e banners ficam como estão.`,
                      `"Claro e escuro" segue o aparelho de quem visita e mostra um botão de sol e lua no canto da tela. Com um modo só, o site fica sempre nele e não tem botão.`,
                      `As cores do modo ${altName} se editam numa janela própria, que só mexe em cores e só nele. Textos, imagens e layout continuam sendo editados aqui, valendo para os dois modos.`,
                    ]}
                  />
                  <div className="sbe-seg">
                    {(
                      [
                        ["", `Só ${baseName}`],
                        ["alt", `Só ${altName}`],
                        ["both", "Os dois"],
                      ] as [ColorMode, string][]
                    ).map(([value, label]) => (
                      <button
                        className={mode === value ? "on" : ""}
                        key={value || "base"}
                        onClick={() => pick(value)}
                        type="button"
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                  {mode && onColorMode ? (
                    <button
                      className="sbe-btn"
                      onClick={onColorMode}
                      type="button"
                    >
                      <Icon name="palette" size={14} />
                      Editar cores do modo {altName}
                    </button>
                  ) : null}
                </>
              );
            })()}
          </Section>
          {currentPage && onPage ? (
            <Section scope="page" title="Cores desta página">
              <Tip
                items={[
                  `Só na página "${currentPage.title}", por cima da cor do site inteiro.`,
                  "Bloco ou item com cor própria continua com a dele.",
                ]}
              />
              <ColorRow
                colors={BOX_PALETTE}
                gradient
                label="Fundo desta página"
                onChange={v =>
                  onPage(
                    { colors: { ...currentPage.colors, bg: v || undefined } },
                    "Fundo da página"
                  )
                }
                override={currentPage.colors?.bg || undefined}
                placeholder="o do site"
                resolve={c => c}
              />
              <ColorRow
                colors={TEXT_PALETTE}
                gradient
                label="Letras desta página"
                onChange={v =>
                  onPage(
                    { colors: { ...currentPage.colors, text: v || undefined } },
                    "Letras da página"
                  )
                }
                override={currentPage.colors?.text || undefined}
                placeholder="as do site"
                resolve={c => c}
              />
            </Section>
          ) : null}
          <Section scope="page" title="Fonte">
            <Tip
              items={[
                "Vale para o site inteiro: títulos, textos, menu, botões e etiquetas.",
                "Para mudar só um trecho, use “Tipografia” no bloco ou no texto.",
              ]}
            />
            {SITE_FONTS.map(f => (
              <button
                className="sbe-btn"
                key={f}
                onClick={() =>
                  onTheme(
                    {
                      fontAccent: fontStack(f),
                      fontAll: "on",
                      fontBody: fontStack(f),
                      fontHeading: fontStack(f),
                    },
                    "Fonte"
                  )
                }
                style={{
                  borderColor: themeFont(site.theme) === f ? "#1d1c1a" : "",
                  fontFamily: fontStack(f),
                  fontSize: 14,
                  padding: "9px 12px",
                }}
                type="button"
              >
                {f}
              </button>
            ))}
          </Section>
          <Section scope="page" title="Estilo do template">
            <VariantSettings
              onTheme={onTheme}
              onUpload={onUploadImage}
              site={site}
            />
          </Section>
          <Section scope="page" title="Google (SEO)">
            <FieldInput
              field={{
                key: "seoDescription",
                kind: "textarea",
                label: "Descrição do site (aparece no Google)",
              }}
              onChange={v =>
                onTheme(
                  { seoDescription: String(v ?? "") },
                  "Descrição do site"
                )
              }
              value={site.theme.seoDescription ?? ""}
            />
            <FieldInput
              field={{
                help: "Aparece quando alguém manda o link do site ou de uma página no WhatsApp, Facebook ou Telegram (os posts usam a própria capa). Ideal: 1200 × 630 px. Sem imagem, vai o favicon. Vale depois de publicar.",
                key: "shareImage",
                kind: "image",
                label: "Imagem ao compartilhar o link",
              }}
              onChange={v =>
                onTheme(
                  { shareImage: String(v ?? "") },
                  "Imagem ao compartilhar o link"
                )
              }
              onUpload={onUploadImage}
              value={site.theme.shareImage ?? ""}
            />
          </Section>
          <Section scope="page" title="Anúncios">
            <div className="sbe-line">
              <span>Anúncios no site</span>
              <button
                className={
                  site.theme.ads === "on" ? "sbe-toggle on" : "sbe-toggle"
                }
                onClick={() =>
                  onTheme(
                    { ads: site.theme.ads === "on" ? "off" : "on" },
                    "Anúncios"
                  )
                }
                type="button"
              >
                <span />
              </button>
            </div>
            <Tip
              items={[
                "Liga os espaços de anúncio do template: as faixas largas e os da lateral direita.",
                "Os anúncios ficam no botão “Anúncios”: crie um e ponha em todos os espaços de um tipo (ex.: todas as faixas largas) ou num espaço só.",
              ]}
            />
            {site.theme.ads === "on" && site.theme.variant === "portal" ? (
              <SideCountField onTheme={onTheme} site={site} />
            ) : null}
            {site.theme.ads === "on" ? (
              <div className="sbe-adrow">
                <span>
                  <b>Anúncios</b>
                  <small>Criar, ver e organizar os tipos de espaço</small>
                </span>
                <button
                  className="sbe-btn"
                  disabled={!onOpenAd}
                  onClick={() => onOpenAd?.("banner")}
                  type="button"
                >
                  Abrir
                </button>
              </div>
            ) : null}
          </Section>
        </div>
      </>
    );
  }

  const def = getBlockDefinition(selected.type);
  const label = def?.label ?? selected.type;
  // Controles principais do bloco (`pin`): no topo do painel, com o bloco ou um item dele selecionado.
  const blockValues = def ? { ...def.defaults, ...selected.props } : {};
  const pinned = (def?.fields ?? []).filter(
    f => f.pin && fieldVisible(f, blockValues)
  );
  // Item de lista repetida: o estilo da lista inteira (`stylePath` com `*`) e o próprio por cima.
  const st =
    (elPath
      ? {
          ...(stylePath ? selected.elStyles?.[stylePath] : undefined),
          ...selected.elStyles?.[elPath],
        }
      : selected.style) ?? {};
  const set = (prop: string, what: string) => (v: StyleValue) =>
    onStyle({ [prop]: v }, what);
  const strSetter = (prop: string, what: string) => (raw: string) => {
    const v = raw.trim();
    onStyle({ [prop]: /^\d+(\.\d+)?$/.test(v) ? Number(v) : v }, what);
  };
  const fx: Fx = selected.fx?.[elPath ?? ""] ?? {};
  // Tipo do item ("link", "botão", "imagem"…): o nome antes do " · texto".
  const kind = elPath ? (elLabel ?? "").split(" · ")[0]?.trim() || "item" : "";
  const media = kind === "imagem" || kind === "vídeo";
  // Link com fundo próprio no canvas é um botão (como no Elementor, "Botão").
  const isButton =
    kind === "botão" ||
    (kind === "link" &&
      (live?.backgroundFrom === "self" ||
        live?.backgroundFrom === "inner" ||
        Boolean(live?.backgroundImage)));
  const kindTitle = !elPath
    ? "Bloco"
    : isButton
      ? "Botão"
      : `${kind.charAt(0).toUpperCase()}${kind.slice(1)}`;
  // Itens de texto podem ganhar um ícone antes ou depois do texto.
  const iconable =
    Boolean(elPath) && ["botão", "link", "texto", "título"].includes(kind);
  const iconValue = typeof st.icon === "string" ? st.icon : "";
  const libName = iconValue.startsWith("i:") ? iconValue.slice(2) : "";
  const spacing = spacingOf(
    st,
    getLiveSpacing ? getLiveSpacing(selected.id, elPath ?? "") : undefined,
    num(st.fontSize) || 16
  );
  const setLetters = (n: number) =>
    onStyle({ letterSpacing: letterValue(n) }, "Espaçamento entre letras");
  const setLines = (n: number) =>
    onStyle({ lineHeight: lineValue(n) }, "Espaçamento entre linhas");
  // Fundo que o próprio item mostra no canvas: a borda em degradê o copia para manter os cantos arredondados.
  const liveBg =
    live?.backgroundFrom === "self" && !live.backgroundImage
      ? live.background
      : undefined;
  // Tipo da borda que o item já mostra (do template), quando não há um escolhido aqui.
  const liveBorder = BORDER_TYPES.some(
    b => b.value && b.value === live?.borderStyle
  )
    ? live?.borderStyle
    : undefined;

  const renderMenuItem = (item: MenuItem, i: number) => (
    // biome-ignore lint/suspicious/noArrayIndexKey: itens do menu não têm id
    <div className="sbe-list-item" key={i}>
      <label className="sbe-field">
        <span>Nome do link</span>
        <input
          onChange={e =>
            onMenu(
              site.menu.map((m, j) =>
                j === i ? { ...m, label: e.target.value } : m
              )
            )
          }
          type="text"
          value={item.label}
        />
      </label>
      <label className="sbe-field">
        <span>Endereço</span>
        <input
          onChange={e =>
            onMenu(
              site.menu.map((m, j) =>
                j === i ? { ...m, href: e.target.value } : m
              )
            )
          }
          type="text"
          value={item.href}
        />
      </label>
      <div className="sbe-row">
        <button
          onClick={() => onMenu(site.menu.filter((_, j) => j !== i))}
          type="button"
        >
          Remover
        </button>
      </div>
    </div>
  );

  // Sem nada para a aba Conteúdo (bloco só de enfeite): abre direto no Estilo.
  const hasContent =
    Boolean(elPath) ||
    pinned.length > 0 ||
    Boolean(postSource) ||
    Boolean(onResetOrder && hasElementOrders(selected)) ||
    Boolean(def && def.fields.length > 0) ||
    Boolean(itemLink) ||
    selected.type === "header" ||
    selected.type === "footer";
  const tab: InspectorTab =
    tabPick?.key === selKey ? tabPick.tab : hasContent ? "content" : "style";
  const pickTab = (next: InspectorTab) => {
    setTabPick({ key: selKey, tab: next });
  };

  return (
    <div ref={root} style={{ display: "contents" }}>
      <div className="sbe-selhead">
        <div className="row">
          <Icon name="box" size={15} style={{ color: "#6a5ad8" }} />
          <div className="name">
            Editar {elPath ? elLabel || "elemento" : label}
          </div>
          <span className="sbe-chip">{elPath ? "Elemento" : "Bloco"}</span>
        </div>
        <div className="sbe-crumbs">
          {crumbs.map(c => (
            <button
              disabled={!c.id}
              key={c.id ?? c.label}
              onClick={() => c.id && onSelect(c.id)}
              style={{ cursor: c.id ? "pointer" : "default" }}
              type="button"
            >
              {c.label}
              <Icon name="chevron-right" size={10} />
            </button>
          ))}
        </div>
        {sharedNote ? (
          <p className="sbe-shared-note">
            <Icon name="copy" size={12} />
            {sharedNote}
          </p>
        ) : null}
      </div>

      <div
        aria-label="Abas do painel"
        className="sbe-seg sbe-tabs"
        role="tablist"
      >
        {INSPECTOR_TABS.map(t => (
          <button
            aria-selected={tab === t.id}
            className={tab === t.id ? "on" : ""}
            key={t.id}
            onClick={() => pickTab(t.id)}
            role="tab"
            type="button"
          >
            {t.label}
          </button>
        ))}
      </div>

      <TabContext.Provider value={tab}>
        <div className="sbe-scroll">
          {onReplicate && tab === "content" ? (
            <div className="sbe-replicate">
              <button onClick={onReplicate.run} type="button">
                <Icon name="copy" size={13} />
                Replicar nos outros posts ({onReplicate.targets})
              </button>
            </div>
          ) : null}
          {elPath ? (
            <div className="sbe-actions">
              {canSaveElement ? (
                <button
                  onClick={() => onAction("save")}
                  title="Salvar este item em Meus elementos (com o que você customizou)"
                  type="button"
                >
                  <Icon name="bookmark-plus" size={14} />
                </button>
              ) : null}
              <button
                onClick={() => onAction("copy")}
                title="Copiar este item (Ctrl+C) para colar em qualquer página (Ctrl+V)"
                type="button"
              >
                <Icon name="clipboard-copy" size={14} />
              </button>
              <button
                className="danger"
                onClick={() => onAction("delete")}
                title="Excluir só este item (Delete); o bloco fica"
                type="button"
              >
                <Icon name="trash-2" size={14} />
              </button>
            </div>
          ) : (
            <div className="sbe-actions">
              {canSaveElement ? (
                <button
                  onClick={() => onAction("save")}
                  title="Salvar este bloco em Meus elementos (com o que você customizou)"
                  type="button"
                >
                  <Icon name="bookmark-plus" size={14} />
                </button>
              ) : null}
              <button
                onClick={() => onAction("copy")}
                title="Copiar este bloco (Ctrl+C) para colar em qualquer página (Ctrl+V)"
                type="button"
              >
                <Icon name="clipboard-copy" size={14} />
              </button>
              {(
                [
                  ["duplicate", "Duplicar (Ctrl+D)", "copy"],
                  [
                    "hide",
                    selected.hidden ? "Mostrar" : "Ocultar",
                    selected.hidden ? "eye" : "eye-off",
                  ],
                  ["up", "Mover para cima", "arrow-up"],
                  ["down", "Mover para baixo", "arrow-down"],
                  ["delete", "Excluir (Delete)", "trash-2"],
                ] as const
              ).map(([action, title, icon]) => (
                <button
                  className={action === "delete" ? "danger" : ""}
                  key={action}
                  onClick={() => onAction(action)}
                  title={title}
                  type="button"
                >
                  <Icon name={icon} size={14} />
                </button>
              ))}
            </div>
          )}
          {styleClip ? (
            <div className="sbe-styleclip">
              <button
                onClick={styleClip.onCopy}
                title="Copiar estilo (Ctrl+Alt+C): cores, fonte, borda, cantos, sombra e efeitos, para colar em outro item"
                type="button"
              >
                <Icon name="paintbrush" size={13} />
                Copiar estilo
              </button>
              {styleClip.onPaste ? (
                <button
                  className="on"
                  onClick={styleClip.onPaste}
                  title={`Colar estilo (Ctrl+Alt+V): aplica aqui o estilo copiado de ${styleClip.from ?? "outro item"}. Tamanho e posição não mudam.`}
                  type="button"
                >
                  <Icon name="paintbrush" size={13} />
                  Colar estilo
                  <span>{styleClip.from}</span>
                </button>
              ) : null}
            </div>
          ) : null}

          {tab === "content" && onResetOrder && hasElementOrders(selected) ? (
            <div className="sbe-pinned">
              <small className="sbe-pinned-h">Ordem dos itens</small>
              <p className="sbe-hint">Itens deste bloco mudaram de lugar.</p>
              <Tip
                items={[
                  "Eles foram trocados de lugar arrastando ou pelas setinhas.",
                  "Se a montagem do bloco ficou estranha, volte à ordem do modelo: só as trocas de lugar saem, o resto do estilo fica.",
                ]}
              />
              <button className="sbe-btn" onClick={onResetOrder} type="button">
                Voltar à ordem original
              </button>
            </div>
          ) : null}

          {tab === "content" && postSource ? (
            <div className="sbe-pinned">
              <small className="sbe-pinned-h">
                De onde vêm os posts
                {postSource.item ? ` · coluna “${postSource.item}”` : ""}
              </small>
              <PostSourceControls
                item={postSource.item}
                onChange={postSource.onChange}
                pages={postSource.pages}
                scope={postSource.scope}
                shown={postSource.shown}
                site={site}
                value={postSource.value}
              />
            </div>
          ) : null}

          {tab === "content" && pinned.length ? (
            <div className="sbe-pinned">
              <small className="sbe-pinned-h">{label}</small>
              {pinned.map(field => (
                <FieldInput
                  field={field}
                  key={field.key}
                  onChange={v => onProp(field.key, v)}
                  onProp={onProp}
                  onResolveChannel={onResolveChannel}
                  onUpload={onUploadImage}
                  value={blockValues[field.key]}
                  values={blockValues}
                />
              ))}
            </div>
          ) : null}

          {elPath ? (
            <Section
              defaultOpen
              scope="el"
              tab="content"
              title="Conteúdo do item"
            >
              {itemMedia &&
              !(() => {
                // O primeiro do item clicado já é essa imagem: não repete.
                const first = itemMatches.find(m => !m.other);
                if (!(first && def)) return false;
                const stored =
                  selected.props[first.field.key] ??
                  def.defaults[first.field.key];
                if (first.kind === "field")
                  return (
                    first.field.kind !== "list" &&
                    String(stored ?? "") === itemMedia.value
                  );
                const item = Array.isArray(stored)
                  ? (stored[first.index] as Record<string, unknown> | undefined)
                  : undefined;
                return Boolean(
                  item &&
                    Object.values(item).some(
                      v => typeof v === "string" && v && v === itemMedia.value
                    )
                );
              })() ? (
                <div className="sbe-list-item">
                  <FieldInput
                    field={{
                      ...itemMedia.field,
                      label: itemMedia.card
                        ? "Imagem deste item"
                        : itemMedia.field.label,
                    }}
                    ideal={itemMedia.ideal}
                    onChange={v => itemMedia.onChange(String(v ?? ""))}
                    onUpload={itemMedia.onUpload}
                    value={itemMedia.value}
                  />
                  {itemMedia.frame && itemMedia.value ? (
                    <FrameControls frame={itemMedia.frame} />
                  ) : null}
                </div>
              ) : null}
              {repeatCount ? (
                <RepeatCount
                  field={repeatCount.field}
                  onAdd={() =>
                    repeatCount.post
                      ? onDuplicatePost(
                          repeatCount.post.id,
                          repeatCount.field.key,
                          repeatCount.value + 1
                        )
                      : onProp(repeatCount.field.key, repeatCount.value + 1)
                  }
                  onChange={v => onProp(repeatCount.field.key, v)}
                  post={repeatCount.post}
                  value={repeatCount.value}
                />
              ) : null}
              {postBlockHit ? (
                <div className="sbe-list-item">
                  <Tip label="Como funciona">
                    Este trecho faz parte do conteúdo do post aberto.
                  </Tip>
                  {postBlockHit.matches.map(m =>
                    m.kind === "field" ? (
                      <FieldInput
                        field={m.field}
                        hideLabel={m.field.kind === "textarea"}
                        key={m.field.key}
                        onChange={v =>
                          onBlockProp(postBlockHit.block.id, m.field.key, v)
                        }
                        onResolveChannel={onResolveChannel}
                        onUpload={onUploadImage}
                        value={
                          postBlockHit.block.props[m.field.key] ??
                          getBlockDefinition(postBlockHit.block.type)?.defaults[
                            m.field.key
                          ]
                        }
                      />
                    ) : null
                  )}
                </div>
              ) : null}
              {itemMatches.length > 0 && def && !postBlockHit ? (
                itemMatches.map((m, i) => (
                  <Fragment
                    key={
                      m.kind === "item"
                        ? `${m.field.key}-${m.index}`
                        : m.field.key
                    }
                  >
                    {m.other && !itemMatches[i - 1]?.other ? (
                      <div className="sbe-other-items">
                        <span>Outros itens neste ponto</span>
                        <Tip
                          items={[
                            "Não fazem parte do item clicado: estão atrás ou em volta dele (ex.: a imagem de fundo do bloco).",
                            "Mudar aqui muda esse outro item, não o clicado.",
                          ]}
                        />
                      </div>
                    ) : null}
                    {m.kind === "field" ? (
                      <FieldInput
                        adSpec={adSpecFor(m.field)}
                        field={m.field}
                        ideal={
                          m.field.kind === "image" && !m.other
                            ? mediaIdeal
                            : undefined
                        }
                        key={m.field.key}
                        onChange={v => onProp(m.field.key, v)}
                        onResolveChannel={onResolveChannel}
                        onUpload={onUploadImage}
                        value={
                          selected.props[m.field.key] ??
                          def.defaults[m.field.key]
                        }
                      />
                    ) : (
                      <ItemFields
                        ideal={m.other ? undefined : mediaIdeal}
                        index={m.index}
                        key={`${m.field.key}-${m.index}`}
                        list={m.field}
                        onChange={v => onProp(m.field.key, v)}
                        onResolveChannel={onResolveChannel}
                        onUpload={onUploadImage}
                        value={
                          selected.props[m.field.key] ??
                          def.defaults[m.field.key]
                        }
                      />
                    )}
                  </Fragment>
                ))
              ) : repeatCount ||
                siteItem.post ||
                siteItem.category ||
                postBlockHit ||
                ((itemLink || iconable) &&
                  !menuHit &&
                  !focusHint?.ad) ? null : (
                <Tip
                  items={
                    menuHit ||
                    (elLabel === "link" &&
                      (selected.type === "header" ||
                        selected.type === "footer"))
                      ? [
                          "Os links do menu ficam em “Menu do site”, logo abaixo.",
                        ]
                      : focusHint?.ad
                        ? [
                            "Este espaço usa o anúncio global do site.",
                            "Vale para todos os anúncios da mesma posição.",
                            "Edite as imagens e o link logo abaixo.",
                          ]
                        : [
                            "Este item não tem texto ou imagem próprios para editar aqui.",
                            "Para o conteúdo do bloco, selecione o bloco no caminho acima.",
                          ]
                  }
                />
              )}
              {siteItem.post || siteItem.category ? (
                <SiteItemFields
                  category={siteItem.category}
                  focus={focusHint?.value}
                  key={`${siteItem.post?.id ?? siteItem.category?.id}-${focusHint?.n}`}
                  onCategory={onCategory}
                  onOpenPath={onOpenPath}
                  onPost={onPost}
                  onUpload={onUploadImage}
                  post={siteItem.post}
                  site={site}
                />
              ) : null}
              {focusHint?.ad &&
              selected.type === "newsFeed" &&
              focusHint.adKind !== "banner" ? (
                <SideCountField onTheme={onTheme} site={site} />
              ) : null}
              {focusHint?.ad && focusHint.adKind && itemMatches.length === 0 ? (
                <AdButton
                  blockId={selected.id}
                  kind={focusHint.adKind}
                  label="Este anúncio"
                  onOpenAd={onOpenAd}
                />
              ) : null}
              {itemLink &&
              !itemMatches.some(
                m =>
                  !m.other &&
                  (m.kind === "field"
                    ? m.field.kind === "url"
                    : m.field.itemFields?.some(f => f.kind === "url"))
              ) ? (
                <div className="sbe-itemlink">
                  <LinkField link={itemLink} />
                </div>
              ) : null}
              {iconable ? (
                <div className="sbe-iconset">
                  <div className="sbe-cf">
                    <span className="sbe-cf-l">
                      Ícone
                      {libName ? <LibIcon name={libName} size={14} /> : null}
                    </span>
                    <div className="sbe-cf-tools">
                      <button
                        aria-label="Sem ícone"
                        className={iconValue ? "sbe-iconbtn" : "sbe-iconbtn on"}
                        onClick={() => onStyle({ icon: undefined }, "Ícone")}
                        title="Sem ícone"
                        type="button"
                      >
                        <Icon name="ban" size={13} />
                      </button>
                      {onUploadImage ? (
                        <label
                          aria-label="Enviar ícone"
                          className={
                            iconValue && !libName
                              ? "sbe-iconbtn on"
                              : "sbe-iconbtn"
                          }
                          title="Enviar um ícone (SVG, PNG ou WebP)"
                        >
                          <Icon name="upload" size={13} />
                          <input
                            accept="image/svg+xml,image/png,image/webp"
                            hidden
                            onChange={async e => {
                              const file = e.target.files?.[0];
                              e.target.value = "";
                              if (!file) return;
                              setIconError("");
                              try {
                                const url = await onUploadImage(file);
                                onStyle({ icon: url }, "Ícone");
                              } catch (err) {
                                setIconError(
                                  err instanceof Error
                                    ? err.message
                                    : "Não deu para enviar o ícone."
                                );
                              }
                            }}
                            type="file"
                          />
                        </label>
                      ) : null}
                      <button
                        aria-label="Biblioteca de ícones"
                        className={libName ? "sbe-iconbtn on" : "sbe-iconbtn"}
                        onClick={() => setIconLib(true)}
                        title="Biblioteca de ícones"
                        type="button"
                      >
                        <Icon name="library-big" size={13} />
                      </button>
                    </div>
                  </div>
                  {iconError ? <p className="sbe-hint">{iconError}</p> : null}
                  {iconValue ? (
                    <>
                      <div className="sbe-cf">
                        <span className="sbe-cf-l">Posição do ícone</span>
                        <Seg
                          onPick={v =>
                            onStyle(
                              { iconPos: v === "after" ? "after" : undefined },
                              "Posição do ícone"
                            )
                          }
                          options={[
                            {
                              label: "Antes",
                              title: "Antes do texto",
                              value: "before",
                            },
                            {
                              label: "Depois",
                              title: "Depois do texto",
                              value: "after",
                            },
                          ]}
                          value={st.iconPos === "after" ? "after" : "before"}
                        />
                      </div>
                      <Slider
                        label="Espaçamento do ícone"
                        max={60}
                        onChange={v =>
                          onStyle({ iconGap: v }, "Espaçamento do ícone")
                        }
                        suffix="px"
                        value={
                          st.iconGap !== undefined && st.iconGap !== ""
                            ? num(st.iconGap)
                            : 8
                        }
                      />
                    </>
                  ) : null}
                </div>
              ) : null}
              {iconLib ? (
                <IconLibrary
                  onClose={() => setIconLib(false)}
                  onPick={n => onStyle({ icon: `i:${n}` }, "Ícone")}
                  value={libName}
                />
              ) : null}
              {isButton ? (
                <IdInput
                  key={`id-${selKey}`}
                  label="ID do botão"
                  onCommit={v =>
                    onStyle({ elId: v || undefined }, "ID do botão")
                  }
                  value={String(st.elId ?? "")}
                />
              ) : null}
            </Section>
          ) : def && def.fields.length > 0 ? (
            <Section defaultOpen tab="content" title="Conteúdo">
              {def.fields
                .filter(f => !f.pin)
                .filter(
                  f => !(numberedAds && isOwnAdField(selected.type, f.key))
                )
                .filter(f =>
                  fieldVisible(f, { ...def.defaults, ...selected.props })
                )
                .map(field => (
                  <FieldInput
                    adSpec={adSpecFor(field)}
                    field={field}
                    key={field.key}
                    onChange={v => onProp(field.key, v)}
                    onProp={onProp}
                    onResolveChannel={onResolveChannel}
                    onUpload={onUploadImage}
                    value={selected.props[field.key] ?? def.defaults[field.key]}
                    values={{ ...def.defaults, ...selected.props }}
                  />
                ))}
              {numberedAds && selected.type === "newsFeed" ? (
                <SideCountField onTheme={onTheme} site={site} />
              ) : null}
              {numberedAds
                ? blockAdKeys(
                    selected.type,
                    selected.props,
                    sideAdCount(site.theme, 1)
                  ).map(kind => (
                    <AdButton
                      blockId={selected.id}
                      key={kind}
                      kind={kind}
                      label={BLOCK_AD_LABELS[kind]}
                      onOpenAd={onOpenAd}
                    />
                  ))
                : null}
            </Section>
          ) : null}

          {(selected.type === "header" ||
            selected.type === "footer" ||
            (elPath && menuHit)) &&
          (!elPath ||
            ((elLabel === "link" || menuHit) &&
              !itemMatches.some(m => m.kind === "item"))) ? (
            <Section
              scope={elPath ? "el" : "block"}
              tab="content"
              title="Menu do site"
            >
              <Tip items={["Mudar aqui vale para o cabeçalho e o rodapé."]} />
              {selected.type === "footer" && elPath ? (
                <div className="sbe-list-item">
                  <Tip
                    items={[
                      "Para ter links diferentes só no rodapé, sem mexer no menu do cabeçalho, use Personalizar.",
                      "O rodapé ganha a própria lista de links, cada um com nome e endereço seus.",
                    ]}
                    label="Links só do rodapé"
                  />
                  <button
                    onClick={() =>
                      onProp(
                        "menuLinks",
                        site.menu.map(m => ({ label: m.label, url: m.href }))
                      )
                    }
                    type="button"
                  >
                    Personalizar os links do rodapé
                  </button>
                </div>
              ) : null}
              {menuActive.length > 0 ? (
                <>
                  <h4 className="sbe-h">Este link</h4>
                  {menuActive.map(i =>
                    renderMenuItem(site.menu[i] as MenuItem, i)
                  )}
                  <details className="sbe-more">
                    <summary>Todos os links do menu</summary>
                    {site.menu.map((item, i) =>
                      menuActive.includes(i) ? null : renderMenuItem(item, i)
                    )}
                  </details>
                </>
              ) : (
                site.menu.map((item, i) => renderMenuItem(item, i))
              )}
              <button
                onClick={() =>
                  onMenu([...site.menu, { href: "/", label: "Novo link" }])
                }
                type="button"
              >
                + Adicionar link
              </button>
            </Section>
          ) : null}

          {itemLink && !elPath ? (
            <Section defaultOpen scope="block" tab="content" title="Link">
              {/* O mesmo link do botão "Link" da barra: os dois lugares mostram e trocam o mesmo endereço. */}
              <div className="sbe-itemlink">
                <LinkField link={itemLink} />
              </div>
            </Section>
          ) : null}

          <Section
            defaultOpen
            scope={elPath ? "el" : "block"}
            tab="style"
            title={kindTitle}
          >
            {onAlign ? (
              <div className="sbe-cf">
                <span className="sbe-cf-l">Posição</span>
                <div className="sbe-aligns">
                  {ALIGNS.map(a => (
                    <button
                      aria-label={`Alinhar: ${a.label}`}
                      key={a.to}
                      onClick={() => onAlign(a.to)}
                      title={a.label}
                      type="button"
                    >
                      <Icon name={a.icon} size={15} />
                    </button>
                  ))}
                </div>
              </div>
            ) : null}
            {media ? null : (
              <>
                <PopRow
                  active={TYPO_KEYS.some(
                    k => st[k] !== undefined && st[k] !== ""
                  )}
                  label="Tipografia"
                  onReset={() =>
                    onStyle(
                      Object.fromEntries(TYPO_KEYS.map(k => [k, undefined])),
                      "Tipografia"
                    )
                  }
                  width={284}
                >
                  <FontPicker
                    aside={
                      <Seg
                        onPick={v => set("textAlign", "Alinhamento")(v)}
                        options={[
                          {
                            icon: "align-left",
                            title: "Esquerda",
                            value: "left",
                          },
                          {
                            icon: "align-center",
                            title: "Centro",
                            value: "center",
                          },
                          {
                            icon: "align-right",
                            title: "Direita",
                            value: "right",
                          },
                          {
                            icon: "align-justify",
                            title: "Justificado",
                            value: "justify",
                          },
                        ]}
                        value={(st.textAlign as string | undefined) ?? "left"}
                      />
                    }
                    custom={customFonts(site.theme)}
                    onPick={v => set("fontFamily", "Fonte")(v)}
                    onTheme={onTheme}
                    onUploadFont={onUploadFont}
                    value={st.fontFamily as string | undefined}
                  />
                  <div className="sbe-props" key={selKey}>
                    <select
                      aria-label="Peso"
                      onChange={e =>
                        set(
                          "fontWeight",
                          "Peso"
                        )(e.target.value ? Number(e.target.value) : undefined)
                      }
                      title="Peso"
                      value={num(st.fontWeight) || ""}
                    >
                      <option value="">Peso padrão</option>
                      {num(st.fontWeight) &&
                      !FONT_WEIGHTS.some(
                        w => w.value === num(st.fontWeight)
                      ) ? (
                        <option value={num(st.fontWeight)}>
                          {num(st.fontWeight)}
                        </option>
                      ) : null}
                      {FONT_WEIGHTS.map(w => (
                        <option key={w.value} value={w.value}>
                          {w.label}
                        </option>
                      ))}
                    </select>
                    <PropField
                      icon="type"
                      label="Tamanho da letra"
                      onText={raw => {
                        if (raw.trim() === "")
                          set("fontSize", "Tamanho")(undefined);
                        const n = typedNumber(raw);
                        if (n !== undefined && n > 0)
                          set("fontSize", "Tamanho")(n);
                      }}
                      placeholder="auto"
                      range={{
                        max: 96,
                        min: 8,
                        onChange: set("fontSize", "Tamanho"),
                        value: num(st.fontSize) || 16,
                      }}
                      value={st.fontSize ?? ""}
                    />
                    <PropField
                      icon="letter-space"
                      label="Espaçamento entre letras"
                      onText={raw => {
                        const n = typedNumber(raw);
                        if (n !== undefined) setLetters(n);
                      }}
                      range={{
                        max: LETTER_MAX,
                        min: LETTER_MIN,
                        onChange: setLetters,
                        step: 10,
                        value: spacing.letters,
                      }}
                      value={spacing.letters}
                    />
                    <PropField
                      icon="line-space"
                      label="Espaçamento entre linhas"
                      onText={raw => {
                        const n = typedNumber(raw);
                        if (n !== undefined && n >= LINE_MIN) setLines(n);
                      }}
                      range={{
                        max: LINE_MAX,
                        min: LINE_MIN,
                        onChange: setLines,
                        step: 0.01,
                        value: spacing.lines,
                      }}
                      value={spacing.lines}
                    />
                  </div>

                  <div className="sbe-line">
                    <span>Maiúsculas</span>
                    <button
                      className={
                        st.textTransform === "uppercase"
                          ? "sbe-toggle on"
                          : "sbe-toggle"
                      }
                      onClick={() =>
                        set(
                          "textTransform",
                          "Maiúsculas"
                        )(
                          st.textTransform === "uppercase"
                            ? undefined
                            : "uppercase"
                        )
                      }
                      type="button"
                    >
                      <span />
                    </button>
                  </div>
                </PopRow>
                <PopRow
                  active={Boolean(st.textShadow)}
                  label="Sombra do texto"
                  onReset={() =>
                    onStyle({ textShadow: undefined }, "Sombra do texto")
                  }
                >
                  <ShadowControls onStyle={onStyle} style={st} text />
                </PopRow>
              </>
            )}
            <StateTabs onPick={setColorState} value={colorState} />
            {colorState === "normal" ? (
              <>
                {media ? null : (
                  <ColorField
                    gradient
                    label="Cor do texto"
                    live={live?.color}
                    onChange={set("color", "Cor do texto")}
                    resolve={resolve}
                    value={st.color as string | undefined}
                  />
                )}
                <ColorField
                  gradient
                  label="Cor de fundo"
                  live={live?.background}
                  liveRaw={live?.backgroundCss}
                  none
                  onChange={set("background", "Fundo")}
                  resolve={resolve}
                  value={st.background as string | undefined}
                />
                {live?.backgroundImage && !live.backgroundCss ? (
                  <Tip
                    items={[
                      "Este item tem imagem de fundo: a cor aparece por trás dela.",
                    ]}
                    label="Sobre esta cor"
                  />
                ) : live?.backgroundFrom === "parent" && !st.background ? (
                  <Tip
                    items={[
                      "Esta cor vem do elemento de fora.",
                      "Escolher uma aqui pinta só este item.",
                    ]}
                    label="Sobre esta cor"
                  />
                ) : null}
              </>
            ) : (
              <>
                {media ? null : (
                  <ColorField
                    gradient
                    label="Cor do texto"
                    onChange={set(
                      "hoverColor",
                      "Cor do texto ao passar o mouse"
                    )}
                    resolve={resolve}
                    value={st.hoverColor as string | undefined}
                  />
                )}
                <ColorField
                  gradient
                  label="Cor de fundo"
                  none
                  onChange={set("hoverBackground", "Fundo ao passar o mouse")}
                  resolve={resolve}
                  value={st.hoverBackground as string | undefined}
                />
                <ColorField
                  gradient
                  label="Cor da borda"
                  onChange={set(
                    "hoverBorderColor",
                    "Cor da borda ao passar o mouse"
                  )}
                  resolve={resolve}
                  value={st.hoverBorderColor as string | undefined}
                />
                <div className="sbe-field">
                  <span>Ao passar o mouse</span>
                  <select
                    onChange={e =>
                      onFx(
                        { hover: (e.target.value || undefined) as Fx["hover"] },
                        "Efeito de hover"
                      )
                    }
                    value={fx.hover ?? ""}
                  >
                    <option value="">Nenhum</option>
                    {HOVER_EFFECTS.map(k => (
                      <option key={k} value={k}>
                        {HOVER_LABELS[k]}
                      </option>
                    ))}
                  </select>
                </div>
                {fx.hover ? (
                  <Slider
                    label="Duração do hover (ms)"
                    max={HOVER_MS.max}
                    min={HOVER_MS.min}
                    onChange={v =>
                      onFx(
                        {
                          hoverMs: Math.min(
                            HOVER_MS.max,
                            Math.max(HOVER_MS.min, Math.round(v))
                          ),
                        },
                        "Duração do hover"
                      )
                    }
                    value={fx.hoverMs ?? HOVER_MS.default}
                  />
                ) : null}
                {fx.hover === "tilt" ? (
                  <>
                    <Slider
                      label="Inclinação máxima (graus)"
                      max={TILT.max}
                      min={TILT.min}
                      onChange={v =>
                        onFx(
                          {
                            tiltMax: Math.min(
                              TILT.max,
                              Math.max(TILT.min, Math.round(v))
                            ),
                          },
                          "Inclinação máxima"
                        )
                      }
                      value={fx.tiltMax ?? TILT.default}
                    />
                    <div className="sbe-line">
                      <span>Reflexo de luz seguindo o mouse</span>
                      <button
                        className={
                          fx.tiltGlare ? "sbe-toggle on" : "sbe-toggle"
                        }
                        onClick={() =>
                          onFx(
                            { tiltGlare: fx.tiltGlare ? undefined : true },
                            "Reflexo da inclinação"
                          )
                        }
                        type="button"
                      >
                        <span />
                      </button>
                    </div>
                  </>
                ) : null}
              </>
            )}
            <PopRow
              active={Boolean(st.boxShadow)}
              label="Sombra da caixa"
              onReset={() =>
                onStyle({ boxShadow: undefined }, "Sombra da caixa")
              }
            >
              <ShadowControls onStyle={onStyle} style={st} />
            </PopRow>
            <div className="sbe-cf">
              <span className="sbe-cf-l">Tipo de borda</span>
              <select
                aria-label="Tipo de borda"
                className="sbe-cf-select"
                onChange={e => {
                  const v = e.target.value;
                  onStyle(
                    v === ""
                      ? {
                          borderColor: undefined,
                          borderStyle: undefined,
                          borderWidth: undefined,
                        }
                      : v === "none"
                        ? { borderStyle: "none" }
                        : {
                            borderColor:
                              st.borderColor ?? live?.borderColor ?? "#1d1c1a",
                            borderStyle: v,
                            borderWidth: st.borderWidth || 1,
                          },
                    "Tipo de borda"
                  );
                }}
                value={String(st.borderStyle ?? liveBorder ?? "")}
              >
                {BORDER_TYPES.map(b => (
                  <option key={b.value} value={b.value}>
                    {b.label}
                  </option>
                ))}
              </select>
            </div>
            {(st.borderStyle ?? liveBorder) &&
            (st.borderStyle ?? liveBorder) !== "none" ? (
              <>
                <SidesField
                  label="Largura da borda"
                  live={live?.borderWidth}
                  onChange={v =>
                    onStyle({ borderWidth: v }, "Largura da borda")
                  }
                  units={["px"]}
                  value={st.borderWidth}
                />
                <ColorField
                  gradient
                  label="Cor da borda"
                  live={live?.borderColor}
                  onChange={c =>
                    onStyle(
                      c
                        ? borderColorPatch(c, st, liveBg)
                        : { borderColor: undefined },
                      "Cor da borda"
                    )
                  }
                  resolve={resolve}
                  value={st.borderColor as string | undefined}
                />
              </>
            ) : null}
            <SidesField
              corners
              label="Raio da borda"
              live={live?.borderRadius}
              onChange={v => onStyle({ borderRadius: v }, "Raio da borda")}
              units={["px", "%"]}
              value={st.borderRadius}
            />
            <SidesField
              label="Preenchimento"
              live={live?.padding}
              onChange={v => onStyle({ padding: v }, "Preenchimento")}
              units={["px", "em", "%"]}
              value={st.padding}
            />
            <PopRow
              active={
                st.opacity !== undefined ||
                Boolean(st.filter) ||
                Boolean(st.backdropFilter)
              }
              label="Opacidade e desfoque"
              onReset={() =>
                onStyle(
                  {
                    backdropFilter: undefined,
                    filter: undefined,
                    opacity: undefined,
                  },
                  "Opacidade e desfoque"
                )
              }
            >
              <VisibilityControls onStyle={onStyle} style={st} />
            </PopRow>
          </Section>

          {elPath && elLabel === "imagem" ? (
            <Section scope="el" tab="style" title="Enquadrar imagem">
              {(() => {
                const f = parseFrame(st.frame);
                const save = (patch: Partial<Frame>) => {
                  const next = { ...f, ...patch };
                  onStyle(
                    {
                      frame: isDefaultFrame(next)
                        ? undefined
                        : formatFrame(next),
                    },
                    "Enquadramento"
                  );
                };
                return (
                  <>
                    <Tip
                      items={[
                        "Dois cliques na imagem para arrastá-la direto no canvas.",
                        "A roda do mouse dá o zoom.",
                      ]}
                    />
                    <Slider
                      label="Zoom"
                      max={FRAME_ZOOM_MAX * 100}
                      min={FRAME_ZOOM_MIN * 100}
                      onChange={v => save({ z: v / 100 })}
                      suffix="%"
                      value={Math.round(f.z * 100)}
                    />
                    <Slider
                      label="Horizontal"
                      max={100}
                      min={-100}
                      onChange={v => save({ x: v })}
                      value={f.x}
                    />
                    <Slider
                      label="Vertical"
                      max={100}
                      min={-100}
                      onChange={v => save({ y: v })}
                      value={f.y}
                    />
                    {isDefaultFrame(f) ? null : (
                      <button
                        className="sbe-btn"
                        onClick={() =>
                          onStyle({ frame: undefined }, "Enquadramento")
                        }
                        type="button"
                      >
                        Restaurar enquadramento
                      </button>
                    )}
                  </>
                );
              })()}
            </Section>
          ) : null}

          <Section
            defaultOpen
            scope={elPath ? "el" : "block"}
            tab="advanced"
            title="Layout"
          >
            <SidesField
              label="Margem"
              negative
              onChange={v => onStyle({ margin: v }, "Margem")}
              units={["px", "%", "em"]}
              value={st.margin}
            />
            <div className="sbe-props" key={selKey}>
              {(
                [
                  ["width", "Largura", "L", 1600],
                  ["height", "Altura", "A", 800],
                ] as const
              ).map(([field, label, prefix, max]) => {
                // Altura pelas alças do canvas é mínima (`minHeight`: o texto nunca fica cortado). O painel mostra e
                // troca a altura que estiver gravada, então arrastar a alça aparece aqui e o número daqui vale na alça.
                const key =
                  field === "height" &&
                  (st.height === undefined || st.height === "auto") &&
                  st.minHeight !== undefined
                    ? "minHeight"
                    : field;
                const v = st[key];
                const px =
                  typeof v === "number" ? v : Number.parseFloat(String(v));
                // Sem medida gravada: o tamanho que o item tem agora no canvas (como no Elementor).
                const now = live?.[field];
                return (
                  <PropField
                    key={field}
                    label={label}
                    onReset={
                      v === undefined || v === ""
                        ? undefined
                        : () =>
                            onStyle(
                              field === "height"
                                ? { height: "", minHeight: "" }
                                : { [key]: "" },
                              label
                            )
                    }
                    onText={strSetter(key, label)}
                    placeholder={now ? `auto · ${now}px` : "auto"}
                    prefix={prefix}
                    range={{
                      max,
                      min: 0,
                      onChange: n => onStyle({ [key]: n }, label),
                      value: Number.isFinite(px) ? px : (now ?? 0),
                    }}
                    value={v ?? ""}
                  />
                );
              })}
              <PropField
                label="Largura máxima"
                onText={strSetter("maxWidth", "Largura máxima")}
                placeholder="livre"
                prefix="Máx"
                value={st.maxWidth ?? ""}
              />
              {(["x", "y"] as const).map(axis => {
                const pos = parseTranslate(st.translate);
                return (
                  <PropField
                    key={axis}
                    label={
                      axis === "x" ? "Mover na horizontal" : "Mover na vertical"
                    }
                    onText={raw => {
                      const n = raw.trim() === "" ? 0 : typedNumber(raw);
                      if (n === undefined) return;
                      const next = { ...pos, [axis]: n };
                      set(
                        "translate",
                        "Posição"
                      )(
                        next.x === 0 && next.y === 0
                          ? undefined
                          : formatTranslate(next)
                      );
                    }}
                    prefix={axis.toUpperCase()}
                    value={pos[axis]}
                  />
                );
              })}
            </div>
            <Tip
              items={[
                "Número = pixels; também aceita %, rem…",
                "Deixe um dos dois em auto para não deformar a imagem.",
                "No canvas: lados mudam a largura (o texto quebra em mais linhas), em cima e embaixo a altura, e os cantos a escala.",
              ]}
              label="Como redimensionar"
            />
            <Tip
              items={[
                "Arraste o item no canvas (Shift = um eixo só, Alt = sem encaixe).",
                "Setas do teclado empurram 1 px (Shift = 10 px).",
                "Só vale em tela larga; no celular e no tablet o item volta ao lugar.",
              ]}
              label="Como mover"
            />
            {st.translate ? (
              <button
                className="sbe-btn"
                onClick={() => set("translate", "Posição")(undefined)}
                type="button"
              >
                Voltar ao lugar original
              </button>
            ) : null}
            {elPath && onLayer ? (
              <div className="sbe-field">
                <span>Camada (o que fica na frente de quê)</span>
                <div className="sbe-layerops">
                  {LAYER_OPS.map(o => (
                    <button
                      key={o.op}
                      onClick={() => onLayer(o.op)}
                      type="button"
                    >
                      {o.label}
                    </button>
                  ))}
                </div>
              </div>
            ) : null}
            {elPath ? (
              isButton ? null : (
                <IdInput
                  key={`id-${selKey}`}
                  label="ID do item"
                  onCommit={v =>
                    onStyle({ elId: v || undefined }, "ID do item")
                  }
                  value={String(st.elId ?? "")}
                />
              )
            ) : (
              <AnchorInput
                key={selected.id}
                onCommit={onAnchor}
                value={selected.anchor ?? ""}
              />
            )}
          </Section>

          <Section
            scope={elPath ? "el" : "block"}
            tab="advanced"
            title="Efeitos de movimento"
          >
            <div className="sbe-field">
              <span>Entrada (ao rolar até aqui)</span>
              <select
                onChange={e =>
                  onFx(
                    { enter: (e.target.value || undefined) as Fx["enter"] },
                    "Efeito de entrada"
                  )
                }
                value={fx.enter ?? ""}
              >
                <option value="">Nenhum</option>
                {ENTER_EFFECTS.map(k => (
                  <option key={k} value={k}>
                    {ENTER_LABELS[k]}
                  </option>
                ))}
              </select>
            </div>
            {(
              [
                ["enterTablet", "Efeito no tablet (768–1024px)"],
                ["enterMobile", "Efeito no celular (até 767px)"],
              ] as const
            ).map(([key, label]) => (
              <div className="sbe-field" key={key}>
                <span>{label}</span>
                <select
                  onChange={e =>
                    onFx(
                      { [key]: (e.target.value || undefined) as EnterScreen },
                      label
                    )
                  }
                  value={fx[key] ?? ""}
                >
                  <option value="">
                    {key === "enterMobile"
                      ? "Igual ao tablet"
                      : "Igual ao computador"}
                  </option>
                  <option value="none">Nenhum nesta tela</option>
                  {ENTER_EFFECTS.map(k => (
                    <option key={k} value={k}>
                      {ENTER_LABELS[k]}
                    </option>
                  ))}
                </select>
              </div>
            ))}
            {fx.enter || fx.enterTablet || fx.enterMobile ? (
              <Slider
                label="Atraso (ms)"
                max={2000}
                onChange={v => onFx({ delay: v }, "Atraso do efeito")}
                value={fx.delay ?? 0}
              />
            ) : null}
            <Slider
              label="Parallax"
              max={10}
              min={-10}
              onChange={v => onFx({ parallax: v }, "Parallax")}
              value={fx.parallax ?? 0}
            />
            {fx.parallax ? (
              <div className="sbe-line">
                <span>Parallax só no computador</span>
                <button
                  className={
                    fx.parallaxScreens === "desktop"
                      ? "sbe-toggle on"
                      : "sbe-toggle"
                  }
                  onClick={() =>
                    onFx(
                      {
                        parallaxScreens:
                          fx.parallaxScreens === "desktop"
                            ? undefined
                            : "desktop",
                      },
                      "Parallax só no computador"
                    )
                  }
                  type="button"
                >
                  <span />
                </button>
              </div>
            ) : null}
            <Slider
              label="Seguir o mouse"
              max={10}
              min={-10}
              onChange={v => onFx({ mouse: v || undefined }, "Seguir o mouse")}
              value={fx.mouse ?? 0}
            />
            <Tip
              items={[
                "Número positivo: o item acompanha o mouse.",
                "Número negativo: ele anda ao contrário.",
              ]}
              label="Como seguir o mouse"
            />
            {fx.enter === "pulse" ? (
              <div className="sbe-line">
                <span>Pulsar sem parar</span>
                <button
                  className={fx.loop ? "sbe-toggle on" : "sbe-toggle"}
                  onClick={() =>
                    onFx({ loop: fx.loop ? undefined : true }, "Pulso em loop")
                  }
                  type="button"
                >
                  <span />
                </button>
              </div>
            ) : null}
            <div className="sbe-line">
              <span>Contar números de 0 até o valor</span>
              <button
                className={fx.count ? "sbe-toggle on" : "sbe-toggle"}
                onClick={() =>
                  onFx({ count: fx.count ? undefined : true }, "Contador")
                }
                type="button"
              >
                <span />
              </button>
            </div>
            {fx.enter ||
            fx.enterTablet ||
            fx.enterMobile ||
            fx.hover ||
            fx.parallax ||
            fx.mouse ||
            fx.count ? (
              <>
                <div className="sbe-line">
                  <span>Aplicar a cada item de dentro</span>
                  <button
                    className={fx.each ? "sbe-toggle on" : "sbe-toggle"}
                    onClick={() =>
                      onFx(
                        { each: fx.each ? undefined : true },
                        "Efeito por item"
                      )
                    }
                    type="button"
                  >
                    <span />
                  </button>
                </div>
                {fx.each && (fx.enter || fx.enterTablet || fx.enterMobile) ? (
                  <Slider
                    label="Atraso entre itens (ms)"
                    max={600}
                    onChange={v => onFx({ stagger: v }, "Atraso entre itens")}
                    value={fx.stagger ?? 0}
                  />
                ) : null}
                <button
                  className="sbe-btn"
                  onClick={() =>
                    onFx(
                      {
                        count: undefined,
                        delay: undefined,
                        each: undefined,
                        enter: undefined,
                        enterMobile: undefined,
                        enterTablet: undefined,
                        hover: undefined,
                        hoverMs: undefined,
                        mouse: undefined,
                        parallax: undefined,
                        parallaxScreens: undefined,
                        stagger: undefined,
                        tiltGlare: undefined,
                        tiltMax: undefined,
                      },
                      "Remover efeitos"
                    )
                  }
                  type="button"
                >
                  Remover efeitos
                </button>
              </>
            ) : null}
            <AnimationControl onStyle={onStyle} style={st} />
            <Tip
              items={[
                "Entrada, parallax, seguir o mouse e contador aparecem na prévia e no site publicado.",
                "No editor o conteúdo fica parado, para facilitar a edição.",
              ]}
            />
          </Section>

          <Section
            scope={elPath ? "el" : "block"}
            tab="advanced"
            title="Transformar"
          >
            <div className="sbe-props" key={selKey}>
              {elPath ? (
                <PropField
                  icon="scale"
                  label="Escala"
                  onReset={
                    st.zoom === undefined || st.zoom === ""
                      ? undefined
                      : () => onStyle({ zoom: "" }, "Escala")
                  }
                  onText={raw => {
                    const n = typedNumber(raw);
                    if (n === undefined || n < 20 || n > 300) return;
                    onStyle({ zoom: n === 100 ? "" : n / 100 }, "Escala");
                  }}
                  range={{
                    max: 300,
                    min: 20,
                    onChange: n =>
                      onStyle({ zoom: n === 100 ? "" : n / 100 }, "Escala"),
                    value: Math.round((Number(st.zoom) || 1) * 100),
                  }}
                  resetTitle="Tamanho do template (100%)"
                  suffix="%"
                  value={Math.round((Number(st.zoom) || 1) * 100)}
                />
              ) : null}
            </div>
            <Slider
              label="Girar (graus)"
              max={180}
              min={-180}
              onChange={v =>
                onStyle({ rotate: v ? `${v}deg` : undefined }, "Girar")
              }
              value={Math.round(num(st.rotate))}
            />
            {(
              [
                ["x", "Espelhar na horizontal"],
                ["y", "Espelhar na vertical"],
              ] as const
            ).map(([axis, label]) => {
              const flip = parseFlip(st.scale);
              const on = flip[axis];
              return (
                <div className="sbe-line" key={axis}>
                  <span>{label}</span>
                  <button
                    aria-checked={on}
                    aria-label={label}
                    className={on ? "sbe-toggle on" : "sbe-toggle"}
                    onClick={() =>
                      onStyle(
                        { scale: formatFlip({ ...flip, [axis]: !on }) },
                        label
                      )
                    }
                    role="switch"
                    type="button"
                  >
                    <span />
                  </button>
                </div>
              );
            })}
          </Section>

          <Section
            scope={elPath ? "el" : "block"}
            tab="advanced"
            title="Máscara"
          >
            <div className="sbe-cf">
              <span className="sbe-cf-l">Forma</span>
              <select
                aria-label="Forma da máscara"
                className="sbe-cf-select"
                onChange={e =>
                  onStyle({ clipPath: e.target.value || undefined }, "Máscara")
                }
                value={String(st.clipPath ?? "")}
              >
                {MASK_SHAPES.some(m => m.value === st.clipPath) ||
                !st.clipPath ? null : (
                  <option value={String(st.clipPath)}>Personalizada</option>
                )}
                {MASK_SHAPES.map(m => (
                  <option key={m.value} value={m.value}>
                    {m.label}
                  </option>
                ))}
              </select>
            </div>
          </Section>

          <Section
            scope={elPath ? "el" : "block"}
            tab="advanced"
            title="Responsivo"
          >
            {(
              [
                ["desktop", "Ocultar no computador"],
                ["tablet", "Ocultar no tablet"],
                ["mobile", "Ocultar no celular"],
              ] as const
            ).map(([device, label]) => {
              const hidden = hideList(st.hideOn);
              const on = hidden.includes(device);
              return (
                <div className="sbe-line" key={device}>
                  <span>{label}</span>
                  <button
                    aria-checked={on}
                    aria-label={label}
                    className={on ? "sbe-toggle on" : "sbe-toggle"}
                    onClick={() => {
                      const next = on
                        ? hidden.filter(d => d !== device)
                        : [...hidden, device];
                      onStyle(
                        { hideOn: next.length ? next.join(" ") : undefined },
                        label
                      );
                    }}
                    role="switch"
                    type="button"
                  >
                    <span />
                  </button>
                </div>
              );
            })}
            <Tip
              items={[
                "Some do site publicado só na tela escolhida.",
                "No editor ele continua aparecendo, apagado, para dar para selecionar e mostrar de novo.",
              ]}
            />
          </Section>
        </div>
      </TabContext.Provider>
    </div>
  );
}
