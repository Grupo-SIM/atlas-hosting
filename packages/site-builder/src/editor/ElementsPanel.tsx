"use client";

import {
  type CSSProperties,
  type DragEvent,
  type ReactNode,
  useEffect,
  useMemo,
  useState,
} from "react";
import { AI_SECTION } from "../blocks/ai-section.js";
import { NetworkGlyph } from "../blocks/helpers.js";
import { LINKTREE_MODELS, linktreeModelProps } from "../blocks/linktree.js";
import {
  getBlockDefinition,
  listBlockDefinitions,
} from "../blocks/registry.js";
import { SOCIAL_DEFAULT_ITEMS, SOCIAL_LOOKS } from "../blocks/social-icons.js";
import { SOCIAL_NETWORKS } from "../blocks/social-networks.js";
import { AD_SPACE } from "../model/ad-access.js";
import { HEX_RING } from "../model/style.js";
import {
  categoryLabel,
  customCategories,
  ELEMENT_GROUPS,
  elementsIn,
  MINE_LABEL,
  STANDARD_LABEL,
} from "./element-groups.js";
import { FramesGallery, FramesShelf } from "./FramesPanel.js";
import { Tip } from "./fields.js";
import { Icon } from "./icons.js";
import { LinktreeGallery } from "./LinktreeGallery.js";
import { SaveElementModal } from "./SaveElementModal.js";
import type { ElementLibrary, ElementOverview, SavedElement } from "./types.js";

const isGlobal = (el: SavedElement) => el.scope === "global";

/** Data curta de quando foi para "Excluídos". */
const deletedOn = (iso?: string) => {
  const d = iso ? new Date(iso) : null;
  return d && !Number.isNaN(d.getTime())
    ? d.toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit" })
    : "";
};

/**
 * Pronto da categoria "Redes sociais": um elemento só, com Instagram, YouTube, Facebook e X no estilo do rodapé
 * (círculo com borda). Na página, cada ícone se troca de rede, de cor ou se exclui pela barra flutuante. A busca acha
 * pelo nome de qualquer rede. Entra como um elemento salvo (`onInsertSaved`), com as props prontas.
 */
interface Preset {
  name: string;
  saved: SavedElement;
  search: string;
  thumb: ReactNode;
}

const SOCIAL_PRESETS: Preset[] = [
  ...SOCIAL_LOOKS.filter(look => look.value === "outline").map(look => ({
    name: "Redes sociais",
    saved: socialSaved("Redes sociais", {
      items: SOCIAL_DEFAULT_ITEMS,
      look: look.value,
    }),
    search: `redes sociais icones ${SOCIAL_NETWORKS.map(n => `${n.label} ${n.aliases.join(" ")}`).join(" ")}`,
    thumb: (
      <span className={`sbl-soc sbl-soc-${look.value}`}>
        {SOCIAL_DEFAULT_ITEMS.map(i => {
          const net = SOCIAL_NETWORKS.find(n => n.id === i.network);
          return net ? (
            <i
              key={net.id}
              style={
                {
                  "--soc-brand": net.color,
                  "--soc-on": net.on,
                } as CSSProperties
              }
            >
              <NetworkGlyph net={net} size={11} />
            </i>
          ) : null;
        })}
      </span>
    ),
  })),
];

/** Prontos da categoria "Anúncios" (`adSpaces`): os espaços de anúncio (`blocks/ad-space.tsx`). */
const AD_PRESETS: Preset[] = (
  [
    ["Quadrado", "um", { kind: "squares" }, 1],
    [
      "Dois quadrados",
      "dois juntos retangulo",
      { count: "2", kind: "squares" },
      2,
    ],
    ["Faixa larga", "banner", { kind: "banner", label: "Publicidade" }, 0],
    [
      "No meio do texto",
      "automatico",
      { kind: "text", label: "Publicidade" },
      0,
    ],
  ] as const
).map(([name, words, props, squares]) => ({
  name,
  saved: {
    at: "",
    block: {
      id: "ad-space",
      props: { ...getBlockDefinition(AD_SPACE)?.defaults, ...props },
      type: AD_SPACE,
    },
    key: `ad:${name}`,
    name,
  },
  search: `anuncio publicidade ${name} ${words}`,
  thumb: (
    <span className={`sbl-ad sbl-ad-${squares || props.kind}`}>
      {squares ? (
        ["a", "b"].slice(0, squares).map(k => <i key={k} />)
      ) : props.kind === "text" ? (
        <>
          <b />
          <b />
          <i />
          <b />
        </>
      ) : (
        <i />
      )}
    </span>
  ),
}));

const WHATSAPP_NET = SOCIAL_NETWORKS.find(n => n.id === "whatsapp");

/** O bloco do WhatsApp flutuante com os padrões e o formato do pronto. */
function floatSaved(
  name: string,
  props: Record<string, unknown>
): SavedElement {
  return {
    at: "",
    block: {
      id: "kit-whatsapp",
      props: { ...getBlockDefinition("kitWhatsapp")?.defaults, ...props },
      type: "kitWhatsapp",
    },
    key: `float:${name}`,
    name,
  };
}

/**
 * Prontos da categoria "Botões flutuantes": o WhatsApp flutuante nos dois formatos — a bolinha só com o ícone e o
 * maior, com o ícone e um texto ("Entrar em contato"). O formato se troca depois no painel (campo Formato).
 */
