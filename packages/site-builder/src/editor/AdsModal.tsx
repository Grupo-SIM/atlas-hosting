"use client";

import {
  type CSSProperties,
  type DragEvent,
  type MouseEvent as ReactMouseEvent,
  type ReactNode,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  AD_SLIDE_SECONDS,
  type AdFormat,
  type AdManager,
  type AdSlide,
  adManagerOf,
  adSlides,
  adsOfType,
  MAX_AD_SLIDES,
  type ManagedAd,
  removeAdType,
  serializeAdManager,
  slotAds,
  slotPlace,
} from "../blocks/ad-manager.js";
import {
  adEmbed,
  adEmbedThumb,
  adFrameStyle,
  isVideoUrl,
  type SpotShape,
  withAdShape,
} from "../blocks/ads.js";
import type { Site } from "../model/index.js";
import { SiteRenderer } from "../renderer/SiteRenderer.js";
import {
  imageFormatError,
  mediaKindOf,
  uploadSizeError,
} from "../upload-limits.js";
import { AdFramer } from "./AdFramer.js";
import { type AdShapeAsk, AdShapeDialog } from "./AdShapeDialog.js";
import {
  AD_PREVIEW_W,
  type AdSlot,
  collectAdSlots,
  FORMAT_INFO,
  formatInfo,
  formatShape,
  formatSizeText,
  formatSpec,
  migrateAds,
  newId,
  nextAdNumber,
  nextTypeNumber,
  type SlotPlace,
  shownIn,
  slotAccepts,
  slotPlaces,
} from "./ad-slots.js";
import { Tip } from "./fields.js";
import { Modal } from "./Modal.js";
import { PostAdsPanel } from "./PostAdsPanel.js";
import { MORE_BUTTON, showMore, showMoreUntil } from "./show-more.js";
import { setTheme } from "./site-ops.js";

/**
 * Modal **Anúncios** (botão "Anúncios" do editor): menu ("Criar um anúncio novo", "Ver meus anúncios", "Organizar tipos
 * de espaço"), o passo a passo de 5 passos (formato, imagem e link, como aparece, tipo/espaço, revisar) com a prévia
 * do site de verdade nos passos 3 e 4, a lista dos anúncios (pausar, editar, remover) e os tipos de espaço. Grava no
 * gerenciador (`theme.adManager`, ver `blocks/ad-manager.ts`); na primeira gravação os anúncios antigos são convertidos.
 */

const INK = "#1c1b19";
const LINE = "#e4e1db";
const MUT = "#6b6862";
const VIOLET = "#5b47cf";

const FONTS =
  "https://fonts.googleapis.com/css2?family=Roboto:wght@400;500;700&display=swap";

const card = (sel: boolean): CSSProperties => ({
  alignItems: "flex-start",
  background: "#fff",
  border: `1px solid ${sel ? INK : LINE}`,
  borderRadius: 12,
  boxShadow: sel ? `0 0 0 1px ${INK}` : "none",
  cursor: "pointer",
  display: "flex",
  gap: 14,
  padding: "16px 18px",
  textAlign: "left",
  width: "100%",
});
const radio = (sel: boolean): CSSProperties => ({
  background: "#fff",
  border: sel ? `6px solid ${INK}` : "2px solid #c9c5be",
  borderRadius: "50%",
  flexShrink: 0,
  height: 20,
  marginTop: 1,
  width: 20,
});
const box = (sel: boolean): CSSProperties => ({
  alignItems: "center",
  background: sel ? INK : "#fff",
  border: `2px solid ${sel ? INK : "#c9c5be"}`,
  borderRadius: 5,
  color: "#fff",
  display: "flex",
  flexShrink: 0,
  fontSize: 12,
  height: 20,
  justifyContent: "center",
  width: 20,
});
const pill = (sel: boolean): CSSProperties => ({
  background: sel ? INK : "#fff",
  border: `1px solid ${sel ? INK : "#dcd8d1"}`,
  borderRadius: 999,
  color: sel ? "#fff" : INK,
  cursor: "pointer",
  fontSize: 14,
  height: 38,
  padding: "0 16px",
});
const primary = (dis: boolean): CSSProperties => ({
  background: dis ? "#d6d2cb" : INK,
  border: "none",
  borderRadius: 999,
  color: "#fff",
  cursor: dis ? "not-allowed" : "pointer",
  fontSize: 14,
  fontWeight: 500,
  height: 42,
  padding: "0 20px",
});
const ghostBtn: CSSProperties = {
  background: "#fff",
  border: "1px solid #dcd8d1",
  borderRadius: 999,
  cursor: "pointer",
  fontSize: 14,
  height: 42,
  padding: "0 18px",
};
const darkBtn: CSSProperties = {
  ...ghostBtn,
  background: INK,
  border: `1px solid ${INK}`,
  color: "#fff",
};
const inputStyle: CSSProperties = {
  background: "#fff",
  border: "1px solid #dcd8d1",
  borderRadius: 10,
  fontSize: 14,
  height: 42,
  padding: "0 12px",
};
const chip: CSSProperties = {
  background: "#f1efea",
  borderRadius: 999,
  color: "#4a4843",
  fontSize: 12,
  padding: "3px 9px",
};
const mono = "ui-monospace,monospace";

const slideBtn: CSSProperties = {
  background: "#fff",
  border: `1px solid ${LINE}`,
  borderRadius: 8,
  color: INK,
  cursor: "pointer",
  fontSize: 13,
  height: 30,
  padding: "0 10px",
};

const stepBtn: CSSProperties = {
  background: "#f6f4f0",
  border: 0,
  color: INK,
  cursor: "pointer",
  fontSize: 16,
  height: 32,
  width: 32,
};

type View =
  | "done"
  | "home"
  | "manage"
  | "slot"
  | "posts"
  | "typeEdit"
  | "types"
  | "wizard";

interface Draft {
  avPage: string | null;
  format: AdFormat | null;
  /** Link de quando ainda não há imagem (a primeira enviada fica com ele); depois, cada imagem tem o seu. */
  link: string;
  mode: "avulso" | "grupo" | null;
  name: string;
  pages: string[];
  pagesMode: "all" | "some";
  /** Segundos de cada imagem quando há mais de uma (slide). */
  seconds: number;
  /**
   * Trocas de forma da coluna da direita que o anúncio pediu (quadrado → retângulo grande, ou o contrário), feitas só
   * ao publicar: valem as do espaço dele (avulso) ou dos espaços do tipo (grupo) que pedem a forma do formato.
   */
  shapes: Record<string, SpotShape>;
  /** As imagens, na ordem do slide (a primeira vira `src`, as outras `extra`), cada uma com o seu link e nome. */
  slides: AdSlide[];
  slotId: string | null;
  typeId: string | null;
}

const emptyDraft = (): Draft => ({
  avPage: null,
  format: null,
  link: "",
  mode: null,
  name: "",
  pages: [],
  pagesMode: "all",
  seconds: AD_SLIDE_SECONDS,
  shapes: {},
  slides: [],
  slotId: null,
  typeId: null,
});

/** Segundos por imagem do slide: de 2 a 60. */
const clampSeconds = (n: number) =>
  Math.min(60, Math.max(2, Math.round(n) || AD_SLIDE_SECONDS));

/** Os links do anúncio: o da imagem, ou um por imagem quando é slide ("1: https://… · 2: sem link"). */
const slideLinksText = (slides: AdSlide[], link: string) =>
  slides.length > 1
    ? slides
        .map(
          (x, k) =>
            `${k + 1}${x.name?.trim() ? ` (${x.name.trim()})` : ""}: ${x.link?.trim() || "sem link"}`
        )
        .join(" · ")
    : (slides[0]?.link ?? link).trim();

/** "1 imagem" ou "3 imagens · slide, 5 s cada". */
const slidesText = (n: number, seconds: number) =>
  n > 1 ? `${n} imagens · slide, ${seconds} s cada` : n === 1 ? "1 imagem" : "";

interface TypeDraft {
  format: AdFormat | null;
  id: string | null;
  name: string;
  slotIds: string[];
  /** Espaços que já vieram marcados ao abrir (o clicado no site, os do tipo): as páginas deles ficam no topo da lista. */
  first?: string[];
}

const plural = (n: number, one: string, many = `${one}s`) =>
  `${n} ${n === 1 ? one : many}`;

/** Arquivo que dá para enviar como anúncio? Devolve o problema (formato, tamanho) ou `null`. */
function fileProblem(file: File): string | null {
  const kind = mediaKindOf(file);
  if (!kind) return "Envie uma imagem (JPG, PNG ou GIF) ou um vídeo.";
  if (kind === "image") {
    const bad = imageFormatError(file);
    if (bad) return bad;
  }
  const big = uploadSizeError(file, kind);
  // GIF animado passa do limite com facilidade: o mesmo anúncio em vídeo MP4 fica bem menor (e o anúncio aceita vídeo).
  if (big && /gif/i.test(`${file.type} ${file.name}`))
    return `${big} Dica: GIF animado convertido em vídeo MP4 fica bem menor, e o anúncio aceita vídeo.`;
  return big;
}

/** A mídia do anúncio numa caixa (imagem, vídeo ou a capa do vídeo do YouTube), cobrindo o espaço. */
function Media({
  frame,
  src,
  style,
}: {
  /** Enquadramento escolhido (zoom e posição), como no site. */
  frame?: ManagedAd["frame"];
  src: string;
  style?: CSSProperties;
}) {
  const fill: CSSProperties = {
    display: "block",
    height: "100%",
    objectFit: "cover",
    width: "100%",
    ...adFrameStyle(frame),
    ...style,
  };
  if (isVideoUrl(src))
    return <video autoPlay loop muted playsInline src={src} style={fill} />;
  if (adEmbed(src)) {
    const thumb = adEmbedThumb(src);
    return thumb ? <img alt="" src={thumb} style={fill} /> : null;
  }
  return <img alt="" src={src} style={fill} />;
}

/**
 * A barrinha de passagem do slide, como a do site (`.sb-ad-bar`): um traço por imagem, os anteriores cheios e o da
 * atual enchendo em `ms` (sem `ms`, cheio: só marca qual é).
 */
function SlideBar({
  active,
  ms,
  n,
}: {
  active: number;
  ms?: number;
  n: number;
}) {
  return (
    <span
      aria-hidden="true"
      style={{
        bottom: 6,
        display: "flex",
        gap: 4,
        left: 8,
        pointerEvents: "none",
        position: "absolute",
        right: 8,
        zIndex: 2,
      }}
    >
      <style>{"@keyframes sbe-ad-fill{from{width:0}to{width:100%}}"}</style>
      {Array.from({ length: n }, (_, k) => k).map(k => (
        <span
          key={k}
          style={{
            background: "rgba(255,255,255,.45)",
            borderRadius: 3,
            boxShadow: "0 0 3px rgba(0,0,0,.35)",
            flex: 1,
            height: 3,
            overflow: "hidden",
          }}
        >
          <span
            key={k === active ? `run-${active}` : k}
            style={{
              animation:
                k === active && ms
                  ? `sbe-ad-fill ${ms}ms linear forwards`
                  : undefined,
              background: "#fff",
              display: "block",
              height: "100%",
              width: k < active || (k === active && !ms) ? "100%" : 0,
            }}
          />
        </span>
      ))}
    </span>
  );
}

/** O slide do anúncio passando, como no site (resumo à direita). */
function SlideShow({
  seconds,
  slides,
}: {
  seconds: number;
  slides: AdSlide[];
}) {
  const [i, setI] = useState(0);
  const n = slides.length;
  const at = n ? i % n : 0;
  const ms = clampSeconds(seconds) * 1000;
  useEffect(() => {
    if (n < 2) return;
    const t = setTimeout(() => setI(x => (x + 1) % n), ms);
    return () => clearTimeout(t);
  }, [at, n, ms]);
  const cur = slides[at];
  return (
    <>
      {cur ? <Media frame={cur.frame} src={cur.src} /> : null}
      {n > 1 ? <SlideBar active={at} ms={ms} n={n} /> : null}
    </>
  );
}

