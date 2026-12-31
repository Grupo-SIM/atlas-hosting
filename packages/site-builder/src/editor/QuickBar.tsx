"use client";

import {
  type CSSProperties,
  type ReactNode,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { NetworkGlyph } from "../blocks/helpers.js";
import { SOCIAL_NETWORKS } from "../blocks/social-networks.js";
import type { FieldDef } from "../blocks/types.js";
import type { PostSource, Site } from "../model/index.js";
import {
  FRAME_ZOOM_MAX,
  FRAME_ZOOM_MIN,
  type Frame,
  formatFrame,
  isDefaultFrame,
  parseFrame,
} from "../model/style.js";
import { mediaKindOf, uploadSizeError } from "../upload-limits.js";
import { ColorPickerButton } from "./ColorPicker.js";
import {
  AnimationControl,
  BorderControls,
  ShadowControls,
  VisibilityControls,
} from "./EffectsControls.js";
import { FontButton } from "./FontPanel.js";
import { FieldInput, Tip } from "./fields.js";
import { fontName } from "./font-styles.js";
import type { AlignScope, AlignTo } from "./groups.js";
import { Icon } from "./icons.js";
import { type ItemLink, LinkField } from "./LinkField.js";
import { LAYER_OPS, type LayerCheck, type LayerOp } from "./layer-order.js";
import type { LiveColors } from "./live-colors.js";
import { PostSourceControls } from "./PostSourceControls.js";
import type { MediaMode } from "./quick-target.js";
import { spacingOf, TextSpacingControls } from "./text-spacing.js";

const RECENT_KEY = "sbe:recent-colors";
const HEX = /^#[0-9a-f]{6}$/i;

/** Cores usadas por último (neste navegador), da mais nova para a mais antiga. */
function readRecent(): string[] {
  try {
    const raw = JSON.parse(localStorage.getItem(RECENT_KEY) ?? "[]");
    return Array.isArray(raw)
      ? raw.filter((c): c is string => typeof c === "string" && HEX.test(c))
      : [];
  } catch {
    return [];
  }
}

function rememberColor(hex: string): string[] {
  const next = [
    hex.toLowerCase(),
    ...readRecent().filter(c => c.toLowerCase() !== hex.toLowerCase()),
  ].slice(0, 10);
  try {
    localStorage.setItem(RECENT_KEY, JSON.stringify(next));
  } catch {}
  return next;
}

/** Cores do site (as do tema acompanham o tema) e algumas básicas. */
const PALETTE = [
  "var(--sb-accent)",
  "var(--sb-fg)",
  "var(--sb-bg)",
  "var(--sb-card)",
  "var(--sb-muted)",
  "#ffffff",
  "#0f172a",
  "#94a3b8",
  "#38bdf8",
  "#FFB800",
  "#34d399",
  "#f43f5e",
];

/** Fecha ao clicar fora ou apertar Esc. */
/** Origem dos posts do bloco do item (menu "Posts"). */
export interface QuickPosts {
  /** Coluna selecionada (bloco com colunas por categoria): muda só ela. */
  item?: string;
  onChange: (next: PostSource | undefined) => void;
  /** Páginas da paginação, quando ligada. */
  pages?: number;
  /** Categoria aberta, num bloco do Layout das categorias: a escolha vale só para ela. */
  scope?: string;
  /** Quantos posts o bloco mostra agora no canvas. */
  shown?: number;
  site: Site;
  value?: PostSource;
}

/**
 * Ícone de rede social clicado (no bloco "Redes sociais" ou num que veio no template, como os do rodapé): trocar a
 * rede, duplicar ou excluir. As cores só dele existem no bloco "Redes sociais" (no template, a cor é a do item).
 */
export interface QuickSocial {
  border?: string;
  color?: string;
  hover?: string;
  network: string;
  onBorder?: (color: string) => void;
  onColor?: (color: string) => void;
  /** Cópia do ícone logo ao lado dele, na mesma fileira. */
  onDuplicate: () => void;
  onHover?: (color: string) => void;
  onNetwork: (id: string) => void;
  onRemove: () => void;
}

/** Botão "Rede": a grade das redes (a mesma lista do painel) para trocar a do ícone clicado. */
function NetworkMenu({ social }: { social: QuickSocial }) {
  const { open, ref, setOpen } = usePopover();
  const current = SOCIAL_NETWORKS.find(n => n.id === social.network);
  return (
    <div className="sbq-menu" ref={ref}>
      <button
        aria-expanded={open}
        className={open ? "sbq-btn on" : "sbq-btn"}
        onClick={() => setOpen(o => !o)}
        title="Trocar a rede deste ícone"
        type="button"
      >
        {current ? <NetworkGlyph net={current} size={13} /> : null}
        {current?.label ?? "Rede"}
        <Icon name="chevron-down" size={12} />
      </button>
      {open ? (
        <div className="sbq-pop sbq-nets">
          <b>Rede deste ícone</b>
          <div className="sbq-net-grid">
            {SOCIAL_NETWORKS.map(n => (
              <button
                aria-pressed={n.id === social.network}
                key={n.id}
                onClick={() => {
                  social.onNetwork(n.id);
                  setOpen(false);
                }}
                title={n.label}
                type="button"
              >
                <span
                  style={
                    {
                      "--soc-brand": n.color,
                      "--soc-on": n.on,
                    } as CSSProperties
                  }
                >
                  <NetworkGlyph net={n} size={15} />
                </span>
                <small>{n.label}</small>
              </button>
            ))}
          </div>
        </div>
      ) : null}
    </div>
  );
}

function PostsMenu({ posts }: { posts: QuickPosts }) {
  const { open, ref, setOpen } = usePopover();
  return (
    <div className="sbq-menu" ref={ref}>
      <button
        aria-expanded={open}
        className={open ? "sbq-btn on" : "sbq-btn"}
        onClick={() => setOpen(o => !o)}
        title="De onde este bloco puxa os posts (categoria, pular os mais recentes)"
        type="button"
      >
        <Icon name="file" size={13} />
        Posts
        <Icon name="chevron-down" size={12} />
      </button>
      {open ? (
        <div className="sbq-pop sbq-posts">
          <b>
            De onde vêm os posts
            {posts.item ? ` · coluna “${posts.item}”` : ""}
          </b>
          <PostSourceControls
            item={posts.item}
            onChange={posts.onChange}
            pages={posts.pages}
            scope={posts.scope}
            shown={posts.shown}
            site={posts.site}
            value={posts.value}
          />
        </div>
      ) : null}
    </div>
  );
}

function usePopover(startOpen = false) {
  const [open, setOpen] = useState(startOpen);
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
  // Aberta, a janela fica inteira na tela onde quer que esteja o item: mede de novo quando ela muda de tamanho (dica
  // aberta, aba trocada), quando a barra anda (a camada mudou e o item foi redesenhado) e ao rolar.
  useLayoutEffect(() => {
    const menu = ref.current;
    if (!(open && menu)) return;
    const fit = () => {
      const pop = menu.querySelector<HTMLElement>(":scope > .sbq-pop");
      if (pop) fitPop(pop, menu);
    };
    fit();
    const pop = menu.querySelector<HTMLElement>(":scope > .sbq-pop");
    const sized =
      typeof ResizeObserver === "undefined" ? null : new ResizeObserver(fit);
    if (pop) sized?.observe(pop);
    const bar = menu.closest<HTMLElement>(".sbq-bar");
    const moved =
      typeof MutationObserver === "undefined"
        ? null
        : new MutationObserver(fit);
    if (bar)
      moved?.observe(bar, {
        attributeFilter: ["style", "data-pop"],
        attributes: true,
      });
    moved?.observe(menu, { childList: true });
    window.addEventListener("resize", fit);
    window.addEventListener("scroll", fit, true);
    return () => {
      sized?.disconnect();
      moved?.disconnect();
      window.removeEventListener("resize", fit);
      window.removeEventListener("scroll", fit, true);
    };
  }, [open]);
  return { open, ref, setOpen };
}

/** Espaço entre a janela e o botão, e da janela até a borda da tela. */
const POP_GAP = 6;
const POP_EDGE = 8;

/**
 * Põe a janela de um botão da barra dentro da tela: abre para o lado que a barra pede (para cima, sem cobrir o item)
 * se couber; senão para o lado em que cabe, ou o que tem mais espaço — e aí rola por dentro. Na horizontal, encosta
 * na borda em vez de passar dela (Camadas, no fim da barra, saía pela direita).
 */
function fitPop(pop: HTMLElement, menu: HTMLElement) {
  const s = pop.style;
  s.maxHeight = "";
  s.overflowY = "";
  s.left = "";
  const m = menu.getBoundingClientRect();
  const h = pop.offsetHeight;
  const w = pop.offsetWidth;
  const below = window.innerHeight - m.bottom - POP_GAP - POP_EDGE;
  const above = m.top - POP_GAP - POP_EDGE;
  const wantsUp = menu.closest<HTMLElement>(".sbq-bar")?.dataset.pop === "up";
  const up = wantsUp
    ? h <= above || (h > below && above > below)
    : h > below && (h <= above || above > below);
  s.top = up ? "auto" : `calc(100% + ${POP_GAP}px)`;
  s.bottom = up ? `calc(100% + ${POP_GAP}px)` : "auto";
  const room = Math.max(120, up ? above : below);
  if (h > room) {
    s.maxHeight = `${room}px`;
    s.overflowY = "auto";
  }
  const right = window.innerWidth - POP_EDGE - (m.left + w);
  s.left = `${Math.max(Math.min(0, right), POP_EDGE - m.left)}px`;
}

/** Botão de cor com a lista: últimas cores, cores do site e uma cor qualquer (seletor ou código). */
function ColorMenu({
  allowNone,
  gradient = false,
  label,
  onPick,
  resolve,
  title,
  value,
}: {
  allowNone?: boolean;
  /** Os seletores ganham a aba "Gradiente" (degradê). */
  gradient?: boolean;
  label: string;
  onPick: (color: string) => void;
  resolve: (color: string) => string;
  /** Dica do botão; sem ela, o próprio rótulo. */
  title?: string;
  /** Cor que o elemento mostra agora (hex ou o degradê escolhido), para o quadradinho e o seletor. */
  value?: string;
}) {
  const { open, ref, setOpen } = usePopover();
  const [recent, setRecent] = useState<string[]>([]);
  const [hex, setHex] = useState("");
  useEffect(() => {
    if (open) {
      setRecent(readRecent());
      setHex(value ?? "");
    }
  }, [open, value]);

  const pick = (color: string) => {
    onPick(color);
    const shown = resolve(color);
    if (HEX.test(shown)) setRecent(rememberColor(shown));
  };

  return (
    <div className="sbq-menu" ref={ref}>
      <button
        aria-expanded={open}
        className={open ? "sbq-btn on" : "sbq-btn"}
        onClick={() => setOpen(o => !o)}
        title={title ?? label}
        type="button"
      >
        <i
          className="sbq-dot"
          style={value ? { background: value } : undefined}
        />
        {label}
        <Icon name="chevron-down" size={12} />
      </button>
      {open ? (
        <div className="sbq-pop sbq-colors">
          {recent.length > 0 ? (
            <>
              <b>Últimas cores</b>
              <div className="sbq-sw">
                {recent.map(c => (
                  <button
                    key={c}
                    onClick={() => pick(c)}
                    style={{ background: c }}
                    title={c}
                    type="button"
                  />
                ))}
              </div>
            </>
          ) : null}
          <b>Cores do site</b>
          <div className="sbq-sw">
            <ColorPickerButton
              gradient={gradient}
              onPick={c => {
                setHex(c);
                pick(c);
              }}
              raw={value}
              value={value}
              variant="add"
            />
            {PALETTE.map(c => (
              <button
                key={c}
                onClick={() => pick(c)}
                style={{ background: resolve(c) }}
                title={c}
                type="button"
              />
            ))}
            {allowNone ? (
              <button
                className="none"
                onClick={() => onPick("transparent")}
                title="Sem cor"
                type="button"
              />
            ) : null}
          </div>
          <b>Escolher outra cor</b>
          <div className="sbq-custom">
            <ColorPickerButton
              gradient={gradient}
              onPick={c => {
                setHex(c);
                pick(c);
              }}
              raw={value}
              value={HEX.test(hex) ? hex : value}
            />
            <input
              onChange={e => setHex(e.target.value)}
              onKeyDown={e => {
                if (e.key === "Enter" && HEX.test(hex)) pick(hex);
              }}
              placeholder="#000000"
              type="text"
              value={hex}
            />
            <button
              className="sbq-use"
              disabled={!HEX.test(hex)}
              onClick={() => pick(hex)}
              type="button"
            >
              Usar
            </button>
          </div>
        </div>
      ) : null}
    </div>
  );
}

export type QuickKind = "box" | "image" | "text" | "video";

/** Cor guardada no bloco (não no elemento) que o item clicado mostra, ex.: o anel em volta do ícone do signo. */
export interface QuickBlockColor {
  label: string;
  onPick: (color: string) => void;
  /** Dica do botão (o que a cor pinta). */
  title: string;
  value?: string;
}

/** Como o texto está agora na tela (lido do DOM), para os botões mostrarem o estado certo. */
export interface LiveText {
  /** Alinhamento calculado (`text-align`), para marcar o botão certo quando o item não tem um próprio. */
  align?: string;
  bold: boolean;
  /** Fonte que a tela mostra (a do item, a do modelo ou a do tema). */
  family?: string;
  italic: boolean;
  /** Espaçamento entre letras que a tela mostra, em milésimos de `em` (0 = normal da fonte). */
  letters?: number;
  /** Espaçamento entre linhas que a tela mostra, como múltiplo do tamanho da letra. */
  lines?: number;
  size: number;
  underline: boolean;
  weight?: number;
  /**
   * Lê de novo na hora do clique. Ao selecionar, o ponteiro ainda está em cima do item e o `:hover` do modelo (link
   * que sublinha ao passar o mouse) enganaria o botão, que gravaria o contrário do que a pessoa vê.
   */
  read?: () => Omit<LiveText, "read">;
}

export interface QuickMedia {
  /** Imagem do cartão selecionado (não a imagem clicada): o botão diz "Trocar imagem" ou "Adicionar imagem". */
  card?: boolean;
  field: FieldDef;
  /** Enquadramento da <img> que o item mostra (`frame` do estilo dela: "zoom x y"). */
  frame?: { onChange: (value: string | undefined) => void; value: string };
  /** Tamanho (px) do lugar da imagem no canvas: o tamanho ideal no ⓘ. */
  ideal?: { h: number; w: number };
  mode: MediaMode;
  onChange: (value: string) => void;
  onUpload?: (file: File) => Promise<string>;
  value: string;
}

const tail = (url: string) => {
  try {
    return decodeURIComponent(url.split(/[?#]/)[0]?.split("/").pop() ?? url);
  } catch {
    return url;
  }
};

/** Vídeo que veio de um link (YouTube, Instagram…): mostra o link e deixa trocar. */
function LinkEditor({ media }: { media: QuickMedia }) {
  const [draft, setDraft] = useState(media.value);
  useEffect(() => setDraft(media.value), [media.value]);
  const apply = () => media.onChange(draft.trim());
  return (
    <div className="sbq-stack">
      <label className="sbe-field">
        <span>Link do vídeo</span>
        <input
          onChange={e => setDraft(e.target.value)}
          onKeyDown={e => {
            if (e.key === "Enter") apply();
          }}
          placeholder="Cole o link do YouTube, Instagram, TikTok…"
          type="text"
          value={draft}
        />
      </label>
      <div className="sbe-row">
        <button
          className="sbe-btn dark"
          disabled={draft.trim() === media.value.trim()}
          onClick={apply}
          type="button"
        >
          Aplicar link
        </button>
        <button
          className="sbe-btn danger"
          onClick={() => media.onChange("")}
          type="button"
        >
          Remover
        </button>
      </div>
    </div>
  );
}

/**
 * Vídeo importado (arquivo): remover ou importar outro. O novo vídeo é enviado e fica guardado à parte; ele só
 * entra no site (e só aparece no canvas) quando se clica em Salvar.
 */
function ImportedEditor({ media }: { media: QuickMedia }) {
  const [staged, setStaged] = useState<{ name: string; url: string } | null>(
    null
  );
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const picker = useRef<HTMLInputElement>(null);

  const choose = async (file: File | undefined) => {
    if (!(file && media.onUpload)) return;
    if (mediaKindOf(file) !== "video") {
      setError("Envie um arquivo de vídeo.");
      return;
    }
    const tooBig = uploadSizeError(file, "video");
    if (tooBig) {
      setError(tooBig);
      return;
    }
    setBusy(true);
    setError("");
    try {
      setStaged({ name: file.name, url: await media.onUpload(file) });
    } catch (e) {
      setError(e instanceof Error ? e.message : "Não foi possível enviar.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="sbq-stack">
      <div className="sbq-file">
        <Icon name="file-text" size={14} />
        <span title={media.value}>{tail(media.value)}</span>
      </div>
      {staged ? (
        <div className="sbq-staged">
          <p>
            <b>{staged.name}</b> está pronto. O vídeo novo só aparece no site
            depois de salvar.
          </p>
          <div className="sbe-row">
            <button
              className="sbe-btn dark"
              onClick={() => {
                media.onChange(staged.url);
                setStaged(null);
              }}
              type="button"
            >
              Salvar
            </button>
            <button
              className="sbe-btn"
              onClick={() => setStaged(null)}
              type="button"
            >
              Cancelar
            </button>
          </div>
        </div>
      ) : (
        <div className="sbe-row">
          {media.onUpload ? (
            <button
              className="sbe-btn"
              disabled={busy}
              onClick={() => picker.current?.click()}
              type="button"
            >
              <Icon name="upload" size={13} />
              {busy ? "Enviando..." : "Importar novo vídeo"}
            </button>
          ) : null}
          <button
            className="sbe-btn danger"
            disabled={busy}
            onClick={() => media.onChange("")}
            type="button"
          >
            <Icon name="trash-2" size={13} />
            Remover vídeo
          </button>
        </div>
      )}
      <input
        accept="video/*"
        hidden
        onChange={e => {
          const file = e.target.files?.[0];
          e.target.value = "";
          void choose(file);
        }}
        ref={picker}
        type="file"
      />
      {error ? <small className="sbe-error">{error}</small> : null}
    </div>
  );
}

/** Zoom e posição da imagem dentro do lugar dela (o que passa das bordas é cortado), como nos anúncios. */
/** Zoom e posição da imagem dentro do lugar dela (barra flutuante e "Conteúdo do item" no painel). */
export function FrameControls({
  frame,
}: {
  frame: NonNullable<QuickMedia["frame"]>;
}) {
  const f = parseFrame(frame.value);
  const save = (patch: Partial<Frame>) => {
    const next = { ...f, ...patch };
    frame.onChange(isDefaultFrame(next) ? undefined : formatFrame(next));
  };
  return (
    <div className="sbfx">
      <b>Enquadramento</b>
      {(
        [
          [
            "Zoom",
            "z",
            FRAME_ZOOM_MIN * 100,
            FRAME_ZOOM_MAX * 100,
            Math.round(f.z * 100),
            "%",
          ],
          ["Horizontal", "x", -100, 100, f.x, ""],
          ["Vertical", "y", -100, 100, f.y, ""],
        ] as const
      ).map(([label, key, min, max, value, suffix]) => (
        <label className="sbe-line" key={key}>
          <span>{label}</span>
          <input
            max={max}
            min={min}
            onChange={e => {
              const v = Number(e.target.value);
              save({ [key]: key === "z" ? v / 100 : v });
            }}
            type="range"
            value={value}
          />
          <span className="sbfx-val">
            {value}
            {suffix}
          </span>
        </label>
      ))}
      {isDefaultFrame(f) ? null : (
        <button
          className="sbe-btn"
          onClick={() => frame.onChange(undefined)}
          type="button"
        >
          Restaurar enquadramento
        </button>
      )}
    </div>
  );
}

/** Janela de edição da imagem ou do vídeo clicado; começa fechada (abre no botão "Imagem"/"Vídeo"). */
function MediaMenu({ media }: { media: QuickMedia }) {
  const { open, ref, setOpen } = usePopover();
  const label =
    media.card && media.mode === "image"
      ? media.value
        ? "Trocar imagem"
        : "Adicionar imagem"
      : media.mode === "image"
        ? "Imagem"
        : media.mode === "link"
          ? "Vídeo (link)"
          : "Vídeo (importado)";
  return (
    <div className="sbq-menu" ref={ref}>
      <button
        aria-expanded={open}
        className={open ? "sbq-btn on" : "sbq-btn"}
        onClick={() => setOpen(o => !o)}
        type="button"
      >
        {label}
        <Icon name="chevron-down" size={12} />
      </button>
      {open ? (
        <div className="sbq-pop sbq-media">
          {media.mode === "image" ? (
            <>
              <FieldInput
                field={{ ...media.field, label: "Imagem" }}
                ideal={media.ideal}
                onChange={v => media.onChange(String(v ?? ""))}
                onUpload={media.onUpload}
                value={media.value}
              />
              {media.frame && media.value ? (
                <FrameControls frame={media.frame} />
              ) : null}
            </>
          ) : media.mode === "link" ? (
            <LinkEditor media={media} />
          ) : (
            <ImportedEditor media={media} />
          )}
        </div>
      ) : null}
    </div>
  );
}

export interface LayerHit {
  blockId: string;
  /** Caixa em que o item selecionado está (a coluna, o rodapé): o fundo dela fica atrás dele, não troca de camada. */
  holds?: boolean;
  label: string;
  on: boolean;
  path: string;
}

/**
 * Camadas: ver o que está empilhado onde se clicou (e escolher) e mandar o elemento para frente ou para trás. Ao abrir
 * (e depois de cada troca), `check` diz o que cada botão faria: o que não mudaria nada fica apagado, e o ⓘ diz por quê.
 */
function LayersMenu({
  check,
  layers,
  onLayer,
  onPick,
}: {
  check?: (op: LayerOp) => LayerCheck;
  layers: LayerHit[];
  onLayer: (op: LayerOp) => void;
  onPick: (blockId: string, path: string, label: string) => void;
}) {
  const { open, ref, setOpen } = usePopover();
  const [checks, setChecks] = useState<Partial<
    Record<LayerOp, LayerCheck>
  > | null>(null);
  const checkRef = useRef(check);
  checkRef.current = check;
  const recheck = () => {
    const run = checkRef.current;
    setChecks(
      run ? Object.fromEntries(LAYER_OPS.map(o => [o.op, run(o.op)])) : null
    );
  };
  // O que está no ponto (outro item escolhido na lista, o mesmo item depois de mexer) muda o que cada botão faria.
  const at = layers.map(l => `${l.blockId}:${l.path}:${l.on}`).join("|");
  // Mede de novo ao abrir e quando a seleção ou o ponto mudam.
  useLayoutEffect(() => {
    if (open) recheck();
    else setChecks(null);
  }, [open, at]);
  const stack = layers.filter(l => !l.holds);
  const around = layers.filter(l => l.holds);
  const notes = [
    ...new Set(
      LAYER_OPS.map(o => checks?.[o.op])
        .filter((c): c is LayerCheck => Boolean(c && !c.changes && c.note))
        .map(c => c.note)
    ),
  ];
  const row = (l: LayerHit) => (
    <button
      className={l.on ? "on" : ""}
      key={`${l.blockId}:${l.path}`}
      onClick={() => onPick(l.blockId, l.path, l.label)}
      type="button"
    >
      {l.label}
    </button>
  );
  return (
    <div className="sbq-menu" ref={ref}>
      <button
        aria-expanded={open}
        className={open ? "sbq-btn on" : "sbq-btn"}
        onClick={() => setOpen(o => !o)}
        title="Camadas: o que está na frente e o que está atrás"
        type="button"
      >
        <Icon name="layers" size={13} />
        Camadas
        <Icon name="chevron-down" size={12} />
      </button>
      {open ? (
        <div className="sbq-pop sbq-layers">
          <b>Ordem do elemento</b>
          <div className="sbq-ops">
            {LAYER_OPS.map(o => {
              const c = checks?.[o.op];
              const off = Boolean(c && !c.changes);
              return (
                <button
                  disabled={off}
                  key={o.op}
                  onClick={() => {
                    onLayer(o.op);
                    // Depois que o canvas redesenha com a nova ordem.
                    requestAnimationFrame(() => requestAnimationFrame(recheck));
                  }}
                  title={off ? c?.note : undefined}
                  type="button"
                >
                  {o.label}
                </button>
              );
            })}
          </div>
          {notes.length > 0 ? (
            <Tip
              items={notes}
              label={
                notes.length === 1 &&
                LAYER_OPS.every(o => checks?.[o.op]?.changes === false)
                  ? "Por que está apagado"
                  : "Por que alguns estão apagados"
              }
            />
          ) : null}
          {stack.length > 0 ? (
            <>
              <b>Neste ponto (de cima para baixo)</b>
              <div className="sbq-stack-list">{stack.map(row)}</div>
            </>
          ) : null}
          {around.length > 0 ? (
            <>
              <b>Dentro de</b>
              <div className="sbq-stack-list">{around.map(row)}</div>
            </>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}

/** Endereço do link do item clicado (botão, item de menu, "Especial" do cabeçalho…). */
export type QuickLink = ItemLink;

/** Botão "Link" da barra: para onde vai quem clicar no item. Outro site abre em nova aba. */
function LinkMenu({ link }: { link: QuickLink }) {
  const { open, ref, setOpen } = usePopover();
  return (
    <div className="sbq-menu" ref={ref}>
      <button
        aria-expanded={open}
        className={open ? "sbq-btn on" : "sbq-btn"}
        onClick={() => setOpen(o => !o)}
        title={
          link.video
            ? "Link do vídeo (YouTube, TikTok, Instagram, Facebook ou Vimeo)"
            : "Para onde vai quem clicar aqui"
        }
        type="button"
      >
        <Icon name="link" size={13} />
        Link
        <Icon name="chevron-down" size={12} />
      </button>
      {open ? (
        <div className="sbq-pop sbq-link">
          <LinkField autoFocus link={link} onApplied={() => setOpen(false)} />
        </div>
      ) : null}
    </div>
  );
}

/** Agrupar, desagrupar e alinhar o que está selecionado (um item, vários itens ou um grupo). */
export interface Arrange {
  /** Pode mover (só em tela larga: no tablet e no celular os itens voltam ao lugar do modelo). */
  canMove: boolean;
  /** Itens selecionados juntos (1 = um item só). */
  count: number;
  /** O que está selecionado faz parte de um grupo salvo. */
  grouped: boolean;
  onAlign: (to: AlignTo, scope: AlignScope) => void;
  /** Vários itens: exclui (oculta) todos. */
  onDelete: () => void;
  /** Duplica o que está selecionado (bloco, item de lista, post, link do menu ou uma cópia solta de qualquer parte). */
  onDuplicate: () => void;
  /** Salva o que está selecionado em Meus elementos (sem isso, o botão some). */
  onSave?: () => void;
  onGroup: () => void;
  onUngroup: () => void;
  /** Copiar estilo / Colar estilo (como no WordPress): `onPaste` só existe com um estilo copiado. */
  styleClip?: {
    /** De onde veio o estilo copiado ("botão", "texto"…). */
    from?: string;
    onCopy: () => void;
    onPaste?: () => void;
  };
}

/** Copiar estilo e, com um estilo guardado, Colar estilo destacado (mostra de onde ele veio). */
function StyleClipButtons({
  clip,
  copy,
  paste,
}: {
  clip: NonNullable<Arrange["styleClip"]>;
  /** Só o "Copiar estilo" (o "Colar" já está no começo da barra). */
  copy?: boolean;
  /** Só o "Colar estilo" (vários itens: copiar é de um item só). */
  paste?: boolean;
}) {
  return (
    <>
      {paste ? null : (
        <button
          aria-label="Copiar estilo"
          className="sbq-btn"
          onClick={clip.onCopy}
          title="Copiar estilo (Ctrl+Alt+C): cores, fonte, borda, cantos, sombra e efeitos deste item, para colar em outro"
          type="button"
        >
          <Icon name="paintbrush" size={13} />
          Copiar estilo
        </button>
      )}
      {clip.onPaste && !copy ? (
        <button
          aria-label={`Colar estilo de ${clip.from ?? "item copiado"}`}
          className="sbq-btn sbq-paste-style"
          onClick={clip.onPaste}
          title={`Colar estilo (Ctrl+Alt+V): aplica aqui o estilo copiado de ${clip.from ?? "outro item"}. Tamanho e posição não mudam.`}
          type="button"
        >
          <Icon name="paintbrush" size={13} />
          Colar estilo
          <span className="sbq-paste-from">{clip.from}</span>
        </button>
      ) : null}
    </>
  );
}

/** Alinhar o item: os seis botões da barra (Posição) e do painel da direita. */
export const ALIGNS: {
  icon: Parameters<typeof Icon>[0]["name"];
  label: string;
  to: AlignTo;
}[] = [
  { icon: "align-start-vertical", label: "Esquerda", to: "left" },
  { icon: "align-center-vertical", label: "Centro", to: "center" },
  { icon: "align-end-vertical", label: "Direita", to: "right" },
  { icon: "align-start-horizontal", label: "Em cima", to: "top" },
  { icon: "align-center-horizontal", label: "Meio", to: "middle" },
  { icon: "align-end-horizontal", label: "Embaixo", to: "bottom" },
];

function ArrangeMenu({ arrange }: { arrange: Arrange }) {
  const { open, ref, setOpen } = usePopover();
  const [scope, setScope] = useState<AlignScope>("section");
  const { canMove, count, grouped } = arrange;
  return (
    <div className="sbq-menu" ref={ref}>
      <button
        aria-expanded={open}
        className={open ? "sbq-btn on" : "sbq-btn"}
        onClick={() => setOpen(o => !o)}
        title="Agrupar, desagrupar e levar para o meio ou para as laterais"
        type="button"
      >
        <Icon name="group" size={13} />
        Posição
        <Icon name="chevron-down" size={12} />
      </button>
      {open ? (
        <div className="sbq-pop sbq-arrange">
          <b>Grupo</b>
          <div className="sbq-ops">
            {count > 1 && !grouped ? (
              <button onClick={arrange.onGroup} type="button">
                <Icon name="group" size={13} />
                Agrupar {count} itens <kbd>Ctrl+G</kbd>
              </button>
            ) : null}
            {grouped ? (
              <button onClick={arrange.onUngroup} type="button">
                <Icon name="ungroup" size={13} />
                Desagrupar <kbd>Ctrl+Shift+G</kbd>
              </button>
            ) : null}
          </div>
          {count < 2 && !grouped ? (
            <Tip
              items={[
                <>
                  Segure <kbd>Shift</kbd> e clique em outros itens deste bloco.
                </>,
                "Ou arraste a partir de um espaço vazio para marcar uma área.",
                "Com vários marcados, dá para agrupar, duplicar, salvar ou excluir.",
              ]}
            />
          ) : null}
          <b>Alinhar</b>
          {canMove ? (
            <div className="sbq-scope">
              {(
                [
                  ["section", "Na seção inteira"],
                  ["item", "No espaço do item"],
                ] as const
              ).map(([value, label]) => (
                <button
                  aria-pressed={scope === value}
                  className={scope === value ? "on" : ""}
                  key={value}
                  onClick={() => setScope(value)}
                  title={
                    value === "item"
                      ? "Dentro da coluna ou do cartão onde o item está"
                      : "Dentro do bloco inteiro, de uma ponta à outra"
                  }
                  type="button"
                >
                  {label}
                </button>
              ))}
            </div>
          ) : null}
          {canMove ? (
            <div className="sbq-aligns">
              {ALIGNS.map(a => (
                <button
                  key={a.to}
                  onClick={() => arrange.onAlign(a.to, scope)}
                  title={a.label}
                  type="button"
                >
                  <Icon name={a.icon} size={15} />
                  <span>{a.label}</span>
                </button>
              ))}
            </div>
          ) : null}
          <Tip>
            {canMove
              ? "Arraste para levar a qualquer lugar. As setas do teclado empurram 1 px (Shift = 10 px). No tablet e no celular, o que você move ou alinha vale só naquele aparelho."
              : "Mover e alinhar não está disponível para este item."}
          </Tip>
        </div>
      ) : null}
    </div>
  );
}

/** Borda, cantos arredondados e sombra (no texto, só a sombra das letras). */
function EffectsMenu({
  kind,
  onEffect,
  style,
}: {
  kind: QuickKind;
  onEffect: (
    patch: Record<string, string | number | undefined>,
    what: string
  ) => void;
  style: Record<string, string | number | undefined>;
}) {
  const { open, ref, setOpen } = usePopover();
  return (
    <div className="sbq-menu" ref={ref}>
      <button
        aria-expanded={open}
        className={open ? "sbq-btn on" : "sbq-btn"}
        onClick={() => setOpen(o => !o)}
        title={
          kind === "text"
            ? "Sombra das letras"
            : "Borda, cantos arredondados e sombra"
        }
        type="button"
      >
        {kind === "text" ? "Sombra" : "Borda e sombra"}
        <Icon name="chevron-down" size={12} />
      </button>
      {open ? (
        <div className="sbq-pop sbq-fx">
          {kind === "text" ? (
            <ShadowControls onStyle={onEffect} style={style} text />
          ) : (
            <>
              <BorderControls onStyle={onEffect} style={style} />
              <ShadowControls onStyle={onEffect} style={style} />
              <AnimationControl onStyle={onEffect} style={style} />
            </>
          )}
        </div>
      ) : null}
    </div>
  );
}

/** Opacidade, desfoque e vidro fosco do item selecionado (texto, imagem, botão, caixa ou bloco). */
function OpacityMenu({
  onEffect,
  style,
}: {
  onEffect: (
    patch: Record<string, string | number | undefined>,
    what: string
  ) => void;
  style: Record<string, string | number | undefined>;
}) {
  const { open, ref, setOpen } = usePopover();
  const on =
    (style.opacity !== undefined && Number(style.opacity) < 1) ||
    Boolean(style.filter) ||
    Boolean(style.backdropFilter);
  return (
    <div className="sbq-menu" ref={ref}>
      <button
        aria-expanded={open}
        className={open || on ? "sbq-btn on" : "sbq-btn"}
        onClick={() => setOpen(o => !o)}
        title="Opacidade, desfoque e vidro fosco"
        type="button"
      >
        Opacidade
        <Icon name="chevron-down" size={12} />
      </button>
      {open ? (
        <div className="sbq-pop sbq-fx">
          <VisibilityControls onStyle={onEffect} style={style} />
        </div>
      ) : null}
    </div>
  );
}

/** Espaçamento entre letras e entre linhas do texto, num menu como o do Canva. */
function SpacingMenu({
  liveText,
  onStyle,
  style,
}: {
  liveText?: LiveText;
  onStyle: (
    patch: Record<string, string | number | undefined>,
    what: string
  ) => void;
  style: Record<string, string | number | undefined>;
}) {
  const { open, ref, setOpen } = usePopover();
  const on =
    style.letterSpacing !== undefined || style.lineHeight !== undefined;
  const live =
    liveText?.letters !== undefined && liveText.lines !== undefined
      ? { letters: liveText.letters, lines: liveText.lines }
      : undefined;
  const { letters, lines } = spacingOf(style, live, liveText?.size);
  return (
    <div className="sbq-menu" ref={ref}>
      <button
        aria-expanded={open}
        aria-label="Espaçamento"
        className={open || on ? "sbq-btn on" : "sbq-btn"}
        onClick={() => setOpen(o => !o)}
        title="Espaçamento entre letras e entre linhas"
        type="button"
      >
        <Icon name="text-spacing" size={16} strokeWidth={2.2} />
      </button>
      {open ? (
        <div className="sbq-pop sbq-fx">
          <TextSpacingControls
            letters={letters}
            lines={lines}
            onStyle={onStyle}
          />
        </div>
      ) : null}
    </div>
  );
}

/** Alinhamento dos itens de uma fileira (`justify-content`), como os ícones das redes sociais. */
const ROW_ALIGNS = [
  {
    css: "flex-start",
    icon: "align-start-vertical",
    label: "Itens à esquerda",
    value: "left",
  },
  {
    css: "center",
    icon: "align-center-vertical",
    label: "Itens no centro",
    value: "center",
  },
  {
    css: "flex-end",
    icon: "align-end-vertical",
    label: "Itens à direita",
    value: "right",
  },
] as const;

const TEXT_ALIGNS = [
  { icon: "align-left", label: "Alinhar à esquerda", value: "left" },
  { icon: "align-center", label: "Centralizar", value: "center" },
  { icon: "align-right", label: "Alinhar à direita", value: "right" },
  { icon: "align-justify", label: "Justificar", value: "justify" },
] as const;

/** `start`/`end` (o padrão do navegador) contam como esquerda/direita. */
const normalizeAlign = (v: string | undefined) =>
  v === "start" || v === "-webkit-left"
    ? "left"
    : v === "end" || v === "-webkit-right"
      ? "right"
      : v;

const Toggle = ({
  children,
  on,
  onClick,
  title,
}: {
  children: ReactNode;
  on: boolean;
  onClick: () => void;
  title: string;
}) => (
  <button
    aria-pressed={on}
    className={on ? "sbq-tog on" : "sbq-tog"}
    onClick={onClick}
    title={title}
    type="button"
  >
    {children}
  </button>
);

/**
 * Barra que aparece junto do que foi clicado no canvas: cor (últimas cores, cores do site e qualquer cor) e, no
 * texto, fonte, tamanho, negrito, itálico e sublinhado; na imagem ou no vídeo, a janela de troca.
 */
export function QuickBar({
  arrange,
  barRef,
  blockColors,
  checkLayer,
  customFonts,
  effectStyle,
  fontsOpen,
  hasText,
  kind,
  layers,
  link,
  liveColors,
  liveText,
  media,
  onEffect,
  onClose,
  onSwapIcon,
  onFonts,
  onLayer,
  onOpenPanel,
  onPickLayer,
  onRefit,
  onStyle,
  posts,
  resolve,
  row,
  social,
  style,
}: {
  arrange: Arrange;
  barRef: (el: HTMLDivElement | null) => void;
  /** Cores do bloco que o item clicado mostra (anel do ícone do signo, fundo dos signos ao passar o mouse). */
  blockColors?: QuickBlockColor[];
  /** O que cada botão de Camadas faria agora, sem fazer (o que não mudaria nada fica apagado). */
  checkLayer?: (op: LayerOp) => LayerCheck;
  customFonts: { name: string; url: string }[];
  /** Estilo do elemento que a borda e a sombra mudam (a moldura da mídia, quando ela tem). */
  effectStyle: Record<string, string | number | undefined>;
  /** O painel "Fonte" está aberto para este texto. */
  fontsOpen?: boolean;
  hasText: boolean;
  kind: QuickKind;
  layers: LayerHit[];
  /** O item clicado é um link: aparece o botão "Link" para trocar o endereço. */
  link?: QuickLink;
  liveColors?: LiveColors;
  liveText?: LiveText;
  media?: QuickMedia;
  onEffect: (
    patch: Record<string, string | number | undefined>,
    what: string
  ) => void;
  /** Esconde a barra (a seleção continua: o item segue editável no painel da direita). */
  onClose: () => void;
  /** O item é um ícone: abre a biblioteca para trocar o desenho. */
  onSwapIcon?: () => void;
  /** Abre (ou fecha) o painel "Fonte". */
  onFonts: () => void;
  onLayer: (op: LayerOp) => void;
  /** Painéis em gaveta (tablet/celular): abre o painel "Editar" com o item. Sem isso, o painel já está ao lado. */
  onOpenPanel?: () => void;
  onPickLayer: (blockId: string, path: string, label: string) => void;
  /** A barra abriu ou fechou o "Mais": reencaixa e reposiciona (`fitQuickBar`). */
  onRefit?: () => void;
  onStyle: (
    patch: Record<string, string | number | undefined>,
    what: string
  ) => void;
  /** O bloco lista posts: aparece o menu "Posts" (de onde vêm os posts). */
  posts?: QuickPosts;
  /** Ícone de rede social clicado: trocar a rede, a cor ou excluir. */
  social?: QuickSocial;
  resolve: (color: string) => string;
  /** O item é uma fileira de itens (ex.: os ícones das redes sociais): aparece o alinhamento dos itens. */
  row?: { align?: "center" | "left" | "right" };
  style: Record<string, string | number | undefined>;
}) {
  const isMedia = kind === "image" || kind === "video";
  const size = Number(style.fontSize) || Math.round(liveText?.size ?? 16);
  const bold = style.fontWeight
    ? Number(style.fontWeight) >= 600
    : (liveText?.bold ?? false);
  const italic = style.fontStyle
    ? style.fontStyle === "italic"
    : (liveText?.italic ?? false);
  const underline = style.textDecoration
    ? String(style.textDecoration).includes("underline")
    : (liveText?.underline ?? false);
  /** Estado de negrito/itálico/sublinhado no momento do clique (o guardado vale; sem ele, o que a tela mostra). */
  const textNow = () => {
    const l = liveText?.read?.() ?? liveText;
    return {
      bold: style.fontWeight
        ? Number(style.fontWeight) >= 600
        : (l?.bold ?? false),
      italic: style.fontStyle
        ? style.fontStyle === "italic"
        : (l?.italic ?? false),
      underline: style.textDecoration
        ? String(style.textDecoration).includes("underline")
        : (l?.underline ?? false),
    };
  };
  // Caixa com texto dentro (cartão-link, item de lista): fonte, negrito, itálico e sublinhado valem para todo o texto
  // dela. O tamanho fica só no texto em si (cada parte do cartão tem o seu).
  const textTools = kind === "text" || (hasText && kind === "box");
  const align = normalizeAlign(
    typeof style.textAlign === "string" ? style.textAlign : liveText?.align
  );
  const textColor =
    typeof style.color === "string" ? resolve(style.color) : liveColors?.color;
  const bg =
    typeof style.background === "string"
      ? resolve(style.background)
      : liveColors?.background;

  // Barra maior que o canvas: o que não cabe fica atrás do "Mais" (`fitQuickBar`), que expande a barra.
  const [open, setOpen] = useState(false);
  const refit = useRef(onRefit);
  refit.current = onRefit;
  const opened = useRef(open);
  useLayoutEffect(() => {
    if (opened.current === open) return;
    opened.current = open;
    refit.current?.();
  }, [open]);
  const moreBtn = (
    <button
      aria-expanded={open}
      className="sbq-btn sbq-more"
      onClick={() => setOpen(o => !o)}
      title={open ? "Mostrar menos opções" : "Mostrar todas as opções"}
      type="button"
    >
      <Icon name="more-horizontal" size={14} />
      {open ? "Menos" : "Mais"}
    </button>
  );
  const closeBtn = (
    <button
      aria-label="Esconder a barra"
      className="sbq-close"
      onClick={onClose}
      title="Esconder a barra (o item continua selecionado; o botão da barra, no topo do canvas, mostra de novo)"
      type="button"
    >
      <Icon name="x" size={14} />
    </button>
  );

  // Vários itens juntos: a barra só agrupa e posiciona (cor e fonte continuam item por item).
  if (arrange.count > 1)
    return (
      <div className="sbq-bar" data-open={open ? "" : undefined} ref={barRef}>
        <span className="sbq-note">
          {arrange.grouped ? "Grupo" : "Selecionados"}: {arrange.count} itens
        </span>
        {arrange.grouped ? (
          <button
            className="sbq-btn"
            onClick={arrange.onUngroup}
            title="Desagrupar (Ctrl+Shift+G): cada item volta a se mover sozinho"
            type="button"
          >
            <Icon name="ungroup" size={13} />
            Desagrupar
          </button>
        ) : (
          <button
            className="sbq-btn"
            onClick={arrange.onGroup}
            title="Agrupar (Ctrl+G): os itens passam a se mover juntos"
            type="button"
          >
            <Icon name="group" size={13} />
            Agrupar
          </button>
        )}
        <button
          className="sbq-btn"
          onClick={arrange.onDuplicate}
          title="Duplicar (Ctrl+D): copia os itens selecionados"
          type="button"
        >
          <Icon name="copy" size={13} />
          Duplicar
        </button>
        {arrange.styleClip ? (
          <StyleClipButtons clip={arrange.styleClip} paste />
        ) : null}
        {arrange.onSave ? (
          <button
            className="sbq-btn"
            onClick={arrange.onSave}
            title="Salvar os itens selecionados em Meus elementos"
            type="button"
          >
            <Icon name="bookmark-plus" size={13} />
            Salvar
          </button>
        ) : null}
        <button
          className="sbq-btn"
          onClick={arrange.onDelete}
          title="Excluir (Delete): oculta os itens; Ctrl+Z desfaz"
          type="button"
        >
          <Icon name="x" size={13} />
          Excluir
        </button>
        <ArrangeMenu arrange={arrange} />
        {moreBtn}
        {closeBtn}
      </div>
    );

  return (
    <div className="sbq-bar" data-open={open ? "" : undefined} ref={barRef}>
      {/* Com um estilo copiado, o "Colar estilo" vem primeiro: nunca fica escondido atrás do "Mais". */}
      {arrange.styleClip?.onPaste && !social ? (
        <StyleClipButtons clip={arrange.styleClip} paste />
      ) : null}
      {onSwapIcon ? (
        <button className="sbq-btn" onClick={onSwapIcon} type="button">
          <Icon name="library-big" size={13} />
          Trocar ícone
        </button>
      ) : null}
      {isMedia ? (
        media ? (
          <MediaMenu key={media.value} media={media} />
        ) : link?.video ? null : (
          <span className="sbq-note">
            {onOpenPanel ? (
              <button className="sbq-btn" onClick={onOpenPanel} type="button">
                Editar esta mídia
              </button>
            ) : (
              "Edite esta mídia pelo painel da direita."
            )}
          </span>
        )
      ) : (
        <>
          {media ? <MediaMenu key={media.value} media={media} /> : null}
          {textTools ? (
            <FontButton
              className="sbq-btn sbq-font"
              name={
                fontName(String(style.fontFamily ?? "")) ??
                liveText?.family ??
                "Fonte"
              }
              on={fontsOpen}
              onClick={onFonts}
              own={customFonts.some(
                c =>
                  c.name ===
                  (fontName(String(style.fontFamily ?? "")) ?? liveText?.family)
              )}
            />
          ) : null}
          {kind === "text" ? (
            <div className="sbq-size" title="Tamanho da letra">
              <button
                onClick={() =>
                  onStyle({ fontSize: Math.max(8, size - 1) }, "Tamanho")
                }
                type="button"
              >
                −
              </button>
              <input
                aria-label="Tamanho da letra"
                max={160}
                min={8}
                onChange={e => {
                  const n = Number(e.target.value);
                  if (n >= 8 && n <= 160) onStyle({ fontSize: n }, "Tamanho");
                }}
                type="number"
                value={size}
              />
              <button
                onClick={() =>
                  onStyle({ fontSize: Math.min(160, size + 1) }, "Tamanho")
                }
                type="button"
              >
                +
              </button>
            </div>
          ) : null}
          {hasText ? (
            <ColorMenu
              gradient
              label="Texto"
              onPick={c => onStyle({ color: c }, "Cor do texto")}
              resolve={resolve}
              value={textColor}
            />
          ) : null}
          {row ? (
            <fieldset aria-label="Alinhamento dos itens" className="sbq-align">
              {ROW_ALIGNS.map(a => (
                <Toggle
                  key={a.value}
                  on={row.align === a.value}
                  onClick={() =>
                    // Clicar no que já está marcado volta ao padrão do bloco (sem alinhamento próprio).
                    onStyle(
                      {
                        justifyContent:
                          row.align === a.value && style.justifyContent
                            ? undefined
                            : a.css,
                      },
                      "Alinhamento dos itens"
                    )
                  }
                  title={a.label}
                >
                  <Icon name={a.icon} size={18} strokeWidth={2.2} />
                </Toggle>
              ))}
            </fieldset>
          ) : null}
          {hasText && !row ? (
            <fieldset aria-label="Alinhamento do texto" className="sbq-align">
              {TEXT_ALIGNS.map(a => (
                <Toggle
                  key={a.value}
                  on={align === a.value}
                  onClick={() =>
                    // Clicar no que já está marcado volta ao padrão do bloco (sem alinhamento próprio).
                    onStyle(
                      {
                        textAlign:
                          align === a.value && style.textAlign
                            ? undefined
                            : a.value,
                      },
                      "Alinhamento"
                    )
                  }
                  title={a.label}
                >
                  <Icon name={a.icon} size={18} strokeWidth={2.2} />
                </Toggle>
              ))}
            </fieldset>
          ) : null}
          {textTools ? (
            <>
              <Toggle
                on={bold}
                onClick={() =>
                  onStyle({ fontWeight: textNow().bold ? 400 : 700 }, "Negrito")
                }
                title="Negrito"
              >
                <b>B</b>
              </Toggle>
              <Toggle
                on={italic}
                onClick={() =>
                  onStyle(
                    { fontStyle: textNow().italic ? "normal" : "italic" },
                    "Itálico"
                  )
                }
                title="Itálico"
              >
                <i>I</i>
              </Toggle>
              <Toggle
                on={underline}
                onClick={() =>
                  onStyle(
                    {
                      textDecoration: textNow().underline
                        ? "none"
                        : "underline",
                    },
                    "Sublinhado"
                  )
                }
                title="Sublinhado"
              >
                <u>U</u>
              </Toggle>
              <SpacingMenu
                liveText={liveText}
                onStyle={onStyle}
                style={style}
              />
            </>
          ) : null}
          <ColorMenu
            allowNone
            gradient
            label="Fundo"
            onPick={c => onStyle({ background: c }, "Cor de fundo")}
            resolve={resolve}
            value={bg}
          />
          {blockColors?.map(c => (
            <ColorMenu
              allowNone
              key={c.label}
              label={c.label}
              onPick={c.onPick}
              resolve={resolve}
              title={c.title}
              value={c.value ? resolve(c.value) : undefined}
            />
          ))}
        </>
      )}
      {social ? (
        <>
          <NetworkMenu social={social} />
          {social.onColor ? (
            <ColorMenu
              allowNone
              label="Ícone"
              onPick={social.onColor}
              resolve={resolve}
              title="Cor só deste ícone"
              value={social.color ? resolve(social.color) : undefined}
            />
          ) : null}
          {social.onBorder ? (
            <ColorMenu
              allowNone
              label="Borda"
              onPick={social.onBorder}
              resolve={resolve}
              title="Cor da borda só deste ícone"
              value={social.border ? resolve(social.border) : undefined}
            />
          ) : null}
          {social.onHover ? (
            <ColorMenu
              allowNone
              label="Ao passar o mouse"
              onPick={social.onHover}
              resolve={resolve}
              title="Fundo deste ícone ao passar o mouse"
              value={social.hover ? resolve(social.hover) : undefined}
            />
          ) : null}
          <button
            aria-label="Duplicar este ícone"
            className="sbq-btn"
            onClick={social.onDuplicate}
            title="Duplicar este ícone (a cópia entra ao lado)"
            type="button"
          >
            <Icon name="copy" size={13} />
            Duplicar
          </button>
          <button
            aria-label="Excluir este ícone"
            className="sbq-btn"
            onClick={social.onRemove}
            title="Excluir este ícone"
            type="button"
          >
            <Icon name="trash-2" size={13} />
          </button>
        </>
      ) : null}
      {link ? <LinkMenu link={link} /> : null}
      {posts ? <PostsMenu posts={posts} /> : null}
      {social ? null : (
        <button
          aria-label="Duplicar"
          className="sbq-btn"
          onClick={arrange.onDuplicate}
          title="Duplicar (Ctrl+D): item de lista entra de novo na lista; parte fixa do modelo vira uma cópia solta para arrastar"
          type="button"
        >
          <Icon name="copy" size={13} />
          Duplicar
        </button>
      )}
      {arrange.styleClip && !social ? (
        <StyleClipButtons clip={arrange.styleClip} copy />
      ) : null}
      <EffectsMenu kind={kind} onEffect={onEffect} style={effectStyle} />
      <OpacityMenu onEffect={onEffect} style={effectStyle} />
      <ArrangeMenu arrange={arrange} />
      <LayersMenu
        check={checkLayer}
        layers={layers}
        onLayer={onLayer}
        onPick={onPickLayer}
      />
      {moreBtn}
      {closeBtn}
    </div>
  );
}