const FLOAT_PRESETS: Preset[] = [
  {
    name: "WhatsApp (bolinha)",
    saved: floatSaved("WhatsApp (bolinha)", { shape: "round" }),
    search: "whatsapp zap botao flutuante bolinha circulo icone contato",
    thumb: (
      <span className="sbl-wa sbl-wa-round">
        {WHATSAPP_NET ? <NetworkGlyph net={WHATSAPP_NET} size={20} /> : null}
      </span>
    ),
  },
  {
    name: "WhatsApp com texto",
    saved: floatSaved("WhatsApp com texto", {
      label: "Entrar em contato",
      shape: "pill",
    }),
    search: "whatsapp zap botao flutuante texto entrar em contato pilula",
    thumb: (
      <span className="sbl-wa">
        {WHATSAPP_NET ? <NetworkGlyph net={WHATSAPP_NET} size={14} /> : null}
        <i />
      </span>
    ),
  },
];

/** Miniatura de um modelo da página de links: um celular com o fundo, a foto e três botões nas cores do modelo. */
function linktreeThumb(id: string): ReactNode {
  const m = LINKTREE_MODELS.find(x => x.id === id);
  const s = { ...LINKTREE_MODELS[0]?.style, ...m?.style };
  const bg =
    s.bgType === "gradient"
      ? `linear-gradient(${s.bgAngle ?? 180}deg, ${s.bg}, ${s.bg2})`
      : s.bgType === "image"
        ? "linear-gradient(160deg, #1d2a4a, #6b3a5a 60%, #0b1020)"
        : s.bg;
  const outline = s.btnStyle === "outline" || s.btnStyle === "glass";
  const vars = {
    "--lt-av": s.avatarRing || "#c9bdb2",
    "--lt-bd": outline ? s.btnBorder || s.btnText : "transparent",
    "--lt-bg": bg,
    "--lt-bg-solid": s.bg,
    "--lt-btn": outline
      ? s.btnStyle === "glass"
        ? "rgba(255,255,255,.22)"
        : "transparent"
      : s.btnBg,
    "--lt-card": s.cardBg,
    "--lt-hl": s.hlBg,
    "--lt-r": (s.btnRadius ?? 14) >= 20 ? "4px" : "1.5px",
    "--lt-sh":
      s.btnStyle === "shadow" ? `1.5px 1.5px 0 ${s.btnShadow}` : "none",
  } as CSSProperties;
  const hasHl = Boolean(m?.content.links?.[0]?.highlight === "yes");
  const bars = [0, 1, 2].map(i => (
    <i className={i === 0 && hasHl ? "hl" : undefined} key={i} />
  ));
  if (s.linkLayout === "banner")
    return (
      <span
        className={
          s.bgPattern === "grid" ? "sbl-lt banner grid" : "sbl-lt banner"
        }
        style={
          { ...vars, "--lt-glow": s.glow || "transparent" } as CSSProperties
        }
      >
        <em />
        {bars}
      </span>
    );
  if (s.frame === "card")
    return (
      <span className="sbl-lt card" style={vars}>
        <span>
          <b />
          {bars}
        </span>
      </span>
    );
  const cover = m ? m.content.cover !== "" : true;
  return (
    <span className={cover ? "sbl-lt cover" : "sbl-lt"} style={vars}>
      <b />
      {bars}
    </span>
  );
}

/**
 * Prontos da categoria "Linktree": os modelos da página de links (`LINKTREE_MODELS`). Clicar abre a galeria
 * (`LinktreeGallery`) nesse modelo; "Criar página" lá cria a página nova "Links" sem cabeçalho e rodapé, com o modelo
 * escolhido. O "Modelo" no painel da direita troca o visual depois.
 */
const LINKTREE_PRESETS: Preset[] = LINKTREE_MODELS.map(m => ({
  name: m.name,
  saved: {
    at: "",
    block: {
      id: "kit-linktree",
      props: linktreeModelProps(m.id),
      type: "kitLinktree",
    },
    key: `linktree:${m.id}`,
    name: `Linktree · ${m.name}`,
  },
  search: `linktree link na bio links pagina de links bio instagram ${m.name}`,
  thumb: linktreeThumb(m.id),
}));

/** Prontos por categoria do painel; o bloco deles não aparece sozinho na lista (entra pelos prontos). */
/** Prontos que são uma foto já recortada: entram soltos dentro de um bloco, como a mídia (`placeLoose`). */
export const SHAPED_IMAGE_KEY = "image:";
const IMAGE_PRESETS: Preset[] = [
  {
    name: "Hexágono vazado",
    saved: {
      at: "",
      block: {
        id: "shaped-image",
        props: {
          ...getBlockDefinition("image")?.defaults,
          src: "https://images.unsplash.com/photo-1498050108023-c5249f4df085?w=1200&q=80&auto=format&fit=crop",
        },
        style: { clipPath: HEX_RING },
        type: "image",
      },
      key: `${SHAPED_IMAGE_KEY}hexring`,
      name: "Hexágono vazado",
    },
    search: "imagem foto hexagono vazado furado anel recorte mascara moldura",
    thumb: <span className="sbl-hexring" />,
  },
];