export function AdsModal({
  initialSlot,
  initialView = "home",
  labelOf,
  onClose,
  onSite,
  onUpload,
  site,
}: {
  /**
   * Espaço clicado no site (`data-ad-slot`): abre em "Este espaço", com o que ele mostra, "Editar" e "+ Adicionar
   * anúncio neste espaço".
   */
  initialSlot?: string;
  /** "posts": abre na regra dos anúncios de dentro do texto dos posts (clique num anúncio de dentro do post). */
  initialView?: "home" | "posts";
  labelOf: (type: string) => string;
  onClose: () => void;
  onSite: (next: Site, label: string, key: string) => void;
  onUpload?: (file: File) => Promise<string>;
  site: Site;
}) {
  const siteRef = useRef(site);
  siteRef.current = site;
  // Os espaços do site inteiro (lidos desenhando cada página fora da tela, logo depois de abrir).
  const [slots, setSlots] = useState<AdSlot[] | null>(null);
  const [scan, setScan] = useState(0);
  useEffect(() => {
    const t = setTimeout(
      () => setSlots(collectAdSlots(siteRef.current, labelOf)),
      30
    );
    return () => clearTimeout(t);
  }, [scan]);

  const stored = adManagerOf(site.theme);
  // Site ainda no modelo antigo: o modal mostra a conversão, que só é gravada na primeira mudança.
  const migrated = useMemo(
    () => (slots && !stored ? migrateAds(siteRef.current, slots) : null),
    [slots, Boolean(stored)]
  );
  const m: AdManager = stored ?? migrated ?? { ads: [], types: [] };
  const save = (
    next: AdManager,
    label: string,
    key: string,
    patch: Record<string, string> = {}
  ) =>
    onSite(
      setTheme(siteRef.current, {
        adManager: serializeAdManager(next),
        ...patch,
      }),
      label,
      key
    );

  const [view, setView] = useState<View>(
    initialSlot && initialView === "home" ? "slot" : initialView
  );
  const [postsReturn, setPostsReturn] = useState<View>("home");
  const [step, setStep] = useState(1);
  const [draft, setDraftState] = useState<Draft>(emptyDraft);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [te, setTe] = useState<TypeDraft | null>(null);
  /** "Meus anúncios": anúncios com as imagens do slide abertas (`all` = todos). */
  const [slidesOpen, setSlidesOpen] = useState<Set<string> | "all">(
    () => new Set()
  );
  const slidesShown = (id: string) =>
    slidesOpen === "all" || slidesOpen.has(id);
  const toggleSlides = (id: string) =>
    setSlidesOpen(cur => {
      const next = new Set(
        cur === "all"
          ? m.ads.filter(a => adSlides(a).length > 1).map(a => a.id)
          : cur
      );
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  /**
   * O aviso de trocar entre quadrado e retângulo grande. `pick`: na escolha do espaço do avulso (passo 4), de outra forma
   * que a do anúncio — a troca fica no rascunho e é feita ao publicar. Sem `pick`: clique num espaço da coluna na
   * prévia, que troca na hora (como no editor). Os espaços do tipo (grupo) já trocam ao escolher o tipo (`autoShapes`).
   */
  const [shapeAsk, setShapeAsk] = useState<
    (AdShapeAsk & { pick?: boolean }) | null
  >(null);
  /** Tipo com a confirmação de excluir aberta (só tipo sem anúncio). */
  const [delType, setDelType] = useState<string | null>(null);
  const [teReturn, setTeReturn] = useState<"types" | "wizard">("types");
  const [lastDone, setLastDone] = useState<
    (ManagedAd & { edited: boolean }) | null
  >(null);
  const [pvPage, setPvPage] = useState<string | null>(null);
  /** Espaço que a prévia mostra em destaque (clicado num chip "Esporte · Lateral 1º" de um tipo). */
  const [pvFocus, setPvFocus] = useState<string | null>(null);
  const [drag, setDrag] = useState(0);
  /** Texto do envio em andamento ("Enviando 2 de 3…"); vazio = parado. */
  const [uploading, setUploading] = useState("");
  /** Imagem escolhida no passo 2 (para ver, mover ou remover). */
  const [sel, setSel] = useState(0);
  const fileRef = useRef<HTMLInputElement>(null);
  const [uploadError, setUploadError] = useState("");
  const setDraft = (p: Partial<Draft>) => setDraftState(d => ({ ...d, ...p }));
  const d = draft;

  const all = slots ?? [];
  // Os que aparecem na página (no computador): só eles são oferecidos. Os outros (da coluna da direita que não cabem ao
  // lado das notícias, quadrados livres que o bloco não mostra…) continuam em `all` para os tipos e anúncios que já os usam.
  const shownSlots = all.filter(z => !z.hidden);
  const slotById = useMemo(
    () => new Map(all.map(s => [s.id, s] as const)),
    [slots]
  );
  const slot = (id: string | null | undefined) =>
    id ? slotById.get(id) : undefined;
  const places = slotPlaces(site).filter(p =>
    all.some(s => s.place === p.place)
  );
  const placeLabel = (place: string) =>
    places.find(p => p.place === place)?.label ?? place;
  const uniqPages = (ids: string[]) =>
    places
      .filter(p =>
        ids.some(id => {
          const z = slot(id);
          return z?.place === p.place && !z.hidden;
        })
      )
      .map(p => p.place);
  const type = (id: string | null) =>
    id ? m.types.find(t => t.id === id) : undefined;
  /** Os espaços do tipo que existem e aparecem na página (os outros continuam no tipo, mas não são mostrados). */
  const typeSlots = (id: string | null) =>
    (type(id)?.slots ?? []).filter(s => {
      const z = slot(s);
      return z && !z.hidden;
    });
  const typeOfSlot = (sid: string) => m.types.find(t => t.slots.includes(sid));
  const nextAdN = nextAdNumber(m);
  const f = d.format ? formatInfo(d.format) : null;
  const spec = d.format ? formatSpec(site, d.format) : null;
  const ratio = spec ? `${spec.w} / ${spec.h}` : "6 / 1";
  /** A imagem escolhida no passo 2 (a que se enquadra, move ou remove). */
  const curSlide = Math.max(0, Math.min(sel, d.slides.length - 1));
  /** Muda o link ou o nome da imagem `k` (vão junto com ela ao mudar a ordem). */
  const setSlide = (k: number, p: Pick<AdSlide, "link" | "name">) =>
    setDraftState(x => ({
      ...x,
      slides: x.slides.map((sl, i) => (i === k ? { ...sl, ...p } : sl)),
    }));
  /** Link do anúncio de uma imagem só (ou de antes de enviar a imagem). */
  const singleLink = d.slides[0]?.link ?? d.link;
  const setSingleLink = (link: string) =>
    setDraftState(x => ({
      ...x,
      link,
      slides: x.slides.map((sl, i) => (i === 0 ? { ...sl, link } : sl)),
    }));

  const valid = (n: number, x: Draft) => {
    if (n === 1) return Boolean(x.format);
    if (n === 2) return x.slides.length > 0;
    if (n === 3) return Boolean(x.mode);
    if (n === 4)
      return x.mode === "grupo"
        ? Boolean(x.typeId && (x.pagesMode === "all" || x.pages.length))
        : Boolean(x.slotId);
    return true;
  };
  const reach = (x: Draft) => {
    for (let n = 1; n <= 4; n++) if (!valid(n, x)) return n;
    return 5;
  };
  const grupoSlots = (x: Pick<Draft, "pages" | "pagesMode" | "typeId">) =>
    typeSlots(x.typeId).filter(
      id =>
        x.pagesMode === "all" ||
        x.pages.includes(slot(id)?.place ?? slotPlace(id))
    );
  /** O espaço da coluna da direita pode virar a forma `w`: o último quadrado da coluna não cabe o retângulo grande. */
  const canTurn = (z: AdSlot, w: SpotShape) =>
    Boolean(z.shape && z.shape !== w && !(w === "retangulo" && z.tight));
  /**
   * Escolhido o tipo, os espaços dele com a outra forma já viram a forma do anúncio (a Lateral é um retângulo grande:
   * num quadrado apareceria cortada). A prévia mostra como vai ficar; o aviso do passo 4 deixa manter a forma de hoje.
   */
  const autoShapes = (ids: string[], format: AdFormat | null) => {
    const w = formatShape(format);
    const out: Record<string, SpotShape> = {};
    if (!w) return out;
    for (const id of ids) {
      const z = slot(id);
      if (z && !z.hidden && canTurn(z, w)) out[id] = w;
    }
    return out;
  };
  /** Formatos que o espaço aceita, na ordem (o 1º é o dele). */
  const acceptsOf = (sid: string) => {
    const z = slot(sid);
    return z ? (z.accepts ?? [z.format]) : undefined;
  };
  const current = (sid: string, except: string | null) => {
    const c = slotAds(m, sid, except, acceptsOf(sid));
    if (c.fixed) return { on: true, txt: `Fixo: ${c.fixed.name}` };
    if (c.auto && c.format)
      return {
        on: true,
        txt: `${plural(c.rotation.length, "anúncio")} de ${formatInfo(c.format).name.toLowerCase()} desta página (automático)`,
      };
    const rot = c.rotation;
    if (rot.length === 1 && rot[0] && c.type)
      return { on: true, txt: `${rot[0].name} (${c.type.name})` };
    if (rot.length && c.type)
      return {
        on: true,
        txt: `${rot.length} anúncios do ${c.type.name}, se alternando`,
      };
    return { on: false, txt: "Vazio" };
  };
  const whereText = (a: ManagedAd) => {
    if (a.mode === "grupo") {
      const t = type(a.typeId);
      const n = grupoSlots(a).length;
      return `${t ? t.name : "Tipo removido"} · em ${plural(n, "espaço")}`;
    }
    const s = slot(a.slotId);
    return s
      ? `Avulso · ${placeLabel(s.place)} › ${s.name}`
      : "Avulso · espaço que não existe mais";
  };
  const pagesText = (a: ManagedAd) => {
    if (a.mode === "grupo") {
      const t = type(a.typeId);
      if (!t) return "";
      return `Páginas: ${(a.pagesMode === "all" ? uniqPages(t.slots) : a.pages)
        .map(placeLabel)
        .join(", ")}`;
    }
    return slot(a.slotId)?.where ?? "";
  };

  // ------------------------------------------------------------------ ações
  /** Troca a forma de um espaço da coluna da direita (vale para o site, como no editor) e lê os espaços de novo. */
  const setSpotShape = (id: string, shape: SpotShape) => {
    onSite(
      setTheme(siteRef.current, {
        adsShapes: withAdShape(
          siteRef.current.theme,
          id,
          shape,
          slot(id)?.snug
        ),
      }),
      `Anúncios · ${shape === "retangulo" ? "retângulo grande" : "quadrado"}`,
      `ad-shape:${id}`
    );
    setScan(n => n + 1);
  };
  /**
   * Começa um anúncio novo. `preset` já escolhe formato e lugar ("+ Adicionar anúncio neste espaço", "+ Novo anúncio de
   * …", "Criar outro no mesmo lugar"): aí abre direto no passo da imagem.
   */
  const goCreate = (preset: Partial<Draft> = {}) => {
    setView("wizard");
    setStep(preset.format ? 2 : 1);
    setDraftState({ ...emptyDraft(), ...preset });
    setEditingId(null);
    setPvPage(null);
    setUploadError("");
    setSel(0);
  };
  /** Abre um anúncio que já existe na revisão (cada linha tem "Alterar"). */
  /** Abre o anúncio para editar: na revisão, ou já na imagem `slide` (passo "Imagem e link"). */
  const openEdit = (a: ManagedAd, slide?: number) => {
    setView("wizard");
    setStep(slide === undefined ? 5 : 2);
    setEditingId(a.id);
    setPvPage(null);
    setUploadError("");
    setDraftState({
      avPage: a.slotId ? (slot(a.slotId)?.place ?? null) : null,
      format: a.format,
      link: a.link,
      mode: a.mode,
      name: a.name,
      pages: a.pages,
      pagesMode: a.pagesMode,
      seconds: a.seconds ?? AD_SLIDE_SECONDS,
      shapes: {},
      slides: adSlides(a),
      slotId: a.slotId,
      typeId: a.typeId,
    });
    setSel(slide ?? 0);
  };
  /**
   * "+ Adicionar anúncio neste espaço": no tipo do espaço (se alterna com os outros, só nesta página) ou, sem tipo ou
   * com um avulso no espaço, avulso nele (substitui o que está lá; a revisão avisa).
   */
  const presetForSlot = (sid: string): Partial<Draft> => {
    const sl = slot(sid);
    const c = slotAds(m, sid, null, acceptsOf(sid));
    // Espaço livre com anúncios automáticos: o novo entra no tipo de onde eles vêm, só nesta página.
    const t = typeOfSlot(sid) ?? (c.auto ? c.type : undefined);
    const place = sl?.place ?? slotPlace(sid);
    if (t && !c.fixed)
      return {
        format: t.format,
        mode: "grupo",
        pages: [place],
        pagesMode: "some",
        shapes: autoShapes(
          t.slots.filter(id => (slot(id)?.place ?? slotPlace(id)) === place),
          t.format
        ),
        typeId: t.id,
      };
    return {
      avPage: place,
      // Na coluna da direita, o formato da forma do espaço: quadrado pede um Quadrado; retângulo, a Lateral.
      format: sl?.shape
        ? sl.shape === "retangulo"
          ? "lateral"
          : "quadrado"
        : (sl?.format ?? t?.format ?? "faixa"),
      mode: "avulso",
      slotId: sid,
    };
  };
  const publish = () => {
    if (!d.format || !d.mode) return;
    const old = m.ads.find(a => a.id === editingId);
    const [first, ...rest] = d.slides;
    const slideName = rest.length ? first?.name?.trim() : "";
    const ad: ManagedAd = {
      active: old ? old.active : true,
      // Mais de uma imagem: as outras (cada uma com o seu link e nome) e os segundos de cada uma (o slide).
      ...(rest.length
        ? {
            extra: rest.map(x => ({
              ...(x.frame ? { frame: x.frame } : {}),
              link: x.link?.trim() ?? "",
              ...(x.name?.trim() ? { name: x.name.trim() } : {}),
              src: x.src,
            })),
            seconds: clampSeconds(d.seconds),
          }
        : {}),
      format: d.format,
      ...(first?.frame ? { frame: first.frame } : {}),
      id: editingId ?? newId("a"),
      link: (first?.link ?? d.link).trim(),
      mode: d.mode,
      name: d.name.trim() || `Anúncio ${nextAdN}`,
      ...(slideName ? { slideName } : {}),
      pages: d.mode === "grupo" && d.pagesMode === "some" ? d.pages : [],
      pagesMode: d.mode === "grupo" ? d.pagesMode : "all",
      slotId: d.mode === "avulso" ? d.slotId : null,
      src: first?.src.trim() ?? "",
      typeId: d.mode === "grupo" ? d.typeId : null,
    };
    let ads = old ? m.ads.map(a => (a.id === ad.id ? ad : a)) : [...m.ads, ad];
    // Avulso substitui o que está no espaço: o avulso que estava lá é pausado.
    if (ad.mode === "avulso")
      ads = ads.map(a =>
        a.id !== ad.id && a.mode === "avulso" && a.slotId === ad.slotId
          ? { ...a, active: false }
          : a
      );
    // As trocas de forma pedidas na escolha do espaço vão junto (um Ctrl+Z desfaz tudo).
    const shp = pendingShapes(d);
    save(
      { ...m, ads },
      `${old ? "Alterou" : "Criou"} · ${ad.name}`,
      `ads-manager:${ad.id}`,
      {
        ads: "on",
        ...(shp.length
          ? { adsShapes: withShapes(siteRef.current.theme, shp) }
          : {}),
      }
    );
    if (shp.length) setScan(n => n + 1);
    setLastDone({ ...ad, edited: Boolean(old) });
    setView("done");
  };
  /** Abre o tipo para editar, ou um tipo novo (`slotIds`: os espaços que ele já traz marcados). */
  const openTypeEdit = (
    t: { format: AdFormat; id: string; name: string; slots: string[] } | null,
    format: AdFormat | null,
    ret: "types" | "wizard",
    slotIds: string[] = []
  ) => {
    setTeReturn(ret);
    setTe(
      t
        ? {
            first: [...t.slots],
            format: t.format,
            id: t.id,
            name: t.name,
            slotIds: [...t.slots],
          }
        : {
            first: slotIds,
            format,
            id: null,
            name: `Tipo ${nextTypeNumber(m)}`,
            slotIds,
          }
    );
    setView("typeEdit");
  };
  /**
   * Escolhe o tipo do anúncio (passo 4), já com a troca de forma. A prévia fica na página aberta quando o tipo tem
   * espaço nela; senão vai para a primeira página do tipo.
   */
  const pickType = (typeId: string) => {
    if (draft?.typeId === typeId) return;
    setDraft({
      pages: [],
      pagesMode: "all",
      shapes: autoShapes(type(typeId)?.slots ?? [], d.format),
      typeId,
    });
    setPvPage(typeSlots(typeId).some(id => slot(id)?.place === pv) ? pv : null);
    setPvFocus(null);
  };

  /** Exclui um tipo sem anúncio (os espaços dele ficam sem tipo). */
  const deleteType = (id: string) => {
    const t = m.types.find(x => x.id === id);
    const next = removeAdType(m, id);
    setDelType(null);
    if (!(t && next)) return;
    save(next, `Excluiu · ${t.name}`, `ads-type:${id}`);
    if (d.typeId === id)
      setDraft({ pages: [], pagesMode: "all", typeId: null });
  };
  /** Grava o tipo (novo ou editado) e volta: no passo 4 do anúncio, o tipo já fica escolhido. */
  const commitType = (td: TypeDraft, ret: "types" | "wizard") => {
    if (!(td.name.trim() && td.format && td.slotIds.length)) return;
    const id = td.id ?? newId("t");
    const prev = m.types.find(t => t.id === id);
    let types = m.types.map(t =>
      t.id === id
        ? t
        : { ...t, slots: t.slots.filter(x => !td.slotIds.includes(x)) }
    );
    const nt = {
      format: td.format,
      id,
      name: td.name.trim(),
      ...(prev?.seconds ? { seconds: prev.seconds } : {}),
      slots: td.slotIds,
    };
    types = td.id ? types.map(t => (t.id === id ? nt : t)) : [...types, nt];
    save(
      { ...m, types },
      `${td.id ? "Alterou" : "Criou"} · ${nt.name}`,
      `ads-type:${id}`
    );
    setTe(null);
    if (ret === "wizard") {
      setView("wizard");
      setDraft({
        pages: [],
        pagesMode: "all",
        shapes: autoShapes(td.slotIds, td.format),
        typeId: id,
      });
    } else setView("types");
  };
  const saveType = () => {
    if (te) commitType(te, teReturn);
  };
  /** Envia as imagens escolhidas e põe no fim do slide (até `MAX_AD_SLIDES`). */
  const upload = async (files: File[]) => {
    if (!files.length || uploading) return;
    if (!onUpload) {
      setUploadError("Envio de arquivos indisponível aqui.");
      return;
    }
    const room = MAX_AD_SLIDES - d.slides.length;
    if (room <= 0) {
      setUploadError(`O anúncio já tem ${MAX_AD_SLIDES} imagens, o máximo.`);
      return;
    }
    const problems = files.map(fileProblem);
    const good = files.filter((_, i) => !problems[i]).slice(0, room);
    const notes = [
      problems.find(Boolean),
      files.length - problems.filter(Boolean).length > room
        ? `Só cabiam mais ${room}: o máximo é ${MAX_AD_SLIDES} imagens por anúncio.`
        : "",
    ].filter(Boolean);
    setUploadError(notes.join(" "));
    if (!good.length) return;
    const before = d.slides.length;
    try {
      for (const [i, file] of good.entries()) {
        setUploading(
          good.length > 1 ? `Enviando ${i + 1} de ${good.length}…` : "Enviando…"
        );
        const url = await onUpload(file);
        setDraftState(x => ({
          ...x,
          // A primeira imagem fica com o link já digitado; as outras começam sem (cada uma tem o seu).
          slides: [
            ...x.slides,
            { link: x.slides.length ? "" : x.link, src: url },
          ].slice(0, MAX_AD_SLIDES),
        }));
      }
      // Mostra a primeira das novas.
      setSel(before);
    } catch (e) {
      setUploadError(
        e instanceof Error && e.message
          ? e.message
          : "Não deu para enviar o arquivo. Tente de novo."
      );
    } finally {
      setUploading("");
    }
  };
  const moveSlide = (from: number, to: number) => {
    if (to < 0 || to >= d.slides.length) return;
    const slides = [...d.slides];
    const [x] = slides.splice(from, 1);
    if (!x) return;
    slides.splice(to, 0, x);
    setDraft({ slides });
    setSel(to);
  };
  const removeSlide = (k: number) => {
    setDraft({ slides: d.slides.filter((_, i) => i !== k) });
    setSel(Math.max(0, Math.min(k, d.slides.length - 2)));
  };

  // ------------------------------------------------------------------ cabeçalho
  const titles: Record<View, [string, string]> = {
    done: [lastDone?.edited ? "Anúncio atualizado" : "Anúncio publicado", ""],
    home: ["Anúncios", "Escolha o que você quer fazer."],
    manage: ["Meus anúncios", "Tudo o que você criou, separado por formato."],
    posts: [
      "Anúncios dentro dos posts",
      "Quantos anúncios entram no texto dos posts e onde: para todos os posts, alguns ou um só.",
    ],
    slot: [
      "Este espaço",
      initialSlot && slot(initialSlot)
        ? `${placeLabel(slot(initialSlot)?.place ?? "")} › ${slot(initialSlot)?.name} · ${slot(initialSlot)?.where}`
        : "O que aparece no espaço que você clicou.",
    ],
    typeEdit: [
      te?.id ? "Editar tipo" : "Novo tipo",
      "Escolha o formato e marque os espaços que fazem parte dele.",
    ],
    types: [
      "Tipos de espaço",
      "Cada tipo junta espaços do mesmo formato. Um anúncio colocado num tipo aparece em todos os espaços dele.",
    ],
    wizard: [
      editingId ? "Editar anúncio" : "Criar anúncio",
      `Passo ${step} de 5`,
    ],
  };
  const [title, subtitle] = titles[view];
  const showBack = view !== "home";
  const backLabel =
    view === "typeEdit"
      ? teReturn === "wizard"
        ? "Voltar ao anúncio"
        : "Tipos"
      : view === "posts" && postsReturn === "types"
        ? "Tipos"
        : "Menu";
  const onHeaderBack = () =>
    setView(
      view === "typeEdit"
        ? teReturn === "wizard"
          ? "wizard"
          : "types"
        : view === "posts"
          ? postsReturn
          : "home"
    );

  // ------------------------------------------------------------------ assistente
  const reached = reach(d);
  const stepLabels = [
    "Formato",
    "Imagem e link",
    "Como aparece",
    d.mode === "avulso"
      ? "Página e espaço"
      : d.mode === "grupo"
        ? "Tipo e páginas"
        : "Onde",
    "Revisar",
  ];
  const selType = type(d.typeId);
  /** Tipo deste formato que tem o espaço `sid`. */
  const formatTypeOf = (sid: string | null) =>
    sid
      ? m.types.find(t => t.format === d.format && t.slots.includes(sid))
      : undefined;
  /**
   * O espaço do anúncio (clicado no site ou escolhido no "um espaço só") que nenhum tipo deste formato tem: os tipos
   * da lista do passo 4 não passam por ele. Fica no topo da lista, com "Criar tipo com ele".
   */
  const loose = (() => {
    const z = slot(d.slotId);
    return z && !z.hidden && slotAccepts(z, d.format) && !formatTypeOf(z.id)
      ? z
      : undefined;
  })();
  // O espaço já escolhido continua na lista, mesmo que não apareça agora (anúncio avulso antigo).
  const fSlots = all.filter(
    z => slotAccepts(z, d.format) && (!z.hidden || z.id === d.slotId)
  );
  /** A forma que o anúncio pede na coluna da direita: Lateral = retângulo grande, Quadrado = quadrado. */
  const want = formatShape(d.format);
  const wantName = want === "retangulo" ? "retângulo grande" : "quadrado";
  /** Espaço da coluna com a outra forma hoje (a lista do avulso separa esses). */
  const otherShape = (z: AdSlot) =>
    Boolean(want && z.shape && z.shape !== want);
  /** A forma do espaço com a troca já pedida neste anúncio. */
  const shapeNow = (z: AdSlot) => d.shapes[z.id] ?? z.shape;
  /** O último quadrado da coluna não vira retângulo grande: ocupando dois quadrados, passaria do fim da coluna. */
  const noRoom = (z: AdSlot) =>
    want === "retangulo" && Boolean(z.tight) && shapeNow(z) === "quadrado";
  /** As trocas de forma que valem para o anúncio: no espaço dele (avulso) ou nos do tipo (grupo), para a forma dele. */
  const pendingShapes = (x: Draft): [string, SpotShape][] => {
    const w = formatShape(x.format);
    const ids =
      x.mode === "avulso"
        ? x.slotId
          ? [x.slotId]
          : []
        : x.mode === "grupo"
          ? grupoSlots(x)
          : [];
    return Object.entries(x.shapes).filter(
      ([id, sh]) => sh === w && ids.includes(id)
    );
  };
  /** `theme.adsShapes` com as trocas. */
  const withShapes = (
    theme: Record<string, string>,
    list: [string, SpotShape][]
  ) =>
    list.reduce(
      (acc, [id, sh]) =>
        withAdShape({ ...theme, adsShapes: acc }, id, sh, slot(id)?.snug),
      theme.adsShapes ?? ""
    );
  const pending = pendingShapes(d);
  /**
   * Escolhe o espaço do avulso (na lista ou clicando na prévia). Na coluna da direita, o de outra forma que a do anúncio
   * pergunta antes se troca (o retângulo grande ocupa o espaço de dois quadrados).
   */
  const chooseSlot = (id: string) => {
    const z = slot(id);
    if (!z || noRoom(z)) return;
    const cur = shapeNow(z);
    if (want && cur && cur !== want) {
      setShapeAsk({
        hasAd: false,
        pick: true,
        shape: cur,
        slotId: id,
        space: z.space,
      });
      return;
    }
    setDraft({
      avPage: z.place,
      shapes: id === d.slotId ? d.shapes : {},
      slotId: id,
    });
  };
  const tall = d.format === "lateral";
  const dragging = drag > 0;
  const uploadBoxStyle: CSSProperties = {
    aspectRatio: ratio,
    background: "#f1efea",
    border: `1px solid ${LINE}`,
    borderRadius: 10,
    overflow: "hidden",
    position: "relative",
    // Vazio ou com imagem, o quadro tem o mesmo tamanho. Quadrado: metade da largura (inteiro ficava enorme perto do
    // tamanho real, 300 × 250).
    width: tall ? "min(220px,100%)" : d.format === "quadrado" ? "50%" : "100%",
  };
  const uploadEmptyStyle: CSSProperties = {
    ...uploadBoxStyle,
    alignItems: "center",
    background: dragging ? "#efecfb" : "#fff",
    border: dragging ? `2px dashed ${VIOLET}` : "1.5px dashed #c9c5be",
    display: "flex",
    flexDirection: "column",
    gap: 6,
    justifyContent: "center",
    minHeight: 120,
    padding: 16,
    textAlign: "center",
    transform: dragging ? "scale(1.015)" : undefined,
    transition: "all .15s",
  };
  const uploadIconStyle: CSSProperties = {
    alignItems: "center",
    background: dragging ? VIOLET : "#f1efea",
    borderRadius: "50%",
    color: dragging ? "#fff" : INK,
    display: "flex",
    fontSize: 18,
    height: 40,
    justifyContent: "center",
    pointerEvents: "none",
    transform: dragging ? "translateY(-3px)" : "none",
    transition: "all .15s",
    width: 40,
  };
  const dragProps = {
    onDragEnter: (e: DragEvent) => {
      e.preventDefault();
      setDrag(x => x + 1);
    },
    onDragLeave: () => setDrag(x => Math.max(0, x - 1)),
    onDragOver: (e: DragEvent) => e.preventDefault(),
    onDrop: (e: DragEvent) => {
      e.preventDefault();
      setDrag(0);
      void upload([...(e.dataTransfer.files ?? [])]);
    },
  };

  // Resumo e revisão
  const gs = grupoSlots(d);
  const sl = slot(d.slotId);
  const where =
    d.mode === "grupo" && selType
      ? `Todos os espaços do ${selType.name} (${plural(gs.length, "espaço")})${pending.length ? ` · ${plural(pending.length, "espaço vira", "espaços viram")} ${wantName}` : ""}`
      : d.mode === "avulso" && sl
        ? `Só em ${placeLabel(sl.place)} › ${sl.name}${pending.length ? ` (vira ${wantName})` : ""}`
        : d.mode === "avulso"
          ? "Um espaço só (escolher)"
          : d.mode === "grupo"
            ? "Todos de um tipo (escolher)"
            : "";
  const pagesValue =
    d.mode === "grupo" && selType
      ? (d.pagesMode === "all" ? uniqPages(selType.slots) : d.pages)
          .map(placeLabel)
          .join(", ")
      : d.mode === "avulso" && sl
        ? placeLabel(sl.place)
        : "";
  const sumVal = (x: string) => ({
    style: {
      color: x ? INK : "#b5b1aa",
      fontSize: 14,
      marginTop: 2,
      overflowWrap: "anywhere",
    } as CSSProperties,
    value: x || "A definir",
  });
  const sumRows = [
    {
      label: "Formato",
      ...sumVal(f && spec ? `${f.name} · ${formatSizeText(spec)}` : ""),
    },
    { label: "Imagens", ...sumVal(slidesText(d.slides.length, d.seconds)) },
    {
      label: d.slides.length > 1 ? "Links" : "Link",
      ...sumVal(slideLinksText(d.slides, d.link)),
    },
    { label: "Onde aparece", ...sumVal(where) },
    { label: "Páginas", ...sumVal(pagesValue) },
  ];
  const sumPreviewStyle: CSSProperties = {
    aspectRatio: ratio,
    border: `1px solid ${LINE}`,
    borderRadius: 8,
    margin: "0 auto",
    overflow: "hidden",
    position: "relative",
    width: tall ? "45%" : "100%",
  };
  const reviewRows = [
    {
      label: "Formato",
      onEdit: () => setStep(1),
      value: f && spec ? `${f.name} · ${formatSizeText(spec)}` : "",
    },
    {
      label: "Nome",
      onEdit: () => setStep(2),
      value: d.name.trim() || `Anúncio ${nextAdN}`,
    },
    {
      label: "Imagens",
      onEdit: () => setStep(2),
      value: slidesText(d.slides.length, d.seconds),
    },
    {
      label: d.slides.length > 1 ? "Links" : "Link",
      onEdit: () => setStep(2),
      value: slideLinksText(d.slides, d.link) || "Sem link",
    },
    { label: "Onde aparece", onEdit: () => setStep(3), value: where },
    { label: "Páginas", onEdit: () => setStep(4), value: pagesValue },
  ];
  const cur = sl ? current(sl.id, editingId) : null;
  const reviewNote =
    d.mode === "avulso" && cur?.on
      ? `Este espaço hoje mostra “${cur.txt}”. Ao publicar, ele passa a mostrar só este anúncio.`
      : d.mode === "grupo" && selType
        ? `Se o ${selType.name} tiver outros anúncios, eles se alternam com este no mesmo espaço, um de cada vez.`
        : "";
  const ok = valid(step, d);
  const inPv = step === 3 || step === 4;

  // Prévia (passos 3 e 4)
  const fmtPages = places
    .filter(p => fSlots.some(z => z.place === p.place))
    .map(p => p.place);
  const defPage =
    (d.mode === "avulso" && d.avPage) ||
    (selType &&
      ((d.pagesMode === "some" && d.pages[0]) ||
        uniqPages(selType.slots)[0])) ||
    fmtPages[0] ||
    places[0]?.place ||
    "";
  const pv = pvPage && places.some(p => p.place === pvPage) ? pvPage : defPage;
  const pvPlace = places.find(p => p.place === pv);
  /**
   * Antes de escolher onde (passo 3; no 4, sem espaço ou tipo escolhido), a prévia já mostra a coluna da direita na
   * forma do anúncio — com o Lateral, os quadrados viram retângulos grandes —, para ver como ficaria. Escolhido o
   * espaço (ou o tipo), só as trocas pedidas (`pending`).
   */
  const shapesShown: [string, SpotShape][] =
    want &&
    (step === 3 || (step === 4 && (d.mode === "avulso" ? !d.slotId : !selType)))
      ? all
          .filter(
            z =>
              z.place === pv &&
              z.shape &&
              z.shape !== want &&
              !noRoom(z) &&
              slotAccepts(z, d.format)
          )
          .map(z => [z.id, want] as [string, SpotShape])
      : pending;
  const shownShape = new Map(shapesShown);
  const shapesKey = JSON.stringify(shapesShown);
  // A prévia mostra as trocas (o site só muda ao publicar). `shapesKey` resume `shapesShown`.
  const pvSite = useMemo(
    () =>
      shapesShown.length
        ? setTheme(site, { adsShapes: withShapes(site.theme, shapesShown) })
        : site,
    [site, shapesKey]
  );
  /** Espaços que viram retângulo grande na prévia: a prévia marca que cada um ocupa o lugar de dois quadrados. */
  const merged = shapesShown
    .filter(([, sh]) => sh === "retangulo")
    .map(([id]) => id);
  const canPick = step === 4 && d.mode === "avulso";
  const slotStates = new Map<
    string,
    { click: boolean; kind: "mine" | "other" | "possible"; tag: string }
  >();
  for (const z of all) {
    if (z.place !== pv) continue;
    const same = slotAccepts(z, d.format);
    let mine = false;
    if (step === 4 && d.mode === "grupo" && selType)
      mine =
        selType.slots.includes(z.id) &&
        (d.pagesMode === "all" || d.pages.includes(z.place));
    if (step === 4 && d.mode === "avulso") mine = d.slotId === z.id;
    // O último quadrado da coluna não recebe o retângulo grande: fica de fora, com o motivo na etiqueta.
    const room = !noRoom(z);
    const possible =
      !mine && same && room && (step === 3 || d.mode === "avulso" || !selType);
    // Na coluna da direita, a etiqueta diz a forma do espaço (o retângulo grande separado dos quadrados).
    const cur =
      want && same ? (shownShape.get(z.id) ?? shapeNow(z)) : undefined;
    slotStates.set(z.id, {
      click: canPick && same && room,
      kind: mine ? "mine" : possible ? "possible" : "other",
      tag: mine
        ? // Ficou na outra forma (mantida ou sem lugar para o retângulo): o anúncio aparece cortado nela.
          cur && cur !== want
          ? `Seu anúncio · cortado no ${cur === "retangulo" ? "retângulo" : "quadrado"}`
          : "Seu anúncio"
        : !room && same
          ? `${z.name} · não cabe o retângulo`
          : cur
            ? `${z.name} · ${cur === "retangulo" ? "retângulo" : "quadrado"}`
            : z.name,
    });
  }
  const previewHint =
    step === 3
      ? "Os espaços tracejados aceitam este formato."
      : d.mode === "avulso"
        ? "Clique num espaço tracejado para escolher."
        : selType
          ? "Em roxo: onde seu anúncio vai aparecer."
          : "Escolha um tipo para ver onde ele aparece.";

  // ------------------------------------------------------------------ desenho
  const loading = slots === null;
  const activeN = m.ads.filter(a => a.active).length;
  const pausedN = m.ads.length - activeN;

  return (
    <Modal
      backdropClassName="sbe-axm-bg"
      className="sbe-axm"
      label={title}
      onClose={onClose}
    >
      {({ close }) => (
        <>
          <link href={FONTS} rel="stylesheet" />
          <div
            style={{
              alignItems: "flex-start",
              borderBottom: "1px solid #ebe8e2",
              display: "flex",
              gap: 14,
              padding: "22px 28px 18px",
            }}
          >
            {showBack ? (
              <button
                onClick={onHeaderBack}
                style={{
                  background: "#fff",
                  border: "1px solid #dcd8d1",
                  borderRadius: 999,
                  cursor: "pointer",
                  flexShrink: 0,
                  fontSize: 14,
                  height: 36,
                  marginTop: 2,
                  padding: "0 14px",
                }}
                type="button"
              >
                ‹ {backLabel}
              </button>
            ) : null}
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ fontSize: 22, fontWeight: 500 }}>{title}</div>
              <div
                style={{
                  color: MUT,
                  fontSize: 14,
                  marginTop: 4,
                  textWrap: "pretty",
                }}
              >
                {subtitle}
              </div>
            </div>
            <button
              aria-label="Fechar"
              className="sbe-axm-x"
              onClick={close}
              style={{
                background: "transparent",
                border: "none",
                borderRadius: "50%",
                cursor: "pointer",
                flexShrink: 0,
                fontSize: 18,
                height: 36,
                width: 36,
              }}
              type="button"
            >
              ✕
            </button>
          </div>

          {view === "wizard" ? (
            <div
              style={{
                borderBottom: "1px solid #ebe8e2",
                display: "flex",
                gap: 6,
                overflowX: "auto",
                padding: "12px 28px",
              }}
            >
              {stepLabels.map((label, i) => {
                const n = i + 1;
                const isCur = n === step;
                const reachable = n <= reached;
                const done = n !== step && valid(n, d) && n < 5;
                return (
                  <button
                    key={label}
                    onClick={() => reachable && setStep(n)}
                    style={{
                      alignItems: "center",
                      background: isCur
                        ? INK
                        : reachable
                          ? "#fff"
                          : "transparent",
                      border: `1px solid ${isCur ? INK : reachable ? "#dcd8d1" : "transparent"}`,
                      borderRadius: 999,
                      color: isCur ? "#fff" : reachable ? INK : "#b5b1aa",
                      cursor: reachable ? "pointer" : "default",
                      display: "flex",
                      flexShrink: 0,
                      fontSize: 14,
                      gap: 8,
                      height: 36,
                      padding: "0 14px 0 6px",
                      whiteSpace: "nowrap",
                    }}
                    type="button"
                  >
                    <span
                      style={{
                        alignItems: "center",
                        background: isCur ? "#fff" : done ? INK : "#f1efea",
                        borderRadius: "50%",
                        color: isCur ? INK : done ? "#fff" : "inherit",
                        display: "flex",
                        fontSize: 12,
                        height: 24,
                        justifyContent: "center",
                        width: 24,
                      }}
                    >
                      {done ? "✓" : n}
                    </span>
                    <span>{label}</span>
                  </button>
                );
              })}
            </div>
          ) : null}

          <div style={{ flex: 1, minHeight: 0, overflow: "auto" }}>
            {view === "home" ? (
              <div
                style={{
                  display: "flex",
                  flexDirection: "column",
                  gap: 12,
                  margin: "0 auto",
                  maxWidth: 820,
                  padding: "36px 28px",
                }}
              >
                <div style={{ color: MUT, fontSize: 15, marginBottom: 4 }}>
                  O que você quer fazer?
                </div>
                <button
                  onClick={() => goCreate()}
                  style={{
                    alignItems: "center",
                    background: INK,
                    border: `1px solid ${INK}`,
                    borderRadius: 14,
                    color: "#fff",
                    cursor: "pointer",
                    display: "flex",
                    gap: 18,
                    padding: "22px 22px",
                    textAlign: "left",
                  }}
                  type="button"
                >
                  <div
                    style={{
                      alignItems: "center",
                      background: "#fff",
                      borderRadius: "50%",
                      color: INK,
                      display: "flex",
                      flexShrink: 0,
                      fontSize: 24,
                      height: 44,
                      justifyContent: "center",
                      width: 44,
                    }}
                  >
                    +
                  </div>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ fontSize: 18, fontWeight: 500 }}>
                      Criar um anúncio novo
                    </div>
                    <div style={{ fontSize: 14, marginTop: 4, opacity: 0.75 }}>
                      Passo a passo: formato, imagem e link, e onde ele vai
                      aparecer.
                    </div>
                  </div>
                  <div style={{ fontSize: 22 }}>›</div>
                </button>
                <HomeCard
                  icon="▤"
                  onClick={() => setView("manage")}
                  text={`${loading ? "…" : `${activeN} no ar, ${pausedN} pausado(s).`} Editar, pausar ou remover.`}
                  title="Ver meus anúncios"
                />
                {/* "Organizar tipos de espaço" oculto por enquanto (ainda não é usado); para reativar, descomente.
                <HomeCard
                  icon="▦"
                  onClick={() => setView("types")}
                  text="Junte espaços do mesmo formato num tipo (ex.: Tipo 1 = faixas largas da home) para pôr um anúncio em todos de uma vez."
                  title="Organizar tipos de espaço"
                />
                */}
                <div
                  style={{
                    borderTop: `1px solid ${LINE}`,
                    display: "grid",
                    gap: 18,
                    gridTemplateColumns: "repeat(auto-fit,minmax(200px,1fr))",
                    marginTop: 22,
                    paddingTop: 20,
                  }}
                >
                  {[
                    [
                      "Formato",
                      "O tamanho do anúncio: faixa larga, lateral, quadrado ou no meio do texto.",
                    ],
                    [
                      "Espaço",
                      "Um lugar numa página onde o anúncio aparece. Ex.: Início › Faixa larga 2.",
                    ],
                    [
                      "Tipo",
                      "Um grupo de espaços do mesmo formato. Os anúncios do tipo se alternam em todos eles, um de cada vez.",
                    ],
                  ].map(([h, t]) => (
                    <div key={h}>
                      <div style={{ fontSize: 13, fontWeight: 500 }}>{h}</div>
                      <div
                        style={{
                          color: MUT,
                          fontSize: 13,
                          marginTop: 4,
                          textWrap: "pretty",
                        }}
                      >
                        {t}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            ) : loading && view !== "posts" ? (
              <div
                style={{
                  color: MUT,
                  fontSize: 14,
                  padding: 40,
                  textAlign: "center",
                }}
              >
                Lendo os espaços de anúncio do site…
              </div>
            ) : null}

            {view === "wizard" && !loading ? (
              <div
                className="sbe-axm-grid"
                style={{
                  alignItems: "start",
                  display: "grid",
                  gap: 28,
                  gridTemplateColumns: inPv
                    ? "minmax(0,1fr) minmax(0,1.15fr)"
                    : "minmax(0,1fr) minmax(240px,300px)",
                  padding: 28,
                }}
              >
                <div style={{ minWidth: 0 }}>
                  {step === 1 ? (
                    <>
                      <H>Qual o formato do anúncio?</H>
                      <Sub>
                        O formato define o tamanho da imagem e em quais espaços
                        ela pode entrar.
                      </Sub>
                      <div
                        style={{
                          display: "grid",
                          gap: 12,
                          gridTemplateColumns:
                            "repeat(auto-fill,minmax(200px,1fr))",
                          marginTop: 20,
                        }}
                      >
                        {FORMAT_INFO.map(x => {
                          const n = shownSlots.filter(z =>
                            slotAccepts(z, x.id)
                          ).length;
                          return (
                            <button
                              key={x.id}
                              onClick={() => {
                                if (d.format === x.id) return;
                                // Trocar o formato aqui não perde a imagem enviada; o espaço já escolhido continua
                                // quando aceita o formato novo (a coluna da direita aceita lateral e quadrado). O tipo
                                // não: cada tipo é de um formato.
                                const keep = slot(d.slotId);
                                setDraft(
                                  keep && slotAccepts(keep, x.id)
                                    ? { format: x.id, shapes: {}, typeId: null }
                                    : {
                                        avPage: null,
                                        format: x.id,
                                        pages: [],
                                        pagesMode: "all",
                                        shapes: {},
                                        slotId: null,
                                        typeId: null,
                                      }
                                );
                              }}
                              style={{
                                ...card(d.format === x.id),
                                flexDirection: "column",
                                gap: 0,
                                padding: 12,
                              }}
                              type="button"
                            >
                              <div
                                style={{
                                  aspectRatio: "16/10",
                                  background: "#f3f1ec",
                                  borderRadius: 8,
                                  overflow: "hidden",
                                  position: "relative",
                                  width: "100%",
                                }}
                              >
                                <div
                                  style={{
                                    background: "#e2ded6",
                                    height: "7%",
                                    left: 0,
                                    position: "absolute",
                                    right: 0,
                                    top: 0,
                                  }}
                                />
                                {[
                                  ["34%", "54%"],
                                  ["66%", "50%"],
                                  ["76%", "56%"],
                                ].map(([top, width]) => (
                                  <div
                                    key={top}
                                    style={{
                                      background: "#e2ded6",
                                      borderRadius: 2,
                                      height: "4%",
                                      left: "8%",
                                      position: "absolute",
                                      top,
                                      width,
                                    }}
                                  />
                                ))}
                                <div
                                  style={{
                                    background: VIOLET,
                                    borderRadius: 3,
                                    position: "absolute",
                                    ...x.icon,
                                  }}
                                />
                              </div>
                              <div
                                style={{
                                  fontSize: 16,
                                  fontWeight: 500,
                                  marginTop: 12,
                                }}
                              >
                                {x.name}
                              </div>
                              <div
                                style={{
                                  color: MUT,
                                  fontSize: 13,
                                  marginTop: 4,
                                  textWrap: "pretty",
                                }}
                              >
                                {x.desc}
                              </div>
                              <div
                                style={{
                                  color: "#8a867f",
                                  fontFamily: mono,
                                  fontSize: 12,
                                  marginTop: 8,
                                }}
                              >
                                {formatSizeText(formatSpec(site, x.id))} ·{" "}
                                {plural(n, "espaço")}
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    </>
                  ) : null}

                  {step === 2 ? (
                    <>
                      <H>Imagem e link</H>
                      <Sub>
                        {f?.name}: {spec ? formatSizeText(spec) : ""}
                      </Sub>
                      <input
                        accept="image/*,video/mp4,video/webm"
                        disabled={Boolean(uploading)}
                        multiple
                        onChange={e => {
                          void upload([...(e.target.files ?? [])]);
                          e.target.value = "";
                        }}
                        ref={fileRef}
                        style={{ display: "none" }}
                        type="file"
                      />
                      {d.slides.length === 0 ? (
                        <button
                          {...dragProps}
                          disabled={Boolean(uploading)}
                          onClick={() => fileRef.current?.click()}
                          style={{
                            ...uploadEmptyStyle,
                            cursor: "pointer",
                            font: "inherit",
                            marginTop: 20,
                          }}
                          type="button"
                        >
                          <div style={uploadIconStyle}>↑</div>
                          <div
                            style={{
                              fontSize: 15,
                              fontWeight: 500,
                              pointerEvents: "none",
                            }}
                          >
                            {uploading ||
                              (dragging
                                ? "Solte as imagens aqui"
                                : "Arraste as imagens para cá ou clique para escolher")}
                          </div>
                          <div
                            style={{
                              color: MUT,
                              fontSize: 13,
                              pointerEvents: "none",
                            }}
                          >
                            JPG, PNG, GIF ou MP4 ·{" "}
                            {spec ? formatSizeText(spec) : ""}
                          </div>
                        </button>
                      ) : (
                        <>
                          <AdFramer
                            box={spec ?? { h: 1, w: 6 }}
                            boxStyle={{
                              ...uploadBoxStyle,
                              marginTop: 20,
                            }}
                            dropProps={dragProps}
                            frame={d.slides[curSlide]?.frame}
                            key={d.slides[curSlide]?.src}
                            onFrame={frame =>
                              setDraftState(x => ({
                                ...x,
                                slides: x.slides.map((sl, k) =>
                                  k === curSlide
                                    ? {
                                        ...(frame ? { frame } : {}),
                                        src: sl.src,
                                      }
                                    : sl
                                ),
                              }))
                            }
                            overlay={
                              <>
                                {d.slides.length > 1 ? (
                                  <SlideBar
                                    active={curSlide}
                                    n={d.slides.length}
                                  />
                                ) : null}
                                {dragging || uploading ? (
                                  <div
                                    style={{
                                      alignItems: "center",
                                      background: "rgba(91,71,207,.85)",
                                      color: "#fff",
                                      display: "flex",
                                      fontSize: 15,
                                      fontWeight: 500,
                                      inset: 0,
                                      justifyContent: "center",
                                      pointerEvents: "none",
                                      position: "absolute",
                                    }}
                                  >
                                    {uploading ||
                                      "Solte para adicionar ao slide"}
                                  </div>
                                ) : null}
                              </>
                            }
                            src={d.slides[curSlide]?.src ?? ""}
                          />
                          <div
                            style={{
                              display: "flex",
                              flexWrap: "wrap",
                              gap: 8,
                              marginTop: 10,
                            }}
                          >
                            {d.slides.map((x, k) => {
                              const on = k === curSlide;
                              return (
                                <button
                                  aria-label={`Imagem ${k + 1}`}
                                  aria-pressed={on}
                                  key={x.src}
                                  onClick={() => setSel(k)}
                                  style={{
                                    aspectRatio: ratio,
                                    background: "#f1efea",
                                    border: on
                                      ? `2px solid ${VIOLET}`
                                      : `1px solid ${LINE}`,
                                    borderRadius: 6,
                                    cursor: "pointer",
                                    overflow: "hidden",
                                    padding: 0,
                                    position: "relative",
                                    width: tall ? 40 : 96,
                                  }}
                                  title={x.name?.trim() || undefined}
                                  type="button"
                                >
                                  <Media
                                    frame={x.frame}
                                    src={x.src}
                                    style={{ pointerEvents: "none" }}
                                  />
                                  <span
                                    style={{
                                      background: on
                                        ? VIOLET
                                        : "rgba(28,27,25,.7)",
                                      borderRadius: 4,
                                      color: "#fff",
                                      fontSize: 10,
                                      fontWeight: 600,
                                      left: 3,
                                      lineHeight: "14px",
                                      padding: "0 4px",
                                      position: "absolute",
                                      top: 3,
                                    }}
                                  >
                                    {k + 1}
                                  </span>
                                </button>
                              );
                            })}
                            {d.slides.length < MAX_AD_SLIDES ? (
                              <button
                                aria-label="Adicionar imagens ao slide"
                                disabled={Boolean(uploading)}
                                onClick={() => fileRef.current?.click()}
                                style={{
                                  alignItems: "center",
                                  aspectRatio: ratio,
                                  background: "#fff",
                                  border: "1.5px dashed #c9c5be",
                                  borderRadius: 6,
                                  color: VIOLET,
                                  cursor: "pointer",
                                  display: "flex",
                                  fontSize: 20,
                                  justifyContent: "center",
                                  padding: 0,
                                  width: tall ? 40 : 96,
                                }}
                                title="Adicionar imagens"
                                type="button"
                              >
                                +
                              </button>
                            ) : null}
                          </div>
                          <div
                            style={{
                              alignItems: "center",
                              display: "flex",
                              flexWrap: "wrap",
                              gap: 6,
                              marginTop: 10,
                            }}
                          >
                            {d.slides.length > 1 ? (
                              <>
                                <button
                                  disabled={sel <= 0}
                                  onClick={() => moveSlide(sel, sel - 1)}
                                  style={{
                                    ...slideBtn,
                                    opacity: sel <= 0 ? 0.4 : 1,
                                  }}
                                  type="button"
                                >
                                  ‹ Mover para antes
                                </button>
                                <button
                                  disabled={sel >= d.slides.length - 1}
                                  onClick={() => moveSlide(sel, sel + 1)}
                                  style={{
                                    ...slideBtn,
                                    opacity:
                                      sel >= d.slides.length - 1 ? 0.4 : 1,
                                  }}
                                  type="button"
                                >
                                  Mover para depois ›
                                </button>
                              </>
                            ) : null}
                            <button
                              onClick={() => removeSlide(curSlide)}
                              style={{ ...slideBtn, color: "#a3292f" }}
                              type="button"
                            >
                              Remover{" "}
                              {d.slides.length > 1
                                ? `a imagem ${curSlide + 1}`
                                : "a imagem"}
                            </button>
                          </div>
                          <div style={{ marginTop: 8 }}>
                            <Tip
                              items={[
                                `Slide: clique em + ou arraste mais imagens (até ${MAX_AD_SLIDES}); elas passam uma de cada vez, nesta ordem.`,
                                "Uma barrinha no anúncio mostra que vem outra imagem.",
                              ]}
                              label={
                                d.slides.length > 1
                                  ? `Slide · ${d.slides.length} imagens`
                                  : "Slide"
                              }
                            />
                          </div>
                          {d.slides.length > 1 ? (
                            <div
                              style={{
                                alignItems: "center",
                                display: "flex",
                                flexWrap: "wrap",
                                gap: 10,
                                marginTop: 16,
                              }}
                            >
                              <div style={{ fontSize: 14, fontWeight: 500 }}>
                                Segundos de cada imagem
                              </div>
                              <div
                                style={{
                                  alignItems: "center",
                                  border: `1px solid ${LINE}`,
                                  borderRadius: 8,
                                  display: "flex",
                                  overflow: "hidden",
                                }}
                              >
                                <button
                                  aria-label="Menos segundos"
                                  disabled={d.seconds <= 2}
                                  onClick={() =>
                                    setDraftState(x => ({
                                      ...x,
                                      seconds: clampSeconds(x.seconds - 1),
                                    }))
                                  }
                                  style={stepBtn}
                                  type="button"
                                >
                                  −
                                </button>
                                <input
                                  aria-label="Segundos de cada imagem"
                                  inputMode="numeric"
                                  max={60}
                                  min={2}
                                  onBlur={e =>
                                    setDraft({
                                      seconds: clampSeconds(
                                        Number(e.target.value)
                                      ),
                                    })
                                  }
                                  onChange={e =>
                                    setDraft({
                                      seconds:
                                        Number(
                                          e.target.value.replace(/\D/g, "")
                                        ) || 0,
                                    })
                                  }
                                  style={{
                                    border: 0,
                                    fontSize: 14,
                                    outline: "none",
                                    textAlign: "center",
                                    width: 44,
                                  }}
                                  value={d.seconds || ""}
                                />
                                <button
                                  aria-label="Mais segundos"
                                  disabled={d.seconds >= 60}
                                  onClick={() =>
                                    setDraftState(x => ({
                                      ...x,
                                      seconds: clampSeconds(x.seconds + 1),
                                    }))
                                  }
                                  style={stepBtn}
                                  type="button"
                                >
                                  +
                                </button>
                              </div>
                              <span style={{ color: MUT, fontSize: 13 }}>
                                de 2 a 60 (vídeo passa até o fim)
                              </span>
                            </div>
                          ) : null}
                        </>
                      )}
                      {uploadError ? (
                        <div
                          style={{
                            color: "#a3292f",
                            fontSize: 13,
                            marginTop: 8,
                          }}
                        >
                          {uploadError}
                        </div>
                      ) : null}
                      <div
                        style={{
                          display: "flex",
                          flexDirection: "column",
                          gap: 6,
                          marginTop: 24,
                        }}
                      >
                        <div style={{ fontSize: 14, fontWeight: 500 }}>
                          Nome do anúncio{" "}
                          <span style={{ color: "#8a867f", fontWeight: 400 }}>
                            (só você vê)
                          </span>
                        </div>
                        <input
                          onChange={e => setDraft({ name: e.target.value })}
                          placeholder={`Anúncio ${nextAdN}`}
                          style={inputStyle}
                          value={d.name}
                        />
                      </div>
                      {d.slides.length > 1 ? (
                        // Slide: cada imagem tem o seu link e o seu nome (podem ser anunciantes diferentes).
                        <div
                          data-slide-info={curSlide + 1}
                          style={{
                            border: `1px solid ${LINE}`,
                            borderRadius: 10,
                            display: "flex",
                            flexDirection: "column",
                            gap: 12,
                            marginTop: 16,
                            padding: 14,
                          }}
                        >
                          <div
                            style={{
                              alignItems: "center",
                              display: "flex",
                              gap: 10,
                            }}
                          >
                            <div
                              style={{
                                aspectRatio: ratio,
                                background: "#f1efea",
                                borderRadius: 6,
                                flexShrink: 0,
                                overflow: "hidden",
                                position: "relative",
                                width: tall ? 32 : 72,
                              }}
                            >
                              <Media
                                frame={d.slides[curSlide]?.frame}
                                src={d.slides[curSlide]?.src ?? ""}
                              />
                            </div>
                            <div>
                              <div style={{ fontSize: 14, fontWeight: 600 }}>
                                Imagem {curSlide + 1} de {d.slides.length}
                              </div>
                              <div style={{ color: MUT, fontSize: 13 }}>
                                Cada imagem tem o seu link e o seu nome. Clique
                                em outra imagem acima para preencher a dela.
                              </div>
                            </div>
                          </div>
                          <label
                            style={{
                              display: "flex",
                              flexDirection: "column",
                              gap: 6,
                            }}
                          >
                            <span style={{ fontSize: 14, fontWeight: 500 }}>
                              Nome desta imagem{" "}
                              <span
                                style={{ color: "#8a867f", fontWeight: 400 }}
                              >
                                (só você vê)
                              </span>
                            </span>
                            <input
                              onChange={e =>
                                setSlide(curSlide, { name: e.target.value })
                              }
                              placeholder="Ex.: o nome do anunciante"
                              style={inputStyle}
                              value={d.slides[curSlide]?.name ?? ""}
                            />
                          </label>
                          <label
                            style={{
                              display: "flex",
                              flexDirection: "column",
                              gap: 6,
                            }}
                          >
                            <span style={{ fontSize: 14, fontWeight: 500 }}>
                              Link ao clicar nesta imagem{" "}
                              <span
                                style={{ color: "#8a867f", fontWeight: 400 }}
                              >
                                (opcional)
                              </span>
                            </span>
                            <input
                              onChange={e =>
                                setSlide(curSlide, { link: e.target.value })
                              }
                              placeholder="https://site-do-anunciante.com.br"
                              style={inputStyle}
                              value={d.slides[curSlide]?.link ?? ""}
                            />
                          </label>
                        </div>
                      ) : (
                        <div
                          style={{
                            display: "flex",
                            flexDirection: "column",
                            gap: 6,
                            marginTop: 16,
                          }}
                        >
                          <div style={{ fontSize: 14, fontWeight: 500 }}>
                            Link ao clicar{" "}
                            <span style={{ color: "#8a867f", fontWeight: 400 }}>
                              (opcional)
                            </span>
                          </div>
                          <input
                            onChange={e => setSingleLink(e.target.value)}
                            placeholder="https://site-do-anunciante.com.br"
                            style={inputStyle}
                            value={singleLink}
                          />
                        </div>
                      )}
                    </>
                  ) : null}

                  {step === 3 ? (
                    <>
                      <H>Como este anúncio vai aparecer?</H>
                      <Sub>
                        Escolha uma opção. Ao lado, a prévia mostra no seu site
                        onde ele pode entrar.
                      </Sub>
                      <div
                        style={{
                          display: "flex",
                          flexDirection: "column",
                          gap: 12,
                          marginTop: 20,
                        }}
                      >
                        <button
                          onClick={() => {
                            // O espaço escolhido fica guardado (voltando para "um espaço só", continua lá) e a prévia
                            // fica na página aberta: trocar o jeito de aparecer não muda sozinho o que se está vendo.
                            // Espaço que já está num tipo deste formato: o tipo dele vem marcado no passo 4.
                            const own = d.typeId
                              ? undefined
                              : formatTypeOf(d.slotId);
                            setDraft({
                              mode: "grupo",
                              ...(own
                                ? {
                                    pages: [],
                                    pagesMode: "all" as const,
                                    shapes: autoShapes(own.slots, d.format),
                                    typeId: own.id,
                                  }
                                : {}),
                            });
                            setPvPage(pv);
                          }}
                          style={card(d.mode === "grupo")}
                          type="button"
                        >
                          <span style={radio(d.mode === "grupo")} />
                          <div style={{ flex: 1, minWidth: 0 }}>
                            <div style={{ fontSize: 16, fontWeight: 500 }}>
                              Em todos os espaços de um tipo
                            </div>
                            <Desc>
                              Aparece em todos os espaços do tipo. Se o tipo
                              tiver outros anúncios, eles se alternam no mesmo
                              lugar, um de cada vez. Ex.: todas as faixas largas
                              do Tipo 1.
                            </Desc>
                          </div>
                        </button>
                        <button
                          onClick={() => {
                            setDraft({
                              mode: "avulso",
                              pages: [],
                              pagesMode: "all",
                              typeId: null,
                            });
                            setPvPage(pv);
                          }}
                          style={card(d.mode === "avulso")}
                          type="button"
                        >
                          <span style={radio(d.mode === "avulso")} />
                          <div style={{ flex: 1, minWidth: 0 }}>
                            <div style={{ fontSize: 16, fontWeight: 500 }}>
                              Em um espaço só (avulso)
                            </div>
                            <Desc>
                              Você escolhe uma página e um espaço, e este
                              anúncio substitui o que está lá.
                            </Desc>
                          </div>
                        </button>
                      </div>
                    </>
                  ) : null}

                  {step === 4 && d.mode === "grupo" ? (
                    <>
                      <H>Em qual tipo de {f?.name.toLowerCase()}?</H>
                      <Tip
                        items={[
                          "Tipo é um conjunto de espaços do site, todos do mesmo formato.",
                          "O anúncio aparece em todos os espaços do tipo. Se o tipo tiver outros anúncios, eles se revezam.",
                          "Clique num espaço (ex.: Esporte · Lateral 1º) para vê-lo na prévia ao lado.",
                        ]}
                        label="O que é um tipo?"
                      />
                      <div
                        style={{
                          display: "flex",
                          flexDirection: "column",
                          gap: 10,
                          marginTop: 18,
                        }}
                      >
                        {loose ? (
                          <div
                            style={{
                              ...card(false),
                              alignItems: "center",
                              border: `1px dashed ${VIOLET}`,
                              cursor: "default",
                              flexWrap: "wrap",
                            }}
                          >
                            <div style={{ flex: 1, minWidth: 200 }}>
                              <div
                                style={{
                                  alignItems: "baseline",
                                  display: "flex",
                                  flexWrap: "wrap",
                                  gap: 8,
                                }}
                              >
                                <span style={{ fontSize: 16, fontWeight: 500 }}>
                                  Espaço escolhido
                                </span>
                                <span style={{ color: MUT, fontSize: 13 }}>
                                  sem tipo
                                </span>
                              </div>
                              <button
                                aria-pressed={pvFocus === loose.id}
                                onClick={() => {
                                  setPvPage(loose.place);
                                  setPvFocus(loose.id);
                                }}
                                style={{
                                  ...chip,
                                  alignItems: "center",
                                  background:
                                    pvFocus === loose.id
                                      ? VIOLET
                                      : chip.background,
                                  border: `1px solid ${pvFocus === loose.id ? VIOLET : "#e2ded6"}`,
                                  color:
                                    pvFocus === loose.id ? "#fff" : chip.color,
                                  cursor: "pointer",
                                  display: "inline-flex",
                                  gap: 4,
                                  marginTop: 8,
                                }}
                                title="Ver este espaço na prévia"
                                type="button"
                              >
                                <span aria-hidden>⌖</span>
                                {`${placeLabel(loose.place)} · ${loose.name}`}
                              </button>
                              <Tip
                                items={[
                                  `Este espaço ainda não faz parte de nenhum tipo de ${f?.name.toLowerCase()}.`,
                                  "Os tipos abaixo têm outros espaços: escolhendo um deles, o anúncio aparece lá, não neste.",
                                  "Criar tipo com ele: cria um tipo novo com este espaço e já escolhe ele; para juntar outros espaços, “+ Criar novo tipo”.",
                                  "Só neste espaço: volte ao passo 3 e escolha “Em um espaço só”.",
                                ]}
                                label="Por que ele não está na lista?"
                              />
                            </div>
                            <button
                              onClick={() => {
                                // Cria na hora e já escolhe: o espaço clicado aparece como o tipo do anúncio.
                                setPvPage(loose.place);
                                setPvFocus(null);
                                commitType(
                                  {
                                    format: d.format,
                                    id: null,
                                    name: `Tipo ${nextTypeNumber(m)}`,
                                    slotIds: [loose.id],
                                  },
                                  "wizard"
                                );
                              }}
                              style={{ ...darkBtn, height: 38 }}
                              type="button"
                            >
                              Criar tipo com ele
                            </button>
                          </div>
                        ) : null}
                        {m.types
                          .filter(t => t.format === d.format)
                          .map(t => {
                            const ids = typeSlots(t.id);
                            // Tipo sem anúncio pode sair (com anúncio, o anúncio muda de tipo antes).
                            const free = adsOfType(m, t.id) === 0;
                            return (
                              <div key={t.id} style={{ position: "relative" }}>
                                <div
                                  style={{
                                    ...card(d.typeId === t.id),
                                    cursor: "default",
                                    flexDirection: "column",
                                    gap: 0,
                                    padding: 0,
                                  }}
                                >
                                  <button
                                    onClick={() => pickType(t.id)}
                                    style={{
                                      alignItems: "flex-start",
                                      background: "transparent",
                                      border: 0,
                                      color: "inherit",
                                      cursor: "pointer",
                                      display: "flex",
                                      font: "inherit",
                                      gap: 14,
                                      padding: free
                                        ? "16px 52px 0 18px"
                                        : "16px 18px 0",
                                      textAlign: "left",
                                      width: "100%",
                                    }}
                                    type="button"
                                  >
                                    <span style={radio(d.typeId === t.id)} />
                                    <div style={{ flex: 1, minWidth: 0 }}>
                                      <div
                                        style={{
                                          alignItems: "baseline",
                                          display: "flex",
                                          flexWrap: "wrap",
                                          gap: 8,
                                        }}
                                      >
                                        <span
                                          style={{
                                            fontSize: 16,
                                            fontWeight: 500,
                                          }}
                                        >
                                          {t.name}
                                        </span>
                                        <span
                                          style={{ color: MUT, fontSize: 13 }}
                                        >
                                          {plural(ids.length, "espaço")}
                                        </span>
                                      </div>
                                    </div>
                                  </button>
                                  {/* Cada espaço do tipo: clicar mostra ele na prévia (a página dele, rolada até lá). */}
                                  <div
                                    style={{
                                      display: "flex",
                                      flexWrap: "wrap",
                                      gap: 6,
                                      padding: "8px 18px 16px 52px",
                                    }}
                                  >
                                    {ids.map(id => {
                                      const z = slot(id);
                                      const on =
                                        d.typeId === t.id && pvFocus === id;
                                      return (
                                        <button
                                          aria-pressed={on}
                                          key={id}
                                          onClick={() => {
                                            pickType(t.id);
                                            if (z) setPvPage(z.place);
                                            setPvFocus(id);
                                          }}
                                          style={{
                                            ...chip,
                                            alignItems: "center",
                                            background: on
                                              ? VIOLET
                                              : chip.background,
                                            border: `1px solid ${on ? VIOLET : "#e2ded6"}`,
                                            color: on ? "#fff" : chip.color,
                                            cursor: "pointer",
                                            display: "inline-flex",
                                            gap: 4,
                                          }}
                                          title="Ver este espaço na prévia"
                                          type="button"
                                        >
                                          <span aria-hidden>⌖</span>
                                          {z
                                            ? `${placeLabel(z.place)} · ${z.name}`
                                            : id}
                                        </button>
                                      );
                                    })}
                                  </div>
                                </div>
                                {free ? (
                                  <button
                                    aria-label={`Excluir ${t.name}`}
                                    onClick={() => setDelType(t.id)}
                                    style={{
                                      ...smallBtn,
                                      height: 30,
                                      padding: 0,
                                      position: "absolute",
                                      right: 12,
                                      top: 12,
                                      width: 30,
                                    }}
                                    title={`Excluir o ${t.name} (nenhum anúncio usa)`}
                                    type="button"
                                  >
                                    ×
                                  </button>
                                ) : null}
                                {delType === t.id ? (
                                  <div
                                    style={{
                                      alignItems: "center",
                                      background: "#fff4f2",
                                      border: "1px solid #f3c9c1",
                                      borderRadius: 10,
                                      display: "flex",
                                      flexWrap: "wrap",
                                      fontSize: 13,
                                      gap: 8,
                                      marginTop: 6,
                                      padding: "8px 12px",
                                    }}
                                  >
                                    <span style={{ flex: 1, minWidth: 180 }}>
                                      Excluir o <b>{t.name}</b>? Nenhum anúncio
                                      usa este tipo; os espaços dele ficam sem
                                      tipo.
                                    </span>
                                    <button
                                      onClick={() => setDelType(null)}
                                      style={{ ...smallBtn, height: 30 }}
                                      type="button"
                                    >
                                      Cancelar
                                    </button>
                                    <button
                                      onClick={() => deleteType(t.id)}
                                      style={{
                                        ...smallBtn,
                                        background: "#c0392b",
                                        borderColor: "#c0392b",
                                        color: "#fff",
                                        height: 30,
                                      }}
                                      type="button"
                                    >
                                      Excluir tipo
                                    </button>
                                  </div>
                                ) : null}
                              </div>
                            );
                          })}
                        <button
                          onClick={() =>
                            openTypeEdit(
                              null,
                              d.format,
                              "wizard",
                              loose ? [loose.id] : []
                            )
                          }
                          style={{
                            background: "transparent",
                            border: "1px dashed #c9c5be",
                            borderRadius: 12,
                            cursor: "pointer",
                            fontSize: 14,
                            height: 44,
                          }}
                          type="button"
                        >
                          + Criar novo tipo de {f?.name.toLowerCase()}
                        </button>
                      </div>
                      {selType ? (
                        <>
                          <div
                            style={{
                              fontSize: 16,
                              fontWeight: 500,
                              marginTop: 28,
                            }}
                          >
                            Em quais páginas?
                          </div>
                          <div
                            style={{
                              display: "flex",
                              flexWrap: "wrap",
                              gap: 8,
                              marginTop: 10,
                            }}
                          >
                            <button
                              onClick={() =>
                                setDraft({ pages: [], pagesMode: "all" })
                              }
                              style={pill(d.pagesMode === "all")}
                              type="button"
                            >
                              Todas as páginas do tipo
                            </button>
                            <button
                              onClick={() => setDraft({ pagesMode: "some" })}
                              style={pill(d.pagesMode === "some")}
                              type="button"
                            >
                              Só algumas
                            </button>
                          </div>
                          {d.pagesMode === "some" ? (
                            <div
                              style={{
                                display: "flex",
                                flexDirection: "column",
                                gap: 6,
                                marginTop: 12,
                              }}
                            >
                              {uniqPages(selType.slots).map(p => {
                                const on = d.pages.includes(p);
                                const n = typeSlots(selType.id).filter(
                                  id => slot(id)?.place === p
                                ).length;
                                return (
                                  <button
                                    key={p}
                                    onClick={() =>
                                      setDraft({
                                        pages: on
                                          ? d.pages.filter(x => x !== p)
                                          : [...d.pages, p],
                                      })
                                    }
                                    style={rowBtn}
                                    type="button"
                                  >
                                    <span style={box(on)}>{on ? "✓" : ""}</span>
                                    <span style={{ flex: 1, fontSize: 14 }}>
                                      {placeLabel(p)}
                                    </span>
                                    <span
                                      style={{ color: "#8a867f", fontSize: 13 }}
                                    >
                                      {plural(n, "espaço")}
                                    </span>
                                  </button>
                                );
                              })}
                            </div>
                          ) : null}
                          {(() => {
                            // Espaços do tipo na coluna da direita com a outra forma. Ao escolher o tipo, eles já
                            // viram a forma do anúncio (`autoShapes`); "Manter" volta à de hoje, com o anúncio cortado.
                            const ids = want
                              ? grupoSlots(d).filter(id => {
                                  const z = slot(id);
                                  return Boolean(z && otherShape(z));
                                })
                              : [];
                            if (!(want && ids.length)) return null;
                            const from = slot(ids[0])?.shape ?? "quadrado";
                            const fit = ids.filter(id => {
                              const z = slot(id);
                              return Boolean(z && canTurn(z, want));
                            });
                            const stuck = ids.filter(id => !fit.includes(id));
                            const done =
                              fit.length > 0 &&
                              fit.every(id => d.shapes[id] === want);
                            const fromName = (n: number) =>
                              from === "quadrado"
                                ? n === 1
                                  ? "quadrado"
                                  : "quadrados"
                                : n === 1
                                  ? "retângulo grande"
                                  : "retângulos grandes";
                            const tip = [
                              want === "retangulo"
                                ? "O retângulo grande ocupa o lugar de 2 quadrados: os espaços de baixo descem."
                                : "O quadrado ocupa metade do retângulo grande: os espaços de baixo sobem.",
                              "Os outros anúncios do tipo também passam a aparecer nessa forma.",
                              ...(stuck.length
                                ? [
                                    `${stuck.map(id => `${placeLabel(slot(id)?.place ?? "")} · ${slot(id)?.name ?? ""}`).join(", ")}: o retângulo não cabe (último quadrado da coluna), o anúncio aparece cortado.`,
                                  ]
                                : []),
                              "A troca é feita quando você publicar o anúncio.",
                            ];
                            return (
                              <div
                                style={{
                                  alignItems: "center",
                                  background: done ? "#efecfb" : "#fbf6ea",
                                  borderRadius: 10,
                                  display: "flex",
                                  flexWrap: "wrap",
                                  gap: "6px 12px",
                                  marginTop: 16,
                                  padding: "10px 14px",
                                }}
                              >
                                <span
                                  style={{
                                    color: done ? "#3f2fa3" : INK,
                                    flex: "1 1 220px",
                                    fontSize: 14,
                                  }}
                                >
                                  {done
                                    ? `${plural(fit.length, "espaço vira", "espaços viram")} ${wantName} ao publicar`
                                    : `${plural(ids.length, "espaço")} deste tipo ${ids.length === 1 ? "é" : "são"} ${fromName(ids.length)}: o anúncio aparece cortado`}{" "}
                                  <Tip items={tip} label="Como fica?" />
                                </span>
                                {fit.length ? (
                                  <button
                                    onClick={() =>
                                      setDraft({
                                        shapes: done
                                          ? {}
                                          : autoShapes(selType.slots, d.format),
                                      })
                                    }
                                    style={{ ...pill(false), flexShrink: 0 }}
                                    type="button"
                                  >
                                    {done
                                      ? `Manter ${fromName(fit.length)}`
                                      : `Trocar para ${want === "retangulo" ? "retângulo" : "quadrado"}`}
                                  </button>
                                ) : null}
                              </div>
                            );
                          })()}
                        </>
                      ) : null}
                    </>
                  ) : null}

                  {step === 4 && d.mode === "avulso" ? (
                    <>
                      <H>Em qual página?</H>
                      <div
                        style={{
                          display: "flex",
                          flexWrap: "wrap",
                          gap: 8,
                          marginTop: 12,
                        }}
                      >
                        {places
                          .filter(p => fSlots.some(z => z.place === p.place))
                          .map(p => (
                            <button
                              key={p.place}
                              onClick={() => {
                                setDraft({ avPage: p.place, slotId: null });
                                setPvPage(p.place);
                              }}
                              style={pill(d.avPage === p.place)}
                              type="button"
                            >
                              {p.label}
                            </button>
                          ))}
                      </div>
                      {d.avPage ? (
                        <>
                          <div
                            style={{
                              fontSize: 20,
                              fontWeight: 500,
                              marginTop: 28,
                            }}
                          >
                            Qual espaço este anúncio vai substituir?
                          </div>
                          <Sub>
                            O espaço escolhido passa a mostrar só este anúncio.
                            Você também pode clicar direto no espaço, na prévia
                            ao lado.
                          </Sub>
                          <div
                            style={{
                              display: "flex",
                              flexDirection: "column",
                              gap: 10,
                              marginTop: 16,
                            }}
                          >
                            {(() => {
                              // Na coluna da direita, os espaços da forma do anúncio primeiro e, separados, os da
                              // outra forma (escolher um deles pergunta antes se troca).
                              const list = fSlots.filter(
                                z => z.place === d.avPage
                              );
                              const other = list.filter(otherShape);
                              const fit = list.filter(z => !otherShape(z));
                              const row = (z: AdSlot) => {
                                const c = current(z.id, editingId);
                                const sel = d.slotId === z.id;
                                const turns =
                                  sel && pending.some(([id]) => id === z.id);
                                const full = noRoom(z);
                                return (
                                  <button
                                    disabled={full}
                                    key={z.id}
                                    onClick={() => chooseSlot(z.id)}
                                    style={{
                                      ...card(sel),
                                      alignItems: "center",
                                      ...(full
                                        ? { cursor: "default", opacity: 0.55 }
                                        : {}),
                                    }}
                                    type="button"
                                  >
                                    <span
                                      style={{ ...radio(sel), marginTop: 0 }}
                                    />
                                    <div style={{ flex: 1, minWidth: 0 }}>
                                      <div
                                        style={{
                                          fontSize: 15,
                                          fontWeight: 500,
                                        }}
                                      >
                                        {z.name}
                                      </div>
                                      <div
                                        style={{
                                          color: MUT,
                                          fontSize: 13,
                                          marginTop: 2,
                                        }}
                                      >
                                        {z.where}
                                      </div>
                                      {turns ? (
                                        <div
                                          style={{
                                            color: VIOLET,
                                            fontSize: 13,
                                            fontWeight: 500,
                                            marginTop: 4,
                                          }}
                                        >
                                          Vira {wantName} ao publicar
                                          {want === "retangulo"
                                            ? " · no lugar de 2 quadrados"
                                            : ""}
                                        </div>
                                      ) : full ? (
                                        <div
                                          style={{
                                            color: MUT,
                                            fontSize: 13,
                                            fontWeight: 500,
                                            marginTop: 4,
                                          }}
                                        >
                                          O retângulo não cabe: é o último
                                          quadrado da coluna
                                        </div>
                                      ) : null}
                                    </div>
                                    <div
                                      style={{
                                        flexShrink: 0,
                                        fontSize: 13,
                                        maxWidth: "45%",
                                        textAlign: "right",
                                      }}
                                    >
                                      <div style={{ color: "#8a867f" }}>
                                        Hoje mostra
                                      </div>
                                      <div
                                        style={{
                                          color: c.on ? INK : "#8a867f",
                                          marginTop: 2,
                                        }}
                                      >
                                        {c.txt}
                                      </div>
                                    </div>
                                  </button>
                                );
                              };
                              if (!other.length) return fit.map(row);
                              const label = (text: string, tip?: string[]) => (
                                <div
                                  style={{
                                    alignItems: "baseline",
                                    color: "#8a867f",
                                    display: "flex",
                                    flexWrap: "wrap",
                                    fontSize: 12,
                                    gap: "4px 10px",
                                    letterSpacing: ".06em",
                                    marginTop: 6,
                                  }}
                                >
                                  {text.toUpperCase()}
                                  {tip ? (
                                    <span style={{ letterSpacing: 0 }}>
                                      <Tip
                                        items={tip}
                                        label="Por que trocar?"
                                      />
                                    </span>
                                  ) : null}
                                </div>
                              );
                              return (
                                <>
                                  {fit.length
                                    ? label(
                                        want === "retangulo"
                                          ? "Retângulo grande"
                                          : "Quadrado"
                                      )
                                    : null}
                                  {fit.map(row)}
                                  {label(
                                    want === "retangulo"
                                      ? "Quadrados · viram retângulo"
                                      : "Retângulos · viram quadrado",
                                    want === "retangulo"
                                      ? [
                                          "Seu anúncio é um retângulo grande (300 × 600), que ocupa o espaço de dois quadrados.",
                                          "Ao escolher um quadrado, você confirma a troca: ele e o de baixo viram um retângulo só, e os espaços de baixo descem.",
                                          "A troca é feita quando você publicar o anúncio.",
                                        ]
                                      : [
                                          "Seu anúncio é um quadrado, que ocupa metade do retângulo grande.",
                                          "Ao escolher um retângulo, você confirma a troca: ele vira quadrado, e os espaços de baixo sobem.",
                                          "A troca é feita quando você publicar o anúncio.",
                                        ]
                                  )}
                                  {other.map(row)}
                                </>
                              );
                            })()}
                          </div>
                        </>
                      ) : null}
                    </>
                  ) : null}

                  {step === 5 ? (
                    <>
                      <H>Confira antes de publicar</H>
                      <div
                        style={{
                          background: "#fff",
                          border: `1px solid ${LINE}`,
                          borderRadius: 14,
                          marginTop: 18,
                        }}
                      >
                        {reviewRows.map(r => (
                          <div
                            key={r.label}
                            style={{
                              alignItems: "flex-start",
                              borderBottom: "1px solid #f0ede7",
                              display: "flex",
                              gap: 16,
                              padding: "16px 18px",
                            }}
                          >
                            <div
                              style={{
                                color: MUT,
                                flexShrink: 0,
                                fontSize: 13,
                                paddingTop: 1,
                                width: 130,
                              }}
                            >
                              {r.label}
                            </div>
                            <div
                              style={{
                                flex: 1,
                                fontSize: 14,
                                minWidth: 0,
                                overflowWrap: "anywhere",
                              }}
                            >
                              {r.value}
                            </div>
                            <button
                              onClick={r.onEdit}
                              style={{
                                background: "none",
                                border: "none",
                                color: VIOLET,
                                cursor: "pointer",
                                fontSize: 13,
                                padding: 0,
                              }}
                              type="button"
                            >
                              Alterar
                            </button>
                          </div>
                        ))}
                      </div>
                      {reviewNote ? (
                        <div
                          style={{
                            background: "#efecfb",
                            borderRadius: 10,
                            color: "#3f2fa3",
                            fontSize: 14,
                            marginTop: 14,
                            padding: "12px 14px",
                          }}
                        >
                          {reviewNote}
                        </div>
                      ) : null}
                    </>
                  ) : null}
                </div>

                {inPv ? (
                  <LivePreview
                    canPick={canPick}
                    draft={d}
                    focus={pvFocus}
                    focusName={
                      pvFocus ? (slot(pvFocus)?.name ?? "Este espaço") : ""
                    }
                    hint={previewHint}
                    merged={merged}
                    onPage={pg => {
                      setPvPage(pg);
                      setPvFocus(null);
                    }}
                    onPick={chooseSlot}
                    onShape={(id, shape, pick) => {
                      // Escolhendo o espaço do avulso: o da forma do anúncio é escolhido; o outro pergunta antes.
                      if (pick) {
                        chooseSlot(id);
                        return;
                      }
                      const z = slot(id);
                      if (z?.space && z.tight && shape === "quadrado") return;
                      setShapeAsk({
                        hasAd: (() => {
                          const c = slotAds(m, id, null, acceptsOf(id));
                          return Boolean(c.fixed || c.rotation.length);
                        })(),
                        shape,
                        slotId: id,
                        space: z?.space,
                      });
                    }}
                    place={pvPlace}
                    places={places}
                    shapes={all.some(z => z.place === pv && z.shape)}
                    site={pvSite}
                    states={slotStates}
                  />
                ) : (
                  <div
                    style={{
                      background: "#fff",
                      border: `1px solid ${LINE}`,
                      borderRadius: 14,
                      padding: 16,
                      position: "sticky",
                      top: 0,
                    }}
                  >
                    <div
                      style={{
                        color: "#8a867f",
                        fontSize: 12,
                        letterSpacing: ".06em",
                      }}
                    >
                      RESUMO
                    </div>
                    <div style={{ marginTop: 12 }}>
                      {d.slides.length ? (
                        <div style={sumPreviewStyle}>
                          <SlideShow seconds={d.seconds} slides={d.slides} />
                        </div>
                      ) : (
                        <div
                          style={{
                            ...sumPreviewStyle,
                            alignItems: "center",
                            background:
                              "repeating-linear-gradient(135deg,#f3f1ec 0 8px,#ebe8e2 8px 16px)",
                            color: "#8a867f",
                            display: "flex",
                            fontFamily: mono,
                            fontSize: 11,
                            justifyContent: "center",
                            minHeight: 40,
                          }}
                        >
                          imagem
                        </div>
                      )}
                    </div>
                    <div
                      style={{
                        display: "flex",
                        flexDirection: "column",
                        gap: 12,
                        marginTop: 16,
                      }}
                    >
                      {sumRows.map(r => (
                        <div key={r.label}>
                          <div style={{ color: "#8a867f", fontSize: 12 }}>
                            {r.label}
                          </div>
                          <div style={r.style}>{r.value}</div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            ) : null}

            {view === "done" ? (
              <div
                style={{
                  alignItems: "center",
                  display: "flex",
                  flexDirection: "column",
                  gap: 14,
                  margin: "0 auto",
                  maxWidth: 560,
                  padding: "60px 28px",
                  textAlign: "center",
                }}
              >
                <div
                  style={{
                    alignItems: "center",
                    background: INK,
                    borderRadius: "50%",
                    color: "#fff",
                    display: "flex",
                    fontSize: 26,
                    height: 56,
                    justifyContent: "center",
                    width: 56,
                  }}
                >
                  ✓
                </div>
                <div style={{ fontSize: 22, fontWeight: 500 }}>{title}</div>
                <div style={{ color: MUT, fontSize: 15, textWrap: "pretty" }}>
                  {lastDone
                    ? lastDone.mode === "grupo"
                      ? `“${lastDone.name}” agora aparece nos espaços do ${type(lastDone.typeId)?.name ?? "tipo"}: ${grupoSlots(lastDone).length} espaço(s) em ${(lastDone.pagesMode === "all" ? uniqPages(type(lastDone.typeId)?.slots ?? []) : lastDone.pages).map(placeLabel).join(", ")}.`
                      : `“${lastDone.name}” agora aparece sozinho em ${slot(lastDone.slotId) ? `${placeLabel(slot(lastDone.slotId)?.place ?? "")} › ${slot(lastDone.slotId)?.name}` : "um espaço"}.`
                    : ""}
                </div>
                <div
                  style={{
                    display: "flex",
                    flexWrap: "wrap",
                    gap: 10,
                    justifyContent: "center",
                    marginTop: 10,
                  }}
                >
                  <button
                    onClick={() => goCreate()}
                    style={ghostBtn}
                    type="button"
                  >
                    Criar outro
                  </button>
                  {lastDone ? (
                    <button
                      onClick={() =>
                        goCreate(
                          lastDone.mode === "grupo"
                            ? {
                                format: lastDone.format,
                                mode: "grupo",
                                pages: lastDone.pages,
                                pagesMode: lastDone.pagesMode,
                                typeId: lastDone.typeId,
                              }
                            : { format: lastDone.format }
                        )
                      }
                      style={ghostBtn}
                      type="button"
                    >
                      {lastDone.mode === "grupo"
                        ? "Criar outro no mesmo lugar"
                        : `Criar outro de ${formatInfo(lastDone.format).name}`}
                    </button>
                  ) : null}
                  <button
                    onClick={() => setView("manage")}
                    style={darkBtn}
                    type="button"
                  >
                    Ver meus anúncios
                  </button>
                </div>
              </div>
            ) : null}

            {view === "slot" && initialSlot ? (
              <SlotView
                ads={(() => {
                  const c = slotAds(
                    m,
                    initialSlot,
                    null,
                    acceptsOf(initialSlot)
                  );
                  return c.fixed ? [c.fixed] : c.rotation;
                })()}
                loading={loading}
                note={(() => {
                  const c = slotAds(
                    m,
                    initialSlot,
                    null,
                    acceptsOf(initialSlot)
                  );
                  // O tipo do espaço, ou o do 1º da coluna (os espaços de baixo mostram os anúncios dele).
                  const t = c.type ?? typeOfSlot(initialSlot);
                  if (c.auto && c.type && c.format)
                    return `Espaço livre: mostra sozinho os anúncios de ${formatInfo(c.format).name.toLowerCase()} desta página, um de cada vez. Um anúncio novo aqui entra no ${c.type.name}, só nesta página.`;
                  if (c.fixed)
                    return `Este espaço mostra um anúncio só (avulso). Um anúncio novo aqui substitui o atual. Para mostrar vários, um de cada vez, ponha várias imagens no anúncio (slide)${t ? "" : " ou junte o espaço a um tipo em “Organizar tipos de espaço”"}.`;
                  if (t)
                    return c.rotation.length
                      ? `Os anúncios do ${t.name} se alternam aqui, um de cada vez. Um anúncio novo entra no rodízio, só nesta página.`
                      : `Este espaço é do ${t.name}, que ainda não tem anúncio nesta página.`;
                  return "Nenhum anúncio neste espaço ainda.";
                })()}
                onAdd={() => goCreate(presetForSlot(initialSlot))}
                onAll={() => setView("manage")}
                onEdit={openEdit}
              />
            ) : null}

            {view === "manage" && !loading ? (
              <div
                style={{
                  margin: "0 auto",
                  maxWidth: 960,
                  padding: "24px 28px",
                }}
              >
                <div
                  style={{
                    alignItems: "center",
                    display: "flex",
                    gap: 10,
                    justifyContent: "flex-end",
                  }}
                >
                  {m.ads.some(a => adSlides(a).length > 1) ? (
                    <button
                      onClick={() =>
                        setSlidesOpen(cur =>
                          cur === "all" ? new Set() : "all"
                        )
                      }
                      style={{ ...ghostBtn, fontSize: 13, height: 40 }}
                      type="button"
                    >
                      {slidesOpen === "all"
                        ? "Esconder as imagens dos slides"
                        : "Mostrar as imagens de todos os slides"}
                    </button>
                  ) : null}
                  <button
                    onClick={() => goCreate()}
                    style={{ ...darkBtn, height: 40, padding: "0 16px" }}
                    type="button"
                  >
                    + Criar anúncio
                  </button>
                </div>
                {m.ads.length === 0 ? (
                  <div
                    style={{
                      color: MUT,
                      fontSize: 14,
                      padding: 40,
                      textAlign: "center",
                    }}
                  >
                    Nenhum anúncio ainda.
                  </div>
                ) : null}
                {FORMAT_INFO.map(x => {
                  const ads = m.ads.filter(a => a.format === x.id);
                  // Formato sem anúncio: aparece se o site tem espaço dele, com o botão para criar o primeiro.
                  if (
                    !(ads.length || shownSlots.some(z => slotAccepts(z, x.id)))
                  )
                    return null;
                  return (
                    <div key={x.id} style={{ marginTop: 20 }}>
                      <div
                        style={{
                          alignItems: "baseline",
                          display: "flex",
                          gap: 12,
                          justifyContent: "space-between",
                        }}
                      >
                        <GroupHead
                          name={x.name}
                          size={formatSizeText(formatSpec(site, x.id))}
                        />
                        <button
                          onClick={() => goCreate({ format: x.id })}
                          style={{
                            background: "none",
                            border: 0,
                            color: VIOLET,
                            cursor: "pointer",
                            fontSize: 13,
                            fontWeight: 500,
                            padding: 0,
                          }}
                          type="button"
                        >
                          + Novo anúncio de {x.name}
                        </button>
                      </div>
                      {ads.length ? null : (
                        <div style={{ color: MUT, fontSize: 13 }}>
                          Nenhum anúncio neste formato ainda.
                        </div>
                      )}
                      <div
                        style={{
                          display: "flex",
                          flexDirection: "column",
                          gap: 8,
                        }}
                      >
                        {ads.map(a => (
                          <div
                            key={a.id}
                            style={{
                              alignItems: "center",
                              background: "#fff",
                              border: `1px solid ${LINE}`,
                              borderRadius: 12,
                              display: "flex",
                              flexWrap: "wrap",
                              gap: 14,
                              opacity: a.active ? 1 : 0.6,
                              padding: "10px 12px",
                            }}
                          >
                            <div
                              style={{
                                background: "#f1efea",
                                borderRadius: 8,
                                flexShrink: 0,
                                height: 56,
                                overflow: "hidden",
                                position: "relative",
                                width: 112,
                              }}
                            >
                              {a.src ? (
                                <Media frame={a.frame} src={a.src} />
                              ) : null}
                              {a.extra?.length ? (
                                <span
                                  style={{
                                    background: "rgba(28,27,25,.78)",
                                    borderRadius: 6,
                                    bottom: 4,
                                    color: "#fff",
                                    fontSize: 11,
                                    padding: "1px 6px",
                                    position: "absolute",
                                    right: 4,
                                  }}
                                >
                                  {a.extra.length + 1} imagens
                                </span>
                              ) : null}
                            </div>
                            <div style={{ flex: 1, minWidth: 0 }}>
                              <div style={{ fontSize: 15, fontWeight: 500 }}>
                                {a.name}
                              </div>
                              <div
                                style={{
                                  color: "#4a4843",
                                  fontSize: 13,
                                  marginTop: 3,
                                }}
                              >
                                {whereText(a)}
                              </div>
                              <div
                                style={{
                                  color: "#8a867f",
                                  fontSize: 13,
                                  marginTop: 2,
                                }}
                              >
                                {pagesText(a)}
                              </div>
                              <SlideStrip
                                ad={a}
                                onToggle={() => toggleSlides(a.id)}
                                open={slidesShown(a.id)}
                              />
                            </div>
                            <button
                              onClick={() =>
                                save(
                                  {
                                    ...m,
                                    ads: m.ads.map(z =>
                                      z.id === a.id
                                        ? { ...z, active: !z.active }
                                        : z
                                    ),
                                  },
                                  `${a.active ? "Pausou" : "Ligou"} · ${a.name}`,
                                  `ads-active:${a.id}`
                                )
                              }
                              style={{
                                alignItems: "center",
                                background: "none",
                                border: "none",
                                color: "#4a4843",
                                cursor: "pointer",
                                display: "flex",
                                flexShrink: 0,
                                fontSize: 13,
                                gap: 8,
                              }}
                              type="button"
                            >
                              <span
                                style={{
                                  background: a.active ? INK : "#d6d2cb",
                                  borderRadius: 999,
                                  display: "inline-block",
                                  height: 20,
                                  position: "relative",
                                  width: 36,
                                }}
                              >
                                <span
                                  style={{
                                    background: "#fff",
                                    borderRadius: "50%",
                                    height: 16,
                                    left: a.active ? 18 : 2,
                                    position: "absolute",
                                    top: 2,
                                    transition: "left .15s",
                                    width: 16,
                                  }}
                                />
                              </span>
                              {a.active ? "No ar" : "Pausado"}
                            </button>
                            <button
                              onClick={() => openEdit(a)}
                              style={{
                                ...ghostBtn,
                                flexShrink: 0,
                                fontSize: 13,
                                height: 34,
                                padding: "0 14px",
                              }}
                              type="button"
                            >
                              Editar
                            </button>
                            <button
                              aria-label={`Remover ${a.name}`}
                              className="sbe-axm-rm"
                              onClick={() =>
                                save(
                                  {
                                    ...m,
                                    ads: m.ads.filter(z => z.id !== a.id),
                                  },
                                  `Removeu · ${a.name}`,
                                  `ads-remove:${a.id}`
                                )
                              }
                              style={{
                                background: "transparent",
                                border: "none",
                                borderRadius: "50%",
                                color: "#8a867f",
                                cursor: "pointer",
                                flexShrink: 0,
                                height: 34,
                                width: 34,
                              }}
                              title="Remover"
                              type="button"
                            >
                              ✕
                            </button>
                            {slidesShown(a.id) ? (
                              <SlideList ad={a} onEdit={i => openEdit(a, i)} />
                            ) : null}
                          </div>
                        ))}
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : null}

            {view === "types" && !loading ? (
              <div
                style={{
                  margin: "0 auto",
                  maxWidth: 960,
                  padding: "20px 28px 32px",
                }}
              >
                {FORMAT_INFO.map(x => {
                  const loose = shownSlots.filter(
                    z => z.format === x.id && !typeOfSlot(z.id)
                  );
                  return (
                    <div
                      key={x.id}
                      style={{
                        borderBottom: `1px solid ${LINE}`,
                        marginTop: 20,
                        paddingBottom: 20,
                      }}
                    >
                      <div
                        style={{
                          alignItems: "center",
                          display: "flex",
                          gap: 10,
                          marginBottom: 12,
                        }}
                      >
                        <span style={{ fontSize: 16, fontWeight: 500 }}>
                          {x.name}
                        </span>
                        <span
                          style={{
                            color: "#8a867f",
                            flex: 1,
                            fontFamily: mono,
                            fontSize: 12,
                          }}
                        >
                          {formatSizeText(formatSpec(site, x.id))}
                        </span>
                        {x.id === "texto" ? (
                          <button
                            onClick={() => {
                              setPostsReturn("types");
                              setView("posts");
                            }}
                            style={smallBtn}
                            type="button"
                          >
                            Regra dos posts
                          </button>
                        ) : null}
                        <button
                          onClick={() => openTypeEdit(null, x.id, "types")}
                          style={smallBtn}
                          type="button"
                        >
                          + Novo tipo
                        </button>
                      </div>
                      <div
                        style={{
                          display: "grid",
                          gap: 10,
                          gridTemplateColumns:
                            "repeat(auto-fill,minmax(280px,1fr))",
                        }}
                      >
                        {m.types
                          .filter(t => t.format === x.id)
                          .map(t => {
                            const ids = typeSlots(t.id);
                            const n = m.ads.filter(
                              a => a.typeId === t.id
                            ).length;
                            return (
                              <div
                                key={t.id}
                                style={{
                                  background: "#fff",
                                  border: `1px solid ${LINE}`,
                                  borderRadius: 12,
                                  padding: "14px 16px",
                                }}
                              >
                                <div
                                  style={{
                                    alignItems: "center",
                                    display: "flex",
                                    gap: 8,
                                  }}
                                >
                                  <div style={{ flex: 1, minWidth: 0 }}>
                                    <div
                                      style={{ fontSize: 15, fontWeight: 500 }}
                                    >
                                      {t.name}
                                    </div>
                                    <div
                                      style={{
                                        color: MUT,
                                        fontSize: 13,
                                        marginTop: 2,
                                      }}
                                    >
                                      {plural(ids.length, "espaço")} ·{" "}
                                      {plural(n, "anúncio")}
                                    </div>
                                  </div>
                                  <button
                                    onClick={() =>
                                      openTypeEdit(t, null, "types")
                                    }
                                    style={{
                                      ...smallBtn,
                                      height: 32,
                                      padding: "0 12px",
                                    }}
                                    type="button"
                                  >
                                    Editar
                                  </button>
                                </div>
                                <Chips
                                  items={ids.map(id => {
                                    const z = slot(id);
                                    return z
                                      ? `${placeLabel(z.place)} · ${z.name}`
                                      : id;
                                  })}
                                  top={10}
                                />
                              </div>
                            );
                          })}
                      </div>
                      {loose.length ? (
                        <div
                          style={{
                            color: "#8a867f",
                            fontSize: 13,
                            marginTop: 10,
                          }}
                        >
                          Sem tipo:{" "}
                          {loose
                            .map(z => `${placeLabel(z.place)} · ${z.name}`)
                            .join(", ")}
                        </div>
                      ) : null}
                    </div>
                  );
                })}
              </div>
            ) : null}

            {view === "typeEdit" && te && !loading ? (
              <div
                style={{
                  display: "flex",
                  flexDirection: "column",
                  gap: 22,
                  margin: "0 auto",
                  maxWidth: 760,
                  padding: "24px 28px 32px",
                }}
              >
                <div
                  style={{ display: "flex", flexDirection: "column", gap: 6 }}
                >
                  <div style={{ fontSize: 14, fontWeight: 500 }}>
                    Nome do tipo
                  </div>
                  <input
                    onChange={e => setTe({ ...te, name: e.target.value })}
                    style={inputStyle}
                    value={te.name}
                  />
                </div>
                <div>
                  <div style={{ fontSize: 14, fontWeight: 500 }}>Formato</div>
                  <div style={{ color: MUT, fontSize: 13, marginTop: 4 }}>
                    Um tipo só junta espaços do mesmo formato.
                  </div>
                  <div
                    style={{
                      display: "flex",
                      flexWrap: "wrap",
                      gap: 8,
                      marginTop: 10,
                    }}
                  >
                    {(te.id && te.format
                      ? [formatInfo(te.format)]
                      : FORMAT_INFO
                    ).map(x => (
                      <button
                        key={x.id}
                        onClick={() =>
                          !te.id && setTe({ ...te, format: x.id, slotIds: [] })
                        }
                        style={pill(te.format === x.id)}
                        type="button"
                      >
                        {x.name}
                      </button>
                    ))}
                  </div>
                </div>
                {te.format ? (
                  <div>
                    <div style={{ fontSize: 14, fontWeight: 500 }}>
                      Quais espaços fazem parte deste tipo?
                    </div>
                    {[
                      // As páginas dos espaços que vieram marcados (o clicado no site) primeiro: dá para ver na hora.
                      ...places.filter(p =>
                        te.first?.some(id => slot(id)?.place === p.place)
                      ),
                      ...places.filter(
                        p => !te.first?.some(id => slot(id)?.place === p.place)
                      ),
                    ].map(p => {
                      // Os que aparecem e os que o tipo já tinha (para poder tirar e pôr de volta).
                      const had = type(te.id)?.slots ?? [];
                      const list = all.filter(
                        z =>
                          slotAccepts(z, te.format) &&
                          z.place === p.place &&
                          (!z.hidden ||
                            had.includes(z.id) ||
                            te.slotIds.includes(z.id))
                      );
                      if (!list.length) return null;
                      return (
                        <div key={p.place}>
                          <div
                            style={{
                              color: "#8a867f",
                              fontSize: 12,
                              letterSpacing: ".06em",
                              margin: "16px 0 8px",
                            }}
                          >
                            {p.label.toUpperCase()}
                          </div>
                          <div
                            style={{
                              display: "flex",
                              flexDirection: "column",
                              gap: 6,
                            }}
                          >
                            {list.map(z => {
                              const on = te.slotIds.includes(z.id);
                              const other = typeOfSlot(z.id);
                              return (
                                <button
                                  key={z.id}
                                  onClick={() =>
                                    setTe({
                                      ...te,
                                      slotIds: on
                                        ? te.slotIds.filter(y => y !== z.id)
                                        : [...te.slotIds, z.id],
                                    })
                                  }
                                  style={rowBtn}
                                  type="button"
                                >
                                  <span style={box(on)}>{on ? "✓" : ""}</span>
                                  <div style={{ flex: 1, minWidth: 0 }}>
                                    <div style={{ fontSize: 14 }}>
                                      {z.name}
                                      {!te.id && te.first?.includes(z.id) ? (
                                        <span
                                          style={{
                                            color: VIOLET,
                                            fontSize: 12,
                                            marginLeft: 8,
                                          }}
                                        >
                                          espaço escolhido
                                        </span>
                                      ) : null}
                                    </div>
                                    <div
                                      style={{
                                        color: "#8a867f",
                                        fontSize: 12,
                                        marginTop: 2,
                                      }}
                                    >
                                      {z.where}
                                    </div>
                                  </div>
                                  <span
                                    style={{
                                      color: "#8a5a00",
                                      fontSize: 12,
                                      textAlign: "right",
                                    }}
                                  >
                                    {other && other.id !== te.id
                                      ? on
                                        ? `sai do ${other.name}`
                                        : `está no ${other.name}`
                                      : ""}
                                  </span>
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                ) : null}
                <div
                  style={{
                    display: "flex",
                    gap: 10,
                    justifyContent: "flex-end",
                    paddingTop: 8,
                  }}
                >
                  <button onClick={onHeaderBack} style={ghostBtn} type="button">
                    Cancelar
                  </button>
                  {(() => {
                    const cant = !(
                      te.name.trim() &&
                      te.format &&
                      te.slotIds.length
                    );
                    return (
                      <button
                        disabled={cant}
                        onClick={saveType}
                        style={primary(cant)}
                        type="button"
                      >
                        Salvar tipo
                      </button>
                    );
                  })()}
                </div>
              </div>
            ) : null}

            {view === "posts" ? (
              <div className="sbe-axm-posts">
                <PostAdsPanel
                  adsOn={site.theme.ads === "on"}
                  hideMedia={Boolean(stored)}
                  onSite={(next, label, key) => {
                    onSite(next, label, key);
                    // A regra muda o "onde fica" dos espaços do texto: lê de novo.
                    setScan(x => x + 1);
                  }}
                  onTurnOn={() =>
                    onSite(
                      setTheme(siteRef.current, { ads: "on" }),
                      "Ligou os anúncios",
                      "ads-on"
                    )
                  }
                  onUpload={onUpload}
                  site={site}
                />
              </div>
            ) : null}
          </div>

          {view === "wizard" ? (
            <div
              style={{
                alignItems: "center",
                background: "#fff",
                borderTop: "1px solid #ebe8e2",
                display: "flex",
                gap: 10,
                padding: "14px 28px",
              }}
            >
              <button
                onClick={() => setView("home")}
                style={{
                  background: "none",
                  border: "none",
                  color: MUT,
                  cursor: "pointer",
                  fontSize: 14,
                  height: 42,
                  padding: "0 6px",
                }}
                type="button"
              >
                Cancelar
              </button>
              <div style={{ flex: 1 }} />
              {step > 1 ? (
                <button
                  onClick={() => setStep(step - 1)}
                  style={ghostBtn}
                  type="button"
                >
                  Voltar
                </button>
              ) : null}
              <button
                disabled={!ok || loading}
                onClick={() => {
                  if (!ok) return;
                  if (step < 5) setStep(step + 1);
                  else publish();
                }}
                style={primary(!ok || loading)}
                type="button"
              >
                {step < 5
                  ? "Continuar"
                  : editingId
                    ? "Salvar alterações"
                    : "Publicar anúncio"}
              </button>
            </div>
          ) : null}
          {shapeAsk?.pick ? (
            // Escolha do espaço do avulso com a outra forma: a troca vai junto com o anúncio.
            <AdShapeDialog
              ask={shapeAsk}
              lead={`“${slot(shapeAsk.slotId)?.name ?? "Este espaço"}” é ${shapeAsk.shape === "quadrado" ? "um quadrado" : "um retângulo grande"}.`}
              notes={[
                `Seu anúncio é ${want === "retangulo" ? "um retângulo grande" : "um quadrado"}: ${shapeAsk.shape === "quadrado" ? "num quadrado" : "no retângulo"} ele aparece cortado.`,
                "A troca é feita quando você publicar o anúncio.",
              ]}
              onClose={() => setShapeAsk(null)}
              onKeep={() => {
                const z = slot(shapeAsk.slotId);
                if (z) setDraft({ avPage: z.place, shapes: {}, slotId: z.id });
              }}
              onSwitch={() => {
                const z = slot(shapeAsk.slotId);
                if (z)
                  setDraft({
                    avPage: z.place,
                    shapes: {
                      [z.id]:
                        shapeAsk.shape === "quadrado"
                          ? "retangulo"
                          : "quadrado",
                    },
                    slotId: z.id,
                  });
              }}
              theme={site.theme}
            />
          ) : shapeAsk ? (
            // Clique num espaço da coluna na prévia: troca na hora, como no editor.
            <AdShapeDialog
              ask={shapeAsk}
              onClose={() => setShapeAsk(null)}
              onKeep={() => {}}
              onSwitch={() =>
                setSpotShape(
                  shapeAsk.slotId,
                  shapeAsk.shape === "quadrado" ? "retangulo" : "quadrado"
                )
              }
              theme={site.theme}
            />
          ) : null}
        </>
      )}
    </Modal>
  );
}

const rowBtn: CSSProperties = {
  alignItems: "center",
  background: "#fff",
  border: `1px solid ${LINE}`,
  borderRadius: 10,
  cursor: "pointer",
  display: "flex",
  gap: 12,
  padding: "12px 14px",
  textAlign: "left",
};

const smallBtn: CSSProperties = {
  background: "#fff",
  border: "1px solid #dcd8d1",
  borderRadius: 999,
  cursor: "pointer",
  fontSize: 13,
  height: 34,
  padding: "0 14px",
};

/**
 * Fileira com as miniaturas de todas as imagens de um anúncio que é slide (a lista mostrava só a primeira, e as outras
 * ficavam escondidas). Clicar abre (ou fecha) o detalhe de cada uma (`SlideList`).
 */
function SlideStrip({
  ad,
  onToggle,
  open,
}: {
  ad: ManagedAd;
  onToggle: () => void;
  open: boolean;
}) {
  const slides = adSlides(ad);
  if (slides.length < 2) return null;
  return (
    <button
      aria-expanded={open}
      onClick={onToggle}
      style={{
        alignItems: "center",
        background: "none",
        border: 0,
        cursor: "pointer",
        display: "flex",
        flexWrap: "wrap",
        gap: 6,
        marginTop: 8,
        padding: 0,
      }}
      title={open ? "Esconder as imagens" : "Ver cada imagem do slide"}
      type="button"
    >
      {slides.map((x, i) => (
        <span
          key={`${x.src}-${i}`}
          style={{
            background: "#f1efea",
            border: `1px solid ${LINE}`,
            borderRadius: 5,
            display: "inline-block",
            height: 26,
            overflow: "hidden",
            position: "relative",
            width: 52,
          }}
        >
          <Media frame={x.frame} src={x.src} />
          <span
            style={{
              background: "rgba(28,27,25,.72)",
              borderRadius: 4,
              color: "#fff",
              fontSize: 10,
              left: 2,
              lineHeight: "13px",
              padding: "0 4px",
              position: "absolute",
              top: 2,
            }}
          >
            {i + 1}
          </span>
        </span>
      ))}
      <span style={{ color: VIOLET, fontSize: 13, fontWeight: 500 }}>
        {open
          ? "Esconder as imagens"
          : `Ver as ${slides.length} imagens deste slide`}
      </span>
    </button>
  );
}

/** Cada imagem do slide: miniatura, nome, link e o atalho para editar exatamente aquela imagem. */
function SlideList({
  ad,
  onEdit,
}: {
  ad: ManagedAd;
  onEdit: (index: number) => void;
}) {
  const slides = adSlides(ad);
  if (slides.length < 2) return null;
  return (
    <div
      style={{
        borderTop: `1px solid ${LINE}`,
        display: "grid",
        flexBasis: "100%",
        gap: 10,
        gridTemplateColumns: "repeat(auto-fill,minmax(210px,1fr))",
        paddingTop: 10,
      }}
    >
      {slides.map((x, i) => (
        <div
          key={`${x.src}-${i}`}
          style={{
            background: "#faf9f6",
            border: `1px solid ${LINE}`,
            borderRadius: 10,
            display: "flex",
            flexDirection: "column",
            gap: 6,
            minWidth: 0,
            padding: 8,
          }}
        >
          <div
            style={{
              background: "#f1efea",
              borderRadius: 6,
              height: 80,
              overflow: "hidden",
            }}
          >
            <Media frame={x.frame} src={x.src} />
          </div>
          <div style={{ fontSize: 13, fontWeight: 500 }}>
            Imagem {i + 1} de {slides.length}
            {x.name ? ` · ${x.name}` : ""}
          </div>
          <div
            style={{
              color: "#8a867f",
              fontSize: 12,
              overflow: "hidden",
              textOverflow: "ellipsis",
              whiteSpace: "nowrap",
            }}
            title={x.link || "Sem link"}
          >
            {x.link || "Sem link"}
          </div>
          <button
            onClick={() => onEdit(i)}
            style={{ ...smallBtn, alignSelf: "flex-start", height: 30 }}
            type="button"
          >
            Editar esta imagem
          </button>
        </div>
      ))}
    </div>
  );
}

function H({ children }: { children: ReactNode }) {
  return <div style={{ fontSize: 20, fontWeight: 500 }}>{children}</div>;
}

function Sub({ children }: { children: ReactNode }) {
  return (
    <div style={{ color: MUT, fontSize: 14, marginTop: 6 }}>{children}</div>
  );
}

function Desc({ children }: { children: ReactNode }) {
  return (
    <div style={{ color: MUT, fontSize: 14, marginTop: 4, textWrap: "pretty" }}>
      {children}
    </div>
  );
}

function Chips({ items, top = 8 }: { items: string[]; top?: number }) {
  return (
    <div style={{ display: "flex", flexWrap: "wrap", gap: 6, marginTop: top }}>
      {items.map(c => (
        <span key={c} style={chip}>
          {c}
        </span>
      ))}
    </div>
  );
}

function GroupHead({ name, size }: { name: string; size: string }) {
  return (
    <div
      style={{
        alignItems: "baseline",
        display: "flex",
        gap: 8,
        marginBottom: 10,
      }}
    >
      <span style={{ fontSize: 15, fontWeight: 500 }}>{name}</span>
      <span style={{ color: "#8a867f", fontFamily: mono, fontSize: 12 }}>
        {size}
      </span>
    </div>
  );
}

/** "Este espaço" (clique num espaço de anúncio no site): o que ele mostra, "Editar" e "+ Adicionar anúncio". */
function SlotView({
  ads,
  loading,
  note,
  onAdd,
  onAll,
  onEdit,
}: {
  ads: ManagedAd[];
  loading: boolean;
  note: string;
  onAdd: () => void;
  onAll: () => void;
  onEdit: (ad: ManagedAd) => void;
}) {
  return (
    <div style={{ margin: "0 auto", maxWidth: 760, padding: "24px 28px" }}>
      {loading ? (
        <div style={{ color: MUT, fontSize: 14, padding: 24 }}>
          Lendo os espaços do site…
        </div>
      ) : (
        <>
          <div style={{ color: "#4a4843", fontSize: 14, lineHeight: 1.5 }}>
            {note}
          </div>
          <div
            style={{
              display: "flex",
              flexDirection: "column",
              gap: 8,
              marginTop: 16,
            }}
          >
            {ads.map(a => {
              const n = adSlides(a).length;
              return (
                <div
                  key={a.id}
                  style={{
                    alignItems: "center",
                    background: "#fff",
                    border: `1px solid ${LINE}`,
                    borderRadius: 12,
                    display: "flex",
                    gap: 14,
                    padding: "10px 12px",
                  }}
                >
                  <div
                    style={{
                      background: "#f1efea",
                      borderRadius: 8,
                      flexShrink: 0,
                      height: 56,
                      overflow: "hidden",
                      width: 112,
                    }}
                  >
                    <Media frame={a.frame} src={a.src} />
                  </div>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ fontSize: 15, fontWeight: 500 }}>
                      {a.name}
                    </div>
                    <div style={{ color: MUT, fontSize: 13, marginTop: 3 }}>
                      {slidesText(n, a.seconds ?? AD_SLIDE_SECONDS)}
                    </div>
                  </div>
                  <button
                    onClick={() => onEdit(a)}
                    style={{
                      ...ghostBtn,
                      fontSize: 13,
                      height: 34,
                      padding: "0 14px",
                    }}
                    type="button"
                  >
                    Editar
                  </button>
                </div>
              );
            })}
          </div>
          <div
            style={{
              display: "flex",
              flexWrap: "wrap",
              gap: 10,
              marginTop: 20,
            }}
          >
            <button
              onClick={onAdd}
              style={{ ...darkBtn, height: 40, padding: "0 16px" }}
              type="button"
            >
              + Adicionar anúncio neste espaço
            </button>
            <button
              onClick={onAll}
              style={{ ...ghostBtn, height: 40, padding: "0 16px" }}
              type="button"
            >
              Ver todos os meus anúncios
            </button>
          </div>
        </>
      )}
    </div>
  );
}

function HomeCard({
  icon,
  onClick,
  text,
  title,
}: {
  icon: string;
  onClick: () => void;
  text: string;
  title: string;
}) {
  return (
    <button
      className="sbe-axm-card"
      onClick={onClick}
      style={{
        alignItems: "center",
        background: "#fff",
        border: `1px solid ${LINE}`,
        borderRadius: 14,
        cursor: "pointer",
        display: "flex",
        gap: 18,
        padding: "20px 22px",
        textAlign: "left",
      }}
      type="button"
    >
      <div
        style={{
          alignItems: "center",
          background: "#f1efea",
          borderRadius: "50%",
          display: "flex",
          flexShrink: 0,
          fontSize: 18,
          height: 44,
          justifyContent: "center",
          width: 44,
        }}
      >
        {icon}
      </div>
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ fontSize: 17, fontWeight: 500 }}>{title}</div>
        <div style={{ color: MUT, fontSize: 14, marginTop: 4 }}>{text}</div>
      </div>
      <div style={{ color: "#8a867f", fontSize: 22 }}>›</div>
    </button>
  );
}

const DEVICE_W = AD_PREVIEW_W;

/**
 * Prévia no seu site (passos 3 e 4): o site de verdade na página escolhida, com cada espaço de anúncio marcado — em
 * roxo onde o anúncio vai aparecer (com a imagem nova), tracejado os que aceitam o formato, listrado os outros — e o
 * nome de cada um. No avulso, clicar num espaço tracejado escolhe ele.
 */
function LivePreview({
  canPick,
  draft,
  focus,
  focusName,
  hint,
  merged,
  onPage,
  onPick,
  onShape,
  place,
  places,
  shapes,
  site,
  states,
}: {
  canPick: boolean;
  draft: Draft;
  /** Espaço clicado na lista do tipo: a prévia rola até ele e o destaca. */
  focus?: string | null;
  /** Nome do espaço em foco ("Lateral 3º"), para o aviso quando ele não aparece na página. */
  focusName?: string;
  hint: string;
  /** Espaços que a prévia mostra como retângulo grande no lugar de quadrados: marcados "No lugar de 2 quadrados". */
  merged: string[];
  onPage: (place: string) => void;
  onPick: (slotId: string) => void;
  /** Clique num espaço da coluna que troca de forma: o aviso (`pick` = o clique também escolheria o espaço). */
  onShape: (slotId: string, shape: SpotShape, pick: boolean) => void;
  place: SlotPlace | undefined;
  places: SlotPlace[];
  /** A página tem espaços na coluna da direita que trocam de forma (a legenda explica o clique). */
  shapes: boolean;
  site: Site;
  states: Map<
    string,
    { click: boolean; kind: "mine" | "other" | "possible"; tag: string }
  >;
}) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);
  useLayoutEffect(() => {
    const el = wrapRef.current;
    if (!el) return;
    const measure = () => setWidth(el.clientWidth);
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);
  const zoom = width ? Math.min(1, width / DEVICE_W) : 0;
  const px = (n: number) => `${Number((n / (zoom || 1)).toFixed(2))}px`;

  // Os espaços onde o anúncio vai aparecer mostram a imagem nova; os outros ficam vazios (só o desenho do espaço).
  const mine = [...states.entries()]
    .filter(([, s]) => s.kind === "mine")
    .map(([id]) => id);
  const statesKey = JSON.stringify([...states.entries()]);
  const shown = useMemo<Site>(() => {
    const preview: AdManager = {
      ads: draft.slides[0]?.src.trim()
        ? mine.map(id => ({
            active: true,
            ...(draft.slides.length > 1
              ? {
                  // Sem os links: a prévia não leva a lugar nenhum.
                  extra: draft.slides.slice(1).map(({ frame, src }) => ({
                    ...(frame ? { frame } : {}),
                    src,
                  })),
                  seconds: draft.seconds,
                }
              : {}),
            format: draft.format ?? "faixa",
            ...(draft.slides[0]?.frame ? { frame: draft.slides[0].frame } : {}),
            id: `pv-${id}`,
            link: "",
            mode: "avulso" as const,
            name: "Seu anúncio",
            pages: [],
            pagesMode: "all" as const,
            slotId: id,
            src: draft.slides[0]?.src.trim() ?? "",
            typeId: null,
          }))
        : [],
      types: [],
    };
    return {
      ...site,
      theme: {
        ...site.theme,
        adManager: serializeAdManager(preview),
        ads: "on",
      },
    };
  }, [site, statesKey, draft.slides, draft.seconds]);

  // Marca cada espaço desenhado com o estado e o nome (o CSS abaixo desenha contorno, tracejado e etiqueta).
  useLayoutEffect(() => {
    const wrap = wrapRef.current;
    if (!wrap) return;
    for (const el of wrap.querySelectorAll<HTMLElement>("[data-ad-slot]")) {
      const s = states.get(el.dataset.adSlot ?? "");
      const target = el.querySelector<HTMLElement>(".sb-ad-box") ?? el;
      target.dataset.axpv = s?.kind ?? "other";
      target.dataset.axtag = s?.tag ?? "Anúncio";
      if (focus && el.dataset.adSlot === focus) target.dataset.axfocus = "";
      else delete target.dataset.axfocus;
      if (merged.includes(el.dataset.adSlot ?? "")) target.dataset.axmerge = "";
      else delete target.dataset.axmerge;
      el.dataset.axclick = s?.click ? "1" : "";
    }
    // Dentro da prévia o navegador pode não carregar as imagens "lazy": carregam já.
    for (const img of wrap.querySelectorAll<HTMLImageElement>(
      'img[loading="lazy"]'
    ))
      img.loading = "eager";
  });

  // Ao trocar de página (ou de escolha), rola até o anúncio — ou até o primeiro espaço que aceita o formato.
  const firstKey = `${place?.place}|${mine.join(",")}|${focus}|${zoom > 0}`;
  /** O espaço clicado não aparece nesta página agora (a coluna não tem altura para ele): o nome dele, para avisar. */
  const [hiddenFocus, setHiddenFocus] = useState("");
  useEffect(() => {
    const wrap = wrapRef.current;
    setHiddenFocus("");
    if (!(wrap && zoom)) return;
    // Espaço que só aparece depois do "Mostrar mais" (entre as notícias de baixo, na coluna que cresce com elas): a
    // prévia abre a lista sozinha até ele aparecer.
    const reach = (el: HTMLElement) =>
      shownIn(el, wrap) ||
      showMoreUntil(
        wrap,
        el,
        () => shownIn(el, wrap),
        () => window.sbFlowFit?.(wrap)
      );
    const go = () => {
      const want = focus
        ? wrap.querySelector<HTMLElement>("[data-axfocus]")
        : null;
      if (focus) {
        const tagOf = focusName || "Este espaço";
        const ok = Boolean(want && reach(want));
        setHiddenFocus(ok ? "" : tagOf);
        if (!ok) return;
      }
      const mine = wrap.querySelector<HTMLElement>('[data-axpv="mine"]');
      if (mine) reach(mine);
      const possible = [
        ...wrap.querySelectorAll<HTMLElement>('[data-axpv="possible"]'),
      ];
      const el =
        want ??
        mine ??
        possible.find(x => shownIn(x, wrap)) ??
        possible[0] ??
        null;
      if (!el) return;
      const top =
        el.getBoundingClientRect().top -
        wrap.getBoundingClientRect().top +
        wrap.scrollTop;
      const fits =
        top + el.getBoundingClientRect().height + 20 <= wrap.clientHeight;
      wrap.scrollTo({
        behavior: "smooth",
        top: fits ? 0 : Math.max(0, top - 60),
      });
    };
    const timers = [80, 700].map(ms => setTimeout(go, ms));
    return () => {
      for (const t of timers) clearTimeout(t);
    };
  }, [firstKey]);

  const onClickCapture = (e: ReactMouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    // "Mostrar mais" funciona como no site: abre as próximas notícias, e a coluna da direita cresce com mais espaços.
    const more = (e.target as HTMLElement).closest<HTMLElement>(MORE_BUTTON);
    if (more) {
      showMore(more);
      if (wrapRef.current) window.sbFlowFit?.(wrapRef.current);
      return;
    }
    const el = (e.target as HTMLElement).closest<HTMLElement>("[data-ad-slot]");
    const id = el?.dataset.adSlot;
    if (!(el && id)) return;
    const pick = canPick && Boolean(states.get(id)?.click);
    // Espaço da coluna da direita: antes, o aviso de trocar entre quadrado e retângulo grande.
    const shape = el.dataset.adShape;
    if (shape === "quadrado" || shape === "retangulo") {
      onShape(id, shape, pick);
      return;
    }
    if (pick) onPick(id);
  };

  const tag = `position:absolute;left:${px(4)};top:${px(4)};z-index:3;font:500 ${px(10)}/${px(14)} Roboto,system-ui,sans-serif;padding:${px(1)} ${px(6)};border-radius:999px;white-space:nowrap;max-width:calc(100% - ${px(8)});overflow:hidden;text-overflow:ellipsis;content:attr(data-axtag);pointer-events:none;letter-spacing:0;text-transform:none`;
  const css = [
    `.sbe-axm-live [data-axpv]{position:relative;border-radius:${px(4)};box-sizing:border-box}`,
    ".sbe-axm-live [data-axpv] .sb-ad-ph{font-size:0;border:0;background:transparent}",
    `.sbe-axm-live [data-axpv]::after{${tag}}`,
    `.sbe-axm-live [data-axpv="mine"]{outline:${px(3)} solid ${VIOLET};outline-offset:${px(2)};background:#efecfb}`,
    `.sbe-axm-live [data-axpv="mine"]::after{background:${VIOLET};color:#fff}`,
    ".sbe-axm-live [data-axfocus]{animation:sbe-axfocus 1.2s ease-out 2}",
    `@keyframes sbe-axfocus{0%{box-shadow:0 0 0 0 ${VIOLET}aa}100%{box-shadow:0 0 0 ${px(18)} ${VIOLET}00}}`,
    `.sbe-axm-live [data-axpv="possible"]{border:${px(2)} dashed ${VIOLET};background:#f5f3fd}`,
    `.sbe-axm-live [data-axpv="possible"]::after{background:#fff;color:${VIOLET}}`,
    `.sbe-axm-live [data-axpv="other"]{background:repeating-linear-gradient(135deg,#f3f1ec 0 ${px(6)},#ebe8e2 ${px(6)} ${px(12)})}`,
    `.sbe-axm-live [data-axpv="other"]::after{background:#fff;color:#8a867f}`,
    `.sbe-axm-live [data-axpv="other"] img,.sbe-axm-live [data-axpv="other"] video,.sbe-axm-live [data-axpv="other"] iframe,.sbe-axm-live [data-axpv="possible"] img,.sbe-axm-live [data-axpv="possible"] video,.sbe-axm-live [data-axpv="possible"] iframe{visibility:hidden}`,
    // Retângulo grande no lugar de dois quadrados: a linha tracejada no meio (a divisa dos dois) e a etiqueta embaixo.
    `.sbe-axm-live [data-axmerge]{background-image:repeating-linear-gradient(90deg,${VIOLET} 0 ${px(6)},transparent ${px(6)} ${px(12)});background-size:100% ${px(2)};background-position:0 50%;background-repeat:no-repeat}`,
    `.sbe-axm-live [data-axmerge]::before{${tag.replace(`top:${px(4)}`, `bottom:${px(4)}`)};content:"No lugar de 2 quadrados";background:${VIOLET};color:#fff}`,
    // Com o anúncio no espaço, a imagem abre uma fresta no meio: a linha tracejada aparece por cima dela também.
    `.sbe-axm-live [data-axmerge] .sb-ad-item{${["-webkit-mask", "mask"].map(k => `${k}:linear-gradient(#000 calc(50% - ${px(1)}),transparent 0 calc(50% + ${px(1)}),#000 0)`).join(";")}}`,
    ".sbe-axm-live [data-ad-slot]{cursor:default}",
    `.sbe-axm-live [data-axclick="1"],.sbe-axm-live [data-axclick="1"] *,.sbe-axm-live [data-ad-shape],.sbe-axm-live [data-ad-shape] *{cursor:pointer}`,
  ].join("");

  const slug = (place?.path ?? "/").replace(/^\/+/, "");
  return (
    <div
      style={{
        background: "#fff",
        border: `1px solid ${LINE}`,
        borderRadius: 14,
        overflow: "hidden",
        position: "sticky",
        top: 0,
      }}
    >
      <div
        style={{
          borderBottom: "1px solid #ebe8e2",
          display: "flex",
          flexDirection: "column",
          gap: 10,
          padding: "12px 14px",
        }}
      >
        <div>
          <div style={{ alignItems: "center", display: "flex", gap: 8 }}>
            <span
              style={{
                background: "#2f9e5b",
                borderRadius: "50%",
                height: 8,
                width: 8,
              }}
            />
            <span style={{ fontSize: 15, fontWeight: 500 }}>
              Prévia no seu site
            </span>
          </div>
          <div
            style={{
              color: MUT,
              fontSize: 13,
              marginTop: 3,
              textWrap: "pretty",
            }}
          >
            É assim que a página aparece para quem visita. {hint}
          </div>
          {shapes ? (
            <div style={{ marginTop: 4 }}>
              <Tip
                items={[
                  "Na coluna da direita, cada espaço é quadrado ou retângulo grande (300 × 600), que ocupa o espaço de dois quadrados: a etiqueta mostra a forma de cada um.",
                  canPick
                    ? "Escolher um espaço da outra forma que a do seu anúncio pede antes a troca, feita quando você publicar o anúncio."
                    : "Clique num espaço da coluna para trocar a forma dele.",
                  "Onde só cabe o quadrado (ao lado dos vídeos curtos, na vitrine), não há troca.",
                ]}
                label="Quadrado ou retângulo?"
              />
            </div>
          ) : null}
        </div>
        <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
          {places.map(p => (
            <button
              key={p.place}
              onClick={() => onPage(p.place)}
              style={{
                ...pill(p.place === place?.place),
                fontSize: 13,
                height: 30,
                padding: "0 12px",
              }}
              type="button"
            >
              {p.label}
            </button>
          ))}
        </div>
      </div>
      <div
        style={{
          alignItems: "center",
          background: "#f3f1ec",
          borderBottom: "1px solid #ebe8e2",
          display: "flex",
          gap: 6,
          padding: "8px 12px",
        }}
      >
        {[0, 1, 2].map(i => (
          <span
            key={i}
            style={{
              background: "#d6d2cb",
              borderRadius: "50%",
              height: 8,
              width: 8,
            }}
          />
        ))}
        <span
          style={{
            alignItems: "center",
            background: "#fff",
            borderRadius: 6,
            color: MUT,
            display: "flex",
            flex: 1,
            fontFamily: mono,
            fontSize: 11,
            height: 22,
            marginLeft: 6,
            overflow: "hidden",
            padding: "0 8px",
            whiteSpace: "nowrap",
          }}
        >
          seusite.com.br/{slug}
        </span>
      </div>
      <div
        className="sbe-axm-live"
        onClickCapture={onClickCapture}
        ref={wrapRef}
        style={{ maxHeight: 560, overflow: "auto" }}
      >
        <style>{css}</style>
        {hiddenFocus ? (
          <div
            style={{
              display: "flex",
              height: 0,
              justifyContent: "center",
              position: "sticky",
              top: 8,
              zIndex: 5,
            }}
          >
            <div
              style={{
                background: INK,
                borderRadius: 12,
                boxShadow: "0 4px 14px rgba(0,0,0,.18)",
                color: "#fff",
                fontSize: 12,
                height: "max-content",
                lineHeight: 1.4,
                margin: "0 12px",
                maxWidth: 420,
                padding: "7px 12px",
                textAlign: "center",
              }}
            >
              {hiddenFocus} não aparece nesta página agora: faltam matérias para
              a coluna chegar até ele.
            </div>
          </div>
        ) : null}
        {zoom && place ? (
          <div
            className="sbe-post-frame"
            style={{ background: site.theme.bg, width: DEVICE_W, zoom }}
          >
            <SiteRenderer
              frameQueries
              key={place.path}
              mode="edit"
              path={place.path}
              site={shown}
            />
          </div>
        ) : (
          <div style={{ height: 320 }} />
        )}
      </div>
      <div
        style={{
          borderTop: "1px solid #ebe8e2",
          color: MUT,
          display: "flex",
          flexWrap: "wrap",
          fontSize: 12,
          gap: 14,
          padding: "10px 14px",
        }}
      >
        <Legend swatch={{ background: VIOLET }}>Seu anúncio</Legend>
        <Legend swatch={{ border: `2px dashed ${VIOLET}` }}>
          Espaço que aceita este formato
        </Legend>
        <Legend swatch={{ background: "#e2ded6" }}>Outros espaços</Legend>
      </div>
    </div>
  );
}

function Legend({
  children,
  swatch,
}: {
  children: ReactNode;
  swatch: CSSProperties;
}) {
  return (
    <span style={{ alignItems: "center", display: "flex", gap: 6 }}>
      <span
        style={{
          borderRadius: 3,
          boxSizing: "border-box",
          height: 12,
          width: 12,
          ...swatch,
        }}
      />
      {children}
    </span>
  );
}