const PRESETS: Partial<Record<string, Preset[]>> = {
  kitFloat: FLOAT_PRESETS,
  kitImage: IMAGE_PRESETS,
  kitLinktree: LINKTREE_PRESETS,
  kitSocialIcons: SOCIAL_PRESETS,
};
const PRESET_TYPES = new Set(["kitLinktree", "kitSocialIcons", "kitWhatsapp"]);
const LINKTREE_KEY = "linktree:";

function socialSaved(
  name: string,
  props: Record<string, unknown>
): SavedElement {
  return {
    at: "",
    block: {
      id: "kit-social",
      props: { align: "center", color: "", size: 40, title: "", ...props },
      type: "kitSocialIcons",
    },
    key: `social:${name}`,
    name,
  };
}

const CLIP: Record<string, string> = {
  shapeArrow: "polygon(0 35%,60% 35%,60% 10%,100% 50%,60% 90%,60% 65%,0 65%)",
  shapeCross:
    "polygon(35% 0,65% 0,65% 35%,100% 35%,100% 65%,65% 65%,65% 100%,35% 100%,35% 65%,0 65%,0 35%,35% 35%)",
  shapeDiamond: "polygon(50% 0,100% 50%,50% 100%,0 50%)",
  shapeHexagon: "polygon(25% 5%,75% 5%,100% 50%,75% 95%,25% 95%,0 50%)",
  shapePentagon: "polygon(50% 0,100% 38%,82% 100%,18% 100%,0 38%)",
  shapeStar:
    "polygon(50% 0,61% 35%,98% 35%,68% 57%,79% 91%,50% 70%,21% 91%,32% 57%,2% 35%,39% 35%)",
  shapeTriangle: "polygon(50% 0,100% 100%,0 100%)",
};

const C = "#6a5ad8";
const svg = (children: ReactNode) => (
  <svg aria-hidden="true" height="44" viewBox="0 0 60 44" width="60">
    {children}
  </svg>
);

const G = "#d9d5f3";
const r = (x: number, y: number, w: number, h: number, fill = G, rx = 1.5) => (
  <rect
    fill={fill}
    height={h}
    key={`${x}-${y}-${w}-${h}`}
    rx={rx}
    width={w}
    x={x}
    y={y}
  />
);

/** Miniaturas dos elementos prontos: o desenho da seção em linhas e blocos. */
const KIT_THUMBS: Record<string, ReactNode> = {
  // Colunista: foto redonda e nome em cima; artigos em linhas entre dois anúncios altos.
  columnist: [
    <circle cx="8" cy="8" fill={C} key="foto" r="5" />,
    r(16, 4, 22, 3, C),
    r(16, 9, 30, 2),
    r(4, 17, 10, 24),
    r(18, 18, 24, 2),
    r(18, 24, 20, 2),
    r(18, 30, 24, 2),
    r(18, 36, 18, 2),
    r(46, 17, 10, 24),
  ],
  kitBento: [
    r(4, 4, 34, 17, C, 3),
    r(41, 4, 15, 17, G, 3),
    r(4, 24, 15, 16, G, 3),
    r(22, 24, 34, 16, C, 3),
  ],
  kitCtaLead: [
    r(2, 8, 56, 28, G, 4),
    r(7, 14, 22, 4, C),
    r(7, 21, 18, 3),
    r(33, 18, 14, 6, "#fff", 2),
    r(48, 18, 7, 6, C, 2),
  ],
  kitFaq: [0, 1, 2, 3].map(i => r(8, 6 + i * 9, 44, 6, i === 0 ? C : G, 2)),
  kitFeatureGrid: [0, 1, 2, 3, 4, 5].map(i =>
    r(4 + (i % 3) * 18, 6 + Math.floor(i / 3) * 17, 15, 14, i === 0 ? C : G, 2)
  ),
  kitFooter: [
    r(4, 8, 14, 4, C),
    r(4, 15, 14, 2),
    ...[0, 1, 2].map(i => r(24 + i * 12, 8, 9, 3, C)),
    ...[0, 1, 2].flatMap(i => [
      r(24 + i * 12, 14, 8, 2),
      r(24 + i * 12, 19, 7, 2),
    ]),
    r(4, 32, 52, 1),
    r(4, 36, 20, 2),
  ],
  kitHeroSplit: [
    r(4, 10, 22, 4, C),
    r(4, 17, 24, 3),
    r(4, 22, 18, 3),
    r(4, 28, 10, 5, C, 2),
    r(32, 8, 24, 28, G, 3),
  ],
  kitHeroSpotlight: [
    r(2, 4, 56, 36, "#1d1b33", 4),
    <ellipse cx="18" cy="12" fill={C} key="e" opacity=".5" rx="16" ry="6" />,
    r(14, 18, 32, 4, "#fff"),
    r(20, 25, 20, 3, "#8f87c9"),
    r(24, 31, 12, 5, C, 2.5),
  ],
  // Página de links: celular com a foto redonda e os botões empilhados.
  kitLinktree: [
    r(19, 2, 22, 40, G, 4),
    <circle cx="30" cy="10" fill={C} key="foto" r="4" />,
    r(23, 17, 14, 2),
    ...[0, 1, 2].map(i => r(22, 22 + i * 6, 16, 4, i === 0 ? C : "#fff", 2)),
  ],
  kitLogoMarquee: [0, 1, 2, 3].map(i =>
    r(2 + i * 15, 18, 12, 8, i % 2 ? G : C, 2)
  ),
  kitNavFull: [
    r(2, 16, 56, 12, G, 3),
    r(5, 20, 8, 4, C),
    r(17, 21, 6, 2, "#fff"),
    r(25, 21, 6, 2, "#fff"),
    r(33, 21, 6, 2, "#fff"),
    r(46, 19, 10, 6, C, 2),
  ],
  kitNavMinimal: [
    r(2, 16, 56, 12, G, 3),
    r(5, 20, 10, 4, C),
    r(44, 19, 12, 6, C, 2),
  ],
  kitPricing: [0, 1, 2].map(i =>
    r(4 + i * 18, i === 1 ? 4 : 8, 15, i === 1 ? 36 : 30, i === 1 ? C : G, 2)
  ),
  kitSocialIcons: [0, 1, 2].map(i => (
    <circle
      cx={16 + i * 14}
      cy={22}
      fill="none"
      key={i}
      r={5.5}
      stroke={C}
      strokeWidth={1.6}
    />
  )),
  kitTestimonials: [
    r(2, 10, 24, 24, G, 3),
    r(30, 10, 24, 24, C, 3),
    r(58, 10, 10, 24, G, 3),
  ],
  kitVideoList: [
    r(6, 4, 18, 36, C, 3),
    r(30, 7, 22, 4, C),
    ...[0, 1, 2].map(i => r(30, 15 + i * 5, 22 - i * 3, 2)),
    r(30, 32, 16, 6, "#25d366", 2),
  ],
  kitVideoShowcase: [
    r(2, 2, 56, 40, "#111", 3),
    r(5, 5, 50, 20, C, 2),
    r(8, 17, 14, 3, "#fff", 1.5),
    ...[0, 1, 2].map(i => r(16 + i * 10, 27, 8, 3, "#555", 1.5)),
    ...[0, 1, 2, 3, 4].map(i => r(5 + i * 10.4, 32, 8.4, 8, G, 1)),
  ],
};

/** Miniatura de cada elemento (desenho simples, sem renderizar o bloco de verdade). */
function Thumb({ type }: { type: string }) {
  if (KIT_THUMBS[type]) return svg(KIT_THUMBS[type]);
  const box = (style: CSSProperties) => (
    <div style={{ background: C, ...style }} />
  );
  if (CLIP[type]) return box({ clipPath: CLIP[type], height: 34, width: 34 });
  switch (type) {
    case "shapeLine":
      return box({ borderRadius: 4, height: 4, width: 48 });
    case "shapeRect":
      return box({ borderRadius: 4, height: 26, width: 46 });
    case "shapeSquare":
      return box({ borderRadius: 4, height: 32, width: 32 });
    case "shapeCircle":
      return box({ borderRadius: "50%", height: 34, width: 34 });
    case "badge":
      return <span className="sbl-badge">Novo</span>;
    case "divider":
      return svg(
        <path d="M2 22h56" stroke={C} strokeDasharray="5 4" strokeWidth="3" />
      );
    case "progress":
      return svg(
        <>
          <rect fill="#e2e8f0" height="8" rx="4" width="52" x="4" y="18" />
          <rect fill="#22c55e" height="8" rx="4" width="34" x="4" y="18" />
        </>
      );
    case "iconBlock":
      return svg(
        <path
          d="M30 6l5.4 11 12 1.7-8.7 8.5 2 12-10.7-5.7-10.7 5.7 2-12-8.7-8.5 12-1.7z"
          fill="none"
          stroke={C}
          strokeLinejoin="round"
          strokeWidth="2.5"
        />
      );
    case "marquee":
      return svg(
        <>
          <rect fill="#0f172a" height="18" rx="3" width="56" x="2" y="13" />
          <text fill="#fff" fontSize="9" fontWeight="700" x="6" y="26">
            PROMO • FRETE •
          </text>
        </>
      );
    case "barChart":
      return svg(
        <>
          <rect fill={C} height="14" rx="2" width="9" x="8" y="26" />
          <rect fill="#22c55e" height="26" rx="2" width="9" x="21" y="14" />
          <rect fill="#f59e0b" height="19" rx="2" width="9" x="34" y="21" />
          <rect fill="#ef4444" height="34" rx="2" width="9" x="47" y="6" />
        </>
      );
    case "donutChart":
      return (
        <div
          style={{
            background: `conic-gradient(${C} 0 45%, #22c55e 45% 75%, #f59e0b 75%)`,
            borderRadius: "50%",
            height: 38,
            mask: "radial-gradient(circle,transparent 9px,#000 10px)",
            WebkitMask: "radial-gradient(circle,transparent 9px,#000 10px)",
            width: 38,
          }}
        />
      );
    case "lineChart":
      return svg(
        <>
          <path d="M4 38V8" stroke="#cbd5e1" />
          <path d="M4 38h52" stroke="#cbd5e1" />
          <polyline
            fill="none"
            points="6,32 20,20 32,26 46,10 56,14"
            stroke={C}
            strokeLinejoin="round"
            strokeWidth="2.5"
          />
        </>
      );
    case "table":
      return svg(
        <>
          <rect
            fill="none"
            height="30"
            rx="3"
            stroke="#94a3b8"
            width="52"
            x="4"
            y="7"
          />
          <rect fill="#e2e8f0" height="9" width="52" x="4" y="7" />
          <path d="M4 26h52M22 7v30M40 7v30" stroke="#94a3b8" />
        </>
      );
    case "mockup":
      return svg(
        <>
          <rect
            fill="#fff"
            height="40"
            rx="6"
            stroke="#111"
            strokeWidth="2.5"
            width="22"
            x="19"
            y="2"
          />
          <rect
            fill={C}
            height="30"
            opacity=".35"
            rx="2"
            width="16"
            x="22"
            y="7"
          />
        </>
      );
    case "mediaFrame":
      return (
        <div className="sbl-polaroid">
          <i />
        </div>
      );
    default:
      return <Icon name="layout-template" size={22} />;
  }
}

const plain = (s: string) =>
  s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

/** Tipo do arrasto de um elemento do painel (o canvas só reconhece o arrasto por ele; o elemento vai em `onDrag`). */
export const ELEMENT_DRAG_TYPE = "application/x-sb-element";

/** O que está sendo arrastado do painel: um bloco novo ou um dos "Meus elementos". */
export type DraggedElement = { saved: SavedElement } | { type: string };

/** Quantas categorias dos prontos começam abertas (as outras, só o título, para achar sem rolar tudo). */
const OPEN_AT_FIRST = 3;

/** Categorias que a pessoa abriu ou fechou: vale enquanto o editor está aberto, mesmo trocando de aba. */
const pickedCategories = new Map<string, boolean>();

/** Categoria que abre e fecha pelo título. Buscando, todas mostram o que foi achado. */
function Category({
  children,
  defaultOpen = true,
  name,
  searching,
  title,
}: {
  children: ReactNode;
  defaultOpen?: boolean;
  /** Chave da categoria (o que a pessoa abriu fica guardado por ela). */
  name: string;
  searching: boolean;
  title: string;
}) {
  const [picked, setPicked] = useState(() => pickedCategories.get(name));
  const open = searching || (picked ?? defaultOpen);
  return (
    <section className={open ? "sbe-sec open" : "sbe-sec closed"}>
      <button
        aria-expanded={open}
        className="sbe-sec-head"
        disabled={searching}
        onClick={() => {
          pickedCategories.set(name, !open);
          setPicked(!open);
        }}
        type="button"
      >
        <h4 className="sbe-sectitle">{title}</h4>
        <Icon name="chevron-down" size={14} />
      </button>
      {open ? <div className="sbe-sec-body">{children}</div> : null}
    </section>
  );
}

/**
 * Biblioteca de elementos (como a do Canva): busca, categorias e uma grade de miniaturas. Um clique coloca o
 * elemento na página, abaixo do bloco selecionado (ou do ponto clicado na página); arrastar até a página encaixa
 * onde soltar.
 */
export function ElementsPanel({
  adSpaces = false,
  library,
  onAdd,
  onConfirm,
  onDrag,
  onInsertSaved,
  version = 0,
}: {
  /** Mostra a categoria "Anúncios" (fora só na regra antiga e para quem não tem a função Anúncios). */
  adSpaces?: boolean;
  /** "Meus elementos" da conta; sem isso a categoria não aparece. */
  library?: ElementLibrary;
  onAdd: (type: string) => void;
  onConfirm?: (req: {
    again?: { confirmLabel?: string; message: string; title: string };
    confirmLabel: string;
    message: string;
    onConfirm: () => void;
    title: string;
  }) => void;
  /** Começo (com o elemento) e fim (`null`) do arrasto de um elemento até a página. */
  onDrag?: (item: DraggedElement | null) => void;
  onInsertSaved?: (el: SavedElement) => void;
  /** Muda quando um elemento é salvo: recarrega a lista. */
  version?: number;
}) {
  const [query, setQuery] = useState("");
  /** Mostrando todas as molduras ("Ver tudo"). */
  const [frames, setFrames] = useState(false);
  /** Modelo aberto na galeria da página de links (`null` = fechada). */
  const [linktreePick, setLinktreePick] = useState<string | null>(null);
  /** Aba aberta: "ready" (os prontos, por categoria) ou "mine" (os salvos da pessoa e, para o master, os excluídos). */
  const [tab, setTab] = useState<"mine" | "ready">("ready");
  /** Props de arrasto de um item do painel até a página. */
  const dragProps = (item: DraggedElement) => ({
    draggable: true,
    onDragEnd: () => onDrag?.(null),
    onDragStart: (e: DragEvent<HTMLElement>) => {
      e.dataTransfer.effectAllowed = "copy";
      e.dataTransfer.setData(ELEMENT_DRAG_TYPE, "1");
      onDrag?.(item);
    },
  });
  // A seção livre da Atlas IA nasce do código que ela escreve: vazia, não serve para arrastar.
  const defs = useMemo(
    () => listBlockDefinitions().filter(d => d.type !== AI_SECTION),
    []
  );
  const q = plain(query.trim());
  /** Os elementos salvos que aparecem: os da conta e os padrão (de todos). */
  const [mine, setMine] = useState<SavedElement[] | null>(null);
  const [mineError, setMineError] = useState("");
  const [renaming, setRenaming] = useState<SavedElement | null>(null);
  /** Admin master: salva para todos, edita os padrão e tem a lixeira. */
  const [canShare, setCanShare] = useState(false);
  const [trash, setTrash] = useState<SavedElement[]>([]);

  // `version` muda quando um elemento é salvo: recarrega.
  useEffect(() => {
    if (!library) return;
    let alive = true;
    const load: Promise<ElementOverview> = library.overview
      ? library.overview()
      : library.list().then(items => ({ canShare: false, items, trash: [] }));
    load
      .then(o => {
        if (!alive) return;
        setMine(o.items);
        setCanShare(o.canShare);
        setTrash(o.trash);
      })
      .catch(e => {
        if (!alive) return;
        setMine([]);
        setMineError(
          e instanceof Error
            ? e.message
            : "Não foi possível abrir seus elementos."
        );
      });
    return () => {
      alive = false;
    };
  }, [library, version]);

  /** Categorias criadas (aparecem como abas, depois de "Meus elementos"): as da pessoa e as dos padrão. */
  const customs = useMemo(() => customCategories(mine ?? []), [mine]);
  const fail = (e: unknown, fallback: string) =>
    setMineError(e instanceof Error ? e.message : fallback);
  const mineShown = (mine ?? []).filter(m => !q || plain(m.name).includes(q));
  /** Os da própria conta (a aba "Meus elementos" mostra só estes). */
  const ownShown = mineShown.filter(m => !isGlobal(m));
  const remove = (el: SavedElement) =>
    onConfirm?.({
      again: {
        confirmLabel: "Sim, excluir",
        message: canShare
          ? "Ele fica em Excluídos (aba Elementos) até você restaurar ou excluir de vez."
          : "Depois de excluído não dá para recuperar.",
        title: `Excluir mesmo “${el.name}”?`,
      },
      confirmLabel: "Excluir",
      message: isGlobal(el)
        ? `“${el.name}” sai do painel Elementos de todos os usuários. Os sites onde ele já foi usado não mudam.`
        : `“${el.name}” sai dos seus elementos. Os sites onde ele já foi usado não mudam.`,
      onConfirm: async () => {
        try {
          await library?.remove(el.key);
          setMine(list => (list ?? []).filter(m => m.key !== el.key));
          if (canShare)
            setTrash(list => [
              { ...el, deletedAt: new Date().toISOString() },
              ...list,
            ]);
        } catch (e) {
          fail(e, "Não foi possível excluir.");
        }
      },
      title: isGlobal(el) ? "Excluir elemento padrão?" : "Excluir elemento?",
    });
  const restore = async (el: SavedElement) => {
    if (!library?.restore) return;
    try {
      const back = await library.restore(el.key);
      setTrash(list => list.filter(m => m.key !== el.key));
      setMine(list =>
        [back, ...(list ?? [])].sort((a, b) => b.key.localeCompare(a.key))
      );
    } catch (e) {
      fail(e, "Não foi possível restaurar.");
    }
  };
  const removeForever = (el: SavedElement) =>
    onConfirm?.({
      again: {
        confirmLabel: "Excluir para sempre",
        message: "Não tem como desfazer nem recuperar depois.",
        title: `Apagar “${el.name}” de vez?`,
      },
      confirmLabel: "Excluir para sempre",
      message: `“${el.name}” será apagado permanentemente. Os sites onde ele já foi usado não mudam.`,
      onConfirm: async () => {
        try {
          await library?.removeForever?.(el.key);
          setTrash(list => list.filter(m => m.key !== el.key));
        } catch (e) {
          fail(e, "Não foi possível excluir.");
        }
      },
      title: "Excluir para sempre?",
    });

  /**
   * Um elemento salvo: clique/arraste para usar, lápis para nome e categoria, × para excluir. Os padrão (de todos)
   * só o master edita e exclui; os demais só usam.
   */
  const mineCard = (el: SavedElement, sub?: string) => {
    const editable = !isGlobal(el) || canShare;
    return (
      <div className="sbl-mine" key={el.key}>
        <button
          {...dragProps({ saved: el })}
          onClick={() => onInsertSaved?.(el)}
          title={`Adicionar: ${el.name} (clique, ou arraste até a página)`}
          type="button"
        >
          <span className="sbl-thumb">
            <Thumb type={el.block.type} />
          </span>
          <span className="sbl-name">{el.name}</span>
          <small className="sbl-sub">
            {isGlobal(el)
              ? canShare
                ? "Padrão · todos veem"
                : "Elemento padrão"
              : (sub ?? getBlockDefinition(el.block.type)?.label ?? "Bloco")}
          </small>
        </button>
        {isGlobal(el) && canShare ? (
          <span
            className="sbl-std"
            title="Elemento padrão: todos os usuários veem"
          >
            <Icon name="globe" size={11} />
          </span>
        ) : null}
        {editable && library?.rename ? (
          <button
            aria-label={`Editar ${el.name}`}
            className="sbl-del sbl-ren"
            onClick={() => setRenaming(el)}
            title="Renomear ou mudar de categoria"
            type="button"
          >
            <Icon name="pencil" size={11} />
          </button>
        ) : null}
        {editable ? (
          <button
            aria-label={`Excluir ${el.name}`}
            className="sbl-del"
            onClick={() => remove(el)}
            title={
              isGlobal(el)
                ? "Excluir dos elementos padrão (vai para Excluídos)"
                : canShare
                  ? "Excluir (vai para Excluídos)"
                  : "Excluir dos meus elementos"
            }
            type="button"
          >
            <Icon name="x" size={11} />
          </button>
        ) : null}
      </div>
    );
  };

  /** Um elemento em "Excluídos": só restaurar ou apagar de vez (não vai para a página). */
  const trashCard = (el: SavedElement) => (
    <div className="sbl-mine sbl-trashed" key={el.key}>
      <button
        aria-disabled="true"
        tabIndex={-1}
        title={`${el.name}: restaure para usar de novo`}
        type="button"
      >
        <span className="sbl-thumb">
          <Thumb type={el.block.type} />
        </span>
        <span className="sbl-name">{el.name}</span>
        <small className="sbl-sub">
          {[
            isGlobal(el) ? "Padrão" : "Seu",
            deletedOn(el.deletedAt) && `excluído ${deletedOn(el.deletedAt)}`,
          ]
            .filter(Boolean)
            .join(" · ")}
        </small>
      </button>
      {library?.restore ? (
        <button
          aria-label={`Restaurar ${el.name}`}
          className="sbl-del sbl-ren"
          onClick={() => void restore(el)}
          title={`Restaurar (volta para ${categoryLabel(el.category, isGlobal(el))})`}
          type="button"
        >
          <Icon name="undo-2" size={11} />
        </button>
      ) : null}
      {library?.removeForever ? (
        <button
          aria-label={`Excluir ${el.name} para sempre`}
          className="sbl-del"
          onClick={() => removeForever(el)}
          title="Excluir para sempre"
          type="button"
        >
          <Icon name="trash-2" size={11} />
        </button>
      ) : null}
    </div>
  );

  const onlyMine = tab === "mine";
  /** Os salvos que entram nas categorias: na aba "Meus elementos", só os da conta. */
  const pool = onlyMine ? ownShown : mineShown;
  // Redes sociais e botões flutuantes: os prontos no lugar do bloco; a busca acha pelo nome da rede.
  const presetsIn = (id: string) =>
    onInsertSaved && !onlyMine
      ? (PRESETS[id] ?? []).filter(p => !q || plain(p.search).includes(q))
      : [];
  const sections = ELEMENT_GROUPS.map(g => ({
    ...g,
    // Na aba "Meus elementos", só os da pessoa que estão nesta categoria.
    items: onlyMine
      ? []
      : defs.filter(
          d =>
            d.group === g.id &&
            // Os blocos com prontos entram por eles (o "Círculo com borda" é o de ícones com o padrão).
            !(PRESET_TYPES.has(d.type) && onInsertSaved) &&
            (!q || plain(d.label).includes(q))
        ),
    presets: presetsIn(g.id),
    saved: library ? elementsIn(pool, g.id) : [],
  })).filter(
    s => s.items.length > 0 || s.saved.length > 0 || s.presets.length > 0
  );
  const ads =
    adSpaces && !onlyMine
      ? AD_PRESETS.filter(p => !q || plain(p.search).includes(q))
      : [];
  const loose = elementsIn(ownShown, undefined);
  // Nos prontos, os seus sem categoria só entram quando a busca acha algum.
  const showLoose =
    library &&
    (onlyMine
      ? mine === null || loose.length > 0 || ownShown.length === 0
      : Boolean(q) && loose.length > 0);
  const standard =
    library && !onlyMine
      ? elementsIn(
          mineShown.filter(m => isGlobal(m)),
          undefined
        )
      : [];
  const customShown = library
    ? customs
        .map(c => ({ items: elementsIn(pool, c), name: c }))
        .filter(c => c.items.length > 0)
    : [];
  const trashShown = trash.filter(m => !q || plain(m.name).includes(q));
  const frameActions = {
    drag: (saved: SavedElement) => dragProps({ saved }),
    onInsert: (saved: SavedElement) => onInsertSaved?.(saved),
  };

  if (frames)
    return <FramesGallery {...frameActions} onBack={() => setFrames(false)} />;

  return (
    <div className="sbe-scroll">
      <div className="sbl">
        <div className="sbl-top">
          <label className="sbl-search">
            <Icon name="search" size={14} />
            <input
              onChange={e => setQuery(e.target.value)}
              placeholder="Buscar elementos (ex.: preços, rodapé)"
              type="text"
              value={query}
            />
          </label>
          {library ? (
            <div className="sbe-seg">
              {(
                [
                  ["ready", "Prontos"],
                  ["mine", MINE_LABEL],
                ] as const
              ).map(([id, label]) => (
                <button
                  aria-pressed={tab === id}
                  className={tab === id ? "on" : ""}
                  key={id}
                  onClick={() => setTab(id)}
                  type="button"
                >
                  {label}
                </button>
              ))}
            </div>
          ) : null}
          {mineError ? <p className="sbe-fielderr">{mineError}</p> : null}
        </div>
        {onInsertSaved && !onlyMine ? (
          <FramesShelf
            {...frameActions}
            onAll={() => setFrames(true)}
            query={q}
          />
        ) : null}
        {ads.length > 0 ? (
          <Category name="ads" searching={Boolean(q)} title="Anúncios">
            <div className="sbl-grid">
              {ads.map(p => (
                <button
                  {...dragProps({ saved: p.saved })}
                  key={p.saved.key}
                  onClick={() => onInsertSaved?.(p.saved)}
                  title={`Adicionar: ${p.name} (clique, ou arraste até a página)`}
                  type="button"
                >
                  <span className="sbl-thumb">{p.thumb}</span>
                  <span className="sbl-name">{p.name}</span>
                </button>
              ))}
            </div>
            <Tip
              items={[
                "Só você vê esta categoria e coloca os espaços. Quem edita o site escolhe o anúncio de cada um.",
                "Dois quadrados juntos viram o retângulo grande: selecione na página e clique num deles.",
                "Com o espaço selecionado, a barra de cima tem “Crescer” (quadrados) e “Automático” (no meio do texto).",
                "No site publicado, o espaço vazio não aparece.",
              ]}
            />
          </Category>
        ) : null}
        {showLoose ? (
          <Category name="mine" searching={Boolean(q)} title={MINE_LABEL}>
            {mine === null ? (
              <p className="sbe-hint">Carregando…</p>
            ) : loose.length > 0 ? (
              <div className="sbl-grid">{loose.map(el => mineCard(el))}</div>
            ) : ownShown.length === 0 ? (
              q ? (
                <p className="sbl-empty">Nenhum elemento seu com esse nome.</p>
              ) : (
                <Tip
                  items={[
                    "Selecione algo no site: um bloco ou itens.",
                    "No painel da direita, clique em “Salvar em Meus elementos”.",
                    "Ao salvar, escolha a categoria (ou crie uma).",
                  ]}
                  label="Como salvar um elemento"
                />
              )
            ) : null}
          </Category>
        ) : null}
        {standard.length > 0 ? (
          <Category name="std" searching={Boolean(q)} title={STANDARD_LABEL}>
            <div className="sbl-grid">{standard.map(el => mineCard(el))}</div>
          </Category>
        ) : null}
        {customShown.map(c => (
          <Category
            key={`c:${c.name}`}
            name={`c:${c.name}`}
            searching={Boolean(q)}
            title={c.name}
          >
            <div className="sbl-grid">{c.items.map(el => mineCard(el))}</div>
          </Category>
        ))}
        {renaming && library?.rename ? (
          <SaveElementModal
            category={renaming.category}
            defaultName={renaming.name}
            loadOptions={async () => ({ categories: customs })}
            onClose={() => setRenaming(null)}
            onSave={async (name, _follow, category) => {
              const updated = await library.rename?.(
                renaming.key,
                name,
                category ?? ""
              );
              if (updated)
                setMine(list =>
                  (list ?? []).map(m =>
                    m.key === updated.key
                      ? {
                          ...m,
                          category: updated.category,
                          name: updated.name,
                        }
                      : m
                  )
                );
            }}
            partial={false}
            rename
            scope={renaming.scope}
          />
        ) : null}
        {sections.map((s, i) => (
          <Category
            defaultOpen={onlyMine || i < OPEN_AT_FIRST}
            key={s.id}
            name={s.id}
            searching={Boolean(q)}
            title={s.label}
          >
            <div className="sbl-grid">
              {s.saved.map(el => mineCard(el, "Seu elemento"))}
              {s.items.map(d => (
                <button
                  {...dragProps({ type: d.type })}
                  key={d.type}
                  onClick={() => onAdd(d.type)}
                  title={`Adicionar: ${d.label} (clique, ou arraste até a página)`}
                  type="button"
                >
                  <span className="sbl-thumb">
                    <Thumb type={d.type} />
                  </span>
                  <span className="sbl-name">{d.label}</span>
                </button>
              ))}
              {s.presets.map(p => {
                const linktree = p.saved.key.startsWith(LINKTREE_KEY)
                  ? p.saved.key.slice(LINKTREE_KEY.length)
                  : "";
                return linktree ? (
                  <button
                    key={p.saved.key}
                    onClick={() => setLinktreePick(linktree)}
                    title={`${p.name}: ver os modelos da página de links`}
                    type="button"
                  >
                    <span className="sbl-thumb">{p.thumb}</span>
                    <span className="sbl-name">{p.name}</span>
                  </button>
                ) : (
                  <button
                    {...dragProps({ saved: p.saved })}
                    key={p.saved.key}
                    onClick={() => onInsertSaved?.(p.saved)}
                    title={`Adicionar: ${p.name} (clique, ou arraste até a página)`}
                    type="button"
                  >
                    <span className="sbl-thumb">{p.thumb}</span>
                    <span className="sbl-name">{p.name}</span>
                  </button>
                );
              })}
            </div>
          </Category>
        ))}
        {onlyMine && library && canShare ? (
          <Category
            defaultOpen={false}
            name="trash"
            searching={Boolean(q)}
            title={trash.length ? `Excluídos (${trash.length})` : "Excluídos"}
          >
            {trashShown.length > 0 ? (
              <div className="sbl-grid">{trashShown.map(trashCard)}</div>
            ) : (
              <p className="sbl-empty">
                {q ? "Nenhum excluído com esse nome." : "Nada em Excluídos."}
              </p>
            )}
          </Category>
        ) : null}
        {linktreePick ? (
          <LinktreeGallery
            initial={linktreePick}
            onClose={() => setLinktreePick(null)}
            onCreate={id => {
              const preset = LINKTREE_PRESETS.find(
                p => p.saved.key === `${LINKTREE_KEY}${id}`
              );
              if (preset) onInsertSaved?.(preset.saved);
            }}
          />
        ) : null}
        {sections.length === 0 &&
        customShown.length === 0 &&
        standard.length === 0 &&
        ads.length === 0 &&
        !onlyMine &&
        !showLoose ? (
          <p className="sbe-hint sbl-none">Nenhum elemento com esse nome.</p>
        ) : null}
      </div>
    </div>
  );
}
