"use client";

import {
  type CSSProperties,
  type DragEvent,
  type MouseEvent,
  type PointerEvent,
  type ReactNode,
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { isTextAdSpace } from "../blocks/ad-space.js";
import {
  type AdKey,
  isPostAdKey,
  type SpotShape,
  withAdShape,
} from "../blocks/ads.js";
import { AUTO_FEED_MAX } from "../blocks/auto-videos.js";
import { isChannelVideoKind } from "../blocks/channel-videos.js";
import { postPath, visiblePosts } from "../blocks/helpers.js";
import { hubFeedStale } from "../blocks/hub-videos.js";
import {
  type WidgetsData,
  widgetsKey,
  widgetsStale,
} from "../blocks/hub-widgets.js";
import {
  createBlock,
  getBlockDefinition,
  hasAutoVideos,
} from "../blocks/registry.js";
import {
  isContainer,
  SECTION,
  SECTION_COLUMN,
  type SectionLayout,
} from "../blocks/section.js";
import {
  SHORT_FEED_TTL_MS,
  type ShortFeedItem,
  shortFeedStale,
} from "../blocks/short-sources.js";
import { SOCIAL_DEFAULT_ITEMS } from "../blocks/social-icons.js";
import { SOCIAL_NETWORKS } from "../blocks/social-networks.js";
import { TEXT_BOX } from "../blocks/text-box.js";
import type { RenderContext } from "../blocks/types.js";
import { isVideoFile, isYouTubeChannelId } from "../blocks/youtube.js";
import {
  type AccessRole,
  deniedPermissions,
  editsEverything,
  permissionLabel,
  type SitePermission,
} from "../model/access.js";
import { AD_SPACE, type AdPlacing, adBlocksOf } from "../model/ad-access.js";
import { type ColorBase, measureColorBase } from "../model/color-mode.js";
import {
  DEVICE_NAMES,
  hasDeviceStyle,
  styleOnDevice,
  withoutDeviceStyle,
} from "../model/device.js";
import type { Block, PostSource, Site } from "../model/index.js";
import {
  cleanPlace,
  dropPlace,
  movePlace,
  type Place,
} from "../model/place.js";
import {
  type PostsSync,
  postIdsDiff,
  postsSync,
} from "../model/posts-merge.js";
import { onlyPostsChanged } from "../model/posts-only.js";
import type { SeatDevice } from "../model/seat.js";
import {
  changedPaths,
  type MergePath,
  madeBefore,
  mergeSites,
  shareWith,
} from "../model/site-merge.js";
import {
  contrastOf,
  contrastText,
  FRAME_ZOOM_MAX,
  FRAME_ZOOM_MIN,
  type Frame,
  formatFrame,
  frameDecls,
  isDefaultFrame,
  parseFrame,
} from "../model/style.js";
import { startEditFx } from "../renderer/FxRuntime.js";
import { customFonts } from "../renderer/fonts.js";
import { HOVER_CLASS } from "../renderer/force-hover.js";
import type { SiteMetrics } from "../renderer/metrics.js";
import { pageCount, pagingOf } from "../renderer/pager.js";
import {
  blockPostSource,
  NO_CATEGORY,
  PAGE_CATEGORY,
  withPostSource,
} from "../renderer/post-source.js";
import { resolveRoute } from "../renderer/routes.js";
import { SiteRenderer } from "../renderer/SiteRenderer.js";
import { themeVars } from "../renderer/styles.js";
import { DEAD_PHOTO_SWAPS } from "../templates/photo-swaps.js";
import { type AdShapeAsk, AdShapeDialog } from "./AdShapeDialog.js";
import { AdSpaceBar } from "./AdSpaceBar.js";
import { AdsModal } from "./AdsModal.js";
import { AiPanel } from "./AiPanel.js";
import { leadsPair, tallRoom, textAnchor } from "./ad-place.js";
import { ColorModeEditor } from "./ColorModeEditor.js";
import { ConfirmDialog, type ConfirmRequest } from "./ConfirmDialog.js";
import { ContentPanel } from "./ContentPanel.js";
import {
  anchorScroll,
  clampCanvasZoom,
  fitZoom,
  pinchZoom,
  wheelZoom,
} from "./canvas-zoom.js";
import { readClip, writeClip } from "./clipboard.js";
import { calmHover, findCopyRoom } from "./copy-room.js";
import { deleteTargetFor, duplicateItemsPatch } from "./delete-target.js";
import {
  CONTENT_TAGS,
  elementTree,
  isBox,
  ownText,
  visualKids,
  wrappedVideo,
} from "./dom-tree.js";
import {
  clearDraft,
  readDraft,
  readDraftBase,
  saveDraft,
} from "./draft-backup.js";
import {
  besideText,
  cutoutBlock,
  duplicateMenuItem,
  looseLook,
  loosePlace,
  shiftPlace,
  textAround,
} from "./duplicate.js";
import {
  type DraggedElement,
  ELEMENT_DRAG_TYPE,
  ElementsPanel,
  SHAPED_IMAGE_KEY,
} from "./ElementsPanel.js";
import { type EdgeScroll, edgeScroll, scrolledGuides } from "./edge-scroll.js";
import { categoryLabel, customCategories } from "./element-groups.js";
import { isEmptyClick } from "./empty-click.js";
import { FontPanel } from "./FontPanel.js";
import { FRAME_KEY, frameRatio } from "./FramesPanel.js";
import type { ResolveChannel } from "./fields.js";
import { fontName } from "./font-styles.js";
import {
  DWELL_MS,
  type Dwell,
  pullPhoto,
  staysPut,
  wholePhoto,
} from "./frame-slots.js";
import {
  collectSnapLines,
  contentBounds,
  fineTranslate,
  formatTranslate,
  type MovingEdge,
  measureSiteShift,
  measureTranslateBasis,
  type Offset,
  paintsOwnBox,
  parseTranslate,
  type SnapLines,
  showsOwnBox,
  snap,
  snapSize,
  type ToTranslate,
  type TranslateUse,
  toInlineBlock,
  translateTaken,
  translateUses,
} from "./free-move.js";
import {
  type AlignScope,
  type AlignTo,
  alignDelta,
  groupOfMember,
  makeGroup,
  memberAt,
  normalizeMembers,
  toggleMember,
  unionBox,
} from "./groups.js";
import {
  IDLE_MS,
  IdleDialog,
  type IdleSave,
  type IdleSync,
} from "./IdleDialog.js";
import { type FocusHint, Inspector, matchItem } from "./Inspector.js";
import { iconNear, iconToSwap, isDrawnIcon } from "./icon-el.js";
import { Icon } from "./icons.js";
import {
  editedParts,
  type InlineTarget,
  inlineTarget,
  textLines,
} from "./inline-text.js";
import { type BlockBox, keepOnPage, pointTarget } from "./insert-point.js";
import { type LayerSection, LayersPanel } from "./LayersPanel.js";
import { LinkTargetsContext } from "./LinkInput.js";
import { LiveCursors, type PeerInfo } from "./LiveCursors.js";
import type { LayerCheck, LayerOp } from "./layer-order.js";
import {
  type LiveColors,
  parseCssColor,
  readLiveColors,
} from "./live-colors.js";
import { useLottieStill } from "./lottie-still.js";
import { MaintenanceDialog } from "./MaintenanceDialog.js";
import {
  fileProblem,
  MEDIA_DRAG_TYPE,
  MediaPanel,
  photoFile,
} from "./MediaPanel.js";
import { PHONE_MAX_W } from "./Modal.js";
import { exactSize, formatGap, formatSize, gapAbove } from "./measure.js";
import {
  externalImageUrls,
  type MediaSyncResult,
  replaceMediaUrls,
} from "./media-sync.js";
import { linkTargets } from "./menu-places.js";
import { stepOrder } from "./move-step.js";
import { FollowBadge, PeopleMenu } from "./PeopleMenu.js";
import { PublishingLabel } from "./PostCreatedDialog.js";
import { PostModal } from "./PostModal.js";
import { PostShareBar } from "./PostShareBar.js";
import {
  expectedPublishTime,
  type PostPublish,
  rememberPublishTime,
} from "./publish-time.js";
import {
  type Arrange,
  type LayerHit,
  type LiveText,
  QuickBar,
  type QuickBlockColor,
  type QuickKind,
  type QuickLink,
  type QuickMedia,
  type QuickSocial,
} from "./QuickBar.js";
import { fitQuickBar } from "./quick-fit.js";
import {
  applyMedia,
  backgroundWithImage,
  cardMediaTarget,
  type MediaTarget,
  mediaMode,
  mediaTarget,
} from "./quick-target.js";
import { type ReelItem, ReelPopup, reelsAround } from "./ReelPopup.js";
import { type PublishConfig, ReviewDialog } from "./ReviewDialog.js";
import {
  applyReplica,
  blockPath,
  describeReplica,
  diffBlock,
  replicaTargets,
} from "./replicate.js";
import { readAutoSave, SaveControl, writeAutoSave } from "./SaveControl.js";
import { SaveElementModal } from "./SaveElementModal.js";
import { ScreenSizeMenu } from "./ScreenSizeMenu.js";
import { SeatCard, type SeatChoices } from "./SeatCard.js";
import { SectionMenu } from "./SectionMenu.js";
import { cropBlock, cropPaths, suggestName } from "./save-element.js";
import {
  readScreenSizes,
  SCREEN_SIZES_KEY,
  type ScreenSizes,
  screenWidth,
} from "./screen-sizes.js";
import { readNeighbors } from "./seat-suggest.js";
import {
  fillsSection,
  type OpenSlot,
  type SectionSlot,
  type SlotBox,
  sectionSlots,
  slotNear,
} from "./section-slot.js";
import { MORE_BUTTON, revealFor, showMore } from "./show-more.js";
import {
  addBlockPage,
  duplicatePost,
  renameCategory,
  setMenu,
  setTheme,
  updatePage,
  updatePost,
  withAdBlocks,
} from "./site-ops.js";
import { startSort } from "./sort-drag.js";
import { splitStackedBlocks } from "./split-sections.js";
import {
  buildStyleClip,
  pasteStylePatch,
  readLiveLook,
  readStyleClip,
  STYLE_CLIP_KEY,
  type StyleClip,
} from "./style-clip.js";
import { editorCss } from "./styles.js";
import { TextPanel } from "./TextPanel.js";
import { socialItemAt, swapNetworkUrl } from "./template-social.js";
import { stylePatch, textWidth } from "./text-presets.js";
import { probeTarget, probeText } from "./text-probe.js";
import { readLiveSpacing } from "./text-spacing.js";
import {
  addFreeBlock,
  addFreeMedia,
  allRoots,
  ancestorsOf,
  applySeatOptions,
  clearElementOrders,
  type DropPlace,
  type DropTarget,
  duplicateBlock,
  findBlock,
  getStyleScope,
  insertBlockAt,
  insertBlockCopyAt,
  isEmptyContainer,
  moveBlockTo,
  newSection,
  onPreviewDevice,
  pinToBlock,
  releaseReserve,
  removeBlock,
  reserveFreeSpace,
  rootBlocks,
  rootForRoute,
  rootLabel,
  rootOf,
  type SharedPart,
  savedSideMargin,
  savedStyle,
  savedTranslate,
  scopedStyle,
  setBlockAnchor,
  setBlockByDevice,
  setBlockGroups,
  setBlockHidden,
  setBlockPlace,
  setBlockPosts,
  setElementLink,
  setElementOrders,
  setMoveDevice,
  setStyleScope,
  sharedNote,
  sharedParts,
  shiftElements,
  stepBlock,
  updateBlockFx,
  updateBlockProps,
  updateBlockStyle,
  updateElementStyle,
  withoutPhotoFrame,
} from "./tree.js";
import type {
  AiConfig,
  ChangeEntry,
  EditMeta,
  EditorControl,
  ElementLibrary,
  MaintenanceConfig,
  MediaItem,
  MediaLibrary,
  PresenceActivity,
  PresenceConfig,
  SavedElement,
  SaveResult,
} from "./types.js";
import {
  type UniversoScreen,
  UniversoScreensPanel,
  universoScreenSite,
} from "./UniversoScreensPanel.js";
import {
  type LoadChannelVideos,
  type LoadVideoInfo,
  VideoModal,
} from "./VideoModal.js";
import { VideoPopup } from "./VideoPopup.js";
import { keepManualWidgets } from "./widgets-mode.js";

export type { SaveResult } from "./types.js";

export interface SiteEditorProps {
  /** Atlas IA (aba "IA"). Sem isso a aba continua "em breve". */
  ai?: AiConfig;
  /**
   * Subconta "só posts" (criada pela conta principal): só cria, edita, exclui e publica posts. O resto do site não
   * é selecionável nem editável (e o servidor grava só os posts de todo jeito).
   */
  postsOnly?: boolean;
  /**
   * Usuário da conta com nível de acesso (Administrador, Editor ou Visualizador): o editor recusa na hora a mudança
   * que uma função não liberada faria (`deniedPermissions`) e esconde os painéis que ele não usa. O servidor grava só
   * o que as funções liberam (`restrictSite`) de todo jeito. Sem isso, o editor é o do dono.
   */
  access?: { permissions: readonly SitePermission[]; role: AccessRole };
  /**
   * Regra dos espaços de anúncio (`model/ad-access.ts`): `all` (padrão) = quem edita vê "Anúncios" na aba Elementos;
   * `legacy` = site na regra antiga (faixa automática no topo de cada página).
   */
  adPlacing?: AdPlacing;
  /** Switch "Manutenção" no topo (só nos sites do usuário; o editor de templates não passa). */
  maintenance?: MaintenanceConfig;
  /** Prefixo das URLs do canvas (o editor intercepta os cliques, mas os hrefs precisam ser coerentes). */
  basePath?: string;
  /** Para onde o X do topo leva. Com o salvamento automático ligado, o X salva o que falta antes de sair. */
  exitHref?: string;
  /**
   * Sair pelo X depois de salvar tudo (o modo Dev pergunta se publica o rascunho). Sem isso, vai direto para
   * `exitHref`.
   */
  onExit?: (href: string) => void;
  /**
   * Salvamento automático sempre ligado, sem o switch para desligar (modo Dev: trabalho nos templates nunca fica só no
   * navegador). Vale mesmo com "Salvar automaticamente" desligado neste navegador para os sites.
   */
  forceAutoSave?: boolean;
  initialSite: Site;
  /** Ranking dos posts (mais lidos…) do site no ar: as listas automáticas do canvas mostram a ordem real. */
  metrics?: SiteMetrics;
  /** Imagens e vídeos da conta (aba "Mídia"). Sem isso a aba explica que não está disponível. */
  library?: MediaLibrary;
  /** "Meus elementos": blocos que a conta salvou para reusar. Sem isso o botão de salvar e a categoria somem. */
  elementLibrary?: ElementLibrary;
  onPublish?: (site: Site, password?: string) => Promise<SaveResult>;
  /** Confere um canal do YouTube (link, @usuario ou ID). Sem isso, o campo aceita só o ID `UC…`. */
  onResolveChannel?: ResolveChannel;
  /**
   * `sync`: posts que o editor conhecia e alterou desde o último salvamento; o servidor grava só esses. `rev`: a versão
   * do servidor em que o site se baseia (só com `initialRev`); outra pessoa salvou depois → `conflito`, e o editor junta.
   */
  onSave: (site: Site, sync: PostsSync, rev?: string) => Promise<SaveResult>;
  /**
   * Várias pessoas editando o mesmo site (modo Dev dos templates): a versão do servidor de `initialSite`. Com ela, cada
   * salvamento diz em qual versão se baseou e o editor junta o que os outros salvaram (`mergeSites`) em vez de apagar.
   */
  initialRev?: string;
  /**
   * Pergunta ao servidor se há versão mais nova que `rev` (ao abrir, ao voltar para a aba e de tempos em tempos): o
   * editor junta o site que vier com o que tem, e cada pessoa vê o que as outras fazem.
   */
  onPull?: (rev: string) => Promise<{ rev: string; site?: Site } | null>;
  /** Envia o arquivo e devolve a URL pública. Sem isso, imagens aceitam só URL. */
  onUploadImage?: (file: File) => Promise<string>;
  /**
   * "Sincronizar fotos": o servidor baixa as imagens que estão em outro site (ex.: o WordPress antigo) e guarda no
   * Storj; devolve o novo link de cada uma. Sem isso o botão some.
   */
  onSyncMedia?: (urls: string[]) => Promise<MediaSyncResult[]>;
  /**
   * Prévia (sem gravar) de uma foto que o navegador não abre (HEIC fora do Safari), para o "Ajustar imagem" do Novo
   * post. Sem isso, essa foto sobe sem ajuste.
   */
  onPreviewImage?: (file: File) => Promise<Blob>;
  /** Últimos Shorts de um canal do YouTube (bloco "Vídeos curtos" no modo automático). Sem isso, o modo não busca. */
  onLoadShorts?: (channelId: string) => Promise<ShortFeedItem[]>;
  /** Vídeos, Shorts ou lives do canal do YouTube do site (botão "Vídeos"). Sem isso, o modal só aceita links colados. */
  onLoadVideos?: LoadChannelVideos;
  /** Dados do dia do bloco "Economia, agenda e horóscopo" automático (rota do Atlas com as APIs públicas). */
  onLoadWidgets?: (query: {
    leagues: string[];
    sign: string;
  }) => Promise<WidgetsData>;
  /** Título, capa e descrição de um link de vídeo colado no botão "Vídeos". Sem isso, a pessoa preenche. */
  onVideoInfo?: LoadVideoInfo;
  /** Envia um arquivo de fonte e devolve nome + URL pública. Sem isso, só as fontes da lista. */
  onUploadFont?: (file: File) => Promise<{ name: string; url: string }>;
  /** Site de origem (template) para "Restaurar original". Sem isso (e sem `loadOriginal`) o botão some. */
  originalSite?: Site;
  /**
   * Busca o site de origem só no clique em "Restaurar original": o template chega a ter mais de 1 MB, e mandá-lo junto
   * a cada abertura deixava o editor lento para abrir. `undefined`: o site não tem original (o botão avisa).
   */
  loadOriginal?: () => Promise<Site | undefined>;
  /** Onde e como publicar; sem isso o botão de publicar não aparece. */
  publish?: PublishConfig;
  /** Identifica o site para guardar a lista de alterações pendentes no navegador. */
  storageKey?: string;
  /** Faixa fixa no topo da área central (ex.: aviso de modo Dev ao editar um template de demonstração). */
  banner?: ReactNode;
  /** Recebe os comandos do editor (salvar agora, esquecer o não salvo) para quem o embrulha. */
  controlRef?: { current: EditorControl | null };
  /** Avisa quando passa a ter (ou deixa de ter) alteração esperando o botão Salvar (automático desligado) ou, com `forceAutoSave`, esperando o salvamento. */
  onUnsavedChange?: (unsaved: boolean) => void;
  /** Cursores ao vivo de quem edita junto (o admin master liga). Sem isso, nada de cursores. */
  presence?: PresenceConfig;
}

type Device = "desktop" | "mobile" | "tablet";

/** Carrossel do site ligado pelo script no modo do editor (`data-sb-nav`): passa slides e diz onde está. */
type CarBox = HTMLElement & {
  __sbAt?: () => [number, number];
  __sbNav?: (step: number) => void;
};

/** `localStorage` pode lançar erro só de ser acessado (janela privada, dados do site bloqueados): vira um armazenamento vazio. */
const browserStore = (): Pick<
  Storage,
  "getItem" | "removeItem" | "setItem"
> => {
  try {
    return window.localStorage;
  } catch {
    return {
      getItem: () => null,
      removeItem: () => undefined,
      setItem: () => undefined,
    };
  }
};

/** Aviso de mudança recusada pelo nível de acesso. */
const accessMessage = (role: AccessRole, denied: SitePermission[]) =>
  role === "viewer"
    ? "Seu acesso é só de visualização: você vê o site, mas não altera."
    : `Seu acesso não permite mudar: ${denied.map(permissionLabel).join(", ")}. Peça ao administrador da conta.`;

const POSTS_ONLY_MESSAGE =
  "Nesta conta você só pode criar e editar posts. O resto do site é editado pela conta principal.";
const PANELS_KEY = "sbe:panels";
/** Barra de opções do item selecionado escondida ("off"), pelo X dela ou pelo botão no topo do canvas. */
const QUICKBAR_KEY = "sbe:quickbar";
const PANEL_MIN = 200;
/**
 * Layout do editor pela largura dele: `dock` = painéis ao lado do site; `overlay` (tablet) = painéis viram gavetas por
 * cima do site, uma de cada vez; `phone` = gavetas na largura toda e barra de abas embaixo.
 */
type EditorLayout = "dock" | "overlay" | "phone";
const OVERLAY_MAX_W = 1000;
const layoutFor = (w: number): EditorLayout =>
  w < PHONE_MAX_W ? "phone" : w < OVERLAY_MAX_W ? "overlay" : "dock";
const PANEL_MAX = 560;
type LeftTab =
  | "camadas"
  | "chat"
  | "elementos"
  | "fonte"
  | "midia"
  | "paginas"
  | "telas"
  | "texto";
/** Título no topo do painel esquerdo, ao lado da coluna de ícones. */
const LEFT_TITLES: Record<LeftTab, string> = {
  camadas: "Camadas",
  chat: "IA",
  elementos: "Elementos",
  fonte: "Fonte",
  midia: "Mídia",
  paginas: "Páginas",
  telas: "Telas",
  texto: "Texto",
};
/** Largura da coluna de ícones (`.sbe-rail`): a largura guardada do painel esquerdo é sem ela. */
const RAIL_W = 72;

/** Indicador "o endereço já abre?" ao lado do salvamento. */
/**
 * Níveis da barra de cima: 1 tira domínio, selo do ar e texto do salvamento; 2 encurta os botões; 3 deixa
 * Anúncios só com a bolinha; 4 Publicar só com o foguete; 5 o nome da página vira só o globo (nome no title).
 * Até o 4, o nome da página precisa de pelo menos `TOP_CRUMB_MIN` px.
 */
const TOP_LEVELS = 5;
const TOP_CRUMB_MIN = 110;

const LIVE_PILL = {
  checking: {
    cls: "idle",
    hint: "verificando se o site já abre",
    text: "Verificando…",
  },
  live: { cls: "live", hint: "o site está no ar", text: "No ar" },
  no_dns: {
    cls: "wait",
    hint: "o DNS ainda está propagando; pode levar de minutos a algumas horas",
    text: "Aguardando DNS",
  },
  no_site: {
    cls: "wait",
    hint: "o DNS já aponta para o servidor; o HTTPS está sendo ativado",
    text: "Ativando HTTPS",
  },
} as const;

const DEVICES: {
  icon: "monitor" | "smartphone" | "tablet";
  id: Device;
  label: string;
}[] = [
  { icon: "monitor", id: "desktop", label: "Desktop" },
  { icon: "tablet", id: "tablet", label: "Tablet" },
  { icon: "smartphone", id: "mobile", label: "Celular" },
];

interface History {
  future: Site[];
  past: Site[];
  present: Site;
}

const isTyping = (t: EventTarget | null) =>
  t instanceof HTMLInputElement ||
  t instanceof HTMLTextAreaElement ||
  t instanceof HTMLSelectElement ||
  (t instanceof HTMLElement && t.isContentEditable);

const ITEM_NAMES: Record<string, string> = {
  A: "link",
  BUTTON: "botão",
  H1: "título",
  H2: "título",
  H3: "título",
  H4: "título",
  IFRAME: "vídeo",
  IMG: "imagem",
  P: "texto",
  SPAN: "texto",
  SVG: "ícone",
  VIDEO: "vídeo",
};
const itemName = (el: HTMLElement) =>
  el.classList.contains("sb-post-media")
    ? "mídia"
    : el.hasAttribute("data-sb-lottie")
      ? "animação"
      : (ITEM_NAMES[el.tagName.toUpperCase()] ??
        (wrappedVideo(el) ? "vídeo" : isDrawnIcon(el) ? "ícone" : "área"));

/** Imagem, vídeo ou player dentro da moldura da mídia de um post. */
const MEDIA_IN_FRAME = "img,video,iframe";

/** Espaço de imagem ainda sem arquivo no bloco "Imagem": também recebe alças, para já dar o tamanho antes de enviar. */
const isEmptyImage = (el: Element | null | undefined): el is HTMLElement =>
  el instanceof HTMLElement &&
  el.classList.contains("sb-img-empty") &&
  Boolean(el.closest(".sb-image,[data-sb-frame]"));

/**
 * Largura em % do espaço do elemento (0,1 de precisão). Não passa de `cap` (100 = o espaço todo); as alças de texto e
 * caixas deixam passar disso (mais largo que a coluna, até a largura da página).
 */
const resizeWidth = (w: number, maxW: number, cap = 100): number =>
  maxW > 0 ? Math.min(cap, Math.round((w / maxW) * 1000) / 10) : 100;

/** Proporção largura ÷ altura do corte, entre 0,1 e 10 (logos largos passam de 4:1). */
const resizeRatio = (w: number, h: number): number =>
  Math.round(Math.min(10, Math.max(0.1, w / Math.max(1, h))) * 100) / 100;

/** O bloco de verdade que contém o elemento (um `<a>` em volta da imagem é "inline" e não serve de medida). */
function layoutParent(el: HTMLElement): HTMLElement | null {
  let p = el.parentElement;
  while (p && getComputedStyle(p).display.startsWith("inline"))
    p = p.parentElement;
  return p;
}

/**
 * Base do `%` da largura do item, em px do site: o que o CSS usa de verdade (a célula da grade, a coluna, a caixa de
 * dentro), medido pondo 25% e 75%. `null` quando a caixa em volta acompanha o próprio item (caixa solta ou absoluta,
 * como o logo do Portal; item de flex sem largura): aí o `%` é circular — o item pulava de tamanho ao arrastar — e a
 * largura vai em px. A coluna de grade que só cresce com o item em px (o mínimo do conteúdo) e não encolhe com ele
 * não conta como acompanhar. `frameZoom` é o zoom do canvas.
 */
function percentBase(el: HTMLElement, frameZoom: number): number | null {
  const parent = layoutParent(el);
  if (!parent) return null;
  const props = ["width", "min-width", "max-width", "flex-shrink"];
  const keep = props.map(prop => ({
    prio: el.style.getPropertyPriority(prop),
    prop,
    value: el.style.getPropertyValue(prop),
  }));
  const set = (prop: string, value: string) =>
    el.style.setProperty(prop, value, "important");
  const pw = parent.getBoundingClientRect().width;
  set("min-width", "0");
  set("max-width", "none");
  // Numa fileira flex cheia (o menu do zyrion) os 25% e 75% saíam espremidos, e a base, com metade do valor.
  set("flex-shrink", "0");
  set(
    "width",
    `${Math.round(el.getBoundingClientRect().width / frameZoom) + 41}px`
  );
  const same = () => Math.abs(parent.getBoundingClientRect().width - pw) <= 0.5;
  const grows = !same();
  // A coluna cresce com o item em px mas não encolhe com ele: o tamanho vem da grade (a coluna `fr` da foto), e só o
  // mínimo do conteúdo empurrava. Em % ela fica parada (a foto passa por cima da coluna, como no Canva), então vale %.
  set("width", "1px");
  const shrinks = !same();
  set("width", "175%");
  const wideStays = same();
  set("width", "25%");
  const a = el.getBoundingClientRect().width;
  set("width", "75%");
  const b = el.getBoundingClientRect().width;
  for (const { prio, prop, value } of keep) {
    if (value) el.style.setProperty(prop, value, prio);
    else el.style.removeProperty(prop);
  }
  if (grows && (shrinks || !wideStays)) return null;
  const base = ((b - a) * 2) / frameZoom;
  return base > 1 ? base : null;
}

/** Zoom do próprio item (a quina dos itens escala tudo junto): 1 sem zoom. */
const ownZoom = (el: HTMLElement): number => {
  const z = Number.parseFloat(getComputedStyle(el).zoom);
  return Number.isFinite(z) && z > 0 ? z : 1;
};

/** Proporção natural da imagem ou do vídeo de arquivo (0 se não dá para saber). */
const naturalRatio = (el: HTMLElement): number =>
  el instanceof HTMLImageElement && el.naturalWidth && el.naturalHeight
    ? el.naturalWidth / el.naturalHeight
    : el instanceof HTMLVideoElement && el.videoWidth && el.videoHeight
      ? el.videoWidth / el.videoHeight
      : 0;

/**
 * Elemento "clicável" sob o ponteiro: links e botões valem como um item só — um card de notícia (um `<a>` em volta da
 * imagem e do texto) é pego inteiro no 1º clique. Com o card (ou algo de dentro dele) já selecionado (`selected`), o
 * clique pega o que está dentro: o texto, a caixa do texto; no fundo do próprio card, continua o card.
 */

/**
 * Caixa que só embrulha outra caixa (um filho só, nenhum texto próprio) é a mesma coisa que ela na tela — ex.: a
 * faixa "Especial" do cabeçalho do Portal (sb-subbar > sb-container > link). Fica sempre a de fora, até o limite
 * do bloco: clicar em qualquer ponto da faixa pega o mesmo item, e excluir não some com "dois". Conteúdo (texto,
 * link, mídia) continua sendo pego sozinho.
 */

/**
 * Caixa (ou link) com um elemento só dentro, sem texto, cujo conteúdo é desenhado em outro lugar da tela — ex.: o logo
 * do cabeçalho do Portal (o link fica à esquerda, vazio, e a imagem dele aparece no centro). Na tela é uma coisa só: o
 * clique na caixa vazia pega o conteúdo, senão apareciam "link" e "imagem" e excluir o link sumia com o logo. Ícone
 * dentro de um botão (desenhado dentro dele) continua sendo o botão.
 */
function throughEmpty(el: HTMLElement): HTMLElement {
  let cur = el;
  for (let i = 0; i < 4; i++) {
    const kids = visualKids(cur);
    const kid = kids[0];
    if (kids.length !== 1 || !kid || ownText(cur)) break;
    const a = cur.getBoundingClientRect();
    const b = kid.getBoundingClientRect();
    const area = b.width * b.height;
    if (area <= 0) break;
    const ix = Math.min(a.right, b.right) - Math.max(a.left, b.left);
    const iy = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top);
    const overlap = Math.max(0, ix) * Math.max(0, iy);
    if (overlap >= area / 2) break;
    cur = kid;
  }
  return cur;
}

/** As duas caixas ocupam o mesmo lugar na tela (diferença de até 3 px). */
const sameRect = (x: HTMLElement, y: HTMLElement): boolean => {
  const a = x.getBoundingClientRect();
  const b = y.getBoundingClientRect();
  return (
    Math.abs(a.left - b.left) <= 3 &&
    Math.abs(a.top - b.top) <= 3 &&
    Math.abs(a.right - b.right) <= 3 &&
    Math.abs(a.bottom - b.bottom) <= 3
  );
};

function outerBox(el: HTMLElement, block: HTMLElement): HTMLElement {
  if (!isBox(el)) return el;
  let cur = el;
  for (let p = cur.parentElement; p && p !== block; p = cur.parentElement) {
    const kids = visualKids(p);
    if (kids.length !== 1 || !isBox(p) || p.classList.contains("sb-free"))
      break;
    // Caixa pintada (o cartão laranja) dentro de uma maior que não é ela na tela: o item é a pintada. Subindo, o clique
    // no cartão pegava a área invisível em volta, com as alças soltas longe da borda dele.
    if (showsOwnBox(getComputedStyle(cur)) && !sameRect(cur, p)) break;
    cur = p as HTMLElement;
  }
  return cur;
}

/**
 * O arrasto leva o item já selecionado (e não o que está sob o ponteiro)? Só quando o ponteiro está nele mesmo: no
 * fundo dele, ou num link/card em volta (que o clique trataria como ele). Agarrar algo de DENTRO do selecionado —
 * o título de uma caixa, o ícone de um cartão — leva só esse item, como o clique: com a caixa selecionada, arrastar o
 * título não pode trazer a caixa inteira com tudo o que tem dentro.
 *
 * O que, num clique sem nada selecionado, já daria o próprio selecionado também o leva: o texto ou o ícone de um
 * link ou botão, o resumo de um card que é link, o vídeo da coluna que só o embrulha. É nele que a pessoa clicou para
 * selecionar; agarrar no mesmo ponto não pode levar só o de dentro (o texto saía do botão, a moldura ficava para trás).
 */
function dragsSelected(
  selected: HTMLElement | null | undefined,
  picked: HTMLElement,
  start: HTMLElement
): boolean {
  if (!selected?.contains(start)) return false;
  if (picked === selected || !selected.contains(picked)) return true;
  return pickElement(start, null) === selected;
}

/** Item solto de dentro do que está sendo movido, que fica no lugar (ver `looseKids`). */
interface StayingKid {
  base: Offset;
  basis: ToTranslate;
  block: string;
  el: HTMLElement;
  off: Offset;
  /** Caminho no bloco; vazio quando o item é um bloco (a coluna de um bloco de colunas). */
  path: string;
}

/**
 * Itens de dentro de `el` que ficam no lugar quando ele é movido: os filhos que o clique pega sozinhos (o título, os
 * cartões e o botão de uma caixa com fundo, borda ou sombra). Arrastar a caixa leva só a caixa; a caixa invisível
 * (`showsOwnBox`) leva tudo o que tem dentro — itens só andam juntos agrupados (Agrupar) ou
 * na seleção múltipla, como no Canva. Vão junto o que é parte do item: o texto e a formatação de um texto ou link, o
 * ícone de um botão, o conteúdo de um card que é link, a caixa que só embrulha outra (o clique pega a de fora), e o
 * que está em linha no texto (o `translate` não vale nele). Um bloco movido leva tudo o que tem. Quem usa o `translate`
 * para outra coisa (centralizar, subir no hover, parallax) também vai junto: ver `stayingKids`.
 */
function looseKids(el: HTMLElement): HTMLElement[] {
  if (el.hasAttribute("data-block-id") || ownText(el)) return [];
  // Caixa que corta o que sai dela (cartão de cantos arredondados, carrossel): é a moldura do que tem dentro, e o que
  // ficasse para trás sumiria cortado.
  const cs = getComputedStyle(el);
  if (cs.overflowX !== "visible" || cs.overflowY !== "visible") return [];
  // Caixa invisível (a "área" que só junta título, texto e botão): sozinha não aparece, então leva tudo junto.
  if (!showsOwnBox(cs)) return [];
  return visualKids(el).filter(k => {
    const display = getComputedStyle(k).display;
    if (display === "inline" || display === "contents") return false;
    const pick = pickElement(k, null);
    return Boolean(pick && (pick === k || k.contains(pick)));
  });
}

/** Item de dentro de uma caixa que está mudando de tamanho: fica no lugar e do tamanho que tem. */
interface HeldKid {
  base: Offset;
  before: { prio: string; prop: string; value: string }[];
  block: string;
  /** Largura e altura (px do CSS) que ele tinha. */
  css: { h: number; w: number };
  el: HTMLElement;
  inline: boolean;
  own: ToTranslate;
  path: string;
  /** O que gravar quando ele teve de ser segurado. */
  patch?: Record<string, string>;
  rect: DOMRect;
}

/**
 * O que está dentro de uma caixa pintada e fica parado quando as alças mudam a caixa, como no Canva (lá a caixa e o que
 * está em cima dela são itens separados). O véu que cobre a caixa inteira faz parte dela e acompanha.
 */
const kidsToHold = (el: HTMLElement): HTMLElement[] => {
  const box = el.getBoundingClientRect();
  return visualKids(el).filter(k => {
    const cs = getComputedStyle(k);
    if (cs.display === "contents") return false;
    const r = k.getBoundingClientRect();
    return !(
      cs.position === "absolute" &&
      r.width >= box.width * 0.95 &&
      r.height >= box.height * 0.95
    );
  });
};

/**
 * Caixa que carrega itens que o clique pega sozinhos (a área com fundo e o título, o texto e o botão dentro dela): a
 * quina muda o tamanho só dela, como no Canva — o que está dentro não cresce junto (só itens agrupados crescem juntos).
 * Texto, botão, link (o card que é link) e mídia escalam inteiros pela quina, como um item só.
 */
function holdsItems(el: HTMLElement): boolean {
  if (el.hasAttribute("data-block-id") || ownText(el)) return false;
  // Caixa pintada que é link (a caixa azul com o texto dentro): uma forma com texto, como no Canva — o canto muda a
  // caixa e o texto fica do tamanho dele.
  if (el.matches("a") && paintsOwnBox(getComputedStyle(el)))
    return visualKids(el).some(k => getComputedStyle(k).display !== "inline");
  // Cartão em `<figure>` ou `<li>` (depoimento, item de lista com foto e texto): é caixa como qualquer outra.
  const card = el.matches("figure,li") && paintsOwnBox(getComputedStyle(el));
  if (el.matches(CONTENT_TAGS) && !card) return false;
  // O clique num embrulho (a coluna com uma grade só dentro) devolve a própria caixa: os itens estão mais para dentro.
  const has = (box: HTMLElement, depth: number): boolean =>
    visualKids(box).some(k => {
      const pick = pickElement(k, null);
      if (pick === el) return depth < 4 && !ownText(k) && has(k, depth + 1);
      return Boolean(pick && (pick === k || k.contains(pick)));
    });
  return has(el, 0);
}

/**
 * Link ou destaque em linha que é o texto inteiro de um título, parágrafo ou item de lista (`h3 > a`): a quina escala o
 * título. Escalar só o que está em linha mudaria a altura da linha e empurraria o que vem embaixo.
 */
function wholeText(el: HTMLElement): HTMLElement {
  // Célula ou linha de tabela não cresce sozinha (a coluna inteira vai junto): a quina escala a tabela, como no Canva.
  const table = el.matches("td,th,tr,thead,tbody,tfoot")
    ? el.closest<HTMLElement>("table")
    : null;
  if (table && !table.hasAttribute("data-block-id")) return table;
  // Destaque que começa no meio de uma linha e continua na de baixo: não é uma caixa, e virar uma tirava as palavras
  // da primeira linha. A quina escala o texto inteiro.
  const rects =
    getComputedStyle(el).display === "inline" ? el.getClientRects() : [];
  if (
    rects.length > 1 &&
    rects[0].left > rects[rects.length - 1].left + 2 &&
    !visualKids(el).some(k => !getComputedStyle(k).display.startsWith("inline"))
  ) {
    const text = layoutParent(el);
    if (text?.matches("h1,h2,h3,h4,h5,h6,p,li")) return text;
  }
  let cur = el;
  while (getComputedStyle(cur).display === "inline") {
    const p = cur.parentElement;
    if (
      !p?.matches("h1,h2,h3,h4,h5,h6,p,li,span") ||
      p.hasAttribute("data-block-id") ||
      ownText(p) ||
      visualKids(p).length !== 1
    )
      break;
    cur = p;
  }
  return cur;
}

/** Escala de um `transform` computado (`none` ou `matrix(…)`). */
function matrixScale(transform: string): number {
  if (transform === "none") return 1;
  const m = new DOMMatrixReadOnly(transform);
  return Math.hypot(m.a, m.b) || 1;
}

/** O item, ou algo em volta dele, está girado ou inclinado? */
function tilted(el: HTMLElement): boolean {
  for (let x: HTMLElement | null = el; x; x = x.parentElement) {
    if (x.classList.contains("sbe-frame")) return false;
    const cs = getComputedStyle(x);
    if (cs.rotate !== "none" && Number.parseFloat(cs.rotate) !== 0) return true;
    if (cs.transform === "none") continue;
    const m = new DOMMatrixReadOnly(cs.transform);
    if (!m.is2D || Math.abs(m.b) > 0.01 || Math.abs(m.c) > 0.01) return true;
  }
  return false;
}

/** Altura de verdade ÷ altura do retângulo na tela (1, menos em item inclinado — ver `outerScale`). */
const tiltedHeight = (el: HTMLElement, h: number): number =>
  tilted(el) && el.offsetHeight > 0 && h > 0
    ? (el.offsetHeight * ownZoom(el)) / h
    : 1;

/**
 * Escala do que está em volta do item: `zoom` (o cartão que a quina já escalou) e `transform` (o slide menor do
 * carrossel). Junto do zoom do canvas, converte px da tela em px do item; sem ela a quina oposta escorregava. Item
 * inclinado (o mosaico torto do Grana na Hora): o retângulo na tela não é o tamanho dele, então vale a razão entre os
 * dois (`zoom` é o do canvas).
 */
function outerScale(el: HTMLElement, zoom: number): number {
  let scale = 1;
  if (tilted(el) && el.offsetWidth > 0)
    return (
      el.getBoundingClientRect().width / zoom / (el.offsetWidth * ownZoom(el))
    );
  for (let x = el.parentElement; x; x = x.parentElement) {
    if (x.classList.contains("sbe-frame")) break;
    const cs = getComputedStyle(x);
    scale *= ownZoom(x);
    scale *= matrixScale(cs.transform);
    if (cs.scale !== "none") scale *= Number.parseFloat(cs.scale) || 1;
  }
  return scale > 0.05 ? scale : 1;
}

/**
 * Desliga a transição do item enquanto a alça mede e muda o tamanho: num cartão com `transition: all` a medida saía no
 * meio da animação, e o espaço devolvido aos vizinhos (e a quina parada) ficava errado. A página também deixa de
 * receber o ponteiro: o efeito de passar o mouse (o cartão que sobe 4 px, o play que cresce 10%) entrava na medida e
 * ficava gravado como deslocamento. O mesmo vale para o "mouse em cima" que o editor mantém em volta do selecionado
 * (`HOVER_CLASS`) quando ele aumenta ou encolhe o item: enquanto arrasta, vale o `transform` normal. Só o que o hover
 * desloca (o texto que sobe 50 px ao aparecer) fica como está na tela. Devolve como religar.
 */
function stopTransition(el: HTMLElement): () => void {
  const value = el.style.getPropertyValue("transition");
  const prio = el.style.getPropertyPriority("transition");
  el.style.setProperty("transition", "none", "important");
  const frame = el.closest<HTMLElement>(".sbe-frame");
  if (frame) frame.style.pointerEvents = "none";
  const hovered: Element[] = [];
  for (let x: Element | null = el; x && x !== frame; x = x.parentElement)
    if (x.classList.contains(HOVER_CLASS)) hovered.push(x);
  const shape = getComputedStyle(el).transform;
  for (const x of hovered) x.classList.remove(HOVER_CLASS);
  const plain = getComputedStyle(el).transform;
  for (const x of hovered) x.classList.add(HOVER_CLASS);
  const transform = el.style.getPropertyValue("transform");
  const transformPrio = el.style.getPropertyPriority("transform");
  const reshape = plain !== shape;
  if (reshape)
    el.style.setProperty(
      "transform",
      Math.abs(matrixScale(plain) - matrixScale(shape)) > 0.001 ? plain : shape,
      "important"
    );
  // Só depois de o estilo gravado estar na tela: senão o item "voltava" e animava até o tamanho novo ao soltar.
  return () => {
    frame?.style.removeProperty("pointer-events");
    if (reshape) {
      if (transform)
        el.style.setProperty("transform", transform, transformPrio);
      else el.style.removeProperty("transform");
    }
    requestAnimationFrame(() =>
      requestAnimationFrame(() => {
        if (value) el.style.setProperty("transition", value, prio);
        else el.style.removeProperty("transition");
      })
    );
  };
}

/** Linha de um título feita de trechos (`<span>linha<br></span>`): a quebra está dentro do trecho, no fim dele. */
function endsWithBreak(el: HTMLElement): boolean {
  let last = el.lastChild;
  while (last && last.nodeType !== 1 && !last.textContent?.trim())
    last = last.previousSibling;
  return last instanceof HTMLBRElement;
}

/**
 * Moldura de uma foto: a caixa logo em volta que corta o que sai dela (`overflow`) e que a foto cobre inteira. `null`
 * se a foto está solta. Vale para qualquer template: card com cantos redondos, link da notícia, foto de fundo do card.
 */
function clipFrame(media: HTMLElement, block: HTMLElement): HTMLElement | null {
  const p = media.parentElement;
  if (
    !p ||
    p === block ||
    !block.contains(p) ||
    p.hasAttribute("data-block-id")
  )
    return null;
  const cs = getComputedStyle(p);
  if (cs.overflowX === "visible" && cs.overflowY === "visible") return null;
  const a = media.getBoundingClientRect();
  const b = p.getBoundingClientRect();
  const covers =
    a.left <= b.left + 1.5 &&
    a.top <= b.top + 1.5 &&
    a.right >= b.right - 1.5 &&
    a.bottom >= b.bottom - 1.5;
  return covers && b.width > 1 && b.height > 1 ? p : null;
}

/**
 * Item de fileira flex com `flex-basis` ou `flex-grow` do template (a caixa de 50% do zyrion): a largura gravada pela
 * alça não valia, e o canto só mudava a altura. Solta os dois enquanto arrasta; `null` se não precisa.
 */
function freeFlex(
  el: HTMLElement,
  zoom: number,
  own: number
): { patch: Record<string, string>; restore: () => void } | null {
  const parent = el.parentElement;
  if (!parent) return null;
  const pcs = getComputedStyle(parent);
  if (!pcs.display.includes("flex") || pcs.flexDirection.startsWith("column"))
    return null;
  const cs = getComputedStyle(el);
  const patch: Record<string, string> = {};
  if (cs.flexBasis !== "auto") patch.flexBasis = "auto";
  if (Number.parseFloat(cs.flexGrow) > 0) patch.flexGrow = "0";
  if (!Object.keys(patch).length) return null;
  const before = ["width", "flex-basis", "flex-grow"].map(prop => ({
    prio: el.style.getPropertyPriority(prop),
    prop,
    value: el.style.getPropertyValue(prop),
  }));
  // A largura de agora fica (o `width` do template, que o `flex-basis` escondia, faria o item pular).
  const w = el.getBoundingClientRect().width / zoom / own;
  el.style.setProperty("width", `${w}px`, "important");
  el.style.setProperty("flex-basis", "auto", "important");
  if (patch.flexGrow) el.style.setProperty("flex-grow", "0", "important");
  return {
    patch,
    restore() {
      for (const { prio, prop, value } of before) {
        if (value) el.style.setProperty(prop, value, prio);
        else el.style.removeProperty(prop);
      }
    },
  };
}

/** Sem `flex-shrink: 0`, a fileira flex espremeria o item de volta? (medido com a largura da alça já posta) */
function shrinksBack(el: HTMLElement): boolean {
  const w = el.getBoundingClientRect().width;
  el.style.setProperty("flex-shrink", "1", "important");
  const back = Math.abs(el.getBoundingClientRect().width - w) > 0.5;
  el.style.setProperty("flex-shrink", "0", "important");
  return back;
}

/** Topo no layout (sem `translate` nem animação), em px da tela sem o zoom do canvas. */
const layoutTop = (el: HTMLElement): number => {
  let top = 0;
  for (
    let x: HTMLElement | null = el;
    x;
    x = x.offsetParent as HTMLElement | null
  )
    top += x.offsetTop;
  return top;
};

/** Mosaico em colunas (`column-count`) em volta do item. */
function columnsAround(el: HTMLElement): HTMLElement | null {
  for (let x = el.parentElement; x; x = x.parentElement) {
    if (x.hasAttribute("data-block-id")) break;
    if (getComputedStyle(x).columnCount !== "auto") return x;
  }
  return null;
}

/**
 * Trecho em linha (`inline`) que a alça vai mudar: vira caixa enquanto arrasta. Devolve o que vai para o estilo. A linha
 * de título com a quebra dentro vira `block`: em `inline-block` a quebra sumia e a linha de baixo subia para o lado.
 */
function boxInline(
  el: HTMLElement,
  parent: HTMLElement,
  /** Px da tela por px do item, sem o zoom dele. */
  view: number
): Record<string, string> {
  // Link em volta de um título (`a > h2`): já ocupa a linha toda, e as margens do título continuam valendo para fora.
  if (
    visualKids(el).some(k => !getComputedStyle(k).display.startsWith("inline"))
  ) {
    el.style.setProperty("display", "block", "important");
    return { display: "block" };
  }
  if (!endsWithBreak(el)) {
    // Em mais de uma linha, a caixa ocuparia a largura disponível: fica com a do texto que se vê.
    const w =
      el.getClientRects().length > 1
        ? el.getBoundingClientRect().width / view / ownZoom(el)
        : 0;
    el.style.setProperty("display", "inline-block", "important");
    if (w) el.style.setProperty("width", `${Math.ceil(w)}px`, "important");
    return { display: "inline-block" };
  }
  const align = getComputedStyle(parent).textAlign;
  el.style.setProperty("display", "block", "important");
  el.style.setProperty("width", "fit-content", "important");
  const center = align.includes("center");
  if (!(center || align.includes("right") || align === "end"))
    return { display: "block" };
  el.style.setProperty("margin-left", "auto", "important");
  if (center) el.style.setProperty("margin-right", "auto", "important");
  return { display: "block", margin: center ? "0 auto" : "0 0 0 auto" };
}

/** Largura mínima do template (`min-width: 240px`): segurava a largura e a quina só mudava a altura. */
const hasMinWidth = (el: HTMLElement): boolean =>
  Number.parseFloat(getComputedStyle(el).minWidth) > 0;

/** O que vem logo depois do item no fluxo (o irmão de baixo, ou o de um dos de fora, até o próximo bloco). */
function nextInFlow(el: HTMLElement): HTMLElement | null {
  for (let x: HTMLElement | null = el; x; x = x.parentElement) {
    if (x.classList.contains("sbe-frame")) return null;
    for (let n = x.nextElementSibling; n; n = n.nextElementSibling) {
      if (!(n instanceof HTMLElement) || n.matches("style,script,link"))
        continue;
      const pos = getComputedStyle(n).position;
      if (pos !== "absolute" && pos !== "fixed" && n.offsetHeight > 0) return n;
    }
  }
  return null;
}

/**
 * Lugar do item no layout enquanto as alças mudam o tamanho dele, para ele crescer ou encolher sem mexer em nada em
 * volta, como no Canva. Dois motivos faziam os vizinhos mudarem:
 * - **Esticado pela linha** (item de grade ou de fileira flex com `stretch`, como a área, a caixa azul e as fotos do
 *   Resolvit): a altura é a da linha, então o canto só mudava a largura. Ele passa a `align-self: flex-start`.
 * - **A linha acompanha o item**: crescendo, a linha da grade (e todo vizinho esticado nela) crescia junto; encolhendo,
 *   encolhia. A diferença volta na margem de baixo (e na da direita, numa fileira) — `footprint`, só em tela larga.
 *   Fora de grade e fileira a margem pode se juntar com a da caixa de fora (margin collapsing, a foto da faixa do
 *   Resolvit): a margem é corrigida medindo o que vem depois (`nextInFlow`) até ele voltar ao lugar.
 * Mosaico em colunas (`column-count`): as colunas são justas, e uma fração de pixel a mais empurra o último cartão para
 * a coluna do lado. Lá a conta é conferida pelos outros cartões, e o cartão que não caberia no fim da coluna cresce por cima (margem de
 * cima negativa, com o `translate` da quina parada trazendo ele de volta).
 * `own` é o zoom do próprio item (margens em px dele).
 */
function keepPlace(
  el: HTMLElement,
  zoom: number,
  own: number,
  fixed: "center" | "left" | "right",
  /** Topo do que vem depois, medido antes de o item em linha virar `inline-block`. */
  nextTop?: number,
  /** O item já tem margem à direita guardada pelas alças (`savedSideMargin`): ela continua valendo. */
  sideMargin = false
) {
  const parent = el.parentElement;
  const pcs = parent ? getComputedStyle(parent) : null;
  const row = Boolean(
    pcs &&
      (pcs.display.includes("grid") ||
        (pcs.display.includes("flex") &&
          !pcs.flexDirection.startsWith("column")))
  );
  const props = ["align-self", "margin-bottom", "margin-right", "margin-top"];
  const before = props.map(prop => ({
    prio: el.style.getPropertyPriority(prop),
    prop,
    value: el.style.getPropertyValue(prop),
  }));
  const r0 = el.getBoundingClientRect();
  const cs = getComputedStyle(el);
  const mb0 = Number.parseFloat(cs.marginBottom) || 0;
  const mr0 = Number.parseFloat(cs.marginRight) || 0;
  const mt0 = Number.parseFloat(cs.marginTop) || 0;
  const ml0 = Number.parseFloat(cs.marginLeft) || 0;
  // Por cima da página (`absolute`): não ocupa lugar, não há o que devolver.
  const loose = cs.position === "absolute" || cs.position === "fixed";
  // Pelo estilo, não pela medida: o mais alto da linha não parece esticado, mas esticaria assim que diminuísse.
  const self = cs.alignSelf === "auto" ? pcs?.alignItems : cs.alignSelf;
  const stretched = row && !loose && (self === "normal" || self === "stretch");
  // Em linha com o texto (botão, preço riscado): cresce para cima da linha de base também, então a margem de cima entra.
  const inline = !row && cs.display.startsWith("inline");
  // Centralizado (margens automáticas): a largura não empurra ninguém; a margem da direita tiraria ele do centro.
  // Fora de fileira, só quando a caixa em volta tem a largura do conteúdo (a legenda do zyrion acompanhava o título).
  let sideways = sideMargin || ((row || inline) && fixed !== "center");
  const cell = Boolean(parent?.matches("td,th"));
  const pw0 = parent?.getBoundingClientRect().width ?? 0;
  const ph0 = parent?.getBoundingClientRect().height ?? 0;
  const after = row || inline || loose ? null : nextInFlow(el);
  const after0 = nextTop ?? (after ? layoutTop(after) : 0);
  const columns = row || inline || loose ? null : columnsAround(el);
  const cards = columns
    ? ([...columns.children] as HTMLElement[])
        .filter(c => c !== el && c instanceof HTMLElement)
        .map(c => ({ c, left: c.offsetLeft, top: c.offsetTop }))
    : [];
  const cardsMoved = () =>
    cards.some(
      ({ c, left, top }) =>
        Math.abs(c.offsetLeft - left) > 1 || Math.abs(c.offsetTop - top) > 1
    );
  const px = (n: number) => `${Math.floor(n * 100) / 100}px`;
  const put = (side: "bottom" | "right" | "top", n: number) =>
    el.style.setProperty(`margin-${side}`, px(n), "important");
  /** Zera `error` mexendo na margem `side`; enquanto mudar não faz efeito, o passo dobra. Sem acerto, fica o de antes. */
  const settle = (
    side: "bottom" | "right" | "top",
    from: number,
    error: () => number
  ): number => {
    let n = from;
    let prev = Number.NaN;
    let gain = 1;
    for (let k = 0; k < 12; k++) {
      const err = error();
      if (Math.abs(err) < 0.3) return n;
      gain = Math.abs(err - prev) < 0.05 ? gain * 2 : 1;
      prev = err;
      n -= err * gain;
      put(side, n);
    }
    if (Math.abs(error()) < 1) return n;
    put(side, from);
    return from;
  };
  let value: string | undefined;
  return {
    /** Depois de mudar o tamanho: tira o esticar e devolve o espaço de antes. `z`: zoom do item agora (a quina escala). */
    hold(z = own) {
      if (loose) return;
      if (stretched)
        el.style.setProperty("align-self", "flex-start", "important");
      put("bottom", mb0);
      if (inline) put("top", mt0);
      if (sideways) put("right", mr0);
      const r = el.getBoundingClientRect();
      const pw = parent?.getBoundingClientRect().width ?? 0;
      if (!row && fixed !== "center" && Math.abs(pw - pw0) > 0.5)
        sideways = true;
      // A escala aumenta também as margens fixas da esquerda e de cima (`auto` se ajusta sozinha).
      const now = getComputedStyle(el);
      const extra = (margin: string, was: number) => {
        const n = Number.parseFloat(margin) || 0;
        return Math.abs(n - was) < 0.5 ? was * (z - own) : 0;
      };
      const dh = (r0.height - r.height) / zoom;
      let right =
        (mr0 * own + (r0.width - r.width) / zoom - extra(now.marginLeft, ml0)) /
        z;
      if (sideways) put("right", right);
      // Coluna de tabela: a largura dela sai de uma conta do navegador com todas as células, então corrige medindo.
      if (cell && !row) {
        sideways = true;
        put("right", right);
        right = settle(
          "right",
          right,
          () => ((parent?.getBoundingClientRect().width ?? 0) - pw0) / zoom / z
        );
      }
      let b =
        (mb0 * own + (inline ? dh * 0.3 : dh - extra(now.marginTop, mt0))) / z;
      put("bottom", b);
      let t = (mt0 * own + dh * 0.7) / z;
      let over = false;
      if (columns) {
        // A altura equilibrada das colunas sai da mais alta: nem a mais nem a menos. Fica o valor que não move ninguém.
        const exact = b;
        el.style.removeProperty("margin-top");
        for (const d of [0, 0.02, -0.02, 0.05, -0.05, -0.1, -0.3]) {
          b = exact + d;
          put("bottom", b);
          if (!cardsMoved()) break;
        }
        if (cardsMoved()) {
          t = (mt0 * own + dh) / z - 0.1;
          put("bottom", mb0);
          put("top", t);
          over = !cardsMoved();
          if (over) b = mb0;
          else {
            put("bottom", b);
            el.style.removeProperty("margin-top");
          }
        }
      } else if (inline) {
        // Quanto da diferença fica embaixo da linha de base muda com a fonte: tenta até a linha voltar à altura dela.
        const off = () =>
          ((parent?.getBoundingClientRect().height ?? 0) - ph0) / zoom / z;
        for (const share of [0.3, 0.22, 0.15, 0.08, 0]) {
          b = (mb0 * own + dh * share) / z;
          put("bottom", b);
          t = (mt0 * own + dh * (1 - share)) / z;
          put("top", t);
          t = settle("top", t, off);
          if (Math.abs(off()) < 0.5) break;
        }
      } else if (after) {
        // Margem que se junta com a de fora: corrige pelo que vem depois (a conta acima já resolve quase sempre).
        b = settle("bottom", b, () => (layoutTop(after) - after0) / z);
      }
      value = [
        px(b),
        ...(sideways || inline || over ? [px(sideways ? right : mr0)] : []),
        ...(inline || over ? [px(t)] : []),
      ].join(" ");
    },
    /** O que vai para o estilo gravado. */
    patch(): Record<string, string | undefined> {
      return {
        ...(stretched ? { alignSelf: "flex-start" } : {}),
        ...(loose ? {} : { footprint: value }),
      };
    },
    restore() {
      for (const { prio, prop, value: v } of before) {
        if (v) el.style.setProperty(prop, v, prio);
        else el.style.removeProperty(prop);
      }
    },
  };
}

/**
 * Caixa invisível que só embrulha itens (a "área" com título, texto e botão, ou a faixa larga em volta de um botão):
 * sem fundo, borda nem sombra, sem texto próprio. Na tela ela não existe — mostrar a moldura dela dava a entender um
 * grupo que ninguém criou.
 */
function clearGroup(el: HTMLElement, block: HTMLElement): boolean {
  if (el === block || !block.contains(el) || ownText(el)) return false;
  // Um desenho (SVG) não é caixa: o clique na parte vazada dele subia para a área em volta, e o ícone não era pego.
  if (el.matches("a,button,svg,svg *,.sb-free,[data-block-id]")) return false;
  if (visualKids(el).length < 1) return false;
  return !showsOwnBox(getComputedStyle(el));
}

/** Ocupa o bloco inteiro (o destaque de tela cheia que é um carrossel). */
const fillsBlock = (el: HTMLElement, block: HTMLElement): boolean => {
  const a = el.getBoundingClientRect();
  const b = block.getBoundingClientRect();
  return a.width > b.width - 8 && a.height > b.height - 8;
};

/** Corta o que passa dos lados (a fileira que rola, o carrossel). */
const clipsSides = (el: HTMLElement): boolean =>
  getComputedStyle(el).overflowX !== "visible";

/**
 * Carrossel em volta de `from` (sem sair do bloco): fileira que rola para o lado, ou janela com os cartões passando da
 * borda, ou o que o script do site liga (`data-sb-nav`). Os cartões cobrem ele inteiro, então no canvas só se pegava um
 * cartão de cada vez, e a área dele aparecia só nas Camadas. As setas que flutuam por cima entram junto: vale a caixa
 * que embrulha a fileira e elas.
 */
function carouselOf(from: HTMLElement, block: HTMLElement): HTMLElement | null {
  const isCarousel = (x: HTMLElement): boolean => {
    const w = x.getBoundingClientRect();
    if (w.width < 160 || w.height < 40) return false;
    if (x.hasAttribute("data-sb-nav")) return true;
    if (!clipsSides(x)) return false;
    // Janela com a trilha dentro (e, no letreiro, o grupo dentro da trilha): os cartões estão mais abaixo.
    let kids = visualKids(x);
    for (let depth = 0; kids.length === 1 && depth < 3; depth++)
      kids = visualKids(kids[0]);
    const cards = kids
      .filter(k => getComputedStyle(k).position !== "absolute")
      .map(k => k.getBoundingClientRect())
      .filter(k => k.width >= 40 && k.height >= 40);
    if (cards.length < 2) return false;
    const sameRow = cards.every(
      k => k.top < cards[0].bottom && k.bottom > cards[0].top
    );
    return (
      sameRow && cards.some(k => k.right > w.right + 8 || k.left < w.left - 8)
    );
  };
  for (
    let x: HTMLElement | null = from;
    x && x !== block && block.contains(x);
    x = x.parentElement
  ) {
    if (!isCarousel(x)) continue;
    // A janela dos cartões, sem as setas e as bolinhas: vale o carrossel que o script liga, com elas.
    const nav = x.closest<HTMLElement>("[data-sb-nav]");
    if (nav && nav !== x && nav !== block && block.contains(nav)) x = nav;
    const p = x.parentElement;
    if (!p || p === block || p.hasAttribute("data-block-id")) return x;
    const others = visualKids(p).filter(k => k !== x);
    const a = x.getBoundingClientRect();
    const b = p.getBoundingClientRect();
    return others.length > 0 &&
      others.every(k => getComputedStyle(k).position === "absolute") &&
      Math.abs(a.width - b.width) < 8 &&
      Math.abs(a.height - b.height) < 8
      ? p
      : x;
  }
  return null;
}

/**
 * Caixa invisível (`clearGroup`, a "área" que junta título, texto e botão) na tela: ela e tudo o que carrega, como um
 * grupo no Canva. Mover só o botão para fora dela deixava a moldura da área parada no lugar antigo, longe do que ela
 * leva (arrastar a área leva tudo junto). `null`: não é caixa invisível, ou o que ela leva já está dentro dela.
 */
function groupRect(el: HTMLElement): DOMRect | null {
  const block = el.closest<HTMLElement>("[data-block-id]");
  // A fileira do carrossel corta os cartões que passam dela: a moldura é a parte que se vê, não a fila inteira (que
  // passava da página e invadia o painel).
  if (!(block && clearGroup(el, block)) || clipsSides(el)) return null;
  const own = el.getBoundingClientRect();
  let left = own.left;
  let top = own.top;
  let right = own.right;
  let bottom = own.bottom;
  const add = (box: HTMLElement, depth: number) => {
    for (const k of visualKids(box)) {
      const cs = getComputedStyle(k);
      if (cs.display === "none" || cs.visibility === "hidden") continue;
      // Caixa invisível dentro de outra: vale o que ela carrega.
      if (depth < 4 && clearGroup(k, block) && !clipsSides(k)) {
        add(k, depth + 1);
        continue;
      }
      const r = k.getBoundingClientRect();
      if (r.width < 1 && r.height < 1) continue;
      left = Math.min(left, r.left);
      top = Math.min(top, r.top);
      right = Math.max(right, r.right);
      bottom = Math.max(bottom, r.bottom);
    }
  };
  add(el, 0);
  const grew =
    left < own.left - 0.5 ||
    top < own.top - 0.5 ||
    right > own.right + 0.5 ||
    bottom > own.bottom + 0.5;
  return grew ? new DOMRect(left, top, right - left, bottom - top) : null;
}

/** Ocupa algum lugar na tela, ele ou algo dentro dele (`display: contents` não tem caixa própria). */
function hasArea(el: Element): boolean {
  const r = el.getBoundingClientRect();
  if (r.width > 0 && r.height > 0) return true;
  // Foto que ainda não carregou: tem lugar, só não tem tamanho.
  if (el.matches("img,video,iframe")) return el.checkVisibility();
  return visualKids(el).some(hasArea);
}

/** Retângulo do item na tela; a caixa invisível envolve o que ela carrega (`groupRect`). */
const itemRect = (el: HTMLElement): DOMRect =>
  groupRect(el) ?? el.getBoundingClientRect();

/**
 * O ponteiro está no espaço vazio de uma caixa invisível (`clearGroup`)? Então é fundo, como no Canva: o clique e o
 * passar do mouse pegam o que está em volta e se vê (o cartão, ou a seção), não a caixa invisível. O que está dentro
 * dela continua sendo pego sozinho; ela mesma ainda se seleciona pelas Camadas.
 */
function pastClearGroup(
  picked: HTMLElement,
  start: HTMLElement,
  block: HTMLElement
): HTMLElement {
  if (pickElement(start, null, false) !== start) return picked;
  if (!(picked === start || picked.contains(start))) return picked;
  // O ponteiro está em algo que se vê (o vídeo, uma imagem, um texto, uma caixa com fundo): não é espaço vazio. Sem
  // isso, clicar no vídeo de uma coluna invisível subia até a seção — o vídeo só se pegava pelas Camadas.
  if (
    start !== picked &&
    (start.matches("iframe,video,img,svg,canvas,picture") ||
      ownText(start) ||
      showsOwnBox(getComputedStyle(start)))
  )
    return picked;
  let cur = picked;
  while (clearGroup(cur, block) && cur.parentElement)
    cur = cur.parentElement as HTMLElement;
  if (cur === picked) return picked;
  if (cur === block) return block;
  // O fundo pintado que cobre a seção inteira (o fundo do hero) é a própria seção.
  const a = cur.getBoundingClientRect();
  const b = block.getBoundingClientRect();
  return a.width * a.height >= 0.8 * b.width * b.height
    ? block
    : outerBox(cur, block);
}

/**
 * `pastClearGroup` com o ponto do clique: no espaço vazio de uma caixa invisível que fica por cima de uma foto (o texto
 * sobre a foto de um cartão de "case"), a foto que se vê ali é o item — senão o clique subia até a seção. Só vale a
 * foto de dentro das caixas invisíveis atravessadas: o fundo decorativo da seção continua sendo a seção.
 */
function pastClearGroupAt(
  picked: HTMLElement,
  start: HTMLElement,
  block: HTMLElement,
  x: number,
  y: number
): HTMLElement {
  const el = pastClearGroup(picked, start, block);
  if (el === picked) return el;
  // O espaço entre os cartões do carrossel é o carrossel, não a seção.
  const carousel = carouselOf(start, block);
  if (carousel && el !== carousel && el.contains(carousel)) return carousel;
  let top = picked;
  while (
    top.parentElement &&
    top.parentElement !== block &&
    clearGroup(top.parentElement, block)
  )
    top = top.parentElement;
  const img = top === block ? null : imageAt(top, x, y);
  return img ? (pickElement(img, null) ?? el) : el;
}

/** O primeiro elemento com texto próprio dentro de `el` (ou o próprio `el`, se não houver). */
function firstTextElement(el: HTMLElement): HTMLElement {
  const walk = el.ownerDocument.createTreeWalker(el, NodeFilter.SHOW_TEXT);
  for (let n = walk.nextNode(); n; n = walk.nextNode())
    if ((n.textContent ?? "").trim() && n.parentElement) return n.parentElement;
  return el;
}

/**
 * Traço ou grupo de dentro de um desenho SVG (a seta de um card) é o desenho inteiro: o `<svg>` de fora, o mesmo
 * "ícone" da árvore de Camadas. Senão o clique pegava só o traço — a área de pegar era a linha fina da seta, e mover
 * deslocava o traço dentro do desenho (girado e escalado junto com ele), longe do cursor.
 */
function svgRoot(target: HTMLElement): HTMLElement {
  let svg = target.closest("svg");
  for (
    let up = svg?.parentElement?.closest("svg");
    up;
    up = up.parentElement?.closest("svg")
  )
    svg = up;
  return (svg as unknown as HTMLElement | null) ?? target;
}

/**
 * Caixa com fundo ou borda próprios dentro do bloco (o card roxo ao lado da foto): na tela é uma forma, e arrastar
 * nela move — como no Canva. O fundo do bloco, ou de uma caixa que ocupa quase o bloco todo, continua sendo espaço
 * vazio (dali o arrasto seleciona por área).
 */
function paintedShape(el: HTMLElement): boolean {
  const block = el.closest<HTMLElement>("[data-block-id]");
  if (!block || el === block || !paintsOwnBox(getComputedStyle(el)))
    return false;
  const a = el.getBoundingClientRect();
  const b = block.getBoundingClientRect();
  return a.width * a.height < 0.8 * b.width * b.height;
}

function pickElement(
  start: HTMLElement,
  selected?: HTMLElement | null,
  /** `false`: a caixa exata (para saber se o clique foi no fundo vazio), sem juntar as caixas que só embrulham. */
  collapse = true
): HTMLElement | null {
  const target = svgRoot(start);
  const block = target.closest<HTMLElement>("[data-block-id]");
  if (!block) return null;
  // A mídia do post e a moldura dela são um item só: mover, redimensionar e dar borda ou sombra valem para a
  // moldura inteira. Se valessem para o vídeo de dentro, sobraria uma "caixa" atrás dele (a moldura corta o que sai).
  const frame = target.closest<HTMLElement>(".sb-post-media");
  if (frame && block.contains(frame)) return frame;
  // O espaço de anúncio (o rótulo "Publicidade" e a caixa com a mídia) também é um item só. A caixa corta o que sai
  // dela: pegando o aviso ou a mídia de dentro, o arrasto movia só eles, cortados, e a caixa ficava no lugar.
  const ad = target.closest<HTMLElement>(".sb-ad");
  if (ad && ad !== block && block.contains(ad)) return ad;
  // Imagem dentro de link continua sendo a imagem (para poder redimensionar).
  if (target instanceof HTMLImageElement) return target;
  // Vídeo (iframe ou <video>) e as caixas que só o embrulham (a moldura, a coluna) são um item só: o clique, o passar
  // do mouse e o arrasto pegam a caixa de fora. Senão eram dois itens no mesmo lugar, e mover o vídeo deixava a
  // moldura para trás.
  if (collapse && target.matches("iframe,video")) {
    const up = target.parentElement;
    return up &&
      up !== block &&
      block.contains(up) &&
      visualKids(up).length === 1 &&
      isBox(up) &&
      !up.classList.contains("sb-free")
      ? outerBox(up, block)
      : target;
  }
  const wrap = target.closest<HTMLElement>("a,button,.sb-header-search");
  if (!(wrap && block.contains(wrap)))
    return collapse ? throughEmpty(outerBox(target, block)) : target;
  if (
    selected &&
    target !== wrap &&
    (selected === wrap || wrap.contains(selected))
  )
    return target;
  return collapse ? throughEmpty(wrap) : wrap;
}

/**
 * Vídeo incorporado sob o ponteiro. No editor os iframes não recebem o mouse (senão o clique tocaria o
 * vídeo em vez de selecionar), então o clique cai no elemento de fora e o vídeo é achado pela posição.
 */
function frameAt(root: HTMLElement, x: number, y: number): HTMLElement | null {
  for (const frame of root.querySelectorAll<HTMLElement>("iframe")) {
    const r = frame.getBoundingClientRect();
    if (x >= r.left && x <= r.right && y >= r.top && y <= r.bottom)
      return frame;
  }
  return null;
}

/** O que o clique, o arrasto e o passar do mouse pegam no ponto: o vídeo, o ícone a poucos pixels ou o próprio alvo. */
const pointed = (target: HTMLElement, x: number, y: number): HTMLElement =>
  frameAt(target, x, y) ?? iconNear(target, x, y) ?? target;

/**
 * Imagem sob o ponteiro, mesmo quando ela não recebe o mouse (anúncios têm `pointer-events:none`) ou
 * está coberta por um véu: procura pela posição, preferindo a menor (a mais específica).
 */
function imageAt(
  root: HTMLElement,
  x: number,
  y: number
): HTMLImageElement | null {
  let best: HTMLImageElement | null = null;
  let bestArea = Number.POSITIVE_INFINITY;
  for (const img of root.querySelectorAll("img")) {
    const r = img.getBoundingClientRect();
    if (x < r.left || x > r.right || y < r.top || y > r.bottom) continue;
    if (getComputedStyle(img).visibility === "hidden") continue;
    const area = r.width * r.height;
    if (area > 0 && area < bestArea) {
      best = img;
      bestArea = area;
    }
  }
  return best;
}

/** Caminho `nth-child` do elemento dentro do bloco; vazio quando é o próprio bloco. */
function pathWithin(el: HTMLElement, block: HTMLElement): string {
  const parts: number[] = [];
  let cur: HTMLElement | null = el;
  while (cur && cur !== block) {
    const parent: HTMLElement | null = cur.parentElement;
    if (!parent) return "";
    parts.unshift(Array.prototype.indexOf.call(parent.children, cur) + 1);
    cur = parent;
  }
  return parts.join(".");
}

function elementAt(block: HTMLElement, path: string): HTMLElement | null {
  let cur: HTMLElement | null = block;
  for (const n of path.split(".")) {
    cur = (cur?.children[Number(n) - 1] as HTMLElement | undefined) ?? null;
  }
  return cur;
}

/** Formatação dentro de um texto (palavra em destaque, negrito, link…): o texto todo continua editável. */
const INLINE_TAGS = new Set([
  "A",
  "ABBR",
  "B",
  "BDI",
  "BDO",
  "BR",
  "CITE",
  "CODE",
  "DEL",
  "DFN",
  "EM",
  "I",
  "INS",
  "KBD",
  "MARK",
  "Q",
  "S",
  "SAMP",
  "SMALL",
  "SPAN",
  "STRONG",
  "SUB",
  "SUP",
  "TIME",
  "U",
  "VAR",
  "WBR",
]);

/**
 * Só texto, formatação e enfeites sem texto (ícone, `<svg>`, `<br>`) dentro: dá para virar editável inteiro — o que
 * a pessoa apagar de enfeite volta ao terminar, porque só o texto é gravado.
 */
function onlyText(el: HTMLElement): boolean {
  for (const n of el.childNodes) {
    if (n.nodeType === Node.TEXT_NODE || n.nodeType === Node.COMMENT_NODE)
      continue;
    if (!(n instanceof Element)) return false;
    if (n.matches("input,select,textarea,video,iframe,audio")) return false;
    if (!(n.textContent ?? "").trim()) continue;
    if (
      !(n instanceof HTMLElement && INLINE_TAGS.has(n.tagName) && onlyText(n))
    )
      return false;
  }
  return true;
}

/**
 * Onde o texto clicado pode ser editado direto no canvas, do maior para o menor: o elemento de texto que o contém
 * inteiro (o título com a palavra em destaque, o parágrafo com negrito ou link) e, dentro dele, a parte clicada — quem
 * chama fica com o primeiro que um campo guarda.
 */
function textHosts(target: HTMLElement, block: HTMLElement): HTMLElement[] {
  const out: HTMLElement[] = [];
  let el: HTMLElement | null = target;
  for (let i = 0; el && el !== block && i < 6; i++, el = el.parentElement) {
    if (!(el.textContent ?? "").trim()) continue;
    if (!onlyText(el)) break;
    out.unshift(el);
    // Acima de uma parte formatada, o texto de fora dela também entra; acima de um texto inteiro (h1, p, botão), não.
    if (!INLINE_TAGS.has(el.tagName)) break;
  }
  return out;
}

/** Deixa ver o que está por baixo: sem imagem, vídeo nem fundo (o link de um card que o cobre inteiro, por exemplo). */
function seeThrough(el: Element): boolean {
  if (/^(img|video|iframe|svg|canvas|picture)$/i.test(el.tagName)) return false;
  const view = el.ownerDocument.defaultView;
  if (!view) return false;
  const clear = (cs: CSSStyleDeclaration) =>
    cs.backgroundImage === "none" &&
    (cs.backgroundColor === "transparent" ||
      /rgba\([^)]*,\s*0\)$/.test(cs.backgroundColor));
  return (
    clear(view.getComputedStyle(el)) &&
    clear(view.getComputedStyle(el, "::before")) &&
    clear(view.getComputedStyle(el, "::after"))
  );
}

/**
 * O texto debaixo do ponto, dentro do bloco — também o que fica por baixo de uma camada transparente (a etiqueta e a
 * data por baixo do link que cobre o card). Uma imagem ou um fundo por cima esconde o texto: aí não há texto.
 */
function textAt(block: HTMLElement, x: number, y: number): Text | null {
  const doc = block.ownerDocument;
  for (const el of doc.elementsFromPoint(x, y)) {
    if (!block.contains(el)) return null;
    for (const n of el.childNodes) {
      if (n.nodeType !== Node.TEXT_NODE || !(n as Text).data.trim()) continue;
      const r = doc.createRange();
      r.selectNodeContents(n);
      for (const b of r.getClientRects())
        if (x >= b.left && x <= b.right && y >= b.top && y <= b.bottom)
          return n as Text;
    }
    if (!seeThrough(el)) return null;
  }
  return null;
}

/** Posição do cursor no texto mais perto do ponto (quando o navegador não a acha: texto por baixo de uma camada). */
function offsetAt(node: Text, x: number, y: number): number {
  const r = node.ownerDocument.createRange();
  let best = 0;
  let dist = Number.POSITIVE_INFINITY;
  for (let i = 0; i <= node.length; i++) {
    r.setStart(node, i);
    r.setEnd(node, i);
    const b = r.getBoundingClientRect();
    const d = Math.abs(b.left - x) + Math.abs(b.top + b.height / 2 - y) * 4;
    if (d < dist) {
      dist = d;
      best = i;
    }
  }
  return best;
}

/** Como o DOM estava: o canvas volta a ele depois da edição, para o React seguir reconhecendo cada nó. */
interface DomSnap {
  data?: string;
  kids: DomSnap[];
  node: Node;
}
const snapDom = (node: Node): DomSnap => ({
  data: node.nodeType === Node.TEXT_NODE ? (node as Text).data : undefined,
  kids: [...node.childNodes].map(snapDom),
  node,
});
function restoreDom(snap: DomSnap) {
  if (snap.data !== undefined) {
    const text = snap.node as Text;
    if (text.data !== snap.data) text.data = snap.data;
    return;
  }
  const el = snap.node as Element;
  const kids = snap.kids.map(k => k.node);
  if (
    el.childNodes.length !== kids.length ||
    kids.some((k, i) => el.childNodes[i] !== k)
  )
    el.replaceChildren(...kids);
  for (const k of snap.kids) restoreDom(k);
}

const squash = (v: string) => v.replace(/[\s\u00a0]+/g, " ").trim();

/** Edição de texto em andamento no canvas. */
/** Ocupa espaço na tela? (uma caixa vazia, de altura zero, não conta como vizinha para as setinhas) */
const hasSize = (x: HTMLElement) => {
  const r = x.getBoundingClientRect();
  return r.width > 1 && r.height > 1;
};

/**
 * Vizinho de verdade para as setinhas: ocupa espaço e está no fluxo. Um item posicionado por cima (`absolute`/`fixed`:
 * as bolinhas de um carrossel, um desenho de enfeite) não muda de lugar com o `order`, então trocar com ele não fazia nada.
 */
const inFlow = (x: HTMLElement) =>
  hasSize(x) && !/^(absolute|fixed)$/.test(getComputedStyle(x).position);

const CONTENT = "img,video,iframe,svg,picture,canvas,input,textarea,select";
/**
 * Vizinho que a pessoa reconhece: tem texto, mídia, ícone, campo ou imagem de fundo. Uma peça vazia (as bolinhas de um
 * slider, um divisor) ao lado do item não conta: trocar com ela só fazia as bolinhas pularem para o outro lado.
 */
const neighbor = (x: HTMLElement) =>
  inFlow(x) &&
  (Boolean(x.textContent?.trim()) ||
    x.matches(CONTENT) ||
    x.querySelector(CONTENT) !== null ||
    getComputedStyle(x).backgroundImage !== "none");

/**
 * O pai comum (não flex/grid) vai virar uma coluna flex para o CSS `order` valer. Numa coluna flex, filho centralizado
 * com margem automática encolhe até o conteúdo (um mapa ficava estreito) e filho em linha (botão) estica: mede cada
 * filho com o pai já em coluna e devolve o estilo que mantém a largura e o alinhamento de antes.
 */
function keepInColumn(
  parent: HTMLElement,
  kids: HTMLElement[]
): Map<HTMLElement, Record<string, string>> {
  const box = parent.getBoundingClientRect();
  const ps = getComputedStyle(parent);
  const left =
    box.left +
    Number.parseFloat(ps.paddingLeft) +
    Number.parseFloat(ps.borderLeftWidth);
  const right =
    box.right -
    Number.parseFloat(ps.paddingRight) -
    Number.parseFloat(ps.borderRightWidth);
  const before = kids.map(k => k.getBoundingClientRect());
  const old = parent.getAttribute("style");
  parent.style.setProperty("display", "flex", "important");
  parent.style.setProperty("flex-direction", "column", "important");
  const after = kids.map(k => k.getBoundingClientRect().width);
  if (old === null) parent.removeAttribute("style");
  else parent.setAttribute("style", old);
  const out = new Map<HTMLElement, Record<string, string>>();
  kids.forEach((k, i) => {
    const was = before[i];
    const now = after[i];
    if (!was || now === undefined || Math.abs(now - was.width) <= 1) return;
    if (now > was.width) {
      // Esticou (era em linha ou do tamanho do conteúdo): fica do tamanho de antes, no mesmo lado.
      const gapL = was.left - left;
      const gapR = right - was.right;
      out.set(k, {
        alignSelf:
          Math.abs(gapL - gapR) <= 2
            ? "center"
            : gapL < gapR
              ? "flex-start"
              : "flex-end",
      });
      return;
    }
    // Encolheu (largura automática com margem automática): volta a ocupar a linha, até o `max-width` dele.
    const cs = getComputedStyle(k);
    const pad =
      cs.boxSizing === "border-box"
        ? 0
        : Number.parseFloat(cs.paddingLeft) +
          Number.parseFloat(cs.paddingRight) +
          Number.parseFloat(cs.borderLeftWidth) +
          Number.parseFloat(cs.borderRightWidth);
    out.set(k, { width: pad ? `calc(100% - ${pad}px)` : "100%" });
  });
  return out;
}

/** Alinhamento de uma fileira pelo `justify-content` calculado (espaçado entre/em volta = nenhum dos três). */
function rowAlign(justify: string): "center" | "left" | "right" | undefined {
  if (justify === "center") return "center";
  // O navegador pode devolver `flex-end` como `flow-end` (e `flex-start` como `flow-start`).
  if (/^(flex-end|flow-end|end|right)$/.test(justify)) return "right";
  if (/^(normal|flex-start|flow-start|start|left)$/.test(justify))
    return "left";
  return undefined;
}

interface InlineEdit {
  el: HTMLElement;
  finish: (commit: boolean) => void;
}

/** `url(…)` de um atributo `style` (com aspas — a textura `data:` tem `'` e `)` dentro — ou sem). */
function bgUrlOf(style: string): string | undefined {
  return (
    /url\(\s*"((?:[^"\\]|\\.)*)"\s*\)/.exec(style)?.[1] ??
    /url\(\s*'([^']*)'\s*\)/.exec(style)?.[1] ??
    /url\(\s*([^\s"')]+)\s*\)/.exec(style)?.[1]
  );
}

const aspects = new Map<string, number>();
/** Largura ÷ altura da imagem (carrega na primeira vez; até lá, `undefined`). */
function imageAspect(url: string): number | undefined {
  const hit = aspects.get(url);
  if (hit !== undefined) return hit || undefined;
  aspects.set(url, 0);
  const img = new Image();
  img.onload = () => {
    if (img.naturalWidth && img.naturalHeight)
      aspects.set(url, img.naturalWidth / img.naturalHeight);
  };
  img.src = url;
  return undefined;
}

/** Endereços de imagem, vídeo e link dentro do item (e dele mesmo): dizem qual item de lista ele mostra. */
function innerUrls(el: Element, basePath: string): string[] | undefined {
  const out = new Set<string>();
  const add = (v: string | null | undefined) => {
    const t = stripBase((v ?? "").trim(), basePath);
    if (t && !t.startsWith("#") && t.length < 4000) out.add(t);
  };
  for (const x of [el, ...Array.from(el.querySelectorAll("*")).slice(0, 400)]) {
    if (out.size >= 40) break;
    if (x instanceof HTMLImageElement) add(x.getAttribute("src"));
    else if (x instanceof HTMLVideoElement) {
      add(x.getAttribute("src"));
      add(x.getAttribute("poster"));
    } else if (x instanceof HTMLIFrameElement || x.tagName === "SOURCE")
      add(x.getAttribute("src"));
    else if (x instanceof HTMLAnchorElement) add(x.getAttribute("href"));
    const style = x.getAttribute("style");
    if (style?.includes("url("))
      add(
        /url\(\s*"((?:[^"\\]|\\.)*)"\s*\)/.exec(style)?.[1] ??
          /url\(\s*'?([^'")]*)'?\s*\)/.exec(style)?.[1]
      );
  }
  return out.size ? [...out] : undefined;
}

/** Texto de cada contêiner acima do item, do mais próximo até o bloco (sem repetir o mesmo texto). */
function contextTexts(el: Element): string[] | undefined {
  const out: string[] = [];
  const own = (el.textContent ?? "").replace(/\s+/g, " ").trim();
  let last = own;
  for (
    let p = el.parentElement;
    p && !p.hasAttribute("data-block-id") && out.length < 8;
    p = p.parentElement
  ) {
    const t = (p.textContent ?? "").replace(/\s+/g, " ").trim();
    if (t.length > 6000) break;
    if (t && t !== last) out.push(t);
    last = t;
  }
  return out.length ? out : undefined;
}

/**
 * O que liga o item clicado aos campos do bloco que o guardam: o `src` da imagem, o ID do vídeo
 * incorporado ou o texto do item — e, num link, também o endereço (sem o `basePath` do editor), para
 * achar o campo do link mesmo quando o texto é só para leitor de tela (o play do vídeo, ícones).
 */
export function hintOf(
  clicked: Element | null | undefined,
  basePath: string,
  point?: { x: number; y: number }
): Omit<FocusHint, "n"> {
  if (!clicked) return { value: "" };
  // Caixa que só embrulha um vídeo (o item "vídeo" do canvas): o campo se acha pelo vídeo.
  const el =
    (clicked instanceof HTMLElement &&
      !clicked.matches("a,button") &&
      wrappedVideo(clicked)) ||
    clicked;
  const levels = linkLevels(el, basePath);
  const under = mediaUnder(el, point);
  const repeat = isRepeated(el) || undefined;
  const context = contextTexts(el);
  const inner = innerUrls(el, basePath);
  // O bloco diz de qual campo é o elemento (logo em SVG, imagem repetida): vale mais que casar pelo texto.
  const field =
    el.closest("[data-sb-field]")?.getAttribute("data-sb-field") || undefined;
  // Num item repetido, o primeiro link dele aponta para o post/categoria que ele mostra.
  const itemHref = repeat
    ? stripBase(
        el
          .closest("[data-repeat-list] > *")
          ?.querySelector("a[href]")
          ?.getAttribute("href") ?? "",
        basePath
      ) || undefined
    : undefined;
  // Espaço de anúncio: a mídia pode vir dos anúncios do site, então não dá para achar pelo `src`.
  const adEl = el.closest(".sb-ad");
  if (adEl)
    return {
      ad: true,
      adKind:
        (adEl.getAttribute("data-ad-key") as AdKey | null) ??
        (adEl.classList.contains("sb-ad-banner") ? "banner" : "side"),
      value: "",
    };
  if (el instanceof HTMLImageElement)
    return {
      context,
      field,
      inner,
      itemHref,
      levels,
      repeat,
      under,
      value: el.getAttribute("src") ?? "",
    };
  if (el instanceof HTMLVideoElement)
    return {
      context,
      field,
      inner,
      itemHref,
      levels,
      repeat,
      under,
      value: el.getAttribute("src") ?? el.getAttribute("poster") ?? "",
    };
  if (el instanceof HTMLIFrameElement) {
    const src = el.getAttribute("src") ?? "";
    return {
      context,
      field,
      inner,
      itemHref,
      levels,
      repeat,
      under,
      value: /\/(?:embed|video)\/([^/?#]+)/.exec(src)?.[1] ?? src,
    };
  }
  const href = stripBase(el.closest("a")?.getAttribute("href") ?? "", basePath);
  const parent = el.parentElement;
  return {
    context,
    field,
    href: href || undefined,
    inner,
    itemHref,
    levels,
    // Só para trecho em destaque dentro de um título; um link não casa pelo texto do pai (a coluna do menu inteira
    // casaria com o campo "Título da coluna de menu" e escondia o campo de endereço do link).
    parentText:
      parent && !parent.classList.contains("sb-block") && el.tagName !== "A"
        ? (parent.textContent ?? "")
        : undefined,
    repeat,
    under,
    value: el.textContent ?? "",
  };
}

/**
 * Imagens e fundos (`style="…url()"`) empilhados no ponto clicado, dentro do mesmo bloco, de cima para baixo.
 * Uma capa por baixo de um véu, de um texto ou de uma imagem de "passar o mouse" não recebe o clique, e uma
 * seção com imagem de fundo é só um `div`: o painel acha o campo da imagem por esta lista.
 */
function mediaUnder(
  el: Element,
  point?: { x: number; y: number }
): string[] | undefined {
  const block = el.closest(".sb-block");
  if (!block) return undefined;
  const rect = el.getBoundingClientRect();
  const x = point?.x ?? rect.x + rect.width / 2;
  const y = point?.y ?? rect.y + rect.height / 2;
  const out: string[] = [];
  const add = (u: string | null | undefined) => {
    if (u && !out.includes(u)) out.push(u);
  };
  // Pela posição (não por `elementsFromPoint`): camadas decorativas têm `pointer-events:none` e ficariam de fora.
  const hits = Array.from(block.querySelectorAll("*")).filter(n => {
    if (n.closest(".sb-block") !== block || n instanceof SVGElement)
      return false;
    const r = n.getBoundingClientRect();
    return (
      r.width > 0 &&
      r.height > 0 &&
      x >= r.left &&
      x <= r.right &&
      y >= r.top &&
      y <= r.bottom
    );
  });
  for (const n of hits.reverse()) {
    if (n instanceof HTMLImageElement) add(n.getAttribute("src"));
    if (n instanceof HTMLVideoElement) {
      add(n.getAttribute("src"));
      add(n.getAttribute("poster"));
    }
    const bg = /url\(\s*["']?([^"')]+)["']?\s*\)/.exec(
      n.getAttribute("style") ?? ""
    );
    add(bg?.[1]);
  }
  const own = block.getAttribute("style") ?? "";
  add(/url\(\s*["']?([^"')]+)["']?\s*\)/.exec(own)?.[1]);
  return out.length ? out : undefined;
}

/**
 * Endereços dos links de cada contêiner acima do item (do mais próximo ao bloco), sem repetir: serve
 * para achar o post/categoria que um card mostra mesmo quando o clique não caiu num link.
 */
function linkLevels(el: Element, basePath: string): string[][] {
  const out: string[][] = [];
  // O link em que o clique caiu vale primeiro (um card tem o do post e o da categoria).
  const own = stripBase(el.closest("a")?.getAttribute("href") ?? "", basePath);
  if (own && !own.startsWith("#")) out.push([own]);
  for (
    let node = el.parentElement;
    node && !node.classList.contains("sb-block") && out.length < 9;
    node = node.parentElement
  ) {
    const hrefs = new Set<string>();
    for (const a of node.querySelectorAll("a[href]")) {
      const h = stripBase(a.getAttribute("href") ?? "", basePath);
      if (h && !h.startsWith("#")) hrefs.add(h);
    }
    if (hrefs.size) out.push([...hrefs]);
  }
  return out;
}

/** Endereço do link sem o `basePath` do editor (o mesmo formato salvo no site). */
const stripBase = (raw: string, basePath: string) =>
  basePath && raw.startsWith(`${basePath}/`) ? raw.slice(basePath.length) : raw;

/**
 * O item clicado está dentro de um item de lista cuja quantidade vem do campo `limit` do bloco
 * (linhas de um feed, cards de posts): os blocos marcam esse contêiner com `data-repeat-list`.
 */
const isRepeated = (el: Element) => !!el.closest("[data-repeat-list] > *");

/** Elemento do painel que entra solto dentro de um bloco (ícones de redes sociais), e não como seção da página. */
const isLooseElement = (el: SavedElement) =>
  el.block.type === "kitSocialIcons" ||
  el.block.type === TEXT_BOX ||
  el.key.startsWith(SHAPED_IMAGE_KEY) ||
  el.key.startsWith(FRAME_KEY) ||
  // A faixa larga entra entre os blocos; os quadrados e o do meio do texto, dentro de um.
  (el.block.type === AD_SPACE && el.block.props.kind !== "banner");

const AD_PLACING_MESSAGE =
  "Coloque os espaços de anúncio em Elementos → Anúncios.";

/** Caixa de texto com um texto só: ela e o texto são a mesma coisa (clique, barra, alças, escrever). */
const isPlainText = (block: Block | undefined | null): boolean =>
  block?.type === TEXT_BOX && !block.props.text2;

/** Cor atrás do conteúdo do bloco, sem contar o que está dentro dele; `undefined` = foto ou degradê do próprio bloco. */
function flowBackground(host: HTMLElement): string | undefined {
  for (let el: HTMLElement | null = host; el; el = el.parentElement) {
    const cs = getComputedStyle(el);
    if (cs.backgroundImage !== "none") return undefined;
    const c = parseCssColor(cs.backgroundColor);
    if (c && c.alpha > 0.5) return c.hex;
  }
  return "#ffffff";
}

/**
 * Botão flutuante (WhatsApp): fica no canto da tela em qualquer página, então entra no fim do rodapé do site (todas
 * as páginas), seja qual for o ponto em que foi solto ou o bloco selecionado.
 */
const floatingTarget = (type: string, target: DropTarget): DropTarget =>
  getBlockDefinition(type)?.floating ? { end: true, root: "footer" } : target;

/** O ponto está no "+" desenhado no meio de uma seção ou coluna vazia (`[data-sec-empty]`, ver `styles.ts`)? */
const onEmptyPlus = (
  target: HTMLElement,
  x: number,
  y: number,
  zoom: number
): boolean => {
  const box = target.closest<HTMLElement>("[data-sec-empty]");
  if (!box || box.parentElement?.classList.contains("sb-has-free"))
    return false;
  const r = box.getBoundingClientRect();
  return (
    Math.hypot(x - (r.left + r.width / 2), y - (r.top + r.height / 2)) <=
    26 * zoom
  );
};

/** Bloco de botão flutuante na tela: a faixa dele não tem altura (fica presa embaixo do canvas); o que se vê é o botão. */
const floatingButton = (
  block: HTMLElement | null | undefined
): HTMLElement | null =>
  block && getBlockDefinition(block.dataset.blockType ?? "")?.floating
    ? block.querySelector<HTMLElement>(":scope > :not(style)")
    : null;

/** Registra as exclusões (e as voltas, ao desfazer) de uma mudança feita pela pessoa: edição, desfazer, refazer. */
function trackPosts(deleted: Set<string>, before: Site, after: Site) {
  const { added, removed } = postIdsDiff(before, after);
  for (const id of removed) deleted.add(id);
  for (const id of added) deleted.delete(id);
}

export function SiteEditor({
  access,
  postsOnly = false,
  ai,
  basePath = "/site",
  exitHref,
  forceAutoSave = false,
  onExit,
  adPlacing = "all",
  initialRev,
  initialSite,
  library,
  maintenance,
  metrics,
  elementLibrary,
  onPublish,
  onPull,
  onResolveChannel,
  onSave,
  onPreviewImage,
  onSyncMedia,
  onUploadImage: uploadImageProp,
  onLoadShorts,
  onLoadVideos,
  onLoadWidgets,
  onVideoInfo,
  onUploadFont,
  originalSite,
  loadOriginal,
  publish,
  storageKey,
  banner,
  controlRef,
  onUnsavedChange,
  presence,
}: SiteEditorProps) {
  const [history, setHistory] = useState<History>({
    future: [],
    past: [],
    present: initialSite,
  });
  const site = history.present;
  const universo = site.theme.variant === "universo";
  const [universoScreen, setUniversoScreen] = useState<UniversoScreen | null>(
    null
  );
  const canvasSite = useMemo(
    () => universoScreenSite(site, universoScreen),
    [site, universoScreen]
  );
  const siteRef = useRef(site);
  siteRef.current = site;
  /** Imagens subindo agora (de qualquer painel): publicar espera elas entrarem no site, senão o site iria sem elas. */
  const uploadsRef = useRef(0);
  // Também para quem edita junto: enquanto a imagem sobe, os outros veem "está trocando a imagem".
  const [uploading, setUploading] = useState(0);
  const onUploadImage = uploadImageProp
    ? async (file: File) => {
        uploadsRef.current++;
        setUploading(n => n + 1);
        try {
          return await uploadImageProp(file);
        } finally {
          uploadsRef.current--;
          setUploading(n => Math.max(0, n - 1));
        }
      }
    : undefined;
  const savedRef = useRef(initialSite);
  /**
   * Posts que a pessoa excluiu neste editor (excluir, desfazer a criação) e ainda não foram salvos. Só eles vão como
   * `excluidos` no salvamento: um post que sumiu do estado por qualquer outro motivo não é apagado no servidor.
   */
  const deletedRef = useRef(new Set<string>());
  const onSaveRef = useRef(onSave);
  onSaveRef.current = onSave;
  // Versão do servidor de `savedRef` (com `initialRev`): os dois mudam sempre juntos.
  const revRef = useRef(initialRev);
  /** A mesma versão, para os cursores ao vivo avisarem quem edita junto (que busca na hora). */
  const [savedRev, setSavedRev] = useState(initialRev);
  /**
   * Junções com o que outras pessoas salvaram (`rebase`), da mais antiga para a mais nova. `start` = número da
   * primeira guardada. Servem ao desfazer/refazer (estado do histórico de antes de uma junção a recebe ao voltar,
   * `catchUp`) e à edição que demorou (`edit`).
   */
  const rebaseLog = useRef<{
    list: {
      after: Site;
      at: number;
      base: Site;
      before: Site;
      paths: MergePath[];
      theirs: Site;
    }[];
    start: number;
  }>({ list: [], start: 0 });
  /** Junções que um estado do histórico já tem (sem marca: todas as que existiam quando ele entrou no histórico). */
  const genOf = useRef(new WeakMap<Site, number>());
  const lastEdit = useRef<{ at: number; key: string }>({ at: 0, key: "" });

  const [path, setPath] = useState("/");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [leftTab, setLeftTab] = useState<LeftTab>(
    postsOnly
      ? "paginas"
      : initialSite.theme.variant === "universo"
        ? "telas"
        : "camadas"
  );
  /** A função está liberada para este usuário? (Sem nível de acesso = dono: tudo.) */
  const can = (p: SitePermission) => !access || access.permissions.includes(p);
  // A IA edita o site por conta própria: enquanto trabalha, o usuário não edita junto (as edições se perderiam).
  const [aiBusy, setAiBusy] = useState(false);
  const [aiOpened, setAiOpened] = useState(false);
  const [leftOpen, setLeftOpen] = useState(false);
  const [rightOpen, setRightOpen] = useState(true);
  const rootRef = useRef<HTMLDivElement>(null);
  const [layout, setLayout] = useState<EditorLayout>("dock");
  const layoutRef = useRef(layout);
  layoutRef.current = layout;
  const docked = layout === "dock";
  /** A coluna de ícones fica à vista com o painel da esquerda recolhido (só no layout com painéis ao lado). */
  const railShown = docked && !postsOnly;
  /** Fecha as gavetas (tablet/celular) para mostrar o site; no layout com painéis ao lado, não faz nada. */
  const revealCanvas = () => {
    if (layoutRef.current === "dock") return;
    setLeftOpen(false);
    setRightOpen(false);
  };
  /** Abre ou recolhe um painel e lembra a escolha neste navegador (para a próxima vez que o editor abrir). */
  const togglePanel = (side: "left" | "right") => {
    // Gavetas: uma de cada vez, e a escolha não vale para a próxima vez (ela é do layout com painéis ao lado).
    if (!docked) {
      const open = side === "left" ? !leftOpen : !rightOpen;
      setLeftOpen(side === "left" && open);
      setRightOpen(side === "right" && open);
      return;
    }
    const left = side === "left" ? !leftOpen : leftOpen;
    const right = side === "right" ? !rightOpen : rightOpen;
    setLeftOpen(left);
    setRightOpen(right);
    try {
      browserStore().setItem("sbe-panels", `${left ? 1 : 0}${right ? 1 : 0}`);
    } catch {
      // Sem armazenamento (aba anônima etc.): só não lembra.
    }
  };
  /**
   * Botão da coluna de ícones (como no Canva): abre o painel na aba; na aba que já está aberta, recolhe. A coluna
   * fica sempre à vista no layout com painéis ao lado; só o painel da aba recolhe.
   */
  const pickLeftTab = (tab: LeftTab) => {
    if (leftOpen && leftTab === tab) {
      setLeftOpen(false);
      return;
    }
    setLeftTab(tab);
    if (!docked) setRightOpen(false);
    setLeftOpen(true);
  };
  /** O painel "Fonte" (sem botão na coluna de ícones) muda o texto selecionado ou o site inteiro. */
  const [fontTarget, setFontTarget] = useState<"item" | "site">("item");
  const beforeFonts = useRef<{ open: boolean; tab: LeftTab } | null>(null);
  const closeFonts = () => {
    const back = beforeFonts.current;
    beforeFonts.current = null;
    if (back) setLeftTab(back.tab);
    setLeftOpen(docked && Boolean(back?.open));
  };
  const openFonts = (target: "item" | "site") => {
    if (leftOpen && leftTab === "fonte") {
      if (fontTarget === target) closeFonts();
      else setFontTarget(target);
      return;
    }
    if (leftTab !== "fonte")
      beforeFonts.current = { open: leftOpen, tab: leftTab };
    setFontTarget(target);
    setLeftTab("fonte");
    if (!docked) setRightOpen(false);
    setLeftOpen(true);
  };
  const [newPost, setNewPost] = useState(false);
  const [videos, setVideos] = useState(false);
  // Largura dos painéis (arrastando a borda). Sem valor, vale a largura padrão do CSS.
  const [panelW, setPanelW] = useState<{ left?: number; right?: number }>({});
  const panelWRef = useRef(panelW);
  panelWRef.current = panelW;
  const [device, setDevice] = useState<Device>("desktop");
  /**
   * Modo "Só neste aparelho": o estilo que se muda (painel, barra, alças, arrasto, ocultar) vale só no aparelho da
   * tela (`byDevice`), e o resto do site continua se adaptando sozinho. Desligado, vale em todas as telas.
   */
  const [deviceOnly, setDeviceOnly] = useState(false);
  /** Item solto com o cartão "No tablet e no celular" aberto, e o canto do canvas em que ele não o cobre. */
  const [seatFor, setSeatFor] = useState<{
    fold?: boolean;
    id: string;
    style?: CSSProperties;
  } | null>(null);
  /** Itens em que o cartão foi fechado no X: mover de novo não o traz de volta (o botão da barra, sim). */
  const seatOff = useRef(new Set<string>());
  useEffect(() => {
    setStyleScope(deviceOnly ? device : null);
    return () => setStyleScope(null);
  }, [deviceOnly, device]);
  // No tablet/celular o arrasto livre grava o deslocamento só daquele aparelho (ver `setMoveDevice`).
  useEffect(() => {
    setMoveDevice(device);
    return () => setMoveDevice("desktop");
  }, [device]);
  /** Zoom do canvas escolhido pela pessoa (pinça ou Ctrl + roda); `null` = cabe na largura. */
  const [userZoom, setUserZoom] = useState<number | null>(null);
  const zoomRef = useRef(1);
  const [availW, setAvailW] = useState(900);
  /** Barra de cima: `.sbe-top` e o nível de aperto medido para o estado atual (`key`). */
  const topRef = useRef<HTMLDivElement>(null);
  const [topFit, setTopFit] = useState({ key: "", level: 0 });
  const [saveState, setSaveState] = useState<
    "error" | "idle" | "saved" | "saving"
  >("idle");
  const [saveError, setSaveError] = useState("");
  // Cópia de um salvamento que falhou numa visita anterior: oferece recuperar.
  const [recoverable, setRecoverable] = useState<Site | null>(null);
  const [review, setReview] = useState(false);
  const [publishing, setPublishing] = useState(false);
  /** Início e tempo esperado da publicação em andamento: a porcentagem do "Publicando…" na barra de cima e no "Divulgar". */
  const [publishClock, setPublishClock] = useState<{
    expectedMs: number;
    startedAt: number;
  } | null>(null);
  const [publishError, setPublishError] = useState("");
  const [toast, setToast] = useState("");
  const [log, setLog] = useState<ChangeEntry[]>(() => {
    if (!storageKey) return [];
    try {
      const raw = localStorage.getItem(`sbe-log:${storageKey}`);
      return raw ? (JSON.parse(raw) as ChangeEntry[]) : [];
    } catch {
      return [];
    }
  });

  const logRef = useRef(log);
  logRef.current = log;

  const canvasRef = useRef<HTMLDivElement>(null);
  // Animações Lottie paradas num quadro, no lugar exato em que ficam no site.
  useLottieStill(canvasRef);
  /** Largura do computador no canvas: a da janela do navegador (ver `devW`). */
  const [screenW, setScreenW] = useState(1280);
  /** Estilo copiado ("Copiar estilo"), guardado neste navegador: vale em outra página e depois de recarregar. */
  const [styleClip, setStyleClip] = useState<StyleClip | null>(null);
  useEffect(() => {
    setStyleClip(readStyleClip(browserStore().getItem(STYLE_CLIP_KEY)));
  }, []);
  /** Tamanho de tela escolhido por aparelho (menu ao lado de "Só neste aparelho"), guardado neste navegador. */
  const [screenSizes, setScreenSizes] = useState<ScreenSizes>({});
  useEffect(() => {
    setScreenSizes(
      readScreenSizes(browserStore().getItem(SCREEN_SIZES_KEY) ?? null)
    );
  }, []);
  const pickScreenSize = (d: Device, width: number | undefined) => {
    setScreenSizes(prev => {
      const next: ScreenSizes = { ...prev };
      if (width === undefined) delete next[d];
      else next[d] = width;
      browserStore().setItem(SCREEN_SIZES_KEY, JSON.stringify(next));
      return next;
    });
    setUserZoom(null);
  };
  useEffect(() => {
    // A prévia rola a página e perde a barra de rolagem (0 no Mac com
    // trackpad, ~15 px no Windows); o editor não rola o documento.
    const probe = document.createElement("div");
    probe.style.cssText =
      "position:absolute;top:-9999px;width:100px;height:100px;overflow:scroll";
    document.body.appendChild(probe);
    const bar = probe.offsetWidth - probe.clientWidth;
    probe.remove();
    const read = () =>
      setScreenW(
        Math.round(Math.min(2560, Math.max(1280, window.innerWidth - bar)))
      );
    read();
    window.addEventListener("resize", read);
    return () => window.removeEventListener("resize", read);
  }, []);
  /** Janela das cores do outro modo de cor ("Página inteira" → "Modo claro e escuro"). */
  const [colorModeOpen, setColorModeOpen] = useState(false);
  /** Claro ou escuro: o fundo do site no canvas (o modo em que o template é desenhado). */
  const [colorBase, setColorBase] = useState<ColorBase>("light");
  // Mede depois de cada mudança do tema (fundo trocado, outro template de origem).
  useEffect(() => {
    void site.theme;
    const id = requestAnimationFrame(() => {
      const sb = canvasRef.current?.querySelector(".sbe-frame .sb");
      if (sb) setColorBase(measureColorBase(sb));
    });
    return () => cancelAnimationFrame(id);
  }, [site.theme]);
  const hoverRef = useRef<HTMLElement | null>(null);
  const [focusHint, setFocusHint] = useState<FocusHint>({ n: 0, value: "" });
  const [confirm, setConfirm] = useState<ConfirmRequest | null>(null);
  /** Vídeos em pé (stories) abertos como o visitante vê: a fileira do cartão clicado. */
  const [reels, setReels] = useState<{
    index: number;
    items: ReelItem[];
  } | null>(null);
  /** Vídeo de um botão com popup aberto por Ctrl/Cmd + clique no canvas. */
  const [video, setVideo] = useState<{ label: string; src: string } | null>(
    null
  );
  const [, setDomTick] = useState(0);
  const [elPath, setElPath] = useState("");
  const [elName, setElName] = useState("");
  /** Enquadrando uma imagem (dois cliques): arrastar move a foto, a roda do mouse dá zoom. */
  const [framing, setFraming] = useState<{
    blockId: string;
    path: string;
  } | null>(null);
  const framingRef = useRef(framing);
  framingRef.current = framing;
  const frameLive = useRef<Frame>({ x: 0, y: 0, z: 1 });
  /**
   * Vários itens do mesmo bloco selecionados juntos (Shift + clique, ou o clique num grupo). Só vale enquanto o
   * bloco e o item principal (`elPath`) forem os mesmos; toda troca de seleção comum zera.
   */
  const [multi, setMulti] = useState<{
    blockId: string;
    paths: string[];
  } | null>(null);
  const multiPaths =
    multi &&
    multi.blockId === selectedId &&
    multi.paths.length > 1 &&
    multi.paths.includes(elPath)
      ? multi.paths
      : null;
  const membersRef = useRef<HTMLDivElement | null>(null);
  /** Retângulo da seleção por área (arrastar a partir de um espaço vazio). */
  const marqueeRef = useRef<HTMLDivElement | null>(null);
  /**
   * Modal dos anúncios aberto. Aba "Seus anúncios": a posição (`kind`) e, se o bloco "Anúncio" tem mídia própria
   * (fora do portal), o bloco dele. Aba "Cada espaço": o espaço (`adSpotId`) editado (vazio = o 1º da página).
   */
  const [adModal, setAdModal] = useState<{
    blockId?: string;
    /** Espaço do gerenciador clicado (`data-ad-slot`): o modal abre em "Este espaço". */
    managerSlot?: string;
    /** Espaço clicado (bloco "Anúncio"): escolhe se mostra o rodízio ou um anúncio fixo ("Anúncio 1"…). */
    slotId?: string;
    kind: AdKey;
    /** Espaço (`adSpotId`) editado na aba "Cada espaço". */
    spot?: string;
    /** Abre direto numa aba (os anúncios de dentro dos posts têm a deles; o clique num espaço abre "Cada espaço"). */
    tab?: "posts" | "spot";
    /** Aberto pelo botão "Anúncios": o modal deixa escolher a posição. */
    pick?: boolean;
  } | null>(null);
  /** Espaço da coluna da direita clicado: trocar entre quadrado e retângulo grande, ou mudar a publicidade dele. */
  const [shapeAsk, setShapeAsk] = useState<
    (AdShapeAsk & { adEl: HTMLElement }) | null
  >(null);
  /** Coluna do meio: o modal de novo post abre do tamanho dela. */
  const centerRef = useRef<HTMLDivElement | null>(null);
  /** Muda quando um arquivo entra na biblioteca por fora do painel (soltando no canvas): o painel recarrega. */
  const [mediaVersion, setMediaVersion] = useState(0);
  /** Muda quando um elemento é salvo: a lista de Meus elementos recarrega. */
  const [elementsVersion, setElementsVersion] = useState(0);
  /** Salvando em Meus elementos: o bloco (inteiro ou recortado) e o nome sugerido. */
  const [saving, setSaving] = useState<{
    block: Block;
    /** Veio do Layout das categorias: o modal pergunta se o elemento segue a categoria da página. */
    fromCategory: boolean;
    name: string;
    partial: boolean;
  } | null>(null);
  const selBoxRef = useRef<HTMLDivElement | null>(null);
  const selSizeRef = useRef<HTMLDivElement | null>(null);
  const selGapRef = useRef<HTMLDivElement | null>(null);
  const mediaBoxRef = useRef<HTMLDivElement | null>(null);
  const quickRef = useRef<HTMLDivElement | null>(null);
  // Onde foi o último clique no canvas: a lista "Neste ponto" mostra tudo o que está empilhado ali.
  const lastPoint = useRef<{ x: number; y: number } | null>(null);
  // Arrasto de uma forma em andamento e de onde ele partiu.
  const shapeDrag = useRef(false);
  const pointerStart = useRef<{ x: number; y: number } | null>(null);
  const hoverBoxRef = useRef<HTMLDivElement | null>(null);
  const guideVRef = useRef<HTMLDivElement | null>(null);
  const guideHRef = useRef<HTMLDivElement | null>(null);
  /** Linhas tracejadas da borda de conteúdo do template, enquanto algo é movido ou redimensionado. */
  const boundsRef = useRef<HTMLDivElement | null>(null);
  /** Espaço que abre entre duas seções quando o item é segurado parado na divisa (`section-slot.ts`). */
  const slotRef = useRef<HTMLDivElement | null>(null);
  const justDragged = useRef(false);
  /** O último aperto do mouse começou dentro do texto que está sendo editado (marcar texto arrastando). */
  const pressInEdit = useRef(false);
  // Ferramentas como no Figma: seta (V) seleciona e edita; mãozinha (H, ou Espaço segurado) só movimenta a tela.
  const [tool, setTool] = useState<"hand" | "select">("select");
  /**
   * Barra de opções do item selecionado ligada. Esconder (X da barra ou botão no topo do canvas) não tira a seleção: o
   * item continua editável no painel da direita. Fica guardado no navegador.
   */
  const [quickOn, setQuickOn] = useState(true);
  useEffect(() => {
    setQuickOn(browserStore().getItem(QUICKBAR_KEY) !== "off");
  }, []);
  const showQuickBar = (on: boolean) => {
    setQuickOn(on);
    if (on) browserStore().removeItem(QUICKBAR_KEY);
    else browserStore().setItem(QUICKBAR_KEY, "off");
  };
  const [spaceHeld, setSpaceHeld] = useState(false);
  const handActive = tool === "hand" || spaceHeld;
  const inlineEdit = useRef<InlineEdit | null>(null);
  /**
   * Botão da barra de edição com o texto sendo escrito no canvas: o texto continua em edição (sem `blur`). Se a
   * edição terminasse no `mousedown`, o canvas se redesenharia e a barra pularia de lugar antes do `mouseup` — o
   * clique caía fora do botão e o primeiro Negrito/Itálico/cor não fazia nada.
   */
  const keepInlineEdit = useRef((e: globalThis.MouseEvent) => {
    if (inlineEdit.current && (e.target as Element | null)?.closest("button"))
      e.preventDefault();
  }).current;
  // Troca a chave do site no canvas para o React refazer o DOM quando a edição de texto o bagunçou.
  const [frameKey, setFrameKey] = useState(0);
  // Fim da escrita no canvas sem outra mudança de estado: redesenha a seleção (as setinhas voltam).
  const [, setEditEnded] = useState(0);
  /** Como arrastar no canvas: trocar de lugar (item ou bloco) ou deslocar livremente. */
  // Modo de arrastar fixo em "free" (movimento livre). O seletor Item | Bloco | Livre da barra está comentado mais
  // abaixo; para trazê-lo de volta, troque esta linha por `const [dragMode, setDragMode] = useState(...)` e descomente.
  const [dragMode] = useState<"block" | "free" | "item">("free");
  const toastTimer = useRef<ReturnType<typeof setTimeout> | undefined>(
    undefined
  );

  const route = useMemo(() => resolveRoute(site, path, "edit"), [site, path]);
  const linkTargetList = useMemo(
    () => linkTargets(site),
    [site.pages, site.categories]
  );
  const dirty = site !== savedRef.current;
  const mainRoot = rootForRoute(route);

  // Edição recusada (nível de acesso, só posts): o aviso dela não é trocado pelo "Feito" que vem logo depois.
  const refusedUntil = useRef(0);
  const flash = useCallback((message: string, refused = false) => {
    if (refused) refusedUntil.current = Date.now() + 1800;
    else if (Date.now() < refusedUntil.current) return;
    setToast(message);
    clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(""), 2400);
  }, []);
  const flashRef = useRef(flash);
  flashRef.current = flash;

  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(PANELS_KEY) ?? "{}");
      const ok = (n: unknown) =>
        typeof n === "number" && n >= PANEL_MIN && n <= PANEL_MAX
          ? n
          : undefined;
      setPanelW({ left: ok(saved.left), right: ok(saved.right) });
    } catch {}
  }, []);

  /** Arrasta a borda de um painel lateral; duplo clique volta ao tamanho padrão. */
  const startResize = (
    side: "left" | "right",
    e: PointerEvent<HTMLElement>
  ) => {
    if (e.button !== 0) return;
    e.preventDefault();
    const panel = e.currentTarget.parentElement?.querySelector<HTMLElement>(
      side === "left" ? ".sbe-left" : ".sbe-right"
    );
    if (!panel) return;
    const x = e.clientX;
    const start =
      panel.getBoundingClientRect().width -
      (side === "left" && !postsOnly ? RAIL_W : 0);
    let last: number | undefined;
    // Sem animação enquanto a pessoa arrasta a borda do painel.
    const root = panel.closest<HTMLElement>(".sbe");
    root?.classList.add("resizing");
    document.body.style.cursor = "col-resize";
    document.body.style.userSelect = "none";
    const move = (ev: globalThis.PointerEvent) => {
      const dx = side === "left" ? ev.clientX - x : x - ev.clientX;
      const w = Math.round(
        Math.min(PANEL_MAX, Math.max(PANEL_MIN, start + dx))
      );
      last = w;
      setPanelW(p => ({ ...p, [side]: w }));
    };
    const up = () => {
      root?.classList.remove("resizing");
      document.body.style.cursor = "";
      document.body.style.userSelect = "";
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
      window.removeEventListener("pointercancel", up);
      try {
        if (last !== undefined)
          localStorage.setItem(
            PANELS_KEY,
            JSON.stringify({ ...panelWRef.current, [side]: last })
          );
      } catch {}
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
    window.addEventListener("pointercancel", up);
  };
  const resetPanel = (side: "left" | "right") => {
    setPanelW(p => {
      const next = { ...p, [side]: undefined };
      try {
        localStorage.setItem(PANELS_KEY, JSON.stringify(next));
      } catch {}
      return next;
    });
  };

  useEffect(() => () => clearTimeout(toastTimer.current), []);

  // Layout pela largura do editor. Com painéis ao lado: como a pessoa deixou da última vez (recolhidos ou não); sem
  // isso, o esquerdo começa fechado em tela estreita. Em gavetas (tablet/celular), começam fechadas.
  useEffect(() => {
    const el = rootRef.current;
    if (!el) return;
    let current: EditorLayout | null = null;
    const apply = () => {
      const next = layoutFor(el.clientWidth || window.innerWidth);
      if (next === current) return;
      const first = current === null;
      current = next;
      setLayout(next);
      if (next !== "dock") {
        setLeftOpen(false);
        setRightOpen(false);
        // No celular, o site começa na visão de celular (a de computador fica pequena demais para tocar).
        if (first && next === "phone") setDevice("mobile");
        return;
      }
      const saved = browserStore().getItem("sbe-panels");
      if (
        saved === "00" ||
        saved === "01" ||
        saved === "10" ||
        saved === "11"
      ) {
        setRightOpen(saved[1] === "1");
      } else {
        setRightOpen(true);
      }
      // O painel da esquerda começa recolhido: só a coluna de ícones aparece, e um clique nela abre a aba.
      setLeftOpen(false);
    };
    apply();
    if (!window.ResizeObserver) return;
    const ro = new ResizeObserver(apply);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  useEffect(() => {
    const el = canvasRef.current;
    if (!(el && window.ResizeObserver)) return;
    // Espera a largura parar de mudar (painel abrindo/fechando com animação): refazer o zoom a cada quadro
    // redesenharia o site inteiro durante a animação.
    let timer: ReturnType<typeof setTimeout> | undefined;
    const ro = new ResizeObserver(() => {
      clearTimeout(timer);
      timer = setTimeout(() => setAvailW(el.clientWidth), 70);
    });
    ro.observe(el);
    setAvailW(el.clientWidth);
    return () => {
      clearTimeout(timer);
      ro.disconnect();
    };
  }, []);

  useEffect(() => {
    if (!storageKey) return;
    try {
      localStorage.setItem(`sbe-log:${storageKey}`, JSON.stringify(log));
    } catch {
      // sem armazenamento (janela privada): a lista vale só nesta sessão.
    }
  }, [log, storageKey]);

  /** Aplica a edição; `meta.key` agrupa edições seguidas do mesmo campo num único passo de desfazer. */
  const postsOnlyRef = useRef(postsOnly);
  postsOnlyRef.current = postsOnly;
  const accessRef = useRef(access);
  accessRef.current = access;
  const edit = useCallback((next: Site, meta: EditMeta = {}) => {
    // Nível de acesso: o que uma função não liberada mudaria é recusado (as automáticas, em silêncio).
    const acc = accessRef.current;
    if (acc && !editsEverything(acc.permissions)) {
      const denied = deniedPermissions(siteRef.current, next, acc.permissions);
      if (denied.length) {
        if (meta.label && !meta.key?.startsWith("widgets-feed"))
          flashRef.current?.(accessMessage(acc.role, denied), true);
        return;
      }
    }
    // Subconta "só posts": qualquer mudança fora dos posts é recusada (as automáticas, em silêncio).
    if (postsOnlyRef.current && !onlyPostsChanged(siteRef.current, next)) {
      if (meta.label && !meta.key?.startsWith("widgets-feed")) {
        flashRef.current?.(POSTS_ONLY_MESSAGE, true);
      }
      return;
    }
    setHistory(h => {
      const now = Date.now();
      // Edição feita em cima do site de antes de uma junção recente (uma imagem que terminou de subir, um modal aberto
      // antes): junta de novo, senão ela traria de volta o que a outra pessoa tinha mudado.
      let n = next;
      for (const r of rebaseLog.current.list) {
        if (now - r.at > 180_000 || n === h.present) continue;
        if (madeBefore(n, r.before, r.after, r.paths)) {
          n = mergeSites(r.before, n, h.present);
          break;
        }
      }
      // Um turno da IA (`ai:<id>`) é um passo só de desfazer, por mais que demore entre uma ferramenta e outra.
      const merge =
        meta.key !== undefined &&
        lastEdit.current.key === meta.key &&
        (meta.key.startsWith("ai:") || now - lastEdit.current.at < 1000);
      lastEdit.current = { at: now, key: meta.key ?? "" };
      trackPosts(deletedRef.current, h.present, n);
      return {
        future: [],
        past: merge ? h.past : [...h.past.slice(-99), h.present],
        present: n,
      };
    });
    const { label } = meta;
    if (label) {
      setLog(l =>
        l[l.length - 1]?.label === label
          ? l
          : [...l, { id: meta.id, kind: meta.kind ?? "Editado", label }].slice(
              -40
            )
      );
    }
  }, []);

  /**
   * Estado do histórico com as junções que vieram depois que ele saiu da tela: desfazer não traz de volta o que os
   * outros mudaram. `null`: mais antigo que as junções guardadas (não dá para trazer com segurança).
   */
  const catchUp = useCallback((s: Site): Site | null => {
    const log = rebaseLog.current;
    const end = log.start + log.list.length;
    let g = genOf.current.get(s) ?? end;
    if (g < log.start) return null;
    let out = s;
    for (; g < end; g++) {
      const r = log.list[g - log.start];
      if (r) out = mergeSites(r.base, out, r.theirs);
    }
    return out;
  }, []);

  const undo = useCallback(() => {
    lastEdit.current = { at: 0, key: "" };
    setHistory(h => {
      const prev = h.past[h.past.length - 1];
      if (!prev) return h;
      const present = catchUp(prev);
      if (!present) return { ...h, past: [] };
      trackPosts(deletedRef.current, h.present, present);
      return {
        future: [h.present, ...h.future],
        past: h.past.slice(0, -1),
        present,
      };
    });
  }, [catchUp]);
  const redo = useCallback(() => {
    lastEdit.current = { at: 0, key: "" };
    setHistory(h => {
      const [next, ...rest] = h.future;
      if (!next) return h;
      const present = catchUp(next);
      if (!present) return { ...h, future: [] };
      trackPosts(deletedRef.current, h.present, present);
      return { future: rest, past: [...h.past, h.present], present };
    });
  }, [catchUp]);

  /**
   * Junta ao editor o site que está no servidor agora (`latest`, versão `rev`), que outra pessoa salvou: vale o que
   * cada um mudou (`mergeSites`). Devolve se algo dos outros entrou.
   */
  const rebase = useCallback((latest: Site, rev: string): boolean => {
    const base = savedRef.current;
    const theirs = shareWith(base, latest);
    revRef.current = rev;
    if (theirs === base) return false;
    const before = siteRef.current;
    const after = mergeSites(base, before, theirs);
    savedRef.current = theirs;
    siteRef.current = after;
    const log = rebaseLog.current;
    const g = log.start + log.list.length;
    log.list.push({
      after,
      at: Date.now(),
      base,
      before,
      paths: changedPaths(base, theirs),
      theirs,
    });
    if (log.list.length > 60) {
      log.list.shift();
      log.start++;
    }
    setHistory(h => {
      for (const list of [h.past, h.future])
        for (const x of list)
          if (!genOf.current.has(x)) genOf.current.set(x, g);
      return {
        ...h,
        present:
          h.present === before ? after : mergeSites(base, h.present, theirs),
      };
    });
    return true;
  }, []);

  const saveNow = useCallback(async (): Promise<boolean> => {
    for (let tries = 0; ; tries++) {
      const current = siteRef.current;
      if (current === savedRef.current) return true;
      setSaveState("saving");
      // Excluído e depois trazido de volta por um caminho que não é edição (Descartar, Recuperar): não é exclusão.
      const ids = new Set(current.posts.map(p => p.id));
      for (const id of deletedRef.current)
        if (ids.has(id)) deletedRef.current.delete(id);
      const base = savedRef.current;
      const sync = postsSync(base, current, deletedRef.current);
      try {
        const result = await onSaveRef.current(current, sync, revRef.current);
        // Outra pessoa salvou antes: junta com o dela e salva de novo (nada foi gravado).
        if (!result.ok && result.conflito && tries < 5) {
          if (rebase(result.conflito.site, result.conflito.rev))
            flash("Juntamos com o que outra pessoa salvou.");
          continue;
        }
        if (result.ok && result.rev !== undefined) {
          revRef.current = result.rev;
          // Quem edita junto fica sabendo pela presença e busca na hora.
          setSavedRev(result.rev);
        }
        if (result.ok)
          for (const id of sync.excluidos ?? []) deletedRef.current.delete(id);
        if (result.ok) {
          const extra = result.mesclar;
          const removidos = new Set(extra?.removidos ?? []);
          if (
            extra &&
            (extra.posts.length > 0 ||
              extra.categories.length > 0 ||
              removidos.size > 0)
          ) {
            const deles = new Map(extra.posts.map(p => [p.id, p]));
            const enviados = new Map(current.posts.map(p => [p.id, p]));
            // Post que este editor já conhecia e o servidor manteve (não estava nos excluídos): volta ao lugar dele.
            const ordem = new Map(base.posts.map((p, i) => [p.id, i]));
            // `s` é `current` ou o que o usuário editou durante o salvamento: post que ele mexeu nesse meio fica como está.
            const junta = (s: Site): Site => {
              const cats = new Set(s.categories.map(c => c.id));
              const tem = new Set(s.posts.map(p => p.id));
              const intocado = (id: string, p: unknown) =>
                !enviados.has(id) || enviados.get(id) === p;
              const fora = extra.posts.filter(
                p => !tem.has(p.id) && !enviados.has(p.id)
              );
              const posts = [
                ...fora.filter(p => !ordem.has(p.id)),
                ...s.posts.flatMap(p => {
                  if (!intocado(p.id, p)) return [p];
                  if (removidos.has(p.id)) return [];
                  return [deles.get(p.id) ?? p];
                }),
              ];
              for (const p of fora) {
                const at = ordem.get(p.id);
                if (at === undefined) continue;
                const depois = posts.findIndex(
                  q => (ordem.get(q.id) ?? -1) > at
                );
                posts.splice(depois < 0 ? posts.length : depois, 0, p);
              }
              return {
                ...s,
                categories: [
                  ...s.categories,
                  ...extra.categories.filter(c => !cats.has(c.id)),
                ],
                posts,
              };
            };
            // O banco já tem `current` mesclado com os posts dos outros; edição feita no meio continua pendente.
            const merged = junta(current);
            savedRef.current = merged;
            // O `siteRef` muda já, não no próximo render (como no `rebase`): o salvamento seguinte da fila (o do
            // "Salvar post" que publica, logo atrás do automático) roda antes de o React redesenhar. Com o `siteRef`
            // antigo, sem os posts dos outros que já estão em `savedRef`, ele os mandava como excluídos por este
            // editor — o post novo de outra pessoa sumia do site segundos depois de ir ao ar.
            const live = siteRef.current;
            const nextLive = live === current ? merged : junta(live);
            siteRef.current = nextLive;
            // Desfazer e refazer também: um estado antigo sem os posts dos outros, salvo de novo, viraria exclusão.
            setHistory(h => ({
              future: h.future.map(junta),
              past: h.past.map(junta),
              present:
                h.present === current
                  ? merged
                  : h.present === live
                    ? nextLive
                    : junta(h.present),
            }));
            const novos = extra.posts.filter(p => !enviados.has(p.id)).length;
            flash(
              novos === 1
                ? "Chegou 1 post novo de outra pessoa."
                : novos > 1
                  ? `Chegaram ${novos} posts novos de outras pessoas.`
                  : "Posts atualizados com o que outras pessoas salvaram."
            );
            setSaveState("saved");
            setSaveError("");
            if (storageKey) clearDraft(browserStore(), storageKey);
            return true;
          }
          savedRef.current = current;
          setSaveState("saved");
          setSaveError("");
          if (storageKey) clearDraft(browserStore(), storageKey);
          if (result.aviso) flash(result.aviso);
          return true;
        }
        setSaveState("error");
        setSaveError(result.error);
        if (storageKey)
          saveDraft(browserStore(), storageKey, current, savedRef.current);
      } catch {
        setSaveState("error");
        setSaveError("Não foi possível salvar. Tente novamente.");
        if (storageKey)
          saveDraft(browserStore(), storageKey, current, savedRef.current);
      }
      return false;
    }
  }, [flash, rebase, storageKey]);

  // Um salvamento por vez: dois ao mesmo tempo podiam chegar fora de ordem e o mais velho ficar gravado.
  const saveRun = useRef<Promise<boolean> | null>(null);
  const save = useCallback((): Promise<boolean> => {
    const prev = saveRun.current;
    const run = (prev ? prev.catch(() => false) : Promise.resolve(false)).then(
      () => saveNow()
    );
    saveRun.current = run;
    void run.finally(() => {
      if (saveRun.current === run) saveRun.current = null;
    });
    return run;
  }, [saveNow]);

  // "Vídeos curtos" ligado a um canal do YouTube: busca os últimos Shorts quando o canal muda ou o que está guardado
  // tem mais de 6 h. Uma tentativa por bloco e canal (erro não fica repetindo).
  const onLoadShortsRef = useRef(onLoadShorts);
  onLoadShortsRef.current = onLoadShorts;
  const shortsTried = useRef(new Set<string>());
  useEffect(() => {
    const load = onLoadShortsRef.current;
    if (!load) return;
    const walk = (blocks: Block[]): Block[] =>
      blocks.flatMap(b => [b, ...walk(b.children ?? [])]);
    for (const [, blocks] of allRoots(site)) {
      for (const b of walk(blocks)) {
        if (b.type !== "shortVideos" || b.props.source !== "youtube") continue;
        const id = (b.props.channel as { id?: string } | undefined)?.id ?? "";
        if (
          !(isYouTubeChannelId(id) && shortFeedStale(b.props.feed as never, id))
        )
          continue;
        const key = `${b.id}:${id}`;
        if (shortsTried.current.has(key)) continue;
        shortsTried.current.add(key);
        load(id)
          .then(items => {
            if (!findBlock(siteRef.current, b.id)) return;
            edit(
              updateBlockProps(siteRef.current, b.id, {
                feed: { at: new Date().toISOString(), channel: id, items },
              }),
              {
                id: b.id,
                key: `shorts-feed:${b.id}`,
                label: "Vídeos curtos · últimos Shorts do YouTube",
              }
            );
            if (items.length === 0)
              flash(
                "Esse canal ainda não tem vídeos: aparecem os colados no painel."
              );
          })
          .catch((error: unknown) =>
            flash(
              error instanceof Error
                ? error.message
                : "Não deu para buscar os vídeos do canal."
            )
          );
      }
    }
  }, [site, edit, flash]);

  // Blocos de vídeo no automático ("Vídeos em alta" e todo bloco com `autoVideo`): os últimos vídeos, Shorts ou lives
  // do canal (mesmo carregador do botão "Vídeos"), quando o canal ou o tipo muda ou o guardado tem mais de 6 h. O bloco
  // guarda um tipo por vez, então o editor lembra o que já buscou de cada canal e tipo (`hubCache`): alternar Vídeos →
  // Lives → Shorts → Vídeos é na hora, sem buscar de novo. Resposta que chega depois de o bloco mudar de canal ou tipo não é gravada. Erro: não tenta de novo sozinho.
  const onLoadVideosRef = useRef(onLoadVideos);
  onLoadVideosRef.current = onLoadVideos;
  const hubCache = useRef(
    new Map<
      string,
      { at: number; items: { image: string; title: string; url: string }[] }
    >()
  );
  const hubLoading = useRef(new Set<string>());
  const hubFailed = useRef(new Set<string>());
  useEffect(() => {
    const load = onLoadVideosRef.current;
    if (!load) return;
    const walk = (blocks: Block[]): Block[] =>
      blocks.flatMap(b => [b, ...walk(b.children ?? [])]);
    for (const [, blocks] of allRoots(site)) {
      for (const b of walk(blocks)) {
        if (!hasAutoVideos(b.type) || b.props.auto !== "yes") continue;
        const id = (b.props.channel as { id?: string } | undefined)?.id ?? "";
        const kind = String(b.props.kind ?? "videos");
        if (
          !(
            isYouTubeChannelId(id) &&
            isChannelVideoKind(kind) &&
            hubFeedStale(b.props.feed as never, id, kind)
          )
        )
          continue;
        const source = `${id}:${kind}`;
        /** Grava no bloco, se ele ainda pede este canal e este tipo no automático. */
        const write = (
          items: { image: string; title: string; url: string }[],
          at: number
        ) => {
          const now = findBlock(siteRef.current, b.id);
          const nowId =
            (now?.props.channel as { id?: string } | undefined)?.id ?? "";
          if (
            now?.props.auto !== "yes" ||
            nowId !== id ||
            String(now.props.kind ?? "videos") !== kind
          )
            return;
          edit(
            updateBlockProps(siteRef.current, b.id, {
              feed: {
                at: new Date(at).toISOString(),
                channel: id,
                items,
                kind,
              },
            }),
            {
              id: b.id,
              key: `hub-feed:${b.id}`,
              label: `${getBlockDefinition(b.type)?.label ?? "Vídeos"} · últimos vídeos do canal`,
            }
          );
        };
        const cached = hubCache.current.get(source);
        if (cached && Date.now() - cached.at < SHORT_FEED_TTL_MS) {
          write(cached.items, cached.at);
          continue;
        }
        if (
          hubLoading.current.has(source) ||
          hubFailed.current.has(`${b.id}:${source}`)
        )
          continue;
        hubLoading.current.add(source);
        load(id, kind)
          .then(page => {
            const items = page.items
              .slice(0, AUTO_FEED_MAX)
              .map(v => ({ image: v.image, title: v.title, url: v.url }));
            const at = Date.now();
            hubCache.current.set(source, { at, items });
            write(items, at);
            if (items.length === 0)
              flash(
                "Esse canal ainda não tem vídeos desse tipo: aparecem os colados no painel."
              );
          })
          .catch((error: unknown) => {
            hubFailed.current.add(`${b.id}:${source}`);
            flash(
              error instanceof Error
                ? error.message
                : "Não deu para buscar os vídeos do canal."
            );
          })
          .finally(() => hubLoading.current.delete(source));
      }
    }
  }, [site, edit, flash]);

  // "Economia, agenda e horóscopo" no automático: dólar, jogos do dia e horóscopo (APIs públicas, pela rota do
  // Atlas), de novo a cada 10 min ou quando muda o signo ou as ligas. O site publicado sai com eles e o script atualiza.
  const onLoadWidgetsRef = useRef(onLoadWidgets);
  onLoadWidgetsRef.current = onLoadWidgets;
  const widgetsLoading = useRef(new Set<string>());
  useEffect(() => {
    const load = onLoadWidgetsRef.current;
    if (!load || postsOnly) return;
    const walk = (blocks: Block[]): Block[] =>
      blocks.flatMap(b => [b, ...walk(b.children ?? [])]);
    for (const [, blocks] of allRoots(site)) {
      for (const b of walk(blocks)) {
        // "Faixa de jogos" no automático usa a mesma rota (só os jogos).
        const strip = b.type === "scoreStrip";
        if (!(b.type === "hubWidgets" || strip) || b.props.auto !== "yes")
          continue;
        const sign = String(b.props.sign ?? "aries");
        const leagues = Array.isArray(b.props.leagues)
          ? (b.props.leagues as string[])
          : [];
        const key = widgetsKey(sign, leagues);
        if (!widgetsStale(b.props.feed as never, key)) continue;
        const loading = `${b.id}:${key}`;
        if (widgetsLoading.current.has(loading)) continue;
        widgetsLoading.current.add(loading);
        load({ leagues, sign })
          .then(data => {
            const now = findBlock(siteRef.current, b.id);
            if (now?.props.auto !== "yes") return;
            edit(
              updateBlockProps(siteRef.current, b.id, {
                feed: strip
                  ? { agenda: data.agenda, at: data.at, key }
                  : { ...data, key },
              }),
              {
                id: b.id,
                key: `widgets-feed:${b.id}`,
                label: strip
                  ? "Faixa de jogos · jogos do dia"
                  : "Economia, agenda e horóscopo · dados do dia",
              }
            );
          })
          .catch(() => undefined)
          .finally(() =>
            setTimeout(() => widgetsLoading.current.delete(loading), 60_000)
          );
      }
    }
  }, [site, edit, postsOnly]);

  // Ao abrir: se um salvamento anterior falhou, a cópia do navegador pode ser recuperada.
  useEffect(() => {
    if (!storageKey) return;
    setRecoverable(readDraft(browserStore(), storageKey, initialSite));
  }, [storageKey, initialSite]);

  // "Salvar automaticamente" (padrão ligado; a escolha fica neste navegador). Lida depois de abrir: o servidor não
  // tem o `localStorage`.
  const [autoSavePref, setAutoSave] = useState(true);
  useEffect(() => {
    setAutoSave(readAutoSave(browserStore()));
  }, []);
  const autoSave = forceAutoSave || autoSavePref;
  const changeAutoSave = (on: boolean) => {
    setAutoSave(on);
    writeAutoSave(browserStore(), on);
  };

  // Salva sozinho um instante depois da última edição (ligar de novo salva o que estava pendente).
  useEffect(() => {
    if (!(dirty && autoSave)) return;
    const t = setTimeout(() => void save(), 1500);
    return () => clearTimeout(t);
  }, [autoSave, dirty, save, site]);

  // Salvamento automático desligado: o que ainda não foi salvo fica copiado neste navegador (a mesma cópia de quando
  // o salvamento falha), para recuperar se a aba fechar ou o navegador travar.
  useEffect(() => {
    if (autoSave || !dirty || !storageKey) return;
    const t = setTimeout(() => {
      if (siteRef.current !== savedRef.current)
        saveDraft(
          browserStore(),
          storageKey,
          siteRef.current,
          savedRef.current
        );
    }, 1500);
    return () => clearTimeout(t);
  }, [autoSave, dirty, site, storageKey]);

  // Quem embrulha o editor (faixa do modo Dev) fica sabendo do não salvo e pode salvar antes de publicar.
  const onUnsavedRef = useRef(onUnsavedChange);
  onUnsavedRef.current = onUnsavedChange;
  // Com o automático sempre ligado (modo Dev), avisa também o que ainda vai ser salvo: a faixa mostra "Salvando…".
  const waiting = dirty && (!autoSave || forceAutoSave);
  useEffect(() => {
    onUnsavedRef.current?.(waiting);
  }, [waiting]);
  // Descartar e recarregar: sem o aviso de sair nem a cópia para recuperar.
  const leaving = useRef(false);
  useEffect(() => {
    if (!controlRef) return;
    controlRef.current = {
      forget: () => {
        leaving.current = true;
        if (storageKey) clearDraft(browserStore(), storageKey);
      },
      save,
    };
    return () => {
      controlRef.current = null;
    };
  }, [controlRef, save, storageKey]);

  // Várias pessoas no mesmo site: ao abrir (a página pode ter vindo do cache do Voltar), ao voltar para a aba e a cada
  // 3 s, busca o que as outras salvaram e junta — quem edita junto vê blocos, itens e cores mudando quase na hora. Não
  // busca durante um salvamento (ele mesmo junta, se precisar), nem com o mouse apertado (no meio de um arrasto) ou
  // com um texto sendo escrito no canvas: refazer o canvas ali tiraria o item de baixo do ponteiro ou o texto do
  // cursor. A próxima busca traz.
  const onPullRef = useRef(onPull);
  onPullRef.current = onPull;
  /** Última busca que trouxe algo de outra pessoa: os cursores ao vivo destacam os blocos que mudaram. */
  const [remoteChange, setRemoteChange] = useState<{
    n: number;
    paths: string[][];
    rev: string;
  } | null>(null);
  const pulls = Boolean(onPull);
  const pullNow = useRef<() => Promise<"fail" | "ok" | "skip">>(
    async () => "skip"
  );
  const pressing = useRef(false);
  useEffect(() => {
    const down = () => {
      pressing.current = true;
    };
    const up = () => {
      pressing.current = false;
    };
    window.addEventListener("pointerdown", down, true);
    window.addEventListener("pointerup", up, true);
    window.addEventListener("pointercancel", up, true);
    return () => {
      window.removeEventListener("pointerdown", down, true);
      window.removeEventListener("pointerup", up, true);
      window.removeEventListener("pointercancel", up, true);
    };
  }, []);
  useEffect(() => {
    if (!pulls) return;
    let busy = false;
    let off = false;
    // Um aviso por minuto: com alguém editando junto, as alterações chegam a cada poucos segundos.
    let warnedAt = 0;
    const pull = async (): Promise<"fail" | "ok" | "skip"> => {
      const asked = revRef.current;
      if (
        busy ||
        saveRun.current ||
        document.hidden ||
        asked === undefined ||
        pressing.current ||
        inlineEdit.current
      )
        return "skip";
      busy = true;
      try {
        const r = await onPullRef.current?.(asked);
        if (!r) return "fail";
        // Um salvamento começou ou terminou no meio (ou começou um arrasto): a resposta fica para a próxima busca.
        if (
          off ||
          saveRun.current ||
          revRef.current !== asked ||
          pressing.current ||
          inlineEdit.current
        )
          return "skip";
        if (r.rev === asked) return "ok";
        if (r.site && rebase(r.site, r.rev)) {
          // Os blocos que a outra pessoa mudou piscam na cor dela (cursores ao vivo).
          const last = rebaseLog.current.list.at(-1);
          if (last) {
            const paths = last.paths.map(p =>
              p.flatMap(x => (typeof x === "object" ? [x.id] : []))
            );
            setRemoteChange(c => ({ n: (c?.n ?? 0) + 1, paths, rev: r.rev }));
          }
          if (Date.now() - warnedAt > 60_000) {
            warnedAt = Date.now();
            flash("Chegaram alterações de outra pessoa.");
          }
        }
        return "ok";
      } catch {
        // Sem internet ou sessão expirada: tenta de novo na próxima.
        return "fail";
      } finally {
        busy = false;
      }
    };
    pullNow.current = pull;
    const first = setTimeout(() => void pull(), 800);
    const every = setInterval(() => void pull(), 3_000);
    const onShow = () => {
      if (!document.hidden) void pull();
    };
    window.addEventListener("focus", onShow);
    document.addEventListener("visibilitychange", onShow);
    return () => {
      off = true;
      pullNow.current = async () => "skip";
      clearTimeout(first);
      clearInterval(every);
      window.removeEventListener("focus", onShow);
      document.removeEventListener("visibilitychange", onShow);
    };
  }, [pulls, rebase, flash]);

  // Salvamento que falhou (internet caiu, computador dormiu, servidor reiniciando) com o automático ligado: tenta de
  // novo sozinho — quando a internet volta, ao voltar para a aba e a cada 20 s — enquanto houver o que salvar. Antes,
  // só uma edição nova ou o "Tentar de novo" salvavam, e quem saiu de perto deixava a alteração pendente.
  useEffect(() => {
    if (saveState !== "error" || !dirty || !autoSave) return;
    const retry = () => {
      if (!document.hidden) void save();
    };
    const every = setInterval(retry, 20_000);
    window.addEventListener("online", retry);
    document.addEventListener("visibilitychange", retry);
    return () => {
      clearInterval(every);
      window.removeEventListener("online", retry);
      document.removeEventListener("visibilitychange", retry);
    };
  }, [saveState, dirty, autoSave, save]);

  // Inatividade: sem mexer (mouse, teclado, toque, rolagem) por `IDLE_MS`, aparece o aviso. Vale para a aba aberta
  // parada (o relógio confere a cada 30 s), para quem volta para a aba e para o computador que acordou (os relógios
  // param dormindo: o primeiro movimento depois de muito tempo já conta como volta).
  const lastActive = useRef(Date.now());
  const [idle, setIdle] = useState<{ now: number; since: number } | null>(null);
  const [idleSync, setIdleSync] = useState<IdleSync>(null);
  useEffect(() => {
    const away = () => {
      const since = lastActive.current;
      if (document.hidden || Date.now() - since < IDLE_MS) return;
      setIdle(cur => cur ?? { now: Date.now(), since });
    };
    const touch = () => {
      away();
      lastActive.current = Date.now();
    };
    let moved = 0;
    const move = () => {
      const t = Date.now();
      if (t - moved < 2000) return;
      moved = t;
      touch();
    };
    const opts = { capture: true, passive: true };
    for (const k of ["pointerdown", "keydown", "wheel", "touchstart"])
      window.addEventListener(k, touch, opts);
    window.addEventListener("pointermove", move, opts);
    document.addEventListener("visibilitychange", away);
    window.addEventListener("focus", away);
    const every = setInterval(away, 30_000);
    return () => {
      for (const k of ["pointerdown", "keydown", "wheel", "touchstart"])
        window.removeEventListener(k, touch, opts);
      window.removeEventListener("pointermove", move, opts);
      document.removeEventListener("visibilitychange", away);
      window.removeEventListener("focus", away);
      clearInterval(every);
    };
  }, []);
  // "Parado há…" atualizado enquanto o aviso está aberto (a pessoa pode voltar horas depois de ele aparecer).
  useEffect(() => {
    if (!idle) return;
    const tick = () => {
      if (!document.hidden)
        setIdle(cur => (cur ? { ...cur, now: Date.now() } : cur));
    };
    const every = setInterval(tick, 30_000);
    document.addEventListener("visibilitychange", tick);
    return () => {
      clearInterval(every);
      document.removeEventListener("visibilitychange", tick);
    };
  }, [idle !== null]);
  // Ao abrir o aviso: grava o texto que estava sendo escrito, salva o que faltava (com o automático ligado) e busca
  // o que outras pessoas salvaram nesse tempo.
  const autoSaveRef = useRef(autoSave);
  autoSaveRef.current = autoSave;
  // Trocou de aba, minimizou ou vai fechar: salva já o que falta (sem esperar o instante do automático).
  useEffect(() => {
    const flush = () => {
      if (
        document.hidden &&
        autoSaveRef.current &&
        siteRef.current !== savedRef.current
      )
        void save();
    };
    document.addEventListener("visibilitychange", flush);
    return () => document.removeEventListener("visibilitychange", flush);
  }, [save]);
  // X do topo: com o automático ligado, espera o salvamento terminar (o que estava na fila e o que falta) antes de
  // sair. Se não salvar, pergunta; a cópia deste navegador fica para recuperar.
  const [exiting, setExiting] = useState(false);
  const exitTo = async (href: string) => {
    if (autoSaveRef.current) {
      setExiting(true);
      const ok = await (siteRef.current !== savedRef.current || saveRun.current
        ? save()
        : Promise.resolve(true));
      setExiting(false);
      if (
        !(
          ok ||
          window.confirm(
            "As últimas alterações NÃO foram salvas. Sair mesmo assim? (Fica uma cópia neste navegador para recuperar.)"
          )
        )
      )
        return;
      if (ok && onExit) {
        onExit(href);
        return;
      }
      // Salvo (ou a pessoa confirmou sair sem salvar): o aviso de sair do navegador não aparece de novo.
      leaving.current = true;
    } else if (onExit && siteRef.current === savedRef.current) {
      onExit(href);
      return;
    }
    window.location.assign(href);
  };
  useEffect(() => {
    if (!idle) return;
    let off = false;
    const typing = inlineEdit.current;
    if (typing) {
      typing.finish(true);
      typing.el.blur();
    }
    setIdleSync(pulls ? "checking" : null);
    void (async () => {
      if (autoSaveRef.current && siteRef.current !== savedRef.current)
        await save();
      if (!pulls) return;
      // "skip" = ocupado (outra busca ou um salvamento no meio): espera um pouco e tenta de novo.
      let r: "fail" | "ok" | "skip" = "skip";
      for (let i = 0; i < 8 && r === "skip" && !off; i++) {
        r = await pullNow.current();
        if (r === "skip") await new Promise(ok => setTimeout(ok, 500));
      }
      if (!off) setIdleSync(r === "fail" ? "fail" : "ok");
    })();
    return () => {
      off = true;
    };
  }, [idle?.since]);
  const idleSave: IdleSave =
    saveState === "saving"
      ? "saving"
      : saveState === "error"
        ? "error"
        : dirty
          ? autoSave
            ? "saving"
            : "unsaved"
          : "saved";

  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => {
      if (!leaving.current) e.preventDefault();
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  // Destaque do bloco (ou do elemento) selecionado dentro do canvas.
  const paintSelectionBox = () => {
    const root = canvasRef.current;
    const box = selBoxRef.current;
    if (!root) return;
    for (const el of Array.from(root.querySelectorAll("[data-selected]")))
      el.removeAttribute("data-selected");
    const block = selectedId
      ? root.querySelector<HTMLElement>(`[data-block-id="${selectedId}"]`)
      : null;
    const target = block && elPath ? elementAt(block, elPath) : null;
    if (block && !target) block.setAttribute("data-selected", "true");
    forceHover(root, target ?? block);
    paintMembers(block);
    // Vários itens: a caixa tracejada envolve todos (cada um ganha o próprio contorno fino em paintMembers).
    const many = block && multiPaths ? memberRect(block, multiPaths) : null;
    // Área invisível com algo dela fora da caixa (o botão arrastado): a seleção envolve tudo o que ela leva.
    const group = !many && target ? groupRect(target) : null;
    paintSelSize(target ?? block, many ?? group);
    paintSelGap(many ? null : target, block);
    if (!box) return;
    // Sem área nesta tela: nada de caixinha perdida no canto do editor.
    if (!target || !(many || hasArea(target))) {
      box.style.display = "none";
      return;
    }
    const r = many ?? group ?? target.getBoundingClientRect();
    box.classList.toggle("multi", Boolean(many));
    box.style.display = "block";
    box.style.left = `${r.left}px`;
    box.style.top = `${r.top}px`;
    box.style.width = `${r.width}px`;
    box.style.height = `${r.height}px`;
    box.style.borderRadius = many ? "0" : radiusOf(target);
  };

  /**
   * Etiqueta "L × A px" embaixo da seleção: o tamanho exato do item no site (px do CSS, sem o zoom do canvas nem a
   * rotação — ver `exactSize`). Com vários itens, o da caixa que envolve todos. Sem espaço embaixo, vai por dentro.
   */
  const paintSelSize = (
    el: HTMLElement | null,
    many: { height: number; left: number; top: number; width: number } | null
  ) => {
    const tag = selSizeRef.current;
    const view = canvasRef.current?.getBoundingClientRect();
    if (!tag) return;
    if (!(el && view) || !el.isConnected || !(many || hasArea(el))) {
      tag.style.display = "none";
      return;
    }
    const frame = el.closest<HTMLElement>(".sbe-frame");
    const zoomOf = (x: Element | null) =>
      (x as (Element & { currentCSSZoom?: number }) | null)?.currentCSSZoom;
    const frameZoom = zoomOf(frame) ?? zoomRef.current;
    const screenZoom = zoomOf(el) ?? frameZoom;
    const rect = many ?? el.getBoundingClientRect();
    const size = many
      ? { height: many.height / frameZoom, width: many.width / frameZoom }
      : exactSize(
          getComputedStyle(el),
          rect,
          screenZoom / (frameZoom || 1),
          screenZoom
        );
    tag.textContent = formatSize(size);
    tag.style.display = "block";
    const w = tag.offsetWidth;
    const h = tag.offsetHeight;
    const below = rect.top + rect.height + 12;
    const top =
      below + h <= view.bottom - 4
        ? below
        : Math.max(rect.top + 4, rect.top + rect.height - h - 12);
    const mid = rect.left + rect.width / 2 - w / 2;
    tag.style.left = `${Math.min(Math.max(mid, view.left + 4), view.right - w - 4)}px`;
    tag.style.top = `${Math.max(top, view.top + 4)}px`;
  };

  /**
   * Linha tracejada com a distância (px do site) do topo do item selecionado até o que se vê logo acima dele — outro
   * item do bloco ou, sem nenhum, a borda de cima da seção. Como no Figma; acompanha o arrasto ao vivo.
   */
  const paintSelGap = (el: HTMLElement | null, block: HTMLElement | null) => {
    const line = selGapRef.current;
    if (!line) return;
    if (!(el && block?.contains(el) && el.isConnected)) {
      line.style.display = "none";
      return;
    }
    const frame = el.closest<HTMLElement>(".sbe-frame");
    const frameZoom =
      (frame as (HTMLElement & { currentCSSZoom?: number }) | null)
        ?.currentCSSZoom ?? zoomRef.current;
    const t = el.getBoundingClientRect();
    // Candidatos: o que termina acima do topo do item e cruza com ele na horizontal (fora ele, o que o contém e o de
    // dentro dele). Do mais baixo para o mais alto, o primeiro que aparece na tela (texto, mídia, caixa pintada).
    const near: { el: HTMLElement; r: DOMRect }[] = [];
    for (const o of Array.from(block.querySelectorAll<HTMLElement>("*"))) {
      if (o === el || o.contains(el) || el.contains(o)) continue;
      if (["STYLE", "SCRIPT", "LINK", "BR", "SOURCE"].includes(o.tagName))
        continue;
      const r = o.getBoundingClientRect();
      if (r.width < 2 || r.height < 2 || r.bottom > t.top + 0.5) continue;
      if (Math.min(r.right, t.right) - Math.max(r.left, t.left) <= 0) continue;
      near.push({ el: o, r });
    }
    near.sort((a, b) => b.r.bottom - a.r.bottom);
    const shows = (o: HTMLElement) => {
      const cs = getComputedStyle(o);
      if (cs.visibility === "hidden" || Number(cs.opacity) === 0) return false;
      if (o.matches("img,svg,video,iframe,canvas,picture")) return true;
      if (showsOwnBox(cs)) return true;
      return Array.from(o.childNodes).some(
        n => n.nodeType === Node.TEXT_NODE && (n.textContent ?? "").trim()
      );
    };
    const hit = near.find(n => shows(n.el));
    const gap = gapAbove(t, hit ? [hit.r] : [], block.getBoundingClientRect());
    const h = t.top - gap.from;
    if (h / frameZoom < 1) {
      line.style.display = "none";
      return;
    }
    // Item estreito (um botão): a linha vai para a direita dele, longe do nome do item no canto de cima.
    const x =
      t.width < 240
        ? Math.max(
            Math.min(t.right - 12, (hit?.r.right ?? t.right) - 4),
            Math.max(t.left, hit?.r.left ?? t.left) + 4
          )
        : gap.x;
    line.style.display = "block";
    line.style.left = `${x}px`;
    line.style.top = `${gap.from}px`;
    line.style.height = `${h}px`;
    const label = line.firstElementChild as HTMLElement | null;
    if (label) label.textContent = formatGap(h / frameZoom);
  };

  /**
   * O que está em volta do item selecionado fica no estado de "mouse em cima" (`HOVER_CLASS`, ver
   * `renderer/force-hover.ts`): o botão do cartão que só aparece no hover, o resumo do "Revelar texto" e o submenu
   * continuam à vista quando o ponteiro vai para o painel. O próprio item não: o painel edita o estilo normal dele.
   */
  const forceHover = (root: HTMLElement, el: HTMLElement | null) => {
    const keep = new Set<Element>();
    for (let p = el?.parentElement; p && p !== root; p = p.parentElement)
      keep.add(p);
    for (const x of Array.from(root.querySelectorAll(`.${HOVER_CLASS}`)))
      if (!keep.has(x)) x.classList.remove(HOVER_CLASS);
    for (const x of keep) x.classList.add(HOVER_CLASS);
  };

  /** Elementos dos caminhos dentro do bloco (os que existem no canvas). */
  const memberEls = (block: HTMLElement, paths: string[]) =>
    paths
      .map(p => elementAt(block, p))
      .filter((el): el is HTMLElement => Boolean(el));

  /** Caixa (px de tela) que envolve todos os itens. */
  const memberRect = (block: HTMLElement, paths: string[]) => {
    const u = unionBox(
      memberEls(block, paths).map(el => el.getBoundingClientRect())
    );
    return u
      ? {
          height: u.bottom - u.top,
          left: u.left,
          top: u.top,
          width: u.right - u.left,
        }
      : null;
  };

  /** Contorno fino em cada item da seleção múltipla. */
  const paintMembers = (block: HTMLElement | null) => {
    const holder = membersRef.current;
    if (!holder) return;
    const els = block && multiPaths ? memberEls(block, multiPaths) : [];
    while (holder.children.length > els.length) holder.lastChild?.remove();
    while (holder.children.length < els.length)
      holder.appendChild(document.createElement("div"));
    els.forEach((el, i) => {
      const r = el.getBoundingClientRect();
      const box = holder.children[i] as HTMLElement;
      box.style.left = `${r.left}px`;
      box.style.top = `${r.top}px`;
      box.style.width = `${r.width}px`;
      box.style.height = `${r.height}px`;
    });
  };

  /** Alças de redimensionar a mídia do post selecionado (quinas = reduz inteira; alça de baixo = corta a altura). */
  const paintMedia = () => {
    const root = canvasRef.current;
    const box = mediaBoxRef.current;
    if (!(root && box)) return;
    const block =
      selectedId && !handActive && !inlineEdit.current
        ? root.querySelector<HTMLElement>(`[data-block-id="${selectedId}"]`)
        : null;
    // Vários itens (grupo ou seleção): alças só nas quinas da moldura que envolve todos — crescem juntos.
    const many = block && multiPaths ? memberRect(block, multiPaths) : null;
    if (many) {
      box.dataset.kind = "group";
      box.dataset.crop = "no";
      box.dataset.align = "center";
      box.style.display = "block";
      box.style.left = `${many.left}px`;
      box.style.top = `${many.top}px`;
      box.style.width = `${many.width}px`;
      box.style.height = `${many.height}px`;
      box.style.borderRadius = "0";
      return;
    }
    // Item solto selecionado: as alças mudam a largura do embrulho que o posiciona.
    const freeWrap = block && !elPath ? freeWrapOf(block) : null;
    if (freeWrap) {
      const r = freeWrap.getBoundingClientRect();
      box.dataset.kind = "free";
      box.dataset.crop = "no";
      box.dataset.align = "center";
      box.style.display = "block";
      box.style.left = `${r.left}px`;
      box.style.top = `${r.top}px`;
      box.style.width = `${r.width}px`;
      box.style.height = `${r.height}px`;
      box.style.borderRadius = "0";
      return;
    }
    const isShape = Boolean(block?.dataset.blockType?.startsWith("shape"));
    const media =
      block?.dataset.blockType === "postItem"
        ? block.querySelector<HTMLElement>(".sb-post-media")
        : isShape
          ? (block?.querySelector<HTMLElement>(".sb-fig") ?? null)
          : null;
    // Qualquer outra imagem ou vídeo do site: as alças aparecem quando ela é o elemento selecionado.
    const picked = block && elPath ? elementAt(block, elPath) : null;
    const generic =
      !media &&
      block?.dataset.blockType !== "postItem" &&
      !isShape &&
      (picked instanceof HTMLImageElement ||
        picked instanceof HTMLVideoElement ||
        picked instanceof HTMLIFrameElement ||
        isEmptyImage(picked))
        ? picked
        : null;
    // Qualquer outro item selecionado (card, botão, texto, caixa): alças nos 4 lados e nos 4 cantos.
    const anyItem =
      !(media || generic) && block && picked && !isShape ? picked : null;
    if (anyItem) {
      const r = itemRect(anyItem);
      box.dataset.kind = "box";
      box.dataset.crop = "no";
      box.dataset.align = anchorOf(anyItem);
      box.style.display = "block";
      box.style.left = `${r.left}px`;
      box.style.top = `${r.top}px`;
      box.style.width = `${r.width}px`;
      box.style.height = `${r.height}px`;
      box.style.borderRadius = radiusOf(anyItem);
      return;
    }
    // Bloco selecionado inteiro (sem item de dentro): alças dos lados (largura) e de baixo (altura). Botão flutuante
    // não tem: o bloco dele é uma faixa sem altura e o tamanho vem do campo "Tamanho".
    const wholeBlock =
      !(media || generic) &&
      block &&
      !elPath &&
      !isShape &&
      block.dataset.blockType !== "postItem" &&
      !floatingButton(block)
        ? block
        : null;
    if (wholeBlock) {
      const r = wholeBlock.getBoundingClientRect();
      box.dataset.kind = "block";
      box.dataset.crop = "yes";
      box.dataset.align = anchorOf(wholeBlock);
      box.style.display = "block";
      box.style.left = `${r.left}px`;
      box.style.top = `${r.top}px`;
      box.style.width = `${r.width}px`;
      box.style.height = `${r.height}px`;
      box.style.borderRadius = "0";
      return;
    }
    const target = media ?? generic;
    if (!target) {
      box.style.display = "none";
      return;
    }
    box.dataset.kind = isShape ? "shape" : generic ? "el" : "media";
    box.dataset.crop = generic instanceof HTMLIFrameElement ? "no" : "yes";
    box.dataset.align = isShape
      ? String(
          findBlock(siteRef.current, selectedId ?? "")?.props.align ?? "left"
        )
      : generic
        ? anchorOf(generic)
        : "center";
    const r = target.getBoundingClientRect();
    box.style.display = "block";
    box.style.left = `${r.left}px`;
    box.style.top = `${r.top}px`;
    box.style.width = `${r.width}px`;
    box.style.height = `${r.height}px`;
    box.style.borderRadius = radiusOf(target);
  };

  /** De que lado o elemento está preso no espaço dele: define de onde ele cresce ao arrastar uma alça. */
  const anchorOf = (
    el: HTMLElement,
    /** Ao arrastar: item que ocupa a largura toda é medido com metade dela, para saber de que lado ele fica. */
    probe = false
  ): "center" | "left" | "right" => {
    const parent = layoutParent(el);
    if (!parent) return "center";
    const gaps = () => {
      const r = el.getBoundingClientRect();
      const p = parent.getBoundingClientRect();
      return { left: r.left - p.left, right: p.right - r.right };
    };
    let { left, right } = gaps();
    if (probe && Math.abs(left - right) <= 6) {
      const prio = el.style.getPropertyPriority("width");
      const value = el.style.getPropertyValue("width");
      el.style.setProperty(
        "width",
        `${Math.max(1, el.getBoundingClientRect().width / zoom / 2)}px`,
        "important"
      );
      ({ left, right } = gaps());
      if (value) el.style.setProperty("width", value, prio);
      else el.style.removeProperty("width");
    }
    if (Math.abs(left - right) <= 6) return "center";
    return left < right ? "left" : "right";
  };

  /**
   * Qual borda fica parada ao arrastar a alça do lado `side` (-1 esquerda, 1 direita). Lados e quinas (`edge`): sempre
   * a do lado oposto, como no Canva — só a borda puxada anda, também no item centrado (antes as duas andavam e a área
   * "escorregava"). `factor` é quanto a largura muda por px de
   * arrasto; `shifts` diz se o item precisa andar junto (deslocamento) e `k` quanto do que a largura mudou o layout
   * já tira do lugar (centrado: metade de cada lado; preso: tudo do lado da alça) — `edgeDrift` corrige o resto.
   */
  const resizeSide = (
    anchor: "center" | "left" | "right",
    side: number,
    edge = false
  ) => {
    if (anchor === "center" && !edge)
      return {
        factor: 2 * side,
        fixed: "center" as const,
        k: 0,
        shifts: false,
      };
    const fixed: "left" | "right" = side === 1 ? "left" : "right";
    return {
      factor: side,
      fixed,
      k: anchor === "center" ? 0.5 : 1,
      shifts: fixed !== anchor,
    };
  };

  /**
   * Quanto (px na tela) a borda que devia ficar parada (`fixed`) saiu do lugar depois de mudar a largura: a medida
   * real corrige o palpite de `anchorOf` (item preso à direita por `margin-left:auto`, `justify-content`, flex
   * convertido pelas setinhas, deslocamento antigo…). Sem isso, numa área assim a alça direita encolhia pelo lado
   * esquerdo. `want` = onde a borda (ou o centro) tem que estar.
   */
  const edgeDrift = (
    el: HTMLElement,
    fixed: "center" | "left" | "right",
    want: number
  ) => {
    const r = el.getBoundingClientRect();
    const got =
      fixed === "left"
        ? r.left
        : fixed === "right"
          ? r.right
          : r.left + r.width / 2;
    return want - got;
  };

  /** Põe a barra de edição junto do elemento selecionado: em cima, ou embaixo quando não cabe. */
  const paintQuick = () => {
    const root = canvasRef.current;
    const bar = quickRef.current;
    if (!(root && bar && selectedId)) return;
    const block = root.querySelector<HTMLElement>(
      `[data-block-id="${selectedId}"]`
    );
    const target =
      block && elPath
        ? elementAt(block, elPath)
        : (floatingButton(block) ?? block);
    if (!target) return;
    const c = root.getBoundingClientRect();
    const many = block && multiPaths ? memberRect(block, multiPaths) : null;
    const r = many
      ? { ...many, bottom: many.top + many.height }
      : target.getBoundingClientRect();
    // Na largura do canvas: o que não cabe fica atrás do "Mais" da barra.
    fitQuickBar(bar, Math.max(120, c.width - 8));
    const bw = bar.offsetWidth;
    const bh = bar.offsetHeight;
    let top = r.top - bh - 8;
    if (top < c.top + 4) top = Math.min(r.bottom + 8, c.bottom - bh - 4);
    top = Math.max(c.top + 4, top);
    const left = Math.max(c.left + 4, Math.min(r.left, c.right - bw - 4));
    bar.style.left = `${left}px`;
    bar.style.top = `${top}px`;
    // As janelas abrem para cima quando há espaço, para não cobrir o que está sendo editado.
    bar.dataset.pop = top - c.top >= 300 && top < r.top ? "up" : "down";
  };

  /** Tira o tamanho provisório do arrasto das formas: depois de gravar, quem manda é o estilo do elemento. */
  const clearLiveSize = () => {
    if (shapeDrag.current) return;
    for (const el of Array.from(
      canvasRef.current?.querySelectorAll<HTMLElement>("[data-live-size]") ?? []
    )) {
      el.style.removeProperty("width");
      el.style.removeProperty("height");
      el.style.removeProperty("object-fit");
      el.removeAttribute("data-live-size");
    }
  };

  const paintSelection = () => {
    clearLiveSize();
    paintSelectionBox();
    paintMedia();
    paintQuick();
    paintMoveBar();
  };

  const moveBarRef = useRef<HTMLDivElement | null>(null);

  /**
   * O que as setinhas da seleção movem: o bloco, ou um elemento grande (da largura da página) com os irmãos dele
   * (sobe até um nível que tenha irmãos, como o arrasto; sem nenhum, move o bloco). `null` = sem setas.
   */
  const moveScope = ():
    | { kind: "block" }
    | {
        el: HTMLElement;
        items: HTMLElement[];
        kind: "item";
        node: HTMLElement;
      }
    | null => {
    if (!selectedId || multiPaths) return null;
    const node = blockEl(selectedId);
    if (!node) return null;
    // Anúncio: clicar nele seleciona a caixa de dentro, mas o que se move entre as seções é o bloco inteiro (trocar a
    // caixa com o rótulo "Publicidade" dentro do próprio anúncio não leva a lugar nenhum).
    if (findBlock(site, selectedId)?.type === "adSlot")
      return { kind: "block" };
    let el = elPath ? elementAt(node, elPath) : null;
    if (!el) return { kind: "block" };
    // Só elementos grandes, da largura da página (como uma faixa ou um banner): item pequeno (botão, texto, imagem
    // dentro de uma coluna) não ganha setas — trocar a ordem dele embaralhava a montagem do bloco.
    if (
      el.getBoundingClientRect().width <
      node.getBoundingClientRect().width * 0.8
    )
      return null;
    const siblingsOf = (x: HTMLElement) =>
      Array.from(x.parentElement?.children ?? []).filter(
        c => !["LINK", "SCRIPT", "STYLE"].includes(c.tagName)
      ) as HTMLElement[];
    const shown = neighbor;
    while (
      el !== node &&
      siblingsOf(el).filter(shown).length < 2 &&
      el.parentElement
    )
      el = el.parentElement;
    if (el === node) return { kind: "block" };
    const r = el.getBoundingClientRect();
    // Vizinho lado a lado (colunas, grade): a ordem mexeria nas colunas, não em cima/embaixo — sem setas. Lado a lado
    // = na mesma altura e um ao lado do outro; um título com margem negativa que encosta na grade de cima não conta.
    const sideBySide = siblingsOf(el).some(x => {
      if (x === el || !shown(x)) return false;
      const b = x.getBoundingClientRect();
      return (
        b.top < r.bottom - 1 &&
        r.top < b.bottom - 1 &&
        (b.left >= r.right - 1 || b.right <= r.left + 1)
      );
    });
    if (sideBySide) return null;
    // Ordem visual de hoje (CSS `order` salvo, senão a do DOM), igual ao arrasto.
    const orderOf = (x: HTMLElement) =>
      Number.parseInt(getComputedStyle(x).order, 10) || 0;
    const items = siblingsOf(el)
      .map((x, i) => ({ i, o: orderOf(x), x }))
      .sort((a, b) => a.o - b.o || a.i - b.i)
      .map(v => v.x);
    return { el, items, kind: "item", node };
  };

  /** O bloco aparece no canvas? (oculto, item solto ou bloco que não desenha nada não conta como vizinho) */
  const blockShown = (b: Block) =>
    !(b.hidden || b.place) &&
    Boolean(blockEl(b.id) && hasSize(blockEl(b.id) as HTMLElement));

  /**
   * Leva o bloco selecionado para a seção vizinha da página (pula os que não aparecem; no começo ou no fim de um
   * contêiner, sai dele). `fromItem`: o item de dentro já estava na ponta do bloco e o bloco foi junto.
   */
  const stepSelectedBlock = (dir: -1 | 1, fromItem: boolean) => {
    if (!selected) return;
    const name = labelOf(selected.type);
    const next = stepBlock(site, selected.id, dir, blockShown);
    if (next === site) {
      flash(
        dir < 0 ? "Já está no começo da página." : "Já está no fim da página."
      );
      return;
    }
    edit(next, {
      id: selected.id,
      label: `${dir < 0 ? "Moveu para cima" : "Moveu para baixo"} · ${name}`,
    });
    if (fromItem)
      flash(
        `O item já estava na ponta do bloco: o bloco “${name}” inteiro foi para ${dir < 0 ? "cima" : "baixo"}.`
      );
    setTimeout(() => revealInCanvas(selected.id, elPath), 60);
  };

  /**
   * Setinhas da seleção (e Alt+↑/↓): leva o bloco ou o item um lugar para antes (−1) ou para depois (1). Item na
   * ponta do bloco: o bloco inteiro passa para a seção vizinha (as setas sempre andam pela página).
   */
  const moveSelected = (dir: -1 | 1) => {
    const scope = moveScope();
    if (!(scope && selected)) return;
    const name = labelOf(selected.type);
    if (scope.kind === "block") {
      stepSelectedBlock(dir, false);
      return;
    }
    const { el, items, node } = scope;
    const order = stepOrder(items, el, dir, neighbor);
    if (!order) {
      stepSelectedBlock(dir, true);
      return;
    }
    const parent = el.parentElement;
    if (!parent) return;
    // A ordem (CSS `order`) só vale em flex ou grid: num pai comum, ele vira uma coluna flex (como no arrasto).
    const convert = !/flex|grid/.test(getComputedStyle(parent).display);
    const keep = convert ? keepInColumn(parent, items.filter(inFlow)) : null;
    edit(
      setElementOrders(
        site,
        selected.id,
        order.map((x, k) => ({
          order: k,
          patch: keep?.get(x),
          path: pathWithin(x, node),
        })),
        convert
          ? {
              patch: { display: "flex", flexDirection: "column" },
              path: pathWithin(parent, node),
            }
          : undefined
      ),
      {
        id: selected.id,
        label: `${dir < 0 ? "Moveu para antes" : "Moveu para depois"} · ${name}`,
      }
    );
  };

  /**
   * Setinhas da camada (painel Camadas): troca o item selecionado de lugar com o vizinho de dentro da mesma caixa
   * (título, texto, botão, vídeo), em qualquer tamanho — o layout muda na hora, como no arrasto. Caixa de um item só
   * (o embrulho do vídeo): troca a caixa. Na ponta, avisa em vez de sair da caixa.
   */
  const stepItemInLayers = (dir: -1 | 1) => {
    if (!(selected && elPath) || multiPaths) return;
    const node = blockEl(selected.id);
    let el = node ? elementAt(node, elPath) : null;
    if (!(node && el)) return;
    const siblingsOf = (x: HTMLElement) =>
      Array.from(x.parentElement?.children ?? []).filter(
        c => !["LINK", "SCRIPT", "STYLE"].includes(c.tagName)
      ) as HTMLElement[];
    while (
      el !== node &&
      siblingsOf(el).filter(neighbor).length < 2 &&
      el.parentElement
    )
      el = el.parentElement;
    const parent = el.parentElement;
    if (el === node || !parent) {
      flash("Este item não tem vizinho para trocar de lugar.");
      return;
    }
    const orderOf = (x: HTMLElement) =>
      Number.parseInt(getComputedStyle(x).order, 10) || 0;
    const items = siblingsOf(el)
      .map((x, i) => ({ i, o: orderOf(x), x }))
      .sort((a, b) => a.o - b.o || a.i - b.i)
      .map(v => v.x);
    const order = stepOrder(items, el, dir, neighbor);
    if (!order) {
      flash(
        dir < 0 ? "Já é o primeiro aqui dentro." : "Já é o último aqui dentro."
      );
      return;
    }
    // A ordem (CSS `order`) só vale em flex ou grid: num pai comum, ele vira uma coluna flex (como no arrasto).
    const convert = !/flex|grid/.test(getComputedStyle(parent).display);
    const keep = convert ? keepInColumn(parent, items.filter(inFlow)) : null;
    edit(
      setElementOrders(
        site,
        selected.id,
        order.map((x, k) => ({
          order: k,
          patch: keep?.get(x),
          path: pathWithin(x, node),
        })),
        convert
          ? {
              patch: { display: "flex", flexDirection: "column" },
              path: pathWithin(parent, node),
            }
          : undefined
      ),
      {
        id: selected.id,
        label: `${dir < 0 ? "Moveu para antes" : "Moveu para depois"} · ${elName || labelOf(selected.type)}`,
      }
    );
    setTimeout(paintSelectionBox, 60);
  };

  /** Desenha as setinhas na lateral direita do que está selecionado (no meio da parte que aparece na tela). */
  const paintMoveBar = () => {
    const bar = moveBarRef.current;
    if (!bar) return;
    const scope = inlineEdit.current || framing ? null : moveScope();
    const node = selectedId ? blockEl(selectedId) : null;
    const target = scope?.kind === "item" ? scope.el : node;
    const view = canvasRef.current?.getBoundingClientRect();
    if (!(scope && target && view)) {
      bar.style.display = "none";
      return;
    }
    const r = target.getBoundingClientRect();
    const top = Math.max(r.top, view.top);
    const bottom = Math.min(r.bottom, view.bottom);
    if (bottom <= top) {
      bar.style.display = "none";
      return;
    }
    bar.style.display = "flex";
    const w = bar.offsetWidth;
    const h = bar.offsetHeight;
    // Fora da caixa, à direita; sem espaço (bloco da largura toda), por dentro da borda.
    const left = r.right + 8 + w <= view.right ? r.right + 8 : r.right - w - 8;
    bar.style.left = `${Math.max(view.left + 4, left)}px`;
    bar.style.top = `${Math.round((top + bottom) / 2 - h / 2)}px`;
    const [back, forward] = Array.from(bar.children) as HTMLElement[];
    const what = scope.kind === "block" ? "o bloco" : "o item";
    if (back) back.title = `Mover ${what} para cima (Alt+↑)`;
    if (forward) forward.title = `Mover ${what} para baixo (Alt+↓)`;
  };
  useEffect(paintSelection);
  // Durante o arrasto e logo depois de soltar, o canvas não "ancora" a rolagem: o navegador rolava a página para
  // compensar o item que mudou, e ele parecia pular ao soltar.
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    const hold = (e: globalThis.PointerEvent) => {
      if (!(e.target as Element | null)?.closest?.(".sbe-canvas,.sbe-mediabox"))
        return;
      clearTimeout(timer);
      if (canvasRef.current) canvasRef.current.style.overflowAnchor = "none";
    };
    const release = () => {
      clearTimeout(timer);
      timer = setTimeout(() => {
        if (canvasRef.current) canvasRef.current.style.overflowAnchor = "";
      }, 400);
    };
    window.addEventListener("pointerdown", hold, true);
    window.addEventListener("pointerup", release, true);
    window.addEventListener("pointercancel", release, true);
    return () => {
      clearTimeout(timer);
      window.removeEventListener("pointerdown", hold, true);
      window.removeEventListener("pointerup", release, true);
      window.removeEventListener("pointercancel", release, true);
    };
  }, []);
  // Selecionou outro bloco sem tirar o foco do texto (pela lista de camadas, pelo teclado): termina a escrita no
  // canvas e grava o que foi digitado; senão as setinhas e as alças ficavam escondidas como se ainda escrevesse.
  useEffect(() => {
    const typing = inlineEdit.current;
    if (!typing) return;
    // O texto está no bloco selecionado (ou num bloco dentro dele)? Continua escrevendo.
    for (
      let b = typing.el.closest<HTMLElement>("[data-block-id]");
      b;
      b = b.parentElement?.closest<HTMLElement>("[data-block-id]") ?? null
    )
      if (b.dataset.blockId === selectedId) return;
    typing.finish(true);
    typing.el.blur();
  });

  /**
   * Arrastar uma alça da mídia do post. Quina: muda a largura (em % do espaço do post) e a mídia continua
   * inteira, só menor. Alça de baixo: muda a altura da moldura, e a mídia é cortada para caber (vídeo em
   * retrato perde menos). Alças dos lados: estreitam ou alargam a moldura mantendo a altura, e a mídia é
   * cortada dos lados. Mostra ao vivo e grava ao soltar.
   */
  /**
   * Arrastar uma alça de uma forma (linha, retângulo, quadrado, círculo): grava a largura e a altura em px no
   * estilo do elemento. Quadrado e círculo mantêm os lados iguais; a linha engrossa pela alça de baixo.
   */
  const startShapeResize = (
    blockId: string,
    mode: "corner" | "height" | "side",
    corner: string
  ) => {
    const node = blockEl(blockId);
    const el = node?.querySelector<HTMLElement>(".sb-fig");
    const block = findBlock(siteRef.current, blockId);
    const wrap = el?.parentElement;
    const start = pointerStart.current;
    if (!(node && el && wrap && block && start)) return;
    const cs = getComputedStyle(wrap);
    const maxW =
      wrap.clientWidth -
      Number.parseFloat(cs.paddingLeft) -
      Number.parseFloat(cs.paddingRight);
    const w0 = el.offsetWidth;
    const h0 = el.offsetHeight;
    const align = String(block.props.align ?? "left");
    const side = corner.includes("w") ? -1 : 1;
    // Centrada, a forma cresce dos dois lados (o dobro do arrasto); alinhada, só pelo lado de fora.
    const factor =
      align === "center"
        ? 2 * side
        : align === "left"
          ? side === 1
            ? 1
            : 0
          : side === -1
            ? -1
            : 0;
    const square = el.classList.contains("sb-fig-eq");
    let w = w0;
    let h = h0;
    let moved = false;
    shapeDrag.current = true;
    const r0 = el.getBoundingClientRect();
    const lines = resizeLines(node, el);
    const edges = widthEdges(
      r0,
      align === "center" ? "center" : align === "right" ? "right" : "left",
      zoom
    );
    const move = (ev: globalThis.PointerEvent) => {
      moved = true;
      const dx = (ev.clientX - start.x) / zoom;
      const dy = (ev.clientY - start.y) / zoom;
      let gx: number | undefined;
      let gy: number | undefined;
      if (mode !== "height") {
        w = Math.min(maxW, Math.max(8, w0 + factor * dx));
        if (!ev.altKey) {
          const sn = snapSize(w, edges, lines.xs);
          w = Math.min(maxW, Math.max(8, sn.size));
          gx = sn.guide;
        }
      }
      if (mode !== "side") {
        h = Math.min(1200, Math.max(1, h0 + dy));
        if (!ev.altKey) {
          const sn = snapSize(h, [{ base: r0.top, slope: zoom }], lines.ys);
          h = Math.min(1200, Math.max(1, sn.size));
          gy = sn.guide;
        }
      }
      showGuides(gx, gy);
      if (square) {
        const size =
          mode === "side" ? w : mode === "height" ? h : Math.max(w, h);
        w = Math.min(maxW, size);
        h = w;
      }
      el.dataset.liveSize = "1";
      el.style.setProperty("width", `${Math.round(w)}px`, "important");
      el.style.setProperty("height", `${Math.round(h)}px`, "important");
      paintMedia();
      paintSelectionBox();
    };
    const up = () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
      window.removeEventListener("pointercancel", up);
      shapeDrag.current = false;
      showGuides();
      showBounds(null);
      if (!moved) return;
      justDragged.current = true;
      setTimeout(() => {
        justDragged.current = false;
      }, 0);
      edit(
        updateElementStyle(siteRef.current, blockId, pathWithin(el, node), {
          height: Math.round(h),
          width: Math.round(w),
        }),
        {
          id: blockId,
          key: `shape:${blockId}`,
          label: `Redimensionou · ${labelOf(block.type)}`,
        }
      );
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
    window.addEventListener("pointercancel", up);
  };

  /**
   * Arrastar as alças de qualquer imagem ou vídeo (ou do espaço de imagem ainda vazio): a quina muda o tamanho todo,
   * sem cortar e sem achatar (fica a proporção que ela mostra agora); as alças dos lados, a de baixo e a de cima mudam
   * a moldura e cortam o que passar (a de cima cresce para cima: a base fica no lugar em tela larga). Vídeo de link
   * (player) só muda de tamanho, porque tem proporção fixa.
   *
   * Responsivo: a largura é gravada em % do espaço do elemento e o corte vira proporção (`aspect-ratio`): no celular a
   * imagem encolhe junto em vez de estourar a coluna. Quando a caixa em volta acompanha a imagem (o logo do cabeçalho,
   * numa caixa solta), o `%` seria circular e a largura vai em px (`percentBase`).
   */
  const startElementResize = (
    blockId: string,
    mode: "corner" | "height" | "side" | "top",
    corner: string
  ) => {
    const node = blockEl(blockId);
    const media = node && elPath ? elementAt(node, elPath) : null;
    // Foto que preenche uma moldura que corta o que sai (o card dos shorts, a foto da notícia do portal): mudar a foto
    // não aparecia, a moldura escondia. As alças mudam a moldura, e a foto continua preenchendo.
    const frame =
      node && media && !(media instanceof HTMLIFrameElement)
        ? clipFrame(media, node)
        : null;
    const el = frame ?? media;
    const block = findBlock(siteRef.current, blockId);
    const start = pointerStart.current;
    const parent = el ? layoutParent(el) : null;
    if (!(node && el && block && start && parent)) return;
    // Px da tela por px do item: o zoom do canvas e a escala do que está em volta.
    const view = zoom * outerScale(el, zoom);
    const path = pathWithin(el, node);
    const iframe = el instanceof HTMLIFrameElement;
    // Foto da moldura com proporção ou altura próprias (`16/9`): passa a preencher a moldura, senão sobrava ou faltava.
    const fill =
      frame && media && getComputedStyle(media).position !== "absolute"
        ? media
        : null;
    const fillBefore = [
      "height",
      "aspect-ratio",
      "min-height",
      "object-fit",
    ].map(prop => ({
      prio: fill?.style.getPropertyPriority(prop) ?? "",
      prop,
      value: fill?.style.getPropertyValue(prop) ?? "",
    }));
    if (iframe && (mode === "height" || mode === "top")) return;
    const resume = stopTransition(el);
    const flex =
      mode === "height" || mode === "top" ? null : freeFlex(el, view, 1);
    const pctBase = percentBase(el, view);
    const r0 = el.getBoundingClientRect();
    const w0 = r0.width / view;
    const h0 = r0.height / view;
    const hk = tiltedHeight(el, h0);
    // Como no Canva, a foto não para na coluna: cresce até a borda da página do lado para onde vai (centralizada, até
    // a largura da página). No celular e no tablet estreito ela volta a caber na tela (`wideWidthCss`). Sem base de %:
    // até a largura do bloco (o logo pode crescer além da caixa dele, que acompanha).
    const page = node
      .closest<HTMLElement>(".sbe-frame")
      ?.getBoundingClientRect();
    const sideOf = resizeSide(
      anchorOf(el, true),
      corner.includes("w") ? -1 : 1,
      mode === "side" || mode === "corner"
    );
    const room = page
      ? (sideOf.fixed === "left"
          ? page.right - r0.left
          : sideOf.fixed === "right"
            ? r0.right - page.left
            : page.width) / view
      : 0;
    const maxW = Math.max(
      pctBase ?? node.getBoundingClientRect().width / view,
      room,
      w0
    );
    /** Largura da coluna em px do site (com largura em px, a base do "mais larga que a coluna"). */
    const colW = parent.getBoundingClientRect().width / view;
    const pctCap = pctBase ? Math.ceil((maxW / pctBase) * 100) : 100;
    const saved = savedStyle(block, path);
    const hadCrop =
      saved?.height !== undefined || saved?.aspectRatio !== undefined;
    // A imagem aparece com outra proporção que a do arquivo (altura fixa do template com `cover`): a quina mantém a
    // proporção que ela mostra, senão ela "achatava" ao soltar.
    const natural = naturalRatio(el);
    const reshaped =
      natural > 0 &&
      Math.abs(w0 / Math.max(1, h0 * hk) - natural) / natural > 0.03;
    const side = corner.includes("w") ? -1 : 1;
    const { factor, fixed, k, shifts } = sideOf;
    // Altura mínima ou máxima do template (a foto de 420 px do destaque, o teto de 620 px do hero): seguravam a altura
    // e a quina só mudava a largura. Com o corte, a proporção manda.
    const limits = getComputedStyle(el);
    const capped = limits.maxHeight !== "none";
    const minWide = hasMinWidth(el);
    const bounded = capped || Number.parseFloat(limits.minHeight) > 0;
    const place = keepPlace(
      el,
      view,
      1,
      fixed,
      undefined,
      savedSideMargin(block, path)
    );
    const vertical = mode === "height" || mode === "top";
    // Corte em imagem e vídeo de arquivo; o player de link e o mapa só mudam de tamanho — na quina, com a proporção
    // gravada, senão a altura fixa do template (o mapa) ficava e só a largura mudava.
    const crop = iframe
      ? mode === "corner"
      : Boolean(frame) || mode !== "corner" || hadCrop || reshaped || bounded;
    const base = parseTranslate(savedTranslate(block, path));
    // Em px quando a largura em % não dá o tamanho pedido (ver `startBoxResize`).
    let inPx = !pctBase || Boolean(el.closest("td,th"));
    const widthOf = (w: number) =>
      pctBase && !inPx
        ? `${resizeWidth(w, pctBase, pctCap)}%`
        : `${Math.round(w)}px`;
    /** Mais larga que a coluna: o `max-width` do template (`max-width:100%`) não pode segurar a foto. */
    const wide = (w: number) =>
      pctBase && !inPx
        ? resizeWidth(w, pctBase, pctCap) > 100
        : inPx
          ? true
          : w > colW + 0.5;
    let w = w0;
    let h = h0;
    let moved = false;
    // `style` de antes (o bloco pode escrever alguns): volta igual ao soltar, e quem manda passa a ser o estilo gravado.
    const before = [
      "width",
      "min-width",
      "max-width",
      "flex-shrink",
      "flex-basis",
      "flex-grow",
      "height",
      "aspect-ratio",
      "min-height",
      "max-height",
      "object-fit",
      "translate",
    ].map(prop => ({
      prio: el.style.getPropertyPriority(prop),
      prop,
      value: el.style.getPropertyValue(prop),
    }));
    shapeDrag.current = true;
    const minW = pctBase ? Math.max(24, pctBase * 0.05) : 24;
    // Encaixe: a borda que anda gruda nas bordas e centros por perto e na borda do template (Alt desliga).
    const lines = resizeLines(node, el);
    const edges = widthEdges(r0, fixed, view);
    /** Deslocamento para a borda parada ficar no lugar: em cima (alça de cima) e do lado preso (alça desse lado). */
    const fromTop =
      mode === "top" || (mode === "corner" && corner.startsWith("n"));
    // Correção medida da borda parada (ver `edgeDrift`), em px do site.
    let fix = 0;
    let fixY = 0;
    const want =
      fixed === "left"
        ? r0.left
        : fixed === "right"
          ? r0.right
          : r0.left + r0.width / 2;
    const shift = () => ({
      x: Math.round(
        base.x - (shifts && !vertical ? side * -k * (w - w0) : 0) + fix
      ),
      y: Math.round(base.y - (fromTop ? h - h0 : 0) + fixY),
    });
    const guessMoves = fromTop || (shifts && !vertical);
    const moves = () =>
      guessMoves || Math.abs(fix) >= 0.5 || Math.abs(fixY) >= 0.5;
    const move = (ev: globalThis.PointerEvent) => {
      moved = true;
      const dx = (ev.clientX - start.x) / view;
      const dy = (ev.clientY - start.y) / view;
      let gx: number | undefined;
      let gy: number | undefined;
      if (vertical) {
        h = Math.min(3000, Math.max(24, mode === "top" ? h0 - dy : h0 + dy));
        if (!ev.altKey) {
          const edge =
            mode === "top"
              ? { base: r0.bottom, slope: -view }
              : { base: r0.top, slope: view };
          const sn = snapSize(h, [edge], lines.ys);
          h = Math.min(3000, Math.max(24, sn.size));
          gy = sn.guide;
        }
      } else {
        w = Math.min(maxW, Math.max(minW, w0 + factor * dx));
        if (!ev.altKey) {
          const sn = snapSize(w, edges, lines.xs);
          w = Math.min(maxW, Math.max(minW, sn.size));
          gx = sn.guide;
        }
        if (mode === "corner") h = h0 * (w / w0);
      }
      showGuides(gx, gy);
      el.dataset.liveSize = "1";
      if (minWide) el.style.setProperty("min-width", "0", "important");
      el.style.setProperty("width", widthOf(w), "important");
      if (wide(w)) {
        el.style.setProperty("max-width", "none", "important");
      } else {
        el.style.removeProperty("max-width");
      }
      el.style.setProperty("flex-shrink", "0", "important");
      if (!inPx) {
        const got = el.getBoundingClientRect().width / view;
        if (Math.abs(got - w) > Math.max(1.5, w * 0.01)) {
          inPx = true;
          el.style.setProperty("width", widthOf(w), "important");
          el.style.setProperty("max-width", "none", "important");
        }
      }
      el.style.setProperty("height", "auto", "important");
      if (crop) {
        el.style.setProperty(
          "aspect-ratio",
          String(resizeRatio(w, h * hk)),
          "important"
        );
        el.style.setProperty("min-height", "0", "important");
        if (capped) el.style.setProperty("max-height", "none", "important");
        el.style.setProperty("object-fit", "cover", "important");
      }
      if (fill) {
        fill.style.setProperty("height", "100%", "important");
        fill.style.setProperty("aspect-ratio", "auto", "important");
        fill.style.setProperty("min-height", "0", "important");
        fill.style.setProperty("object-fit", "cover", "important");
      }
      place.hold();
      if (moves())
        el.style.setProperty(
          "translate",
          formatTranslate(shift()),
          "important"
        );
      if (!vertical) {
        const drift = edgeDrift(el, fixed, want) / view;
        if (Math.abs(drift) >= 0.5) {
          fix += drift;
          el.style.setProperty(
            "translate",
            formatTranslate(shift()),
            "important"
          );
        }
      }
      // Quina: a oposta fica parada nos dois eixos, como no Canva (o item no meio da linha sairia do lugar na altura).
      if (mode === "corner") {
        const r = el.getBoundingClientRect();
        const dy = (fromTop ? r0.bottom - r.bottom : r0.top - r.top) / view;
        if (Math.abs(dy) >= 0.5) {
          fixY += dy;
          el.style.setProperty(
            "translate",
            formatTranslate(shift()),
            "important"
          );
        }
      }
      paintMedia();
      paintSelectionBox();
    };
    const up = () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
      window.removeEventListener("pointercancel", up);
      shapeDrag.current = false;
      showGuides();
      showBounds(null);
      const squeezed = moved && shrinksBack(el);
      for (const { prio, prop, value } of before) {
        if (value) el.style.setProperty(prop, value, prio);
        else el.style.removeProperty(prop);
      }
      if (fill)
        for (const { prio, prop, value } of fillBefore) {
          if (value) fill.style.setProperty(prop, value, prio);
          else fill.style.removeProperty(prop);
        }
      place.restore();
      flex?.restore();
      resume();
      el.removeAttribute("data-live-size");
      if (!moved) return;
      justDragged.current = true;
      setTimeout(() => {
        justDragged.current = false;
      }, 0);
      const patch: Record<string, string | number | undefined> = crop
        ? {
            aspectRatio: resizeRatio(w, h * hk),
            height: "auto",
            objectFit: "cover",
            width: widthOf(w),
          }
        : {
            aspectRatio: undefined,
            // A altura fixa do template (ex.: o logo) voltaria e achataria a imagem: a altura acompanha a largura.
            height: iframe ? undefined : "auto",
            width: widthOf(w),
          };
      // Com largura gravada, o `max-width` do template sai: senão ele encolhia a foto de volta ao soltar a alça.
      patch.maxWidth = "none";
      patch.flexShrink = w > colW + 0.5 || squeezed ? "0" : undefined;
      if (crop && capped) patch.maxHeight = "none";
      if (minWide) patch.minWidth = "0";
      Object.assign(patch, place.patch());
      if (flex) Object.assign(patch, flex.patch);
      if (moves()) {
        const t = shift();
        patch.translate =
          t.x === 0 && t.y === 0 ? undefined : formatTranslate(t);
      }
      let next = updateElementStyle(siteRef.current, blockId, path, patch);
      if (fill)
        next = updateElementStyle(next, blockId, pathWithin(fill, node), {
          aspectRatio: "auto",
          height: "100%",
          objectFit: "cover",
        });
      edit(next, {
        id: blockId,
        key: `el-size:${blockId}:${path}`,
        label: `${crop && mode !== "corner" ? "Cortou" : "Redimensionou"} · ${labelOf(block.type)}`,
      });
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
    window.addEventListener("pointercancel", up);
  };

  /**
   * Alças do bloco inteiro. Lados: a largura vira % do espaço do bloco (acompanha a tela no celular e no tablet);
   * bloco centralizado cresce dos dois lados e fica no meio. Alça de baixo: altura mínima. As duas encaixam nas
   * guias e na borda do template (Alt desliga).
   */
  const startBlockResize = (
    blockId: string,
    mode: "corner" | "height" | "side",
    corner: string
  ) => {
    const node = blockEl(blockId);
    const block = findBlock(siteRef.current, blockId);
    const start = pointerStart.current;
    const parent = node ? layoutParent(node) : null;
    if (!(node && block && start && parent)) return;
    const cs = getComputedStyle(parent);
    const maxW =
      parent.clientWidth -
      Number.parseFloat(cs.paddingLeft) -
      Number.parseFloat(cs.paddingRight);
    if (maxW <= 0) return;
    const w0 = node.offsetWidth;
    const h0 = node.offsetHeight;
    const anchor = anchorOf(node);
    const side = corner.includes("w") ? -1 : 1;
    const factor =
      anchor === "center"
        ? 2 * side
        : anchor === "left"
          ? side === 1
            ? 1
            : 0
          : side === -1
            ? -1
            : 0;
    const r0 = node.getBoundingClientRect();
    const lines = resizeLines(node, node);
    const edges = widthEdges(r0, anchor, zoom);
    const minW = Math.max(60, maxW * 0.1);
    let w = w0;
    let h = h0;
    let moved = false;
    // O React escreve essas propriedades no `style` do bloco: ao soltar, voltam exatamente como estavam (apagar faria
    // sumir as que o React não reescreve por não terem mudado), e o React aplica só o que mudou.
    const LIVE = ["width", "min-height", "margin-left", "margin-right"];
    const before = LIVE.map(prop => ({
      prio: node.style.getPropertyPriority(prop),
      prop,
      value: node.style.getPropertyValue(prop),
    }));
    const move = (ev: globalThis.PointerEvent) => {
      moved = true;
      let gx: number | undefined;
      let gy: number | undefined;
      if (mode === "height" || mode === "corner") {
        h = Math.max(20, h0 + (ev.clientY - start.y) / zoom);
        if (!ev.altKey) {
          const sn = snapSize(h, [{ base: r0.top, slope: zoom }], lines.ys);
          h = Math.max(20, sn.size);
          gy = sn.guide;
        }
        node.style.setProperty("min-height", `${Math.round(h)}px`, "important");
      }
      if (mode !== "height") {
        w = Math.min(
          maxW,
          Math.max(minW, w0 + (factor * (ev.clientX - start.x)) / zoom)
        );
        if (!ev.altKey) {
          const sn = snapSize(w, edges, lines.xs);
          w = Math.min(maxW, Math.max(minW, sn.size));
          gx = sn.guide;
        }
        node.style.setProperty(
          "width",
          `${resizeWidth(w, maxW)}%`,
          "important"
        );
        if (anchor === "center") {
          node.style.setProperty("margin-left", "auto", "important");
          node.style.setProperty("margin-right", "auto", "important");
        } else if (anchor === "right")
          node.style.setProperty("margin-left", "auto", "important");
      }
      showGuides(gx, gy);
      paintMedia();
      paintSelectionBox();
    };
    const up = () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
      window.removeEventListener("pointercancel", up);
      showGuides();
      showBounds(null);
      for (const { prio, prop, value } of before) {
        if (value) node.style.setProperty(prop, value, prio);
        else node.style.removeProperty(prop);
      }
      if (!moved) return;
      justDragged.current = true;
      setTimeout(() => {
        justDragged.current = false;
      }, 0);
      const pct = resizeWidth(w, maxW);
      const full = pct >= 99.5;
      // A margem automática centraliza (ou encosta à direita) só se a pessoa não escolheu uma margem própria.
      const ownMargin =
        block.style?.margin !== undefined &&
        !String(block.style.margin).includes("auto");
      const margin =
        full || ownMargin
          ? undefined
          : anchor === "center"
            ? "0 auto"
            : anchor === "right"
              ? "0 0 0 auto"
              : undefined;
      edit(
        updateBlockStyle(siteRef.current, blockId, {
          ...(mode === "height" || mode === "corner"
            ? { height: Math.round(h) }
            : {}),
          ...(mode === "height"
            ? {}
            : {
                // Num aparelho, apagar deixaria aparecer a largura do estilo geral.
                width:
                  full && !getStyleScope() && !block.byDevice
                    ? undefined
                    : `${full ? 100 : pct}%`,
                ...(ownMargin ? {} : { margin }),
              }),
        }),
        {
          id: blockId,
          key: `block-size:${blockId}:${mode}`,
          label: `${mode === "height" ? "Altura" : "Largura"} · ${labelOf(block.type)}`,
        }
      );
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
    window.addEventListener("pointercancel", up);
  };

  /** Mede os itens de dentro de `el` para ficarem parados (`holdStill`) enquanto as alças mudam a caixa. */
  const measureHeld = (node: HTMLElement, el: HTMLElement): HeldKid[] => {
    const nodeId = node.dataset.blockId ?? "";
    let use: TranslateUse | undefined;
    return kidsToHold(el).flatMap(k => {
      const block = findBlock(siteRef.current, k.dataset.blockId ?? nodeId);
      if (!block) return [];
      const path = k.dataset.blockId ? "" : pathWithin(k, node);
      const base = parseTranslate(savedTranslate(block, path));
      const f = block.fx?.[path];
      if (f && ((f.parallax ?? 0) !== 0 || (f.mouse ?? 0) !== 0)) return [];
      use ??= translateUses(k.ownerDocument);
      if (translateTaken(k, use, base)) return [];
      const cs = getComputedStyle(k);
      const extra = (...values: string[]) =>
        cs.boxSizing === "border-box"
          ? 0
          : values.reduce((sum, v) => sum + (Number.parseFloat(v) || 0), 0);
      const inline =
        cs.display === "inline" && !k.matches("img,video,iframe,svg,canvas");
      const rect = k.getBoundingClientRect();
      // `offsetWidth` arredonda: a fração vem da medida na tela, senão o texto justo quebra em mais uma linha.
      const exact = (offset: number, shown: number) => {
        const at = shown / (zoom * outerScale(k, zoom) * ownZoom(k));
        return tilted(k) || Math.abs(at - offset) > 1 ? offset : at;
      };
      return [
        {
          base,
          before: [
            "display",
            "flex-basis",
            "flex-grow",
            "flex-shrink",
            "height",
            "max-width",
            "min-width",
            "translate",
            "transition",
            "width",
          ].map(prop => ({
            prio: k.style.getPropertyPriority(prop),
            prop,
            value: k.style.getPropertyValue(prop),
          })),
          block: block.id,
          css: {
            h:
              exact(k.offsetHeight ?? rect.height, rect.height) -
              extra(
                cs.paddingTop,
                cs.paddingBottom,
                cs.borderTopWidth,
                cs.borderBottomWidth
              ),
            w:
              exact(k.offsetWidth ?? rect.width, rect.width) -
              extra(
                cs.paddingLeft,
                cs.paddingRight,
                cs.borderLeftWidth,
                cs.borderRightWidth
              ),
          },
          el: k,
          inline,
          own: inline
            ? (x: number, y: number) => ({ x, y })
            : measureSiteShift(k, base, zoom),
          path,
          rect,
        },
      ];
    });
  };

  /** Depois de a caixa mudar: devolve cada item de dentro ao tamanho e ao lugar de antes. */
  const holdStill = (kids: HeldKid[]) => {
    const up = (n: number) => Math.ceil(n * 100) / 100;
    for (const k of kids) {
      for (const { prio, prop, value } of k.before)
        if (value) k.el.style.setProperty(prop, value, prio);
        else k.el.style.removeProperty(prop);
      k.el.style.setProperty("transition", "none", "important");
      k.patch = undefined;
    }
    // Primeiro o tamanho de todos, depois o lugar: o de um muda a posição do seguinte.
    for (const k of kids) {
      const set = (prop: string, value: string) =>
        k.el.style.setProperty(prop, value, "important");
      const off = (r: DOMRect) => ({
        h: Math.abs(r.height - k.rect.height) / zoom > 0.6,
        w: Math.abs(r.width - k.rect.width) / zoom > 0.6,
      });
      const now = off(k.el.getBoundingClientRect());
      if (!(now.w || now.h)) continue;
      if (k.inline) set("display", "inline-block");
      set("min-width", "0");
      set("max-width", "none");
      set("flex", "0 0 auto");
      set("width", `${up(k.css.w)}px`);
      let size = `${up(k.css.w)}px`;
      if (off(k.el.getBoundingClientRect()).h) {
        set("height", `${up(k.css.h)}px`);
        size += ` ${up(k.css.h)}px`;
      }
      k.patch = {
        ...(k.inline ? { display: "inline-block" } : {}),
        holdSize: size,
      };
    }
    for (const k of kids) {
      const r = k.el.getBoundingClientRect();
      const dx = (k.rect.left - r.left) / zoom;
      const dy = (k.rect.top - r.top) / zoom;
      if (Math.abs(dx) < 0.3 && Math.abs(dy) < 0.3) continue;
      const by = k.own(dx, dy);
      const translate = fineTranslate({
        x: k.base.x + by.x,
        y: k.base.y + by.y,
      });
      if (k.inline)
        k.el.style.setProperty("display", "inline-block", "important");
      k.el.style.setProperty("translate", translate, "important");
      k.patch = {
        ...k.patch,
        ...(k.inline ? { display: "inline-block" } : {}),
        translate: translate === "0px 0px" ? "" : translate,
      };
    }
  };

  /**
   * Alças da caixa pintada que carrega itens (o cartão roxo com a imagem e o título dentro), como no Canva: os quatro
   * lados e os quatro cantos mudam só a caixa, nos dois sentidos, até quase sumir. O que está dentro fica parado, do
   * tamanho que tem e à vista, mesmo quando a caixa fica menor que ele. A borda oposta não anda e nada em volta se
   * mexe. Shift no canto mantém a proporção; Alt desliga o encaixe nas guias.
   */
  const startPaintedResize = (
    blockId: string,
    path: string,
    node: HTMLElement,
    el: HTMLElement,
    mode: "corner" | "height" | "side" | "top",
    corner: string
  ) => {
    const block = findBlock(siteRef.current, blockId);
    const start = pointerStart.current;
    if (!(block && start)) return;
    const view = zoom * outerScale(el, zoom);
    const z0 = ownZoom(el);
    const horizontal = mode === "side" || mode === "corner";
    const vertical = mode !== "side";
    const west = horizontal && corner.includes("w");
    const north = mode === "top" || (mode === "corner" && corner.includes("n"));
    const cs = getComputedStyle(el);
    const sum = (...values: string[]) =>
      cs.boxSizing === "border-box"
        ? 0
        : values.reduce((t, v) => t + (Number.parseFloat(v) || 0), 0);
    const padW = sum(
      cs.paddingLeft,
      cs.paddingRight,
      cs.borderLeftWidth,
      cs.borderRightWidth
    );
    const padH = sum(
      cs.paddingTop,
      cs.paddingBottom,
      cs.borderTopWidth,
      cs.borderBottomWidth
    );
    const saved = savedStyle(block, path);
    const base = parseTranslate(savedTranslate(block, path));
    const resume = stopTransition(el);
    const before = [
      "width",
      "min-width",
      "max-width",
      "flex-shrink",
      "flex-basis",
      "flex-grow",
      "height",
      "min-height",
      "max-height",
      "aspect-ratio",
      "translate",
      "margin-left",
      "margin-right",
    ].map(prop => ({
      prio: el.style.getPropertyPriority(prop),
      prop,
      value: el.style.getPropertyValue(prop),
    }));
    const kids = measureHeld(node, el);
    const own = measureSiteShift(el, base, zoom);
    const anchor = anchorOf(el, true);
    const place = keepPlace(
      el,
      view,
      z0,
      anchor === "center" ? "center" : "left",
      undefined,
      savedSideMargin(block, path)
    );
    const flex = horizontal ? freeFlex(el, view, z0) : null;
    const pctBase = percentBase(el, view);
    const r0 = el.getBoundingClientRect();
    const w0 = r0.width / view;
    const h0 = r0.height / view;
    const hk = tiltedHeight(el, h0);
    const page = node
      .closest<HTMLElement>(".sbe-frame")
      ?.getBoundingClientRect();
    const maxW = Math.max(
      w0,
      page ? (west ? r0.right - page.left : page.right - r0.left) / view : w0
    );
    const pctCap = pctBase ? Math.ceil((maxW / pctBase) * 100) : 100;
    const MIN = 8;
    const lines = resizeLines(node, el);
    const minWide = horizontal && hasMinWidth(el);
    let inPx = !pctBase || Boolean(el.closest("td,th"));
    let w = w0;
    let h = h0;
    let moved = false;
    /** A caixa ficou menor que o conteúdo (ou o template tem altura fixa): altura exata, não a mínima. */
    let exact = false;
    let freeHeight = false;
    let translate = "";
    const widthOf = (wv: number) =>
      pctBase && !inPx
        ? `${resizeWidth(wv - padW * z0, pctBase, pctCap)}%`
        : `${Math.round((wv / z0 - padW) * 10) / 10}px`;
    const heightOf = () => Math.max(0, Math.round((h * hk) / z0 - padH));
    const set = (prop: string, value: string) =>
      el.style.setProperty(prop, value, "important");
    el.dataset.liveSize = "1";
    shapeDrag.current = true;
    const move = (ev: globalThis.PointerEvent) => {
      moved = true;
      const dx = ((ev.clientX - start.x) * (west ? -1 : 1)) / view;
      const dy = ((ev.clientY - start.y) * (north ? -1 : 1)) / view;
      let gx: number | undefined;
      let gy: number | undefined;
      const clampW = (v: number) => Math.min(maxW, Math.max(MIN, v));
      if (horizontal) w = clampW(w0 + dx);
      if (vertical) h = Math.max(MIN, h0 + dy);
      if (mode === "corner" && ev.shiftKey) {
        const k = Math.max(w / w0, h / h0);
        w = clampW(w0 * k);
        h = Math.max(MIN, h0 * (w / w0));
      } else if (!ev.altKey) {
        if (horizontal) {
          const sn = snapSize(
            w,
            [
              west
                ? { base: r0.right, slope: -view }
                : { base: r0.left, slope: view },
            ],
            lines.xs
          );
          w = clampW(sn.size);
          gx = sn.guide;
        }
        if (vertical) {
          const sn = snapSize(
            h,
            [
              north
                ? { base: r0.bottom, slope: -view }
                : { base: r0.top, slope: view },
            ],
            lines.ys
          );
          h = Math.max(MIN, sn.size);
          gy = sn.guide;
        }
      }
      for (const { prio, prop, value } of before)
        if (
          ["height", "max-height", "min-height", "translate"].includes(prop)
        ) {
          if (value) el.style.setProperty(prop, value, prio);
          else el.style.removeProperty(prop);
        }
      if (horizontal) {
        if (minWide) set("min-width", "0");
        set("width", widthOf(w));
        set("max-width", "none");
        set("flex-shrink", "0");
        if (
          !inPx &&
          Math.abs(el.getBoundingClientRect().width / view - w) >
            Math.max(1, w * 0.01)
        ) {
          inPx = true;
          set("width", widthOf(w));
        }
      }
      // Altura exata enquanto arrasta; ao soltar, a mínima basta se o conteúdo cabe.
      set("min-height", `${heightOf()}px`);
      set("height", `${heightOf()}px`);
      set("max-height", "none");
      if (cs.aspectRatio !== "auto") set("aspect-ratio", "auto");
      place.hold(z0);
      // A borda oposta à alça fica parada, venha de onde vier o empurrão (centralizada, esticada, na linha).
      set("translate", fineTranslate(base));
      const r = el.getBoundingClientRect();
      const by = own(
        (west ? r0.right - r.right : r0.left - r.left) / zoom,
        (north ? r0.bottom - r.bottom : r0.top - r.top) / zoom
      );
      translate = fineTranslate({ x: base.x + by.x, y: base.y + by.y });
      set("translate", translate);
      holdStill(kids);
      showGuides(gx, gy);
      paintMedia();
      paintSelectionBox();
    };
    const up = () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
      window.removeEventListener("pointercancel", up);
      shapeDrag.current = false;
      showGuides();
      showBounds(null);
      if (moved) {
        // Só com a altura mínima a caixa ficaria deste tamanho? Então o texto que crescer depois ainda a faz crescer.
        set("height", "auto");
        exact = Math.abs(el.getBoundingClientRect().height / view - h) > 1;
        // A altura fixa do template voltaria ao soltar: grava `height: auto` junto.
        el.style.removeProperty("height");
        freeHeight =
          !exact && Math.abs(el.getBoundingClientRect().height / view - h) > 1;
      }
      const squeezed = moved && horizontal && shrinksBack(el);
      place.restore();
      flex?.restore();
      const back = (x: HTMLElement, list: HeldKid["before"]) => {
        for (const { prio, prop, value } of list)
          if (value) x.style.setProperty(prop, value, prio);
          else x.style.removeProperty(prop);
      };
      back(el, before);
      for (const k of kids) back(k.el, k.before);
      resume();
      el.removeAttribute("data-live-size");
      if (!moved) return;
      justDragged.current = true;
      setTimeout(() => {
        justDragged.current = false;
      }, 0);
      const patch: Record<string, string | number | undefined> = {
        clipHeight: exact ? `${heightOf()}px visible` : undefined,
        minHeight: heightOf(),
        translate: translate === "0px 0px" ? undefined : translate,
      };
      const listKey = stylePathFor(path);
      const listHeight =
        listKey !== path ? block.elStyles?.[listKey]?.height : undefined;
      const listFixed = listHeight !== undefined && listHeight !== "auto";
      if (saved?.height !== undefined || listFixed)
        patch.height =
          saved?.height === "auto" || getStyleScope() || listFixed
            ? "auto"
            : undefined;
      if (freeHeight) patch.height = "auto";
      if (cs.aspectRatio !== "auto") patch.aspectRatio = "auto";
      if (horizontal) {
        patch.width = widthOf(w);
        patch.maxWidth = "none";
        patch.flexShrink =
          squeezed || (pctBase && w > pctBase) ? "0" : undefined;
        if (minWide) patch.minWidth = "0";
      }
      Object.assign(patch, place.patch(), flex?.patch);
      const next = onPreviewDevice(() => {
        let to = updateElementStyle(siteRef.current, blockId, path, patch);
        for (const k of kids) {
          if (!k.patch) continue;
          const { translate: t, ...size } = k.patch;
          const own: Record<string, string | undefined> = {
            ...(k.path ? size : {}),
            ...(t === undefined ? {} : { translate: t || undefined }),
          };
          to = k.path
            ? updateElementStyle(to, k.block, k.path, own)
            : updateBlockStyle(to, k.block, own);
        }
        return to;
      });
      edit(next, {
        id: blockId,
        key: `box-size:${blockId}:${path}`,
        label: `Tamanho · ${labelOf(block.type)}`,
      });
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
    window.addEventListener("pointercancel", up);
  };

  /**
   * Alças de qualquer item (card, botão, texto, caixa). Lados: largura em % do espaço do item (acompanha a tela) — o
   * texto quebra em mais linhas e cresce para baixo; em cima/embaixo: altura mínima (o conteúdo nunca é cortado; a de
   * cima cresce para cima, com a base no lugar em tela larga). Cantos: **escala** o item inteiro (`zoom`): o mesmo
   * formato, com letra, espaçamento e ícones menores ou maiores juntos — e, como é proporção, vale sobre o tamanho que
   * o template usa em cada aparelho. Tudo encaixa nas guias (Alt desliga). Caixa em volta que acompanha o item (solta
   * ou absoluta): largura em px (`percentBase`).
   */
  const startBoxResize = (
    blockId: string,
    mode: "corner" | "height" | "side" | "top",
    corner: string
  ) => {
    const node = blockEl(blockId);
    const picked = node && elPath ? elementAt(node, elPath) : null;
    const el = picked && mode === "corner" ? wholeText(picked) : picked;
    const block = findBlock(siteRef.current, blockId);
    const start = pointerStart.current;
    const parent = el ? layoutParent(el) : null;
    if (!(node && el && block && start && parent)) return;
    // Px da tela por px do item: o zoom do canvas e a escala do que está em volta.
    const view = zoom * outerScale(el, zoom);
    const path = el === picked ? elPath : pathWithin(el, node);
    const side = corner.includes("w") ? -1 : 1;
    // Quina numa caixa com itens dentro: largura e altura na mesma proporção, sem `zoom` (o que está dentro fica do
    // tamanho que tem). Nos outros itens (texto, botão, card), a quina escala tudo junto.
    // Caixa com itens dentro (e a caixa pintada que é link): só ela muda, sem escalar o que tem dentro nem mexer nos
    // vizinhos (`keepPlace`).
    const holds = holdsItems(el);
    if (holds && showsOwnBox(getComputedStyle(el))) {
      startPaintedResize(blockId, path, node, el, mode, corner);
      return;
    }
    const boxCorner = mode === "corner" && holds;
    const scale = mode === "corner" && !boxCorner;
    const horizontal = mode === "side" || mode === "corner";
    const fromTop =
      mode === "top" || (mode === "corner" && corner.startsWith("n"));
    const vertical = mode === "height" || mode === "top";
    const resume = stopTransition(el);
    const inline = getComputedStyle(el).display === "inline";
    const inlineNext = inline ? nextInFlow(el) : null;
    const nextTop = inlineNext ? layoutTop(inlineNext) : undefined;
    // Item com `content-box`: a largura e a altura do CSS não contam o respiro nem a borda (px do item).
    const box = getComputedStyle(el);
    const px = (...values: string[]) =>
      box.boxSizing === "border-box"
        ? 0
        : values.reduce((sum, v) => sum + (Number.parseFloat(v) || 0), 0);
    const padW = px(
      box.paddingLeft,
      box.paddingRight,
      box.borderLeftWidth,
      box.borderRightWidth
    );
    const padH = px(
      box.paddingTop,
      box.paddingBottom,
      box.borderTopWidth,
      box.borderBottomWidth
    );
    const saved = savedStyle(block, path);
    const base = parseTranslate(savedTranslate(block, path));
    // Valores do `style` de antes (alguns itens têm largura escrita pelo próprio bloco): voltam iguais ao soltar.
    const before = [
      "width",
      "min-width",
      "max-width",
      "flex-shrink",
      "flex-basis",
      "flex-grow",
      "height",
      "min-height",
      "overflow",
      "translate",
      "display",
      "margin-left",
      "margin-right",
      "zoom",
    ].map(prop => ({
      prio: el.style.getPropertyPriority(prop),
      prop,
      value: el.style.getPropertyValue(prop),
    }));
    const boxed = inline ? boxInline(el, parent, view) : null;
    // Menor altura possível = a do conteúdo: a alça para nela, e o número gravado (que o painel mostra) é o da tela.
    let hMin = 12;
    if (mode === "height" || mode === "top") {
      el.style.setProperty("height", "auto", "important");
      el.style.setProperty("min-height", "0", "important");
      // Esticada pela linha, a "altura do conteúdo" seria a da linha: mede sem esticar.
      const self = el.style.getPropertyValue("align-self");
      const selfPrio = el.style.getPropertyPriority("align-self");
      if (holds) el.style.setProperty("align-self", "flex-start", "important");
      hMin = Math.max(12, el.getBoundingClientRect().height / view);
      if (self) el.style.setProperty("align-self", self, selfPrio);
      else el.style.removeProperty("align-self");
      for (const { prio, prop, value } of before)
        if (prop === "height" || prop === "min-height") {
          if (value) el.style.setProperty(prop, value, prio);
          else el.style.removeProperty(prop);
        }
    }
    const { factor, fixed, k, shifts } = resizeSide(
      anchorOf(el, true),
      side,
      mode === "side" || mode === "corner"
    );
    // Quina: nada em volta se mexe, em nenhum item (texto e botão também). Lados e altura de texto seguem o fluxo: ele
    // quebra em mais linhas e empurra o que vem embaixo.
    const place =
      holds || mode === "corner"
        ? keepPlace(
            el,
            view,
            ownZoom(el),
            fixed,
            nextTop,
            savedSideMargin(block, path)
          )
        : null;
    const flex = horizontal ? freeFlex(el, view, ownZoom(el)) : null;
    const pctBase = percentBase(el, view);
    const blockW = node.getBoundingClientRect().width / view;
    // Os lados não param na coluna do item: o texto pode ficar mais largo que ela, até a borda da página do lado
    // para onde ele cresce (centralizado cresce para os dois lados). No celular e no tablet estreito ele volta a
    // caber na tela (`wideWidthCss`).
    const page = node
      .closest<HTMLElement>(".sbe-frame")
      ?.getBoundingClientRect();
    const rr = el.getBoundingClientRect();
    const mid = rr.left + rr.width / 2;
    // Centralizado: até a largura da página, e ao bater numa borda ele anda para o outro lado (`push`).
    const room = page
      ? (fixed === "left"
          ? page.right - rr.left
          : fixed === "right"
            ? rr.right - page.left
            : page.width) / view
      : 0;
    const maxW = Math.max(pctBase ?? blockW, room, rr.width / view);
    /** Centralizado e mais largo que o espaço até uma borda da página: quanto ele anda para dentro (px do site). */
    const push = (wv: number) => {
      if (fixed !== "center" || !page) return 0;
      const half = (wv * view) / 2;
      if (mid - half < page.left) return (page.left - (mid - half)) / view;
      if (mid + half > page.right) return (page.right - (mid + half)) / view;
      return 0;
    };
    if (!((pctBase ?? blockW) > 0 && maxW > 0)) {
      flex?.restore();
      for (const { prio, prop, value } of before)
        if (value) el.style.setProperty(prop, value, prio);
        else el.style.removeProperty(prop);
      resume();
      return;
    }
    const pctCap = pctBase ? Math.ceil((maxW / pctBase) * 100) : 100;
    // Medidas na tela (px do site, já com o zoom do próprio item); px gravados valem multiplicados por ele (`z0`).
    const z0 = ownZoom(el);
    const r0 = el.getBoundingClientRect();
    const w0 = r0.width / view;
    const h0 = r0.height / view;
    const hk = tiltedHeight(el, h0);
    const lines = resizeLines(node, el);
    const edges = widthEdges(r0, fixed, view);
    const minW = Math.max(16, (pctBase ?? 400) * 0.04);
    let w = w0;
    let h = h0;
    /** Altura pedida pela quina da caixa (`boxCorner`); a da tela (`h`) pode ser maior, se o conteúdo não couber. */
    let hWant = h0;
    /** A quina diminuiu a caixa abaixo do que ela tem dentro: a caixa corta (engole) o que passa, como no Canva. */
    let clipped = false;
    /** Item que escala, mas cuja altura vinha da linha (cartão esticado) ou do template: segura a proporção (px dele). */
    let minScaled = 0;
    /** Folga de largura (px do site) para o texto que escala não quebrar em mais linhas por uma fração de pixel. */
    let slack = 0;
    /** Altura proporcional (px do item) quando a do template não acompanha a escala. */
    let fixedH = 0;
    /** A altura fixa do template voltaria ao soltar: grava `height: auto` junto da altura mínima da alça. */
    let freeHeight = false;
    let z = z0;
    let moved = false;
    /** Largura gravada para aparecer com `wv` px na tela, com o zoom `zz` do item. */
    // Largura em px quando a em % não dá o tamanho pedido (caixa em volta que acompanha o item, `gap`, colunas `auto`).
    // Dentro de célula de tabela o `%` não conta para a largura da coluna, e ela mudava com o item.
    const minWide = horizontal && hasMinWidth(el);
    let inPx = !pctBase || Boolean(el.closest("td,th"));
    const widthOf = (wv: number, zz: number) =>
      pctBase && !inPx
        ? `${resizeWidth(wv - padW * zz, pctBase, pctCap)}%`
        : `${Math.round(wv / zz - padW)}px`;
    /** Deslocamento gravado (px do item, multiplicados pelo zoom dele) para a base ficar no lugar. */
    // Correção medida da borda parada (ver `edgeDrift`), em px do site.
    let fix = 0;
    let fixY = 0;
    const shift = (zz: number) => ({
      x: Math.round(
        (base.x * z0 -
          (shifts && horizontal ? side * -k * (w - w0) : 0) +
          (horizontal ? push(w) : 0) +
          fix) /
          zz
      ),
      y: Math.round((base.y * z0 - (fromTop ? h - h0 : 0) + fixY) / zz),
    });
    const guessMoves =
      fromTop ||
      (shifts && horizontal) ||
      (scale && (base.x || base.y)) ||
      (horizontal && fixed === "center" && Boolean(page));
    const moves = () =>
      guessMoves || Math.abs(fix) >= 0.5 || Math.abs(fixY) >= 0.5;
    el.dataset.liveSize = "1";
    shapeDrag.current = true;
    const move = (ev: globalThis.PointerEvent) => {
      moved = true;
      let gx: number | undefined;
      let gy: number | undefined;
      if (horizontal) {
        w = Math.min(
          maxW,
          Math.max(minW, w0 + (factor * (ev.clientX - start.x)) / view)
        );
        if (!ev.altKey) {
          const sn = snapSize(w, edges, lines.xs);
          w = Math.min(maxW, Math.max(minW, sn.size));
          gx = sn.guide;
        }
        if (scale) {
          // Mesmo formato: tudo escala junto com a largura (a altura vem junto).
          // Arredondada já no arrasto: com outra casa depois de soltar, o texto justo quebrava em mais uma linha.
          z = Math.min(
            5,
            Math.max(0.2, Math.round(z0 * (w / w0) * 1000) / 1000)
          );
          h = h0 * (w / w0);
          el.style.setProperty("zoom", String(z), "important");
        }
        if (minWide) el.style.setProperty("min-width", "0", "important");
        el.style.setProperty("width", widthOf(w, z), "important");
        el.style.setProperty("max-width", "none", "important");
        // Mais largo que o espaço numa fileira flex: sem isso, ela espremia o item de volta para a coluna.
        el.style.setProperty("flex-shrink", "0", "important");
        if (!inPx) {
          const got = el.getBoundingClientRect().width / view;
          if (Math.abs(got - w) > Math.max(1.5, w * 0.01)) {
            inPx = true;
            el.style.setProperty("width", widthOf(w, z), "important");
          }
        }
        if (boxCorner) {
          hWant = Math.max(12, h0 * (w / w0));
          el.style.setProperty(
            "min-height",
            `${Math.round((hWant * hk) / z0 - padH)}px`,
            "important"
          );
          el.style.setProperty("height", "auto", "important");
          el.style.removeProperty("overflow");
          place?.hold();
          clipped = el.getBoundingClientRect().height / view > hWant + 0.5;
          if (clipped) {
            el.style.setProperty(
              "height",
              `${Math.round((hWant * hk) / z0 - padH)}px`,
              "important"
            );
            el.style.setProperty("overflow", "hidden", "important");
          }
        }
      }
      if (vertical) {
        const dy = (ev.clientY - start.y) / view;
        h = Math.max(hMin, fromTop ? h0 - dy : h0 + dy);
        if (!ev.altKey) {
          // Embaixo: a base anda; em cima: o topo anda (a base fica).
          const edge = fromTop
            ? { base: r0.bottom, slope: -view }
            : { base: r0.top, slope: view };
          const sn = snapSize(h, [edge], lines.ys);
          h = Math.max(hMin, sn.size);
          gy = sn.guide;
        }
        el.style.setProperty(
          "min-height",
          `${Math.round((h * hk) / z0 - padH)}px`,
          "important"
        );
        // A altura escrita no painel (ou pelo template) não segura a alça: diminuir também funciona.
        el.style.setProperty("height", "auto", "important");
      }
      place?.hold(z);
      if (scale) {
        el.style.removeProperty("min-height");
        el.style.removeProperty("height");
        const tooTall = () => el.getBoundingClientRect().height / view > h + 2;
        slack = 0;
        fixedH = 0;
        if (tooTall()) {
          for (slack of [1, 2, 4, 8]) {
            el.style.setProperty("width", widthOf(w + slack, z), "important");
            if (!tooTall()) break;
          }
          if (tooTall()) {
            slack = 0;
            el.style.setProperty("width", widthOf(w, z), "important");
          }
          // Altura que vem da caixa em volta (item de menu com `height: 100%`): vale a proporcional, se o texto cabe nela.
          if (tooTall()) {
            fixedH = Math.round((h * hk) / z - padH);
            el.style.setProperty("height", `${fixedH}px`, "important");
            if (tooTall() || el.scrollHeight > el.clientHeight + 2) {
              fixedH = 0;
              el.style.removeProperty("height");
            }
          }
          place?.hold(z);
        }
        minScaled =
          h - el.getBoundingClientRect().height / view > 1
            ? Math.round((h * hk) / z - padH)
            : 0;
        if (minScaled) {
          el.style.setProperty("min-height", `${minScaled}px`, "important");
          place?.hold(z);
        }
      }
      if (boxCorner) h = el.getBoundingClientRect().height / view;
      if (moves())
        el.style.setProperty(
          "translate",
          formatTranslate(shift(z)),
          "important"
        );
      if (horizontal) {
        const want =
          fixed === "left"
            ? r0.left
            : fixed === "right"
              ? r0.right
              : mid + push(w) * view;
        const drift = edgeDrift(el, fixed, want) / view;
        if (Math.abs(drift) >= 0.5) {
          fix += drift;
          el.style.setProperty(
            "translate",
            formatTranslate(shift(z)),
            "important"
          );
        }
      }
      // Quina: a oposta fica parada nos dois eixos, como no Canva (o item no meio da linha sairia do lugar na altura).
      if (mode === "corner") {
        const r = el.getBoundingClientRect();
        const dy = (fromTop ? r0.bottom - r.bottom : r0.top - r.top) / view;
        if (Math.abs(dy) >= 0.5) {
          fixY += dy;
          el.style.setProperty(
            "translate",
            formatTranslate(shift(z)),
            "important"
          );
        }
      }
      showGuides(gx, gy);
      paintMedia();
      paintSelectionBox();
    };
    const up = () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
      window.removeEventListener("pointercancel", up);
      shapeDrag.current = false;
      showGuides();
      showBounds(null);
      const squeezed = moved && horizontal && shrinksBack(el);
      if (moved && !clipped && (vertical || boxCorner)) {
        const shown = el.getBoundingClientRect().height;
        el.style.removeProperty("height");
        freeHeight = Math.abs(el.getBoundingClientRect().height - shown) > view;
      }
      // O de antes por último: `keepPlace` e `freeFlex` leram o estilo já com o trecho em linha virado caixa.
      place?.restore();
      flex?.restore();
      for (const { prio, prop, value } of before) {
        if (value) el.style.setProperty(prop, value, prio);
        else el.style.removeProperty(prop);
      }
      resume();
      el.removeAttribute("data-live-size");
      if (!moved) return;
      justDragged.current = true;
      setTimeout(() => {
        justDragged.current = false;
      }, 0);
      const patch: Record<string, string | number | undefined> = {};
      if (horizontal) {
        // Grava também a largura do espaço todo (`100%`): apagar deixava aparecer a de baixo (a do estilo geral, em "Só
        // neste aparelho", ou a do template), e o item encolhia sozinho do outro lado ao soltar.
        const pct = pctBase && !inPx ? resizeWidth(w, pctBase, pctCap) : 0;
        patch.width = widthOf(w + slack, z);
        // Com largura gravada, o `max-width` do template (a coluna, o "12ch" de um título) não segura mais o texto.
        patch.maxWidth = "none";
        patch.flexShrink = pct > 100 || squeezed ? "0" : undefined;
        if (minWide) patch.minWidth = "0";
      }
      if (scale) {
        const zr = Math.round(z * 1000) / 1000;
        patch.zoom = Math.abs(zr - 1) < 0.005 ? undefined : zr;
        if (minScaled) patch.minHeight = minScaled;
        if (fixedH) patch.height = fixedH;
      }
      if (vertical || boxCorner) {
        patch.minHeight = Math.round(
          ((boxCorner ? hWant : h) * hk) / z0 - padH
        );
        // A alça passa a ser a altura do item: a do painel sai (em "Só neste aparelho", fica automática ali), senão
        // ela continuava valendo e a alça não diminuía nada.
        // Num item de lista, o painel grava a altura na lista inteira (`*`): ela fica automática só neste item.
        const listKey = stylePathFor(path);
        const listHeight =
          listKey !== path ? block.elStyles?.[listKey]?.height : undefined;
        const listFixed = listHeight !== undefined && listHeight !== "auto";
        if (saved?.height !== undefined || listFixed)
          patch.height =
            saved?.height === "auto" || getStyleScope() || listFixed
              ? "auto"
              : undefined;
        if (freeHeight) patch.height = "auto";
      }
      // O corte vale só em tela larga (`clipHeight`): no celular o texto ocupa mais altura e a caixa cabe tudo.
      if (boxCorner)
        patch.clipHeight = clipped
          ? `${Math.round((hWant * hk) / z0 - padH)}px`
          : undefined;
      if (moves()) {
        const t = shift(z);
        patch.translate =
          t.x === 0 && t.y === 0 ? undefined : formatTranslate(t);
      }
      if (boxed) Object.assign(patch, boxed);
      if (place) Object.assign(patch, place.patch());
      if (flex) Object.assign(patch, flex.patch);
      edit(updateElementStyle(siteRef.current, blockId, path, patch), {
        id: blockId,
        key: `box-size:${blockId}:${path}`,
        label: `${scale ? "Escala" : "Tamanho"} · ${labelOf(block.type)}`,
      });
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
    window.addEventListener("pointercancel", up);
  };

  /**
   * Quina do grupo (ou de vários itens selecionados): todos crescem ou encolhem juntos, na mesma proporção e com a
   * distância entre eles, como no Canva; a quina oposta da moldura fica parada e nada fora do grupo se mexe
   * (`keepPlace`). Foto e vídeo mudam a largura; o resto escala inteiro (`zoom`), com a letra junto.
   */
  const startGroupResize = (
    blockId: string,
    paths: string[],
    corner: string
  ) => {
    const node = blockEl(blockId);
    const block = findBlock(siteRef.current, blockId);
    const start = pointerStart.current;
    const all = node ? memberRect(node, paths) : null;
    const page = node
      ?.closest<HTMLElement>(".sbe-frame")
      ?.getBoundingClientRect();
    if (!(node && block && start && all && page)) return;
    const west = corner.includes("w");
    const north = corner.startsWith("n");
    // Quina parada: a oposta à que se puxa.
    const ax = west ? all.left + all.width : all.left;
    const ay = north ? all.top + all.height : all.top;
    const PROPS = [
      "width",
      "min-width",
      "max-width",
      "flex-shrink",
      "flex-basis",
      "flex-grow",
      "height",
      "min-height",
      "max-height",
      "aspect-ratio",
      "object-fit",
      "translate",
      "display",
      "margin-left",
      "margin-right",
      "zoom",
    ];
    const keep = (x: HTMLElement) =>
      PROPS.map(prop => ({
        prio: x.style.getPropertyPriority(prop),
        prop,
        value: x.style.getPropertyValue(prop),
      }));
    const back = (x: HTMLElement, list: ReturnType<typeof keep>) => {
      for (const { prio, prop, value } of list)
        if (value) x.style.setProperty(prop, value, prio);
        else x.style.removeProperty(prop);
    };
    const els = new Set<HTMLElement>();
    for (const picked of memberEls(node, paths))
      els.add(clipFrame(picked, node) ?? wholeText(picked));
    // Todas as posições antes de mexer em qualquer um.
    const spots = [...els].map(el => ({ el, r: el.getBoundingClientRect() }));
    const members = spots.flatMap(({ el, r }) => {
      const parent = layoutParent(el);
      if (!parent) return [];
      const before = keep(el);
      const resume = stopTransition(el);
      const view = zoom * outerScale(el, zoom);
      const path = pathWithin(el, node);
      const z0 = ownZoom(el);
      const inline = getComputedStyle(el).display === "inline";
      const next = inline ? nextInFlow(el) : null;
      const nextTop = next ? layoutTop(next) : undefined;
      const boxed = inline ? boxInline(el, parent, view) : null;
      const media = el.matches("img,video,iframe") || isEmptyImage(el);
      const photo = media
        ? null
        : (visualKids(el).find(
            x => x.matches("img,video") && clipFrame(x, node) === el
          ) ?? null);
      const place = keepPlace(
        el,
        view,
        z0,
        "left",
        nextTop,
        savedSideMargin(block, path)
      );
      const flex = freeFlex(el, view, z0);
      const base = percentBase(el, view);
      const now = el.getBoundingClientRect();
      const cs = getComputedStyle(el);
      const pad = (...values: string[]) =>
        cs.boxSizing === "border-box"
          ? 0
          : values.reduce((sum, v) => sum + (Number.parseFloat(v) || 0), 0);
      return [
        {
          before,
          boxed,
          el,
          flex,
          hk: tiltedHeight(el, now.height / view),
          inPx: !base || Boolean(el.closest("td,th")),
          minWide: hasMinWidth(el),
          moved: {} as Record<string, string | number | undefined>,
          padH: pad(
            cs.paddingTop,
            cs.paddingBottom,
            cs.borderTopWidth,
            cs.borderBottomWidth
          ),
          padW: pad(
            cs.paddingLeft,
            cs.paddingRight,
            cs.borderLeftWidth,
            cs.borderRightWidth
          ),
          path,
          pctBase: base,
          photo,
          photoBefore: photo ? keep(photo) : [],
          place,
          resume,
          // Foto (e a moldura dela): só a largura e a proporção. O resto escala inteiro.
          scales: !(media || photo),
          size: { h: now.height / view, w: now.width / view },
          spot: r,
          t0: parseTranslate(savedTranslate(block, path)),
          view,
          z0,
        },
      ];
    });
    if (!members.length) return;
    // Limites: ninguém menor que 16 px nem com escala fora de 0,2 a 5; a moldura para na borda da página.
    const minK = Math.max(
      ...members.map(m => Math.max(16 / m.size.w, m.scales ? 0.2 / m.z0 : 0))
    );
    const maxK = Math.max(
      1,
      Math.min(
        (west ? ax - page.left : page.right - ax) / all.width,
        ...members.map(m => (m.scales ? 5 / m.z0 : 50))
      )
    );
    let moved = false;
    shapeDrag.current = true;
    const apply = (k: number) => {
      for (const m of members) {
        const { el, view } = m;
        const set = (prop: string, value: string) =>
          el.style.setProperty(prop, value, "important");
        const w = m.size.w * k;
        const h = m.size.h * k;
        const z = m.scales ? Math.round(m.z0 * k * 1000) / 1000 : m.z0;
        const patch: Record<string, string | number | undefined> = {
          flexShrink: "0",
          maxWidth: "none",
        };
        el.dataset.liveSize = "1";
        set("max-width", "none");
        if (m.minWide) {
          patch.minWidth = "0";
          set("min-width", "0");
        }
        set("flex-shrink", "0");
        const widthOf = (n: number) =>
          m.pctBase && !m.inPx
            ? `${resizeWidth(n - m.padW * z, m.pctBase, 2000)}%`
            : `${Math.round((n / z - m.padW) * 10) / 10}px`;
        const setWidth = (n: number) => {
          patch.width = widthOf(n);
          set("width", patch.width);
        };
        const height = () => el.getBoundingClientRect().height / view;
        if (m.scales) {
          patch.zoom = Math.abs(z - 1) < 0.005 ? undefined : z;
          set("zoom", String(z));
        }
        setWidth(w);
        if (
          !m.inPx &&
          Math.abs(el.getBoundingClientRect().width / view - w) >
            Math.max(1.5, w * 0.01)
        ) {
          m.inPx = true;
          setWidth(w);
        }
        if (m.scales) {
          el.style.removeProperty("min-height");
          m.place.hold(z);
          // O texto justo quebraria em mais uma linha por uma fração de pixel.
          for (const slack of [1, 2, 4, 8]) {
            if (height() <= h + 2) break;
            setWidth(w + slack);
          }
          if (h - height() > 1) {
            patch.minHeight = Math.round((h * m.hk) / z - m.padH);
            set("min-height", `${patch.minHeight}px`);
          }
        } else {
          Object.assign(patch, {
            aspectRatio: resizeRatio(w, h * m.hk),
            height: "auto",
            maxHeight: "none",
            objectFit: "cover",
          });
          set("aspect-ratio", String(patch.aspectRatio));
          set("height", "auto");
          set("min-height", "0");
          set("max-height", "none");
          set("object-fit", "cover");
          if (m.photo) {
            m.photo.style.setProperty("height", "100%", "important");
            m.photo.style.setProperty("aspect-ratio", "auto", "important");
            m.photo.style.setProperty("min-height", "0", "important");
            m.photo.style.setProperty("object-fit", "cover", "important");
          }
        }
        m.place.hold(z);
        // Cada um vai para o lugar proporcional dele, medido na tela.
        const left = ax + (m.spot.left - ax) * k;
        const top = ay + (m.spot.top - ay) * k;
        let x = m.t0.x;
        let y = m.t0.y;
        for (let i = 0; i < 3; i++) {
          const t = { x: Math.round(x), y: Math.round(y) };
          set("translate", formatTranslate(t));
          patch.translate =
            t.x === 0 && t.y === 0 ? undefined : formatTranslate(t);
          const got = el.getBoundingClientRect();
          const dx = (left - got.left) / view / z;
          const dy = (top - got.top) / view / z;
          if (Math.abs(dx) < 0.5 && Math.abs(dy) < 0.5) break;
          x = t.x + dx;
          y = t.y + dy;
        }
        m.moved = patch;
      }
    };
    const move = (ev: globalThis.PointerEvent) => {
      moved = true;
      const dx = (ev.clientX - start.x) * (west ? -1 : 1);
      apply(Math.min(maxK, Math.max(minK, 1 + dx / all.width)));
      paintMedia();
      paintSelectionBox();
    };
    const up = () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
      window.removeEventListener("pointercancel", up);
      shapeDrag.current = false;
      let next = siteRef.current;
      for (const m of members) {
        const patch = {
          ...m.moved,
          ...(m.boxed ?? {}),
          ...m.place.patch(),
          ...(m.flex?.patch ?? {}),
        };
        m.place.restore();
        m.flex?.restore();
        back(m.el, m.before);
        if (m.photo) back(m.photo, m.photoBefore);
        m.resume();
        m.el.removeAttribute("data-live-size");
        if (!moved) continue;
        next = updateElementStyle(next, blockId, m.path, patch);
        if (m.photo)
          next = updateElementStyle(next, blockId, pathWithin(m.photo, node), {
            aspectRatio: "auto",
            height: "100%",
            objectFit: "cover",
          });
      }
      if (!moved) return;
      justDragged.current = true;
      setTimeout(() => {
        justDragged.current = false;
      }, 0);
      edit(next, {
        id: blockId,
        key: `group-size:${blockId}:${paths.join("|")}`,
        label: `Escala de ${members.length} itens · ${labelOf(block.type)}`,
      });
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
    window.addEventListener("pointercancel", up);
  };

  const startMediaResize = (
    e: PointerEvent<HTMLElement>,
    mode: "corner" | "height" | "side" | "top",
    corner = "se"
  ) => {
    if (e.button !== 0 || !selectedId) return;
    e.preventDefault();
    e.stopPropagation();
    const blockId = selectedId;
    pointerStart.current = { x: e.clientX, y: e.clientY };
    if (multiPaths) {
      if (mode === "corner") startGroupResize(blockId, multiPaths, corner);
      return;
    }
    if (mediaBoxRef.current?.dataset.kind === "box" && elPath) {
      startBoxResize(blockId, mode, corner);
      return;
    }
    if (mode === "top") {
      // Alça de cima das imagens e vídeos (a dos itens foi acima); formas, blocos e mídia de post não têm.
      if (mediaBoxRef.current?.dataset.kind === "el" && elPath)
        startElementResize(blockId, mode, corner);
      return;
    }
    if (findBlock(siteRef.current, blockId)?.type.startsWith("shape")) {
      startShapeResize(blockId, mode, corner);
      return;
    }
    if (findBlock(siteRef.current, blockId)?.place && !elPath) {
      startPlaceResize(blockId, corner, e.clientX);
      return;
    }
    if (!elPath && findBlock(siteRef.current, blockId)?.type !== "postItem") {
      startBlockResize(blockId, mode, corner);
      return;
    }
    if (findBlock(siteRef.current, blockId)?.type !== "postItem") {
      startElementResize(blockId, mode, corner);
      return;
    }
    const media = canvasRef.current?.querySelector<HTMLElement>(
      `[data-block-id="${blockId}"] .sb-post-media`
    );
    const parent = media?.parentElement;
    const block = findBlock(siteRef.current, blockId);
    if (!(media && parent && block)) return;
    const cs = getComputedStyle(parent);
    const maxW =
      parent.clientWidth -
      Number.parseFloat(cs.paddingLeft) -
      Number.parseFloat(cs.paddingRight);
    const w0 = media.offsetWidth;
    const h0 = media.offsetHeight;
    const startX = e.clientX;
    const startY = e.clientY;
    const side = corner.includes("w") ? -1 : 1;
    let width = Number(block.props.mediaWidth) || 100;
    let ratio = Number(block.props.mediaRatio) || 0;
    let moved = false;
    const r0 = media.getBoundingClientRect();
    const lines = resizeLines(parent, media);
    // A mídia do post fica centrada: as duas bordas andam (meia largura cada).
    const edges = widthEdges(r0, "center", zoom);
    const fit = (w: number, ev: globalThis.PointerEvent) => {
      if (ev.altKey) return { gx: undefined, w };
      const sn = snapSize(w, edges, lines.xs);
      return { gx: sn.guide, w: Math.min(maxW, Math.max(maxW * 0.1, sn.size)) };
    };
    const move = (ev: globalThis.PointerEvent) => {
      moved = true;
      if (mode === "side") {
        // Mesma conta da quina (a mídia é centrada), mas a altura fica como estava: a proporção muda e corta os lados.
        const snapped = fit(
          Math.min(
            maxW,
            Math.max(maxW * 0.1, w0 + (side * 2 * (ev.clientX - startX)) / zoom)
          ),
          ev
        );
        const w = snapped.w;
        showGuides(snapped.gx);
        width = Math.round((w / maxW) * 1000) / 10;
        ratio = Math.round(Math.min(4, Math.max(0.25, w / h0)) * 100) / 100;
        media.style.width = width >= 100 ? "" : `${width}%`;
        media.classList.add("is-cropped");
        media.style.aspectRatio = String(ratio);
      } else if (mode === "corner") {
        // A mídia fica centrada: a borda acompanha o ponteiro, então a largura muda o dobro do arrasto.
        const snapped = fit(
          Math.min(
            maxW,
            Math.max(maxW * 0.1, w0 + (side * 2 * (ev.clientX - startX)) / zoom)
          ),
          ev
        );
        const w = snapped.w;
        showGuides(snapped.gx);
        width = Math.round((w / maxW) * 1000) / 10;
        media.style.width = width >= 100 ? "" : `${width}%`;
      } else {
        let h = Math.max(40, h0 + (ev.clientY - startY) / zoom);
        if (!ev.altKey) {
          const sn = snapSize(h, [{ base: r0.top, slope: zoom }], lines.ys);
          h = Math.max(40, sn.size);
          showGuides(undefined, sn.guide);
        }
        ratio =
          Math.round(Math.min(4, Math.max(0.25, media.offsetWidth / h)) * 100) /
          100;
        media.classList.add("is-cropped");
        media.style.aspectRatio = String(ratio);
      }
      paintMedia();
      paintSelectionBox();
    };
    const up = () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
      window.removeEventListener("pointercancel", up);
      showGuides();
      showBounds(null);
      if (!moved) return;
      justDragged.current = true;
      setTimeout(() => {
        justDragged.current = false;
      }, 0);
      edit(
        updateBlockProps(
          siteRef.current,
          blockId,
          mode === "corner"
            ? { mediaWidth: width }
            : mode === "side"
              ? { mediaRatio: ratio, mediaWidth: width }
              : { mediaRatio: ratio }
        ),
        {
          id: blockId,
          key: `media:${blockId}:${mode}`,
          label: `${mode === "corner" ? "Redimensionou" : "Cortou"} · ${labelOf(block.type)}`,
        }
      );
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
    window.addEventListener("pointercancel", up);
  };

  // As camadas leem o DOM do canvas; repinta depois que o site renderizou.
  useEffect(() => setDomTick(t => t + 1), [canvasSite, path, device]);

  // Se o bloco selecionado foi apagado (ex.: desfazer), limpa a seleção.
  useEffect(() => {
    if (selectedId && !findBlock(site, selectedId)) setSelectedId(null);
  }, [selectedId, site]);

  const selected = selectedId ? findBlock(site, selectedId) : undefined;
  /** O bloco selecionado como aparece agora: no modo "Só neste aparelho", com os ajustes do aparelho por cima. */
  const canvasSelected = selectedId
    ? findBlock(canvasSite, selectedId)
    : undefined;
  const selectedView =
    canvasSelected && deviceOnly
      ? styleOnDevice(canvasSelected, device)
      : canvasSelected;
  const labelOf = (type: string) => getBlockDefinition(type)?.label ?? type;

  // Bloco de um post: guarda como estava ao ser selecionado. Se mudou algo de aparência/opção, o
  // painel mostra "Replicar nos outros posts" e, ao sair do bloco (outro bloco, outra página ou
  // "Revisar e publicar"), pergunta se aplica o mesmo no bloco equivalente dos outros posts.
  interface ReplicaWatch {
    before: Block;
    id: string;
    path: number[];
    postId: string;
  }
  const replicaWatch = useRef<ReplicaWatch | null>(null);
  const replicaFor = (w: ReplicaWatch | null, current: Site) => {
    if (!w || !current.posts.some(p => p.id === w.postId)) return undefined;
    const after = findBlock(current, w.id);
    const replica = after ? diffBlock(w.before, after) : undefined;
    if (!after || !replica) return undefined;
    const targets = replicaTargets(current, w.postId, w.before.type, w.path);
    return targets > 0 ? { after, replica, targets, watch: w } : undefined;
  };
  const askReplica = (pending: NonNullable<ReturnType<typeof replicaFor>>) => {
    const { after, replica, targets, watch } = pending;
    // Perguntou uma vez: a partir daqui o "antes" é o estado atual (aceitando ou não).
    if (replicaWatch.current === watch)
      replicaWatch.current = { ...watch, before: structuredClone(after) };
    const label = labelOf(watch.before.type);
    const plural = targets === 1 ? "outro post" : "outros posts";
    setConfirm({
      confirmLabel: "Replicar",
      message: `Você alterou ${describeReplica(watch.before.type, replica)} no bloco “${label}” deste post. Aplicar o mesmo no bloco equivalente de ${targets} ${plural}? Textos, imagens e links de cada post não mudam.`,
      onConfirm: () =>
        edit(
          applyReplica(
            siteRef.current,
            watch.postId,
            watch.before.type,
            watch.path,
            replica
          ),
          {
            kind: "Editado",
            label: `Replicou para ${targets} ${targets === 1 ? "post" : "posts"} · ${label}`,
          }
        ),
      title: "Replicar para os outros posts?",
    });
  };
  const pendingReplica =
    replicaWatch.current?.id === selectedId
      ? replicaFor(replicaWatch.current, site)
      : undefined;
  useEffect(() => {
    const current = siteRef.current;
    const pending = replicaFor(replicaWatch.current, current);
    replicaWatch.current = null;
    if (pending) askReplica(pending);
    if (!selectedId) return;
    const where = ancestorsOf(current, selectedId);
    if (!where?.root.startsWith("post:")) return;
    const postId = where.root.slice(5);
    const post = current.posts.find(p => p.id === postId);
    const block = findBlock(current, selectedId);
    const at = post ? blockPath(post.blocks, selectedId) : undefined;
    if (block && at) {
      replicaWatch.current = {
        before: structuredClone(block),
        id: selectedId,
        path: at,
        postId,
      };
    }
  }, [selectedId, path]);

  const goTo = (next: string) => {
    setPath(next);
    setSelectedId(null);
  };

  // Quem mais está no editor (cursores ao vivo ligados): a lista da barra de cima, "Ir até" e "Seguir".
  const [people, setPeople] = useState<PeerInfo[]>([]);
  const [following, setFollowing] = useState<string | null>(null);
  const [focusPeer, setFocusPeer] = useState<{ id: string; n: number } | null>(
    null
  );
  const leader = following ? people.find(p => p.id === following) : undefined;
  // Trocando uma imagem (enquadrando ou enviando uma nova): quem edita junto vê a moldura com "está trocando a imagem".
  const presenceAct = useMemo<PresenceActivity | null>(
    () =>
      framing
        ? { b: framing.blockId, e: framing.path, k: "image" }
        : uploading > 0 && selected
          ? { b: selected.id, e: elPath, k: "image" }
          : null,
    [framing, uploading > 0, selected?.id, elPath]
  );
  const presenceSel = useMemo(
    () =>
      selected
        ? {
            b: selected.id,
            e: elPath,
            n: (elPath && elName) || labelOf(selected.type),
          }
        : null,
    [selected?.id, selected?.type, elPath, elName]
  );
  /** Nome da página (ou post, ou categoria) de um caminho, para a lista de pessoas. */
  const pageNameOf = (p: string) => {
    const r = resolveRoute(site, p, "edit");
    return r.kind === "page"
      ? r.page.title
      : r.kind === "post"
        ? r.post.title
        : r.kind === "category"
          ? r.category.name
          : p;
  };
  /** Abre a página e o aparelho de outra pessoa (Ir até, Seguir). */
  const goWhere = (p: string, d: Device) => {
    if (p !== path) goTo(p);
    if (d !== device) setDevice(d);
  };

  /** Abre uma parte que se repete (aba Páginas → Modelos): vai para uma rota que a mostra e seleciona o 1º bloco. */
  const openPart = (part: SharedPart) => {
    const first = part.blocks.find(b => !b.hidden) ?? part.blocks[0];
    if (part.path !== path) goTo(part.path);
    if (!first) return;
    select(first.id);
    revealInCanvas(first.id);
  };

  const select = (id: string | null) => {
    setSelectedId(id);
    setElPath("");
    setMulti(null);
    if (!id) return;
    // Em páginas de blocos de cabeçalho/rodapé o canvas já mostra tudo; só garante o painel certo.
    setLeftTab(t => (t === "chat" ? "camadas" : t));
  };

  const blockEl = (id: string) =>
    canvasRef.current?.querySelector<HTMLElement>(`[data-block-id="${id}"]`);
  /** Cores que o item mostra no canvas (a do modelo inclusive): o painel mostra de cara e deixa trocar. */
  const readColors = useCallback(
    (blockId: string, elP: string): LiveColors | undefined => {
      const canvas = canvasRef.current;
      const block = canvas?.querySelector<HTMLElement>(
        `[data-block-id="${blockId}"]`
      );
      const el = block && elP ? elementAt(block, elP) : block;
      return canvas && el ? readLiveColors(el, canvas) : undefined;
    },
    []
  );
  const readSpacing = (blockId: string, elP: string) => {
    const block = canvasRef.current?.querySelector<HTMLElement>(
      `[data-block-id="${blockId}"]`
    );
    const el = block && elP ? elementAt(block, elP) : block;
    return el ? readLiveSpacing(firstTextElement(el)) : undefined;
  };
  const getElements = (id: string) => {
    const el = blockEl(id);
    // O item selecionado sempre aparece nas Camadas (mesmo uma caixa que a árvore pularia).
    return el ? elementTree(el, id === selectedId ? (elPath ?? "") : "") : [];
  };
  /** Nome do item no painel: o tipo e o começo do texto. */
  const elementLabel = (el: HTMLElement, path: string) => {
    const text = (el.textContent ?? "").trim().slice(0, 24);
    return path ? `${itemName(el)}${text ? ` · ${text}` : ""}` : "";
  };

  /** Seleciona vários itens do bloco juntos; `primary` é o que o painel da direita mostra. */
  const selectMany = (
    block: HTMLElement,
    paths: string[],
    primary?: string
  ) => {
    const id = block.dataset.blockId;
    const main = primary && paths.includes(primary) ? primary : paths[0];
    if (!(id && main)) return;
    setSelectedId(id);
    setMulti({ blockId: id, paths });
    setElPath(main);
    const el = elementAt(block, main);
    setElName(el ? elementLabel(el, main) : "");
  };

  const selectElement = (id: string, path: string, label: string) => {
    select(id);
    setElPath(path);
    setElName(label);
    const block = blockEl(id);
    const el = block ? elementAt(block, path) : null;
    revealFor(el);
    setFocusHint(h => ({ n: h.n + 1, ...hintOf(el, basePath) }));
  };

  /** Rola o canvas, com animação, até o bloco (ou elemento) clicado nas camadas. */
  /**
   * Cartão de carrossel fora da janela dele: a fileira rola, ou o carrossel anda (`__sbNav`), até ele aparecer. Sem
   * isso, clicar no cartão pelas Camadas selecionava algo que não se via no canvas.
   */
  const slideRun = useRef(0);
  const bringSlideIn = (target: HTMLElement, block: HTMLElement) => {
    // Outra camada escolhida no meio do caminho: este carrossel para de andar.
    const run = ++slideRun.current;
    const hidden = (view: Element) => {
      const v = view.getBoundingClientRect();
      const r = target.getBoundingClientRect();
      const mid = (r.left + r.right) / 2;
      return mid < v.left ? -1 : mid > v.right ? 1 : 0;
    };
    for (
      let a = target.parentElement;
      a && a !== block.parentElement;
      a = a.parentElement
    ) {
      if (!/^(auto|scroll)$/.test(getComputedStyle(a).overflowX)) continue;
      if (a.scrollWidth <= a.clientWidth || !hidden(a)) continue;
      const v = a.getBoundingClientRect();
      const r = target.getBoundingClientRect();
      const zoomNow = v.width / (a.offsetWidth || 1);
      a.scrollBy({
        behavior: "instant",
        left: (r.left + r.right - v.left - v.right) / 2 / (zoomNow || 1),
      });
    }
    const nav = target.closest<CarBox>("[data-sb-nav]");
    if (!(nav?.__sbNav && block.contains(nav))) return;
    // Toda caixa que corta, da mais de dentro até o carrossel (o cartão também corta o que é dele).
    const cuts: Element[] = [];
    for (
      let a = target.parentElement;
      a && nav.contains(a);
      a = a.parentElement
    )
      if (clipsSides(a)) cuts.push(a);
    let left = nav.__sbAt?.()?.[1] ?? 12;
    const step = () => {
      const side = cuts.map(hidden).find(Boolean);
      if (!side || left-- <= 0 || run !== slideRun.current) return;
      nav.__sbNav?.(side);
      // Espera a transição do slide para medir de novo.
      setTimeout(step, 480);
    };
    step();
  };

  const revealInCanvas = (id: string, path = "") => {
    requestAnimationFrame(() => {
      const canvas = canvasRef.current;
      const block = blockEl(id);
      const target = block && path ? elementAt(block, path) : block;
      if (block && target && target !== block) bringSlideIn(target, block);
      // Botão flutuante já está à vista (preso embaixo do canvas): não rola.
      if (!(canvas && target) || (!path && floatingButton(block))) return;
      const c = canvas.getBoundingClientRect();
      const r = target.getBoundingClientRect();
      if (r.width === 0 && r.height === 0) return;
      // Centraliza o que cabe na tela; o que é maior que a tela fica com o topo à vista.
      const gap = Math.max(24, (c.height - r.height) / 2);
      const top = canvas.scrollTop + (r.top - c.top) - gap;
      canvas.scrollTo({
        behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches
          ? "auto"
          : "smooth",
        top: Math.max(0, top),
      });
    });
  };

  /**
   * Ponto dentro de uma seção ou coluna do "+": o elemento entra **dentro** dela, entre os itens que ela já tem. `null`
   * = não é uma seção, ou o ponto está na borda de cima ou de baixo dela (aí ele entra antes ou depois da seção).
   */
  const containerTargetAt = (
    host: HTMLElement,
    x: number,
    y: number,
    mode: "click" | "drop"
  ): DropTarget | null => {
    const type = host.dataset.blockType;
    if (!isContainer(type)) return null;
    const outer =
      type === SECTION_COLUMN
        ? host.parentElement?.closest<HTMLElement>("[data-block-id]")
        : host;
    const sec = outer?.dataset.blockType === SECTION ? outer : null;
    const r = sec?.getBoundingClientRect();
    if (mode === "drop" && r && sec?.dataset.blockId) {
      const edge = Math.min(16, r.height / 5);
      if (y < r.top + edge) return { id: sec.dataset.blockId, place: "before" };
      if (y > r.bottom - edge)
        return { id: sec.dataset.blockId, place: "after" };
    }
    const boxesOf = (id: string) =>
      (findBlock(site, id)?.children ?? []).flatMap(c => {
        const el = c.place || c.hidden ? null : blockEl(c.id);
        const b = el?.getBoundingClientRect();
        return b ? [{ box: b, id: c.id, type: c.type }] : [];
      });
    let id = host.dataset.blockId ?? "";
    // No vão entre as colunas: vale a mais próxima do ponteiro.
    const cols = boxesOf(id).filter(c => c.type === SECTION_COLUMN);
    const away = (b: DOMRect) =>
      Math.max(b.left - x, x - b.right, 0) +
      Math.max(b.top - y, y - b.bottom, 0);
    const near = cols.sort((a, b) => away(a.box) - away(b.box))[0];
    if (near) id = near.id;
    const inside = boxesOf(id).map(c => ({
      bottom: c.box.bottom,
      id: c.id,
      top: c.box.top,
    }));
    return pointTarget(inside, y, "drop") ?? { id, place: "inside" };
  };

  /** Último clique na página: onde um elemento novo entra quando nada está selecionado. */
  const clickTarget = useRef<{ path: string; target: DropTarget } | null>(null);

  /**
   * Onde entra um bloco novo a partir de um ponto da tela (px). `drop`: sobre um bloco, encaixa acima ou abaixo dele
   * (pela metade; na divisa com o cabeçalho ou o rodapé, fica na página); `click`: logo abaixo do bloco clicado. Num espaço entre blocos, entre eles; página vazia, no fim.
   */
  const insertTargetAt = (
    x: number,
    y: number,
    mode: "click" | "drop"
  ): DropTarget => {
    const box = (id: string): BlockBox | undefined => {
      const r = blockEl(id)?.getBoundingClientRect();
      return r ? { bottom: r.bottom, id, top: r.top } : undefined;
    };
    const host = hostAt(x, y);
    const inner = host ? containerTargetAt(host, x, y, mode) : null;
    if (inner) return inner;
    const hostId = host?.dataset.blockId;
    const hit = hostId && rootOf(site, hostId) ? box(hostId) : undefined;
    const boxes = (root: string) =>
      (rootBlocks(site, root) ?? []).flatMap(b => {
        const r = box(b.id);
        return r ? [r] : [];
      });
    const page = boxes(mainRoot);
    const target = pointTarget(page, y, mode, hit);
    // Soltar entre a página e o cabeçalho/rodapé fica na página (dentro deles, apareceria em todas).
    const kept =
      target && mode === "drop"
        ? keepOnPage(target, {
            footer: boxes("footer"),
            header: boxes("header"),
            page,
          })
        : target;
    return kept ?? { end: true, root: mainRoot };
  };

  /**
   * Onde entra o que for adicionado por clique (painel Elementos, Meus elementos, Ctrl+V): dentro da seção ou coluna
   * selecionada, ou abaixo do bloco selecionado; sem seleção, abaixo do ponto clicado na página aberta; sem nenhum dos dois, no fim da página.
   */
  const insertTarget = (loose = false): DropTarget => {
    // Com um item solto selecionado, o bloco novo entra depois do bloco em que ele está: ao lado dele, não apareceria.
    const host = selectedId
      ? ancestorsOf(site, selectedId)?.ancestors.find(b => !isContainer(b.type))
      : undefined;
    if (host && !loose) return { id: host.id, place: "after" };
    if (selectedId && rootOf(site, selectedId))
      return {
        id: selectedId,
        place: isContainer(findBlock(site, selectedId)?.type)
          ? "inside"
          : "after",
      };
    const click = clickTarget.current;
    if (click?.path === path) return click.target;
    return { end: true, root: mainRoot };
  };

  /** Seleciona o bloco que acabou de entrar e leva o olhar até ele. */
  const showNew = (id: string) => {
    setMulti(null);
    setElPath("");
    setElName("");
    setSelectedId(id);
    setTimeout(() => revealInCanvas(id), 200);
  };

  /**
   * Elemento que é uma página inteira (`page` na definição: a página de links): em vez de entrar na página aberta, cria
   * uma página nova sem cabeçalho e rodapé, com o bloco, e abre ela já com o bloco selecionado. `false` = não é.
   */
  const addAsPage = (block: Block, name: string): boolean => {
    const spec = getBlockDefinition(block.type)?.page;
    if (!spec) return false;
    const res = addBlockPage(site, block, spec);
    edit(res.site, {
      id: res.blockId,
      kind: "Novo",
      label: `Adicionou · ${name} (página /${res.page.slug}/)`,
    });
    goTo(`/${res.page.slug}/`);
    showNew(res.blockId);
    flash(
      `Página “${res.page.title}” criada em /${res.page.slug}/, sem cabeçalho e rodapé. Clique num botão para editar.`
    );
    return true;
  };

  const addBlock = (type: string, target = insertTarget()) => {
    if (
      getBlockDefinition(type)?.page &&
      addAsPage(createBlock(type), labelOf(type))
    )
      return;
    let res = insertBlockAt(site, type, floatingTarget(type, target));
    // O lugar sumiu (bloco excluído depois do clique): vai para o fim da página.
    if (res.site === site)
      res = insertBlockAt(site, type, { end: true, root: mainRoot });
    if (res.site === site) return;
    edit(res.site, {
      id: res.id,
      kind: "Novo",
      label: `Adicionou · ${labelOf(type)}`,
    });
    showNew(res.id);
  };

  /** Cópia de um bloco pronto (Meus elementos, Ctrl+V) no lugar; devolve o id novo, ou null se não entrou. */
  const addCopy = (
    block: Block,
    label: string,
    target = insertTarget(Boolean(block.place))
  ): string | null => {
    let res = insertBlockCopyAt(
      site,
      block,
      floatingTarget(block.type, target)
    );
    if (res.site === site)
      res = insertBlockCopyAt(site, block, { end: true, root: mainRoot });
    if (res.site === site) return null;
    edit(res.site, { id: res.id, kind: "Novo", label });
    showNew(res.id);
    return res.id;
  };

  /** Menu do "+" aberto: onde a seção nova vai entrar e o ponto da tela em que o menu aparece. */
  const [plusMenu, setPlusMenu] = useState<{
    at: { x: number; y: number };
    target: DropTarget;
  } | null>(null);
  const openPlus = (target: DropTarget, button: Element) => {
    const r = button.getBoundingClientRect();
    setPlusMenu({
      at: { x: r.left + r.width / 2, y: r.top + r.height / 2 },
      target,
    });
  };
  /**
   * Quanto o bloco que vai ficar embaixo da seção nova sobe por cima do de cima (margem negativa do template: a caixa
   * de números que entra no destaque), em px do site: a seção ganha esse espaço embaixo, senão ele a cobriria.
   */
  const pullAt = (target: DropTarget): number => {
    const root = "root" in target ? target.root : rootOf(site, target.id);
    const shown = (list: Block[] | undefined) =>
      (list ?? []).flatMap(b => {
        const el = b.hidden || b.place ? null : blockEl(b.id);
        return el && el.offsetHeight > 4 ? [{ el, id: b.id }] : [];
      });
    const page = shown(root ? rootBlocks(site, root) : undefined);
    const at = "id" in target ? page.findIndex(b => b.id === target.id) : -1;
    if ("id" in target && at < 0) return 0;
    const i =
      "id" in target
        ? at + (target.place === "after" ? 1 : 0)
        : target.end
          ? page.length
          : 0;
    const below = page[i]?.el ?? shown(site.footer)[0]?.el;
    const above = page[i - 1]?.el;
    if (!(below && above)) return 0;
    // O primeiro da linha, descendo: a margem negativa pode estar na caixa de dentro.
    let top = below.getBoundingClientRect().top;
    for (let el: Element | undefined = below, n = 0; el && n < 4; n++) {
      el = visualKids(el).find(
        k =>
          k.getBoundingClientRect().height > 4 &&
          !/absolute|fixed/.test(getComputedStyle(k).position)
      );
      if (el) top = Math.min(top, el.getBoundingClientRect().top);
    }
    const over = (above.getBoundingClientRect().bottom - top) / zoom;
    return over > 4 ? Math.round(over) : 0;
  };
  const addSection = (layout: SectionLayout) => {
    const target = plusMenu?.target;
    setPlusMenu(null);
    if (!target) return;
    const block = newSection(layout);
    const pull = pullAt(target);
    if (pull) block.style = { ...block.style, margin: `0 0 ${pull}px` };
    addCopy(block, `Adicionou · ${labelOf(SECTION)}`, target);
    revealCanvas();
  };
  /** Abre a aba Elementos com o lugar escolhido: o que for clicado lá entra nele. */
  const browseFor = (target: DropTarget) => {
    setPlusMenu(null);
    if ("id" in target && target.place === "inside") select(target.id);
    else {
      select(null);
      clickTarget.current = { path, target };
    }
    setLeftTab("elementos");
    setLeftOpen(true);
    if (!docked) setRightOpen(false);
  };

  /** Arrastar e soltar nas camadas: mover um bloco existente. */
  const moveTo = (id: string, target: DropTarget) => {
    const next = moveBlockTo(site, id, target);
    if (next === site) return;
    const block = findBlock(site, id);
    edit(next, {
      id,
      label: `Moveu · ${labelOf(block?.type ?? "")}`,
    });
    setSelectedId(id);
  };

  /** Arrastar da lista "Adicionar bloco" direto para um ponto das camadas. */
  const insertAt = (type: string, target: DropTarget) => {
    const res = insertBlockAt(site, type, target);
    if (res.site === site) return;
    edit(res.site, {
      id: res.id,
      kind: "Novo",
      label: `Adicionou · ${labelOf(type)}`,
    });
    setSelectedId(res.id);
  };

  /** Liga/desliga os anúncios. Na regra antiga, ao ligar, garante o bloco de anúncio em cada página. */
  const setAds = (on: boolean) => {
    const themed = setTheme(site, { ads: on ? "on" : "off" });
    edit(on && adPlacing === "legacy" ? withAdBlocks(themed) : themed, {
      key: "theme-ads",
      kind: "Tema",
      label: "Tema · Anúncios",
    });
    if (
      on &&
      adPlacing === "all" &&
      site.theme.variant !== "portal" &&
      !adBlocksOf(site).size
    )
      flash(AD_PLACING_MESSAGE);
  };

  // ---------- Modo manutenção ----------
  const maintOn = site.theme.maintenance === "on";
  const [maintDialog, setMaintDialog] = useState<{
    mode: "off" | "on";
    needPassword?: boolean;
  } | null>(null);
  const [maintBusy, setMaintBusy] = useState(false);
  /**
   * Grava o estado da manutenção no site **fora do desfazer**: quem manda é o servidor (o site está ou não em
   * manutenção lá), então desfazer/refazer não pode trocar isso. Vale para o presente, o histórico e o já salvo.
   */
  const applyMaintenanceState = (on: boolean, text: string) => {
    const f = (s: Site) =>
      setTheme(s, { maintenance: on ? "on" : "off", maintenanceText: text });
    const current = siteRef.current;
    const next = f(current);
    savedRef.current =
      savedRef.current === current ? next : f(savedRef.current);
    setHistory(h => ({
      future: h.future.map(f),
      past: h.past.map(f),
      present: h.present === current ? next : f(h.present),
    }));
  };
  /** Switch: ligar abre o modal (mensagem e prévia); desligar é direto (pede a senha da VPS só se precisar). */
  const toggleMaintenance = async () => {
    if (!maintenance || maintBusy) return;
    if (!maintOn) {
      setMaintDialog({ mode: "on" });
      return;
    }
    setMaintBusy(true);
    try {
      const text = site.theme.maintenanceText ?? "";
      const result = await maintenance.onSet({ on: false, text });
      if (result.ok) {
        applyMaintenanceState(false, text);
        flash(
          result.applied
            ? "Manutenção desligada: o site voltou ao ar."
            : "Manutenção desligada."
        );
      } else if (result.needPassword) {
        setMaintDialog({ mode: "off", needPassword: true });
      } else {
        flash(result.error);
      }
    } catch (error) {
      flash(
        error instanceof Error ? error.message : "Não foi possível desligar."
      );
    } finally {
      setMaintBusy(false);
    }
  };

  /** Embrulho que posiciona o item solto (`.sb-free`), se `node` for um item solto. */
  const freeWrapOf = (node: HTMLElement | null | undefined) => {
    const wrap = node?.parentElement;
    return wrap?.classList.contains("sb-free") ? wrap : null;
  };

  /** Bloco que recebe a mídia solta no ponto: o bloco sob o mouse (nunca um item solto; aí vale o bloco dele). */
  const hostAt = (x: number, y: number): HTMLElement | null => {
    const hit = document.elementFromPoint(x, y) as HTMLElement | null;
    if (!(hit && canvasRef.current?.contains(hit))) return null;
    let block = hit.closest<HTMLElement>("[data-block-id]");
    for (let wrap = freeWrapOf(block); block && wrap; wrap = freeWrapOf(block))
      block =
        wrap.parentElement?.closest<HTMLElement>("[data-block-id]") ?? null;
    return block;
  };

  /** O bloco da página mais perto desta altura da tela, quando o ponto caiu no vão entre dois. */
  const blockBeside = (y: number): HTMLElement | null => {
    let best: HTMLElement | null = null;
    let least = 240;
    for (const b of rootBlocks(siteRef.current, mainRoot) ?? []) {
      const el = b.hidden ? null : blockEl(b.id);
      const r = el?.getBoundingClientRect();
      if (!(el && r && r.height > 0)) continue;
      const gap = Math.max(r.top - y, y - r.bottom, 0);
      if (gap < least) {
        best = el;
        least = gap;
      }
    }
    return best;
  };

  /**
   * Um item solto foi posto (ou movido) no computador: sugere onde ele fica bem no tablet e no celular. Só sugere, nada
   * muda no site até aceitar. `asked` = pelo botão da barra.
   */
  const suggestSeats = (id: string, asked = false) => {
    if (device !== "desktop" || deviceOnly || postsOnly) return;
    if (asked) seatOff.current.delete(id);
    else if (seatOff.current.has(id)) return;
    setSeatFor({ fold: asked ? false : undefined, id });
  };
  // O cartão vai para o canto do canvas mais longe do item, que só está na tela depois de desenhado.
  useLayoutEffect(() => {
    if (!seatFor || seatFor.style) return;
    const c = canvasRef.current?.getBoundingClientRect();
    const r = blockEl(seatFor.id)?.getBoundingClientRect();
    if (!(c && r)) {
      setSeatFor(null);
      return;
    }
    // Medidas do cartão (`.sbe-seat`), com a folga até a borda.
    const [w, h] = [462, 400];
    const corners = [
      { down: true, right: true },
      { down: true, right: false },
      { down: false, right: true },
      { down: false, right: false },
    ].map(k => {
      const left = k.right ? c.right - w : c.left;
      const top = k.down ? c.bottom - h : c.top;
      const x = Math.min(r.right, left + w) - Math.max(r.left, left);
      const y = Math.min(r.bottom, top + h) - Math.max(r.top, top);
      return { ...k, over: Math.max(0, x) * Math.max(0, y) };
    });
    const best = corners.reduce((m, k) => (k.over < m.over ? k : m));
    setSeatFor({
      // Tela pequena, sem canto livre: recolhido, para não ficar em cima do que está sendo escrito.
      fold: seatFor.fold ?? best.over > r.width * r.height * 0.2,
      id: seatFor.id,
      style: {
        ...(best.right ? { right: 20 } : { left: 14 }),
        ...(best.down
          ? { bottom: 14 }
          : { top: (canvasRef.current?.offsetTop ?? 0) + 14 }),
      },
    });
  }, [seatFor]);
  // Outra seleção, outro aparelho ou outra página: a sugestão não é mais sobre o que está na mão.
  useEffect(() => {
    if (seatFor && (selectedId !== seatFor.id || device !== "desktop"))
      setSeatFor(null);
  }, [device, seatFor, selectedId]);

  /** O bloco e a caixa de um item solto no canvas. */
  const looseParts = (id: string) => {
    const wrap = freeWrapOf(blockEl(id));
    const host = wrap?.parentElement?.closest<HTMLElement>("[data-block-id]");
    return wrap && host ? { host, wrap } : null;
  };

  /** Aceitou a sugestão: grava o lugar nos dois aparelhos (e abre um deles, para ajustar à mão). */
  const acceptSeats = (choices: SeatChoices, open?: SeatDevice) => {
    if (!seatFor) return;
    const { id } = seatFor;
    edit(applySeatOptions(siteRef.current, id, choices), {
      id,
      label: "Posição no tablet e no celular",
    });
    setSeatFor(null);
    if (open) {
      // Vai arrastar ali: sai da escrita do texto (o arrasto marcaria as letras em vez de mover).
      if (document.activeElement instanceof HTMLElement)
        document.activeElement.blur();
      window.getSelection()?.removeAllRanges();
      setDevice(open);
      setTimeout(() => revealInCanvas(id), 60);
      return;
    }
    flash("Posição no tablet e no celular definida.");
  };

  /** Põe a imagem ou o vídeo dentro do bloco, centrado no ponto (px de tela), e seleciona o item novo. */
  const placeMedia = (
    url: string,
    hostId: string,
    point: { x: number; y: number }
  ) => {
    const host = blockEl(hostId);
    if (!host) return;
    const res = addFreeMedia(
      siteRef.current,
      hostId,
      url,
      dropPlace(point, host.getBoundingClientRect())
    );
    if (!res.id) return;
    edit(res.site, {
      id: res.id,
      kind: "Novo",
      label: `Mídia em · ${labelOf(findBlock(siteRef.current, hostId)?.type ?? "")}`,
    });
    setSelectedId(res.id);
    setElPath("");
    setMulti(null);
    suggestSeats(res.id);
    flash(
      device === "desktop"
        ? "Mídia adicionada ao bloco. Arraste para mover; as alças mudam o tamanho."
        : "Mídia adicionada. No celular e no tablet ela aparece antes do conteúdo do bloco (se estiver na metade de cima dele) ou depois; para posicionar, use a visualização Desktop."
    );
  };

  /**
   * Bloco que recebe um item solto sem ponto de soltura (clique no painel): o selecionado (ou o bloco do item solto
   * selecionado), senão o do meio da tela. Devolve o bloco e o ponto (meio da parte visível dele).
   */
  const looseHost = (): {
    host: HTMLElement;
    point: { x: number; y: number };
  } | null => {
    const node = selected ? blockEl(selected.id) : null;
    const wrap = freeWrapOf(node);
    const c = canvasRef.current?.getBoundingClientRect();
    let host = wrap
      ? wrap.parentElement?.closest<HTMLElement>("[data-block-id]")
      : node;
    if (!host && c) host = hostAt(c.left + c.width / 2, c.top + c.height / 2);
    if (!(host && c)) return null;
    const r = host.getBoundingClientRect();
    const top = Math.max(r.top, c.top);
    const bottom = Math.min(r.bottom, c.bottom);
    return {
      host,
      point: {
        x: r.left + r.width / 2,
        y: bottom > top ? (top + bottom) / 2 : r.top + r.height / 2,
      },
    };
  };

  /** Texto que acabou de entrar: assim que ele aparece no canvas, fica pronto para escrever, todo selecionado. */
  const writeNext = useRef<string | null>(null);

  /**
   * Texto da aba Texto (como no Canva): entra solto no ponto onde foi solto ou, no clique, no meio da parte do site que
   * está na tela. A cor é a do lugar, se dá para ler; senão, preto ou branco. Página vazia: entra como um bloco dela.
   */
  const placeText = (el: SavedElement, point?: { x: number; y: number }) => {
    const canvas = canvasRef.current;
    const c = canvas?.getBoundingClientRect();
    const at = point ?? {
      x: (c?.left ?? 0) + (c?.width ?? 0) / 2,
      y: (c?.top ?? 0) + (c?.height ?? 0) / 2,
    };
    // Seção ou coluna vazia selecionada: o texto entra dentro dela, no fluxo, e não solto por cima.
    if (!point && isEmptyContainer(selected)) {
      const id = addCopy(
        { ...el.block, place: undefined },
        `Adicionou · ${el.name}`
      );
      if (id) writeNext.current = id;
      return;
    }
    const picked = selected ? looseHost() : null;
    const pr = picked?.host.getBoundingClientRect();
    // O bloco selecionado, se está à vista; senão o do meio da tela.
    const inView =
      !point && picked && pr && c
        ? pr.bottom > c.top + 40 && pr.top < c.bottom - 40
        : false;
    const near = inView && picked ? null : hostAt(at.x, at.y);
    // No vão entre dois blocos: o mais perto, e não o fim da página.
    const beside = inView || near ? null : blockBeside(at.y);
    const host = inView && picked ? picked.host : (near ?? beside);
    const br = beside?.getBoundingClientRect();
    const spot =
      inView && picked
        ? picked.point
        : br
          ? { x: at.x, y: Math.min(br.bottom - 4, Math.max(br.top + 4, at.y)) }
          : at;
    const hostId = host?.dataset.blockId;
    if (!(canvas && host && hostId)) {
      const id = addCopy(
        { ...el.block, place: undefined },
        `Adicionou · ${el.name}`
      );
      if (id) writeNext.current = id;
      return;
    }
    const r = host.getBoundingClientRect();
    const style = { ...el.block.style };
    let narrow: string | undefined;
    if (style.color === undefined) {
      // Pelo fundo do bloco, não pelo que está embaixo do ponteiro: branco por causa de uma foto sumiria no celular,
      // onde o texto sai de cima dela e entra no fluxo do bloco (e ao arrastar para fora dela).
      const base = readLiveColors(host, canvas);
      const lead = firstTextElement(host);
      const tone = lead ? readLiveColors(lead, canvas).color : undefined;
      if (base.backgroundImage && !base.backgroundCss) {
        // Bloco com foto de fundo: a cor que o template usa em cima dela.
        if (tone && tone !== base.color) style.color = tone;
      } else {
        const bg = base.background ?? "#ffffff";
        const reads = (c?: string) =>
          Boolean(c) && contrastOf(c ?? "", bg) >= 3;
        // A do bloco serve? Então o texto não ganha cor própria e segue o modo claro/escuro do site.
        if (!reads(base.color))
          style.color = tone && reads(tone) ? tone : contrastText(bg);
      }
      // No celular ele fica no fundo do próprio bloco, sem a camada de dentro (o destaque colorido, a foto).
      const flow = flowBackground(host);
      const shown = String(style.color ?? base.color ?? "");
      if (flow && shown && contrastOf(shown, flow) < 3)
        narrow =
          base.color && contrastOf(base.color, flow) >= 3
            ? base.color
            : contrastText(flow);
    }
    // Na visualização de tablet/celular o bloco é estreito, mas a largura do item solto vale no computador.
    const scale = device === "desktop" ? Math.max(1, r.width) / zoom : 1280;
    // Colado ou salvo: a largura que ele já tinha.
    const w =
      el.block.place?.w ??
      Math.min(
        100,
        Math.max(2, Math.round((textWidth(el.key) / scale) * 1000) / 10)
      );
    const size = Number(style.fontSize) || 24;
    const tall = size * (el.block.props.text2 ? 2.1 : 1.3);
    let place = dropPlace(spot, r, w, tall / ((w / 100) * scale));
    // Outro item já está bem ali (dois cliques seguidos): o novo entra logo embaixo, para os dois aparecerem.
    const others = findBlock(siteRef.current, hostId)?.children ?? [];
    for (let i = 0; i < 12; i++) {
      const same = others.some(
        o =>
          o.place &&
          Math.abs(o.place.y - place.y) < 1 &&
          Math.abs(o.place.x + o.place.w / 2 - place.x - place.w / 2) < 8
      );
      if (point || !same) break;
      place = movePlace(place, 0, (tall + 12) * zoom, r);
    }
    const res = addFreeBlock(
      siteRef.current,
      hostId,
      {
        ...el.block,
        props: narrow ? { ...el.block.props, narrow } : el.block.props,
        style,
      },
      place
    );
    if (!res.id) return;
    edit(res.site, {
      id: res.id,
      kind: "Novo",
      label: `${el.name} em · ${labelOf(findBlock(siteRef.current, hostId)?.type ?? "")}`,
    });
    setSelectedId(res.id);
    setElPath("");
    setMulti(null);
    writeNext.current = res.id;
    suggestSeats(res.id);
  };

  /**
   * Espaço de anúncio: os quadrados entram soltos onde foram soltos, por cima do bloco; o do meio do
   * texto, depois do parágrafo mais perto; a faixa larga (`target`), entre os blocos. Os anúncios do site ligam juntos.
   */
  const placeAd = (
    el: SavedElement,
    point?: { x: number; y: number },
    target?: DropTarget
  ) => {
    const on = setTheme(siteRef.current, { ads: "on" });
    const done = (res: { id?: string; site: Site }) => {
      if (!res.id) return;
      edit(res.site, {
        id: res.id,
        kind: "Novo",
        label: `Anúncio · ${el.name}`,
      });
      showNew(res.id);
    };
    const flow = (at: DropTarget) => {
      const block = { ...el.block, place: undefined };
      const res = insertBlockCopyAt(on, block, at);
      done(
        res.site === on
          ? insertBlockCopyAt(on, block, { end: true, root: mainRoot })
          : res
      );
    };
    const { kind } = el.block.props;
    if (kind === "banner") {
      flow(target ?? insertTarget());
      return;
    }
    const hit = point ? hostAt(point.x, point.y) : null;
    const at = point ? hit && { host: hit, point } : looseHost();
    const host = at?.host;
    const hostId = host?.dataset.blockId;
    const hostBlock = hostId ? findBlock(siteRef.current, hostId) : undefined;
    if (!(at && host && hostId && hostBlock)) {
      if (kind === "text") flash("Solte em cima de um texto do site.");
      else flow({ end: true, root: mainRoot });
      return;
    }
    if (kind === "text") {
      const path = textAnchor(host, point);
      if (!path) {
        flash("Este bloco não tem um texto para o anúncio entrar no meio.");
        return;
      }
      done(
        addFreeBlock(
          on,
          hostId,
          { ...el.block, props: { ...el.block.props, at: path } },
          { w: 100, x: 0, y: 60 }
        )
      );
      return;
    }
    // Seção ou coluna vazia: dentro dela, no fluxo.
    if (isEmptyContainer(hostBlock)) {
      flow({ id: hostId, place: "inside" });
      return;
    }
    const r = host.getBoundingClientRect();
    const wide = device === "desktop" ? Math.max(1, r.width) / zoom : 1280;
    const w = Math.min(100, Math.round((300 / wide) * 1000) / 10);
    const tall = el.block.props.count === "2" ? 516 / 300 : 250 / 300;
    const res = addFreeBlock(
      on,
      hostId,
      el.block,
      dropPlace(at.point, r, w, tall)
    );
    done(res);
    if (res.id) suggestSeats(res.id);
  };

  /** Foto já recortada ou moldura (Elementos → Imagens, Molduras): solta dentro do bloco, onde foi solta; numa seção vazia, dentro dela. */
  const placeShaped = (el: SavedElement, point?: { x: number; y: number }) => {
    const hit = point ? hostAt(point.x, point.y) : null;
    const at = point ? hit && { host: hit, point } : looseHost();
    const hostId = at?.host.dataset.blockId;
    const label = `Adicionou · ${el.name}`;
    const hostBlock = hostId ? findBlock(siteRef.current, hostId) : undefined;
    if (!(at && hostId && hostBlock)) {
      addCopy(el.block, label);
      return;
    }
    if (isEmptyContainer(hostBlock)) {
      addCopy(el.block, label, { id: hostId, place: "inside" });
      return;
    }
    const r = at.host.getBoundingClientRect();
    const wide = device === "desktop" ? Math.max(1, r.width) / zoom : 1280;
    const ratio = el.key.startsWith(FRAME_KEY) ? frameRatio(el) : 1 / 1.155;
    // Moldura em pé entra mais estreita, para caber na tela.
    const size = 360 / Math.max(1, ratio);
    const w = Math.min(100, Math.round((size / wide) * 1000) / 10);
    const res = addFreeBlock(
      siteRef.current,
      hostId,
      el.block,
      dropPlace(at.point, r, w, ratio)
    );
    if (!res.id) return;
    edit(res.site, { id: res.id, kind: "Novo", label });
    showNew(res.id);
    suggestSeats(res.id);
  };

  /**
   * Ícones de redes sociais: entram soltos dentro do bloco (como os do rodapé), no ponto onde foram soltos, e não como
   * uma seção nova da página. A largura cabe os ícones; as alças mudam, e arrastar move.
   */
  const placeLoose = (el: SavedElement, point?: { x: number; y: number }) => {
    if (el.block.type === TEXT_BOX) {
      placeText(el, point);
      return;
    }
    if (el.block.type === AD_SPACE) {
      placeAd(el, point);
      return;
    }
    if (el.block.type === "image" || el.key.startsWith(FRAME_KEY)) {
      placeShaped(el, point);
      return;
    }
    const at = point
      ? (() => {
          const host = hostAt(point.x, point.y);
          return host ? { host, point } : null;
        })()
      : looseHost();
    const hostId = at?.host.dataset.blockId;
    if (!(at && hostId)) {
      flash(
        "Selecione um bloco no site, ou arraste os ícones para dentro dele."
      );
      return;
    }
    const r = at.host.getBoundingClientRect();
    const size = Number(el.block.props.size) || 40;
    const count = Array.isArray(el.block.props.items)
      ? el.block.props.items.length
      : 4;
    // Ícones + espaços entre eles (o CSS usa 26% do tamanho), com folga.
    const px = count * size + (count - 1) * size * 0.26 + 8;
    const w = Math.min(
      100,
      Math.max(2, Math.ceil((px / Math.max(1, r.width)) * 100))
    );
    // Sem cor escolhida: a do texto ali onde foi solto (no rodapé escuro, branca), para não nascer apagado.
    const hit = document.elementFromPoint(at.point.x, at.point.y);
    const here =
      hit && at.host.contains(hit) ? getComputedStyle(hit).color : "";
    const block = {
      ...el.block,
      props: {
        ...el.block.props,
        align: "left",
        ...(el.block.props.color ? {} : here ? { color: here } : {}),
      },
    };
    const res = addFreeBlock(
      siteRef.current,
      hostId,
      block,
      dropPlace(at.point, r, w, (size + 4) / Math.max(1, px))
    );
    if (!res.id) return;
    edit(res.site, {
      id: res.id,
      kind: "Novo",
      label: `${el.name} em · ${labelOf(findBlock(siteRef.current, hostId)?.type ?? "")}`,
    });
    setSelectedId(res.id);
    setElPath("");
    setMulti(null);
    suggestSeats(res.id);
    flash(
      "Ícones adicionados dentro do bloco. Arraste para mover; clique num ícone para trocar a rede, a cor ou excluir."
    );
  };

  /**
   * Foto de um banco livre: guarda uma cópia na biblioteca da conta e devolve o endereço dela, para o site não depender
   * do servidor do banco. Se a cópia falhar, vale o endereço de lá. Publicar espera, como nas outras imagens.
   */
  const keepPhoto = async (photo: { name: string; url: string }) => {
    if (!library) return photo.url;
    flash("Colocando a foto…");
    uploadsRef.current++;
    setUploading(n => n + 1);
    try {
      const file = await photoFile(photo.url, photo.name);
      const { url } = await library.upload(file);
      setMediaVersion(v => v + 1);
      return url;
    } catch {
      return photo.url;
    } finally {
      uploadsRef.current--;
      setUploading(n => Math.max(0, n - 1));
    }
  };

  /** Clique num arquivo da biblioteca: troca a mídia selecionada, ou põe no bloco selecionado (ou no do meio da tela). */
  const pickMedia = (item: MediaItem) => {
    // Moldura inteira selecionada: a foto vai para o primeiro lugar vazio dela (sem vazio, para o primeiro).
    const frameNode = selected && !elPath ? blockEl(selected.id) : null;
    const cells = Array.from(
      frameNode?.querySelectorAll<HTMLElement>("[data-sb-frame]") ?? []
    ).filter(c => c.closest("[data-block-id]") === frameNode);
    const cell = cells.find(c => c.querySelector(".sb-img-empty")) ?? cells[0];
    const field = cell?.dataset.sbFrame;
    const def = selected ? getBlockDefinition(selected.type) : undefined;
    if (selected && cell && field && def) {
      const target = mediaTarget({
        currentPost,
        defaults: def.defaults,
        fields: def.fields,
        hint: { field, n: 0, value: "" },
        props: selected.props,
        site: siteRef.current,
      });
      if (target) {
        fillSlot(item.url, {
          blockId: selected.id,
          el: cell,
          frame: cell,
          label: target.kind === "post" ? "capa do post" : target.field.label,
          target,
        });
        return;
      }
    }
    if (quick?.media) {
      quick.media.onChange(item.url);
      flash("Mídia trocada.");
      return;
    }
    const node = selected ? blockEl(selected.id) : null;
    const wrap = freeWrapOf(node);
    const c = canvasRef.current?.getBoundingClientRect();
    let host = wrap
      ? wrap.parentElement?.closest<HTMLElement>("[data-block-id]")
      : node;
    if (!host && c) host = hostAt(c.left + c.width / 2, c.top + c.height / 2);
    const hostId = host?.dataset.blockId;
    if (!(host && hostId && c)) {
      flash("Selecione um bloco no site, ou arraste a mídia para dentro dele.");
      return;
    }
    const r = host.getBoundingClientRect();
    const top = Math.max(r.top, c.top);
    const bottom = Math.min(r.bottom, c.bottom);
    placeMedia(item.url, hostId, {
      x: r.left + r.width / 2,
      y: bottom > top ? (top + bottom) / 2 : r.top + r.height / 2,
    });
  };

  // A foto que ainda está subindo entra na seleção (e no site) de quando ela chegar, não na do clique.
  const pickMediaRef = useRef(pickMedia);
  pickMediaRef.current = pickMedia;

  /** Arrastando um arquivo (da biblioteca ou do computador) sobre o canvas: destaca o bloco que vai receber. */
  /**
   * Lugar de imagem ou vídeo sob o ponteiro: uma foto, a capa de um card de post, o fundo de um destaque
   * (`data-sb-field`). Soltar ali troca a mídia daquele lugar, como uma moldura do Canva. `null` = não há lugar
   * (a mídia entra como item solto no bloco).
   */
  const slotAt = (
    x: number,
    y: number
  ): {
    blockId: string;
    el: HTMLElement;
    /** O que a mídia vai ocupar: a foto (ou o vídeo) do lugar, ou o elemento que o bloco marcou com o campo. */
    frame: HTMLElement;
    label: string;
    target: MediaTarget;
  } | null => {
    // O primeiro elemento do site sob o ponto, passando por baixo das imagens soltas (o card pode estar embaixo).
    const hit =
      (document.elementsFromPoint(x, y) as HTMLElement[]).find(
        el =>
          canvasRef.current?.contains(el) &&
          el.closest(".sbe-frame") &&
          // Uma moldura solta é lugar; a foto solta, não.
          (!el.closest(".sb-free") || Boolean(el.closest("[data-sb-frame]")))
      ) ?? null;
    if (!hit || hit.closest(".sb-ad")) return null;
    const node = hit.closest<HTMLElement>("[data-block-id]");
    const blockId = node?.dataset.blockId;
    const block = blockId ? findBlock(siteRef.current, blockId) : undefined;
    const def = block ? getBlockDefinition(block.type) : undefined;
    if (!(node && blockId && block && def)) return null;
    // Candidatos, do mais específico ao mais geral: a imagem sob o ponto, o próprio elemento e os de fora dele
    // (um card com uma foto só vale pela foto; um elemento que o bloco marcou com o campo vale pelo campo).
    const tries: { el: HTMLElement; hint: FocusHint }[] = [];
    const add = (el: HTMLElement, hint?: Omit<FocusHint, "n">) =>
      tries.push({
        el,
        hint: { ...(hint ?? hintOf(el, basePath, { x, y })), n: 0 },
      });
    // Moldura (e aparelho): vale o lugar da foto, com ou sem foto dentro.
    const cell = hit.closest<HTMLElement>("[data-sb-frame]");
    if (cell && node.contains(cell))
      add(cell, { field: cell.dataset.sbFrame, value: "" });
    // A menor imagem do bloco sob o ponto, sem contar as soltas (a própria mídia arrastada pode estar ali).
    let img: HTMLImageElement | null = null;
    let area = Number.POSITIVE_INFINITY;
    for (const el of Array.from(node.querySelectorAll("img"))) {
      if (el.closest(".sb-free")) continue;
      const r = el.getBoundingClientRect();
      if (x < r.left || x > r.right || y < r.top || y > r.bottom) continue;
      if (r.width * r.height > 0 && r.width * r.height < area) {
        img = el;
        area = r.width * r.height;
      }
    }
    if (img) add(img);
    for (
      let el: HTMLElement | null = hit;
      el && el !== node;
      el = el.parentElement
    ) {
      if (el.closest("[data-block-id]") !== node) break;
      const here: HTMLElement = el;
      if (here.matches("img,video,iframe") || isEmptyImage(here as Element))
        add(here);
      else {
        const media = here.querySelectorAll<HTMLElement>("img,video");
        if (media.length === 1 && media[0]) add(media[0]);
      }
      const field = el.getAttribute("data-sb-field");
      if (field) add(el, { field, value: "" });
    }
    for (const t of tries) {
      const target = mediaTarget({
        currentPost,
        defaults: def.defaults,
        fields: def.fields,
        hint: t.hint,
        props: block.props,
        site: siteRef.current,
      });
      if (target)
        return {
          blockId,
          el: t.el.matches("img,video,iframe")
            ? (t.el.parentElement ?? t.el)
            : t.el,
          frame: t.el,
          label: target.kind === "post" ? "capa do post" : target.field.label,
          target,
        };
    }
    return null;
  };

  /** Foto nova numa moldura entra inteira e centralizada: o corte e o zoom ajustados eram da foto de antes. */
  const freshPhoto = (
    next: Site,
    slot: NonNullable<ReturnType<typeof slotAt>>
  ): Site => {
    const inside = slot.frame.matches("[data-sb-frame]")
      ? (slot.frame.firstElementChild as HTMLElement | null)
      : null;
    const node = blockEl(slot.blockId);
    const path = inside && node ? pathWithin(inside, node) : "";
    return path ? withoutPhotoFrame(next, slot.blockId, path) : next;
  };

  /** Põe a mídia no lugar achado por `slotAt` (troca a foto, a capa do post, o fundo do destaque). */
  const fillSlot = (
    url: string,
    slot: NonNullable<ReturnType<typeof slotAt>>
  ) => {
    const block = findBlock(siteRef.current, slot.blockId);
    const def = block ? getBlockDefinition(block.type) : undefined;
    if (!(block && def)) return;
    edit(
      freshPhoto(
        applyMedia(siteRef.current, slot.blockId, slot.target, url, {
          defaults: def.defaults,
          props: block.props,
        }),
        slot
      ),
      { id: slot.blockId, label: `Mídia · ${labelOf(block.type)}` }
    );
    setSelectedId(slot.blockId);
    setElPath("");
    setMulti(null);
    flash(
      slot.target.kind === "post"
        ? "Imagem trocada. É a capa do post: muda em todo lugar onde ele aparece."
        : `Mídia colocada em: ${slot.label}.`
    );
  };

  /**
   * Encaixar como no Canva: a mídia arrastada precisa ficar parada meio segundo (`DWELL_MS`) sobre o lugar (moldura,
   * foto ou card). Aí aparece a prévia (a mídia dentro do lugar) e soltar encaixa. Continuar arrastando a tira de lá, e
   * parar de novo encaixa de novo; fora de um lugar, ela fica solta onde cair.
   */
  const dwellRef = useRef<
    | (Dwell & {
        slot: NonNullable<ReturnType<typeof slotAt>>;
        timer: ReturnType<typeof setTimeout>;
      })
    | null
  >(null);
  const slotPreviewRef = useRef<HTMLDivElement | null>(null);
  /** URL da mídia arrastada da aba Mídia (durante o arrasto o navegador não deixa ler o conteúdo). */
  const draggingUrl = useRef("");

  const slotKeyOf = (slot: NonNullable<ReturnType<typeof slotAt>>) =>
    `${slot.blockId}|${JSON.stringify(slot.target)}`;

  const showSlotPreview = (
    slot: NonNullable<ReturnType<typeof slotAt>>,
    url: string
  ) => {
    const box = slotPreviewRef.current;
    if (!box) return;
    const r = slot.frame.getBoundingClientRect();
    box.style.left = `${r.left}px`;
    box.style.top = `${r.top}px`;
    box.style.width = `${r.width}px`;
    box.style.height = `${r.height}px`;
    const cs = getComputedStyle(slot.frame);
    box.style.borderRadius = cs.borderRadius;
    // Moldura com forma (coração, letra): a prévia já aparece no recorte dela.
    const mask = cs.maskImage && cs.maskImage !== "none" ? cs.maskImage : "";
    box.style.maskImage = mask;
    box.style.maskSize = mask ? "100% 100%" : "";
    box.classList.toggle("masked", Boolean(mask));
    box.replaceChildren();
    if (url) {
      const media = isVideoFile(url)
        ? Object.assign(document.createElement("video"), {
            autoplay: true,
            loop: true,
            muted: true,
            playsInline: true,
            src: url,
          })
        : Object.assign(document.createElement("img"), { alt: "", src: url });
      box.appendChild(media);
    }
    box.classList.toggle("empty", !url);
    // Reinicia a animação de entrada (zoom para dentro).
    box.classList.remove("on");
    void box.offsetWidth;
    box.classList.add("on");
  };
  const hideSlotPreview = () => {
    const box = slotPreviewRef.current;
    if (!box) return;
    box.classList.remove("on");
    box.replaceChildren();
  };

  /** Acompanha o lugar sob o ponteiro; devolve se a prévia já está valendo. */
  const trackSlot = (
    slot: ReturnType<typeof slotAt>,
    url: string,
    at: { x: number; y: number },
    onReady?: () => void
  ): boolean => {
    const key = slot ? slotKeyOf(slot) : "";
    const cur = dwellRef.current;
    if (cur && staysPut(cur, key, at.x, at.y)) return cur.ready;
    if (cur) clearTimeout(cur.timer);
    hideSlotPreview();
    hoverBoxRef.current?.classList.remove("dwell", "ready");
    if (!slot) {
      dwellRef.current = null;
      return false;
    }
    hoverBoxRef.current?.classList.add("dwell");
    const entry = {
      key,
      ready: false,
      slot,
      timer: setTimeout(() => {
        if (dwellRef.current !== entry) return;
        entry.ready = true;
        hoverBoxRef.current?.classList.remove("dwell");
        hoverBoxRef.current?.classList.add("ready");
        showSlotPreview(slot, url);
        onReady?.();
      }, DWELL_MS),
      x: at.x,
      y: at.y,
    };
    dwellRef.current = entry;
    return false;
  };
  /** Fim do arrasto: o lugar encaixado (se a prévia estava valendo) e limpa tudo. */
  const endDwell = () => {
    const cur = dwellRef.current;
    if (cur) clearTimeout(cur.timer);
    dwellRef.current = null;
    hideSlotPreview();
    hoverBoxRef.current?.classList.remove("dwell", "ready");
    return cur?.ready ? cur.slot : null;
  };

  const isMediaDrag = (e: DragEvent<HTMLDivElement>) =>
    e.dataTransfer.types.includes(MEDIA_DRAG_TYPE) ||
    e.dataTransfer.types.includes("Files");
  /** Elemento arrastado do painel Elementos (bloco novo ou um dos Meus elementos). */
  const draggingElement = useRef<DraggedElement | null>(null);
  const dropLineRef = useRef<HTMLDivElement | null>(null);
  const isElementDrag = (e: DragEvent<HTMLDivElement>) =>
    e.dataTransfer.types.includes(ELEMENT_DRAG_TYPE);

  /** Linha onde o elemento arrastado vai entrar (em cima ou embaixo do bloco); `null` esconde. */
  const paintDropLine = (target: DropTarget | null) => {
    const line = dropLineRef.current;
    if (!line) return;
    let r: DOMRect | undefined;
    let place: DropPlace = "after";
    if (target && "id" in target) {
      r = blockEl(target.id)?.getBoundingClientRect();
      place = target.place;
    } else if (target) {
      const list = rootBlocks(site, mainRoot) ?? [];
      const last = list[list.length - 1];
      r = last ? blockEl(last.id)?.getBoundingClientRect() : undefined;
    }
    if (!r) {
      line.style.display = "none";
      return;
    }
    line.style.display = "block";
    line.style.left = `${r.left}px`;
    line.style.width = `${r.width}px`;
    line.style.top = `${place === "before" ? r.top : place === "inside" ? r.top + r.height / 2 : r.bottom}px`;
    const item = draggingElement.current;
    const name = item
      ? "type" in item
        ? labelOf(item.type)
        : item.saved.name
      : "";
    const label = line.firstElementChild;
    if (label)
      label.textContent = `${name ? `${name} · ` : ""}entra ${place === "inside" ? "aqui dentro" : place === "before" ? "acima daqui" : "abaixo daqui"}`;
  };

  const onCanvasDragOver = (e: DragEvent<HTMLDivElement>) => {
    const dragged = draggingElement.current;
    if (
      isElementDrag(e) &&
      dragged &&
      "saved" in dragged &&
      isLooseElement(dragged.saved)
    ) {
      // Elemento que entra solto (redes sociais): destaca o bloco que vai receber, como a mídia.
      e.preventDefault();
      e.dataTransfer.dropEffect = "copy";
      paintDropLine(null);
      const host = hostAt(e.clientX, e.clientY);
      if (hoverRef.current !== host) {
        hoverRef.current = host;
        paintHover();
      }
      const label = hoverBoxRef.current?.firstElementChild;
      if (label && host)
        label.textContent = `Soltar dentro de: ${labelOf(host.dataset.blockType ?? "")}`;
      return;
    }
    if (isElementDrag(e)) {
      e.preventDefault();
      e.dataTransfer.dropEffect = "copy";
      if (hoverRef.current) clearHover();
      paintDropLine(insertTargetAt(e.clientX, e.clientY, "drop"));
      return;
    }
    if (!isMediaDrag(e)) return;
    e.preventDefault();
    e.dataTransfer.dropEffect = "copy";
    // Parada meio segundo sobre uma moldura, foto ou card: a mídia encaixa nele (prévia). Antes disso, com Alt ou fora de um lugar:
    // entra solta no bloco, onde for solta.
    const slot = e.altKey ? null : slotAt(e.clientX, e.clientY);
    const ready = trackSlot(slot, draggingUrl.current, {
      x: e.clientX,
      y: e.clientY,
    });
    const host = hostAt(e.clientX, e.clientY);
    const target = slot?.el ?? host;
    if (hoverRef.current !== target) {
      hoverRef.current = target;
      paintHover();
    }
    const label = hoverBoxRef.current?.firstElementChild;
    if (!label) return;
    if (slot)
      label.textContent = ready
        ? `Solte para encaixar em: ${slot.label}`
        : `Pare aqui para encaixar em: ${slot.label}`;
    else if (host)
      label.textContent = `Soltar dentro de: ${labelOf(host.dataset.blockType ?? "")}`;
  };
  const onCanvasDrop = (e: DragEvent<HTMLDivElement>) => {
    if (isElementDrag(e)) {
      e.preventDefault();
      const item = draggingElement.current;
      draggingElement.current = null;
      paintDropLine(null);
      if (!item) return;
      if ("saved" in item && isLooseElement(item.saved)) {
        clearHover();
        placeLoose(item.saved, { x: e.clientX, y: e.clientY });
        return;
      }
      const target = insertTargetAt(e.clientX, e.clientY, "drop");
      if ("type" in item) addBlock(item.type, target);
      else insertSaved(item.saved, target);
      return;
    }
    if (!isMediaDrag(e)) return;
    e.preventDefault();
    // Só encaixa se a prévia estava valendo (parou sobre o lugar); senão fica solta onde caiu.
    const encaixado = endDwell();
    const slot = e.altKey ? null : encaixado;
    draggingUrl.current = "";
    const host = hostAt(e.clientX, e.clientY);
    clearHover();
    const hostId = host?.dataset.blockId;
    if (!(hostId || slot)) {
      flash("Solte sobre um bloco do site.");
      return;
    }
    const point = { x: e.clientX, y: e.clientY };
    const raw = e.dataTransfer.getData(MEDIA_DRAG_TYPE);
    if (raw) {
      try {
        const { copy, name, url } = JSON.parse(raw) as {
          copy?: unknown;
          name?: unknown;
          url?: unknown;
        };
        const put = (src: string) => {
          if (slot) fillSlot(src, slot);
          else if (hostId) placeMedia(src, hostId, point);
        };
        if (typeof url === "string" && url) {
          if (copy === true)
            void keepPhoto({ name: String(name ?? ""), url }).then(put);
          else put(url);
        }
      } catch {
        // Arrasto de outra origem com o mesmo tipo: ignora.
      }
      return;
    }
    const files = Array.from(e.dataTransfer.files);
    if (!library) {
      flash("O envio de arquivos não está disponível aqui.");
      return;
    }
    void (async () => {
      for (const [i, file] of files.entries()) {
        const problem = fileProblem(file);
        if (problem) {
          flash(problem);
          continue;
        }
        flash(`Enviando ${file.name}…`);
        try {
          const item = await library.upload(file);
          setMediaVersion(v => v + 1);
          // O primeiro arquivo preenche o lugar sob o ponteiro (se houver); os outros entram soltos no bloco.
          if (slot && i === 0) fillSlot(item.url, slot);
          else if (hostId)
            placeMedia(item.url, hostId, {
              x: point.x + i * 24,
              y: point.y + i * 24,
            });
        } catch (err) {
          flash(
            err instanceof Error
              ? err.message
              : `Não foi possível enviar ${file.name}.`
          );
        }
      }
    })();
  };

  /** Arrastar um item solto: muda a posição dele no bloco (em %), com encaixe nas bordas e no centro do bloco. */
  const startPlaceMove = (
    e: PointerEvent<HTMLDivElement>,
    wrap: HTMLElement
  ) => {
    const node = wrap.querySelector<HTMLElement>(":scope > [data-block-id]");
    const id = node?.dataset.blockId;
    const place = id ? findBlock(siteRef.current, id)?.place : undefined;
    const host = wrap.parentElement;
    if (!(id && place && host)) return;
    // Anúncio no meio do texto: vai para depois do parágrafo mais perto de onde for solto.
    const inText = isTextAdSpace(findBlock(siteRef.current, id));
    const src = String(findBlock(siteRef.current, id)?.props.src ?? "");
    const startX = e.clientX;
    const startY = e.clientY;
    const frame = host.closest<HTMLElement>(".sbe-frame");
    let started = false;
    let rect: DOMRect | null = null;
    let lines: SnapLines | null = null;
    let next: Place = place;
    let scroll: EdgeScroll | null = null;
    let lastEv: globalThis.PointerEvent | null = null;
    const apply = (ev: globalThis.PointerEvent) => {
      let dx = ev.clientX - startX;
      let dy = ev.clientY - startY;
      if (!started) {
        if (Math.hypot(dx, dy) < 4) return;
        started = true;
        scroll = edgeScroll(canvasRef.current, () => {
          if (lastEv) apply(lastEv);
        });
        rect = wrap.getBoundingClientRect();
        lines = frame ? snapLinesFor(frame, host, wrap) : { xs: [], ys: [] };
        // As bordas e o centro do próprio bloco também valem (para centralizar nele).
        const hr = host.getBoundingClientRect();
        lines.xs.push(hr.left, hr.left + hr.width / 2, hr.right);
        lines.ys.push(hr.top, hr.top + hr.height / 2, hr.bottom);
        document.body.style.cursor = "grabbing";
        document.body.style.userSelect = "none";
        // O item não pode tampar o que está embaixo: é por baixo dele que se acha o card para encaixar.
        wrap.style.pointerEvents = "none";
        setSelectedId(id);
        setElPath("");
        setMulti(null);
      }
      // Parado meio segundo sobre uma moldura, foto ou card: a mídia encaixa nele ao soltar (prévia no lugar).
      const at = { x: ev.clientX, y: ev.clientY };
      const over = ev.altKey || !src ? null : slotAt(at.x, at.y);
      const ready = trackSlot(over, src, at, () =>
        wrap.classList.add("sbe-ghost")
      );
      if (!ready) wrap.classList.remove("sbe-ghost");
      scroll?.at(ev.clientX, ev.clientY);
      const sc = scroll?.scrolled() ?? { x: 0, y: 0 };
      dx += sc.x;
      dy += sc.y;
      if (ev.shiftKey) {
        if (Math.abs(dx) > Math.abs(dy)) dy = 0;
        else dx = 0;
      }
      let gx: number | undefined;
      let gy: number | undefined;
      if (lines && rect && !ev.altKey) {
        const sn = snap(rect, dx, dy, lines);
        dx = sn.dx;
        dy = sn.dy;
        gx = sn.gx;
        gy = sn.gy;
      }
      if (inText) {
        wrap.style.transform = `translate(${dx / zoom}px,${dy / zoom}px)`;
        paintSelection();
        return;
      }
      next = movePlace(place, dx, dy, host.getBoundingClientRect());
      wrap.style.setProperty("--sb-fx", `${next.x}%`);
      wrap.style.setProperty("--sb-fy", `${next.y}%`);
      showGuides(...scrolledGuides(gx, gy, sc));
      paintSelection();
    };
    const move = (ev: globalThis.PointerEvent) => {
      lastEv = ev;
      apply(ev);
    };
    const up = () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
      window.removeEventListener("pointercancel", up);
      scroll?.stop();
      if (!started) return;
      document.body.style.cursor = "";
      document.body.style.userSelect = "";
      wrap.style.pointerEvents = "";
      wrap.classList.remove("sbe-ghost");
      showGuides();
      showBounds(null);
      const encaixado = endDwell();
      if (inText) {
        const box = wrap.getBoundingClientRect();
        wrap.style.transform = "";
        justDragged.current = true;
        setTimeout(() => {
          justDragged.current = false;
        }, 0);
        const path = textAnchor(host, {
          x: box.left + box.width / 2,
          y: box.top,
        });
        if (path)
          edit(updateBlockProps(siteRef.current, id, { at: path }), {
            id,
            label: "Moveu · Anúncio no meio do texto",
          });
        paintSelection();
        return;
      }
      if (encaixado && src) {
        // Encaixou num card: a mídia sai de onde estava solta e passa a ser a foto daquele lugar.
        justDragged.current = true;
        setTimeout(() => {
          justDragged.current = false;
        }, 0);
        const slotBlock = findBlock(siteRef.current, encaixado.blockId);
        const def = slotBlock ? getBlockDefinition(slotBlock.type) : undefined;
        if (slotBlock && def) {
          edit(
            freshPhoto(
              applyMedia(
                removeBlock(siteRef.current, id),
                encaixado.blockId,
                encaixado.target,
                src,
                { defaults: def.defaults, props: slotBlock.props }
              ),
              encaixado
            ),
            {
              id: encaixado.blockId,
              label: `Mídia · ${labelOf(slotBlock.type)}`,
            }
          );
          setSelectedId(encaixado.blockId);
          flash(`Mídia encaixada em: ${encaixado.label}.`);
          return;
        }
      }
      // O React escreve essas mesmas variáveis no `style`: deixar o valor final (apagar faria sumir a que não mudou,
      // porque o React não reescreve um valor igual).
      wrap.style.setProperty("--sb-fx", `${next.x}%`);
      wrap.style.setProperty("--sb-fy", `${next.y}%`);
      justDragged.current = true;
      setTimeout(() => {
        justDragged.current = false;
      }, 0);
      // Cópia recém-duplicada que saiu do lugar: o espaço aberto embaixo do original fecha.
      const hostEl = wrap.parentElement;
      edit(
        releaseReserve(
          setBlockPlace(siteRef.current, id, next),
          id,
          hostEl ? hostEl.getBoundingClientRect().height / zoom : 0
        ),
        {
          id,
          key: `place:${id}`,
          label: "Moveu · Mídia solta",
        }
      );
      suggestSeats(id);
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
    window.addEventListener("pointercancel", up);
  };

  /** Alças do item solto: mudam a largura (em % do bloco); as do lado esquerdo seguram a borda direita. */
  const startPlaceResize = (id: string, corner: string, x0: number) => {
    const node = blockEl(id);
    const wrap = freeWrapOf(node);
    const host = wrap?.parentElement;
    const place = findBlock(siteRef.current, id)?.place;
    if (!(wrap && host && place)) return;
    const west = corner.includes("w");
    let next: Place = place;
    const r0 = wrap.getBoundingClientRect();
    // Caixa de texto pela quina: a letra cresce junto com a caixa (os lados só quebram o texto), como no Canva.
    const block0 = findBlock(siteRef.current, id);
    const letter0 =
      block0?.type === TEXT_BOX && corner.length === 2 && node
        ? Number.parseFloat(getComputedStyle(node).fontSize) || 0
        : 0;
    let letter = letter0;
    const lines = resizeLines(host, wrap);
    const hr0 = host.getBoundingClientRect();
    // Largura em % do bloco: cada 1% anda hr0.width/100 px na tela.
    const edges: MovingEdge[] = west
      ? [{ base: r0.right, slope: -hr0.width / 100 }]
      : [{ base: r0.left, slope: hr0.width / 100 }];
    const move = (ev: globalThis.PointerEvent) => {
      const hr = host.getBoundingClientRect();
      const d = hr.width > 0 ? ((ev.clientX - x0) / hr.width) * 100 : 0;
      let w = Math.min(100, Math.max(3, west ? place.w - d : place.w + d));
      let gx: number | undefined;
      if (!ev.altKey) {
        const sn = snapSize(w, edges, lines.xs);
        w = Math.min(100, Math.max(3, sn.size));
        gx = sn.guide;
      }
      showGuides(gx);
      next = {
        ...place,
        w: Math.round(w * 10) / 10,
        x: west ? Math.round((place.x + place.w - w) * 10) / 10 : place.x,
      };
      wrap.style.setProperty("--sb-fw", `${next.w}%`);
      wrap.style.setProperty("--sb-fx", `${next.x}%`);
      if (letter0 && node) {
        letter = Math.round(((letter0 * next.w) / place.w) * 10) / 10;
        node.style.fontSize = `${letter}px`;
        // Puxando por cima, é a base que fica parada.
        if (corner.includes("n") && hr.height > 0) {
          const grew = wrap.getBoundingClientRect().height - r0.height;
          next.y = Math.round((place.y - (grew / hr.height) * 100) * 10) / 10;
          wrap.style.setProperty("--sb-fy", `${next.y}%`);
        }
      }
      paintMedia();
      paintSelectionBox();
    };
    const up = () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
      window.removeEventListener("pointercancel", up);
      showGuides();
      showBounds(null);
      // Fica o valor final (é o mesmo que o React vai escrever; apagar faria sumir o que não mudou).
      wrap.style.setProperty("--sb-fw", `${next.w}%`);
      wrap.style.setProperty("--sb-fx", `${next.x}%`);
      if (next === place) return;
      justDragged.current = true;
      setTimeout(() => {
        justDragged.current = false;
      }, 0);
      const sized = letter0
        ? updateBlockStyle(siteRef.current, id, { fontSize: letter })
        : siteRef.current;
      edit(setBlockPlace(sized, id, next), {
        id,
        key: `place-size:${id}`,
        label:
          block0?.type === TEXT_BOX
            ? "Redimensionou · Caixa de texto"
            : "Redimensionou · Mídia solta",
      });
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
    window.addEventListener("pointercancel", up);
  };

  /**
   * Desloca vários itens do bloco pelo mesmo tanto (px do site), numa alteração só. Texto em linha passa a
   * `inline-block`, senão o deslocamento não vale nele.
   */
  const shiftMembers = (
    node: HTMLElement,
    paths: string[],
    dx: number,
    dy: number,
    key: string
  ) => {
    const id = node.dataset.blockId;
    const block = id ? findBlock(siteRef.current, id) : undefined;
    if (!(id && block)) return;
    const inline = new Set(
      paths.filter(p => {
        const el = elementAt(node, p);
        return el ? getComputedStyle(el).display === "inline" : false;
      })
    );
    // O que está dentro deles e não é do grupo fica no lugar.
    const els = memberEls(node, paths);
    const kids = stayingKids(node, els, els);
    aimKids(kids, dx * zoom, dy * zoom);
    // Cada item com a conta dele (o texto ampliado tem escala própria): todos andam o mesmo tanto na tela.
    const own = new Map<string, ToTranslate>();
    for (const p of paths) {
      const el = elementAt(node, p);
      if (!el) continue;
      const display = el.style.getPropertyValue("display");
      const priority = el.style.getPropertyPriority("display");
      const jump = inline.has(p) ? toInlineBlock(el) : { x: 0, y: 0 };
      const to = measureSiteShift(
        el,
        parseTranslate(savedTranslate(block, p)),
        zoom
      );
      if (inline.has(p)) el.style.setProperty("display", display, priority);
      own.set(p, (x, y) => to(x + jump.x / zoom, y + jump.y / zoom));
    }
    const next = shiftElements(siteRef.current, id, paths, dx, dy, inline, own);
    edit(keepKids(next, kids), {
      id,
      key,
      label: `${paths.length > 1 ? `Moveu ${paths.length} itens` : "Moveu"} · ${labelOf(block.type)}`,
    });
  };

  /** Ctrl+G: os itens selecionados viram um grupo (passam a ser pegos e movidos juntos). */
  const groupSelection = () => {
    if (!(selected && multiPaths)) {
      flash(
        "Para agrupar, segure Shift e clique em dois ou mais itens do mesmo bloco (ou marque uma área arrastando a partir de um espaço vazio)."
      );
      return;
    }
    const groups = makeGroup(selected.groups, multiPaths);
    edit(setBlockGroups(site, selected.id, groups), {
      id: selected.id,
      kind: "Editado",
      label: `Agrupou ${multiPaths.length} itens · ${labelOf(selected.type)}`,
    });
    flash(
      "Agrupado. Um clique pega o grupo todo; clique de novo para editar só um item."
    );
  };

  /** Ctrl+Shift+G: desfaz o grupo do item selecionado (os itens ficam onde estão). */
  const ungroupSelection = () => {
    const group =
      selected && elPath ? groupOfMember(selected.groups, elPath) : undefined;
    if (!(selected && group)) {
      flash("Este item não está em um grupo.");
      return;
    }
    edit(
      setBlockGroups(
        site,
        selected.id,
        (selected.groups ?? []).filter(g => g !== group)
      ),
      {
        id: selected.id,
        kind: "Editado",
        label: `Desagrupou · ${labelOf(selected.type)}`,
      }
    );
    flash("Desagrupado: agora cada item se move sozinho.");
  };

  /** Leva o item (ou todos os selecionados juntos) para um lado ou para o centro da seção. */
  const alignSelection = (to: AlignTo, scope: AlignScope) => {
    // Item solto: alinha dentro do bloco dele, mudando a posição em %.
    const freeHost = selected ? freeWrapOf(blockEl(selected.id)) : null;
    // Só no computador: no tablet/celular o item solto fica no fluxo do bloco e a posição em % não vale ali.
    if (
      device === "desktop" &&
      selected?.place &&
      !elPath &&
      freeHost?.parentElement
    ) {
      const hr = freeHost.parentElement.getBoundingClientRect();
      const d = alignDelta(
        freeHost.getBoundingClientRect(),
        { bottom: hr.bottom, left: hr.left, right: hr.right, top: hr.top },
        to
      );
      edit(
        setBlockPlace(
          site,
          selected.id,
          movePlace(selected.place, d.dx, d.dy, hr)
        ),
        {
          id: selected.id,
          key: `align:${selected.id}`,
          label: "Alinhou · Mídia solta",
        }
      );
      return;
    }
    if (!(selected && elPath)) return;
    const node = blockEl(selected.id);
    if (!node) return;
    const paths = multiPaths ?? [elPath];
    const els = memberEls(node, paths);
    const box = unionBox(els.map(el => el.getBoundingClientRect()));
    if (!box) return;
    const horizontal = to === "left" || to === "center" || to === "right";
    const area = alignArea(node, els, scope, horizontal);
    const d = alignDelta(box, area, to);
    if (Math.abs(d.dx) < 0.5 && Math.abs(d.dy) < 0.5) {
      flash("Já está alinhado aí.");
      return;
    }
    shiftMembers(node, paths, d.dx / zoom, d.dy / zoom, `align:${selected.id}`);
  };

  /** Área (px de tela, sem o recuo interno) do elemento. */
  const contentBox = (el: HTMLElement) => {
    const r = el.getBoundingClientRect();
    const cs = getComputedStyle(el);
    const pad = (v: string) => (Number.parseFloat(v) || 0) * zoom;
    return {
      bottom: r.bottom - pad(cs.paddingBottom),
      left: r.left + pad(cs.paddingLeft),
      right: r.right - pad(cs.paddingRight),
      top: r.top + pad(cs.paddingTop),
    };
  };

  /**
   * A seção inteira para alinhar: o bloco sem o recuo e, na horizontal, dentro da largura de conteúdo do site (a
   * coluna centralizada do template), para o item não grudar na beirada da tela larga.
   */
  const sectionArea = (
    node: HTMLElement,
    el: HTMLElement | undefined,
    horizontal: boolean
  ) => {
    const c = contentBox(node);
    const frame = node.closest<HTMLElement>(".sbe-frame");
    const site = horizontal && el && frame ? contentBounds(el, frame) : null;
    if (!site) return c;
    const left = Math.max(c.left, site.left);
    const right = Math.min(c.right, site.right);
    return right - left > 40 ? { ...c, left, right } : c;
  };

  /**
   * Onde alinhar. "Seção": o bloco inteiro. "Espaço do item": o primeiro contêiner em volta dos itens que tem folga
   * na direção do alinhamento (a coluna, o cartão), sem passar do bloco. "auto" (o painel): a caixa que se vê em volta
   * dos itens (cartão com fundo, borda ou sombra, ou que corta o que sai dele); sem nenhuma, a seção — a "área"
   * invisível que junta título, texto e botão não prende o botão numa coluna pequena.
   */
  const alignArea = (
    node: HTMLElement,
    els: HTMLElement[],
    scope: AlignScope,
    horizontal: boolean
  ) => {
    if (scope === "section" || !els[0])
      return sectionArea(node, els[0], horizontal);
    if (scope === "auto") {
      for (let p = layoutParent(els[0]); p && p !== node; p = layoutParent(p)) {
        if (!els.every(el => p?.contains(el))) continue;
        const cs = getComputedStyle(p);
        if (
          showsOwnBox(cs) ||
          cs.overflowX !== "visible" ||
          cs.overflowY !== "visible"
        )
          return contentBox(p);
      }
      return sectionArea(node, els[0], horizontal);
    }
    const own = unionBox(
      els.map(el => {
        const r = el.getBoundingClientRect();
        return { bottom: r.bottom, left: r.left, right: r.right, top: r.top };
      })
    );
    let p = layoutParent(els[0]);
    while (p && p !== node && !els.every(el => p?.contains(el)))
      p = layoutParent(p);
    while (p && p !== node && own) {
      const c = contentBox(p);
      const room = horizontal
        ? c.right - c.left - (own.right - own.left)
        : c.bottom - c.top - (own.bottom - own.top);
      if (room > 2) return c;
      p = layoutParent(p);
    }
    return contentBox(node);
  };

  /**
   * "Salvar em Meus elementos": o bloco selecionado inteiro ou, com itens selecionados, um recorte dele (o bloco com
   * tudo o que foi customizado e só aqueles itens à mostra).
   */
  const openSaveElement = () => {
    if (!elementLibrary) {
      flash("Salvar elementos não está disponível aqui.");
      return;
    }
    const cut = selectionBlock();
    if (!cut) return;
    setSaving({
      block: cut.block,
      fromCategory: Boolean(
        selectedId && rootOf(site, selectedId) === "categoryLayout"
      ),
      name: cut.name,
      partial: cut.count > 0,
    });
  };

  /**
   * O que está selecionado como um bloco: o bloco inteiro ou, com itens selecionados (um ou vários), um recorte dele
   * — o bloco com tudo o que foi customizado e só aqueles itens à mostra. Usado por "Salvar em Meus elementos" e
   * pelo Ctrl+C.
   */
  const selectionBlock = (): {
    block: Block;
    count: number;
    name: string;
  } | null => {
    if (!selected) return null;
    const node = blockEl(selected.id);
    const keep = multiPaths ?? (elPath ? [elPath] : []);
    let block: Block;
    if (keep.length && node) {
      const all: string[] = [];
      for (const el of Array.from(node.querySelectorAll<HTMLElement>("*"))) {
        if (["STYLE", "SCRIPT", "LINK"].includes(el.tagName)) continue;
        const p = pathWithin(el, node);
        if (p) all.push(p);
      }
      block = cropBlock(selected, cropPaths(all, keep));
    } else block = { ...structuredClone(selected), anchor: undefined };
    // O template de onde veio: em outro template o elemento leva este visual (sem mudar o resto da página).
    if (site.theme.variant) block.origin = block.origin ?? site.theme.variant;
    return {
      block,
      count: keep.length,
      name: suggestName(labelOf(selected.type), keep.length),
    };
  };

  /** Ctrl+C (ou o botão Copiar): guarda a seleção para colar em qualquer página com Ctrl+V. */
  const copySelection = () => {
    const cut = selectionBlock();
    if (!cut) return;
    if (!writeClip(browserStore(), cut)) {
      flash("Não deu para copiar: o navegador não deixou guardar a cópia.");
      return;
    }
    flash(
      `Copiado: ${cut.name}. Abra qualquer página e use Ctrl+V para colar.`
    );
  };

  /** Ctrl+V: cola o que foi copiado abaixo do bloco selecionado (ou do ponto clicado; sem nenhum, no fim da página). */
  const pasteClip = () => {
    const clip = readClip(browserStore());
    if (!clip) {
      flash("Nada copiado ainda. Selecione um bloco ou item e use Ctrl+C.");
      return;
    }
    if (!getBlockDefinition(clip.block.type)) {
      flash("O que foi copiado não existe neste editor.");
      return;
    }
    // Texto solto cola solto, no meio da tela, como no Canva.
    if (clip.block.type === TEXT_BOX) {
      placeText({
        at: "",
        block: clip.block,
        key: "",
        name: clip.name,
      });
      return;
    }
    if (addCopy(clip.block, `Colou · ${clip.name}`))
      flash(`Colado: ${clip.name}.`);
  };

  /**
   * Copiar estilo (Ctrl+Alt+C): o visual do item selecionado — o que a tela mostra, com o gravado por cima — fica
   * guardado para colar em outro item. Ver `style-clip.ts`.
   */
  const copyStyle = () => {
    if (!selected) return;
    const node = blockEl(selected.id);
    const el = node ? (elPath ? elementAt(node, elPath) : node) : null;
    if (!el) return;
    // Link com cara de botão (classe btn/button/pill) aparece como "botão" no "Colar estilo".
    const from = !elPath
      ? labelOf(selected.type)
      : el.tagName === "A" &&
          /btn|button|pill/i.test(el.getAttribute("class") ?? "")
        ? "botão"
        : itemName(el);
    const clip = buildStyleClip(
      from,
      elPath ? itemStyle(selected, elPath) : selected.style,
      readLiveLook(getComputedStyle(el)),
      selected.fx?.[elPath]
    );
    try {
      browserStore().setItem(STYLE_CLIP_KEY, JSON.stringify(clip));
    } catch {
      // Sem espaço no navegador: o estilo vale só nesta aba.
    }
    setStyleClip(clip);
    flash(`Estilo copiado: ${from}. Selecione outro item e use Colar estilo.`);
  };

  /** Colar estilo (Ctrl+Alt+V): aplica o estilo copiado no que está selecionado (um item, vários ou o bloco). */
  const pasteStyle = () => {
    const clip =
      styleClip ?? readStyleClip(browserStore().getItem(STYLE_CLIP_KEY));
    if (!clip) {
      flash("Nenhum estilo copiado. Selecione um item e use Copiar estilo.");
      return;
    }
    if (!selected) return;
    const patch = pasteStylePatch(clip);
    let next = siteRef.current;
    for (const path of multiPaths ?? [elPath]) {
      next = path
        ? updateElementStyle(next, selected.id, path, patch.style)
        : updateBlockStyle(next, selected.id, patch.style);
      next = updateBlockFx(next, selected.id, path, patch.fx);
    }
    edit(next, {
      id: selected.id,
      key: `paste-style:${selected.id}:${Date.now()}`,
      label: `Colar estilo · ${labelOf(selected.type)}`,
    });
    flash(`Estilo de ${clip.from} aplicado. Ctrl+Z desfaz.`);
  };

  /** Insere uma cópia de um elemento salvo (por clique: `insertTarget`; arrastando: o ponto onde soltou). */
  const insertSaved = (el: SavedElement, target?: DropTarget) => {
    if (isLooseElement(el)) {
      placeLoose(el);
      return;
    }
    if (el.block.type === AD_SPACE) {
      placeAd(el, undefined, target);
      return;
    }
    if (addAsPage(el.block, el.name)) return;
    addCopy(el.block, `Adicionou · ${el.name}`, target);
  };

  const blockAction = (
    action: "copy" | "delete" | "down" | "duplicate" | "hide" | "save" | "up"
  ) => {
    if (action === "save") {
      openSaveElement();
      return;
    }
    if (action === "copy") {
      copySelection();
      return;
    }
    if (!selected) return;
    const name = labelOf(selected.type);
    // Com um item de dentro do bloco selecionado, o Delete apaga só ele (nunca o bloco inteiro).
    if (action === "delete" && elPath) {
      deleteElement();
      return;
    }
    if (action === "delete" && deviceOnly) {
      // Só neste aparelho: excluir tira o bloco só desta tela (nas outras ele continua).
      if (scopedStyle(selected).display !== "none") toggleHidden(selected.id);
      setSelectedId(null);
      flash(
        `Oculto só no ${DEVICE_NAMES[device]}: ${name}. Ctrl+Z desfaz; nas camadas, o olho mostra de novo.`
      );
    } else if (action === "delete") {
      edit(removeBlock(site, selected.id), {
        kind: "Removido",
        label: `Excluiu · ${name}`,
      });
      setSelectedId(null);
    } else if (action === "duplicate") {
      duplicateSelection();
    } else if (action === "hide") {
      toggleHidden(selected.id);
    } else {
      // Subir/descer do painel: como as setinhas, pula os blocos que não aparecem e sai do contêiner na ponta.
      stepSelectedBlock(action === "up" ? -1 : 1, false);
    }
  };

  /**
   * Exclui só o item selecionado dentro do bloco: um item de lista sai da lista; qualquer outro elemento fica oculto
   * (só ele). Depois limpa a seleção, para um segundo Delete não apagar o bloco inteiro sem querer.
   */
  const deleteElement = () => {
    if (!(selected && elPath)) return;
    // Vários itens: todos ficam ocultos de uma vez (o olho das camadas mostra cada um de novo).
    if (multiPaths) {
      let next = site;
      for (const p of multiPaths)
        next = updateElementStyle(next, selected.id, p, { display: "none" });
      edit(next, {
        id: selected.id,
        kind: "Oculto",
        label: `Excluiu ${multiPaths.length} itens · ${labelOf(selected.type)}`,
      });
      setMulti(null);
      setElPath("");
      setElName("");
      setSelectedId(null);
      flash(
        `Excluídos ${multiPaths.length} itens. Ctrl+Z desfaz; nas camadas, o olho mostra de novo.`
      );
      return;
    }
    const node = blockEl(selected.id);
    const el = node ? elementAt(node, elPath) : null;
    const def = getBlockDefinition(selected.type);
    const stored = (key: string) => selected.props[key] ?? def?.defaults[key];
    const siblings = el?.parentElement
      ? Array.from(el.parentElement.children).filter(
          c => !["LINK", "SCRIPT", "STYLE"].includes(c.tagName)
        )
      : [];
    const target = deleteTargetFor({
      elPath,
      listLength: key => {
        const v = stored(key);
        return Array.isArray(v) ? v.length : -1;
      },
      matches: def
        ? matchItem(def.fields, selected.props, def.defaults, focusHint)
        : [],
      position: el ? siblings.indexOf(el) : -1,
      siblings: siblings.length,
    });
    const what = elName || "item";
    if (target.kind === "listItem") {
      const list = stored(target.key);
      if (!Array.isArray(list)) return;
      edit(
        updateBlockProps(site, selected.id, {
          [target.key]: list.filter((_, i) => i !== target.index),
        }),
        { id: selected.id, kind: "Removido", label: `Excluiu · ${what}` }
      );
    } else if (target.kind === "hide") {
      edit(
        updateElementStyle(site, selected.id, target.path, { display: "none" }),
        { id: selected.id, kind: "Oculto", label: `Excluiu · ${what}` }
      );
    }
    setElPath("");
    setElName("");
    setSelectedId(null);
    flash(
      deviceOnly && target.kind === "hide"
        ? `Oculto só no ${DEVICE_NAMES[device]}: ${what}. Ctrl+Z desfaz; nas camadas, o olho mostra de novo.`
        : `Excluído: ${what}. Ctrl+Z desfaz; nas camadas, o olho mostra de novo.`
    );
  };

  /** Item que o Delete ocultou: aparece apagado nas camadas, e o olho mostra de novo. */
  const elementHidden = (blockId: string, path: string) =>
    scopedStyle(findBlock(site, blockId), path).display === "none";
  /** Sem área nenhuma na tela aberta: escondido pelo próprio modelo neste aparelho, ou dentro de um menu fechado. */
  const elementGone = (blockId: string, path: string) => {
    const block = blockEl(blockId);
    const el = block && elementAt(block, path);
    if (!el) return false;
    if (!hasArea(el)) return true;
    // Gaveta do celular guardada ao lado da página, cópia do letreiro: tem tamanho, mas fora da página.
    const page = el.closest(".sbe-frame")?.getBoundingClientRect();
    const r = el.getBoundingClientRect();
    if (!page || (r.left < page.right && r.right > page.left)) return false;
    for (let a = el.parentElement; a && a !== block; a = a.parentElement) {
      const moves =
        a.hasAttribute("data-sb-nav") ||
        /^(auto|scroll)$/.test(getComputedStyle(a).overflowX);
      const v = a.getBoundingClientRect();
      if (moves && v.left < page.right && v.right > page.left) return false;
    }
    return true;
  };
  const showElement = (blockId: string, path: string) => {
    const block = findBlock(site, blockId);
    if (!block) return;
    edit(updateElementStyle(site, blockId, path, { display: undefined }), {
      id: blockId,
      kind: "Editado",
      label: `Mostrou · item de ${labelOf(block.type)}`,
    });
  };

  /** Abre o modal no anúncio clicado no canvas: o espaço dele (cada espaço de cada página tem a sua mídia). */
  const openAd = (adEl: HTMLElement) => {
    const raw = adEl.getAttribute("data-ad-key") ?? "";
    // Anúncio de dentro do post: mídias próprias, editadas na aba "Dentro dos posts".
    if (isPostAdKey(raw)) {
      setAdModal({ kind: "banner", pick: true, tab: "posts" });
      return;
    }
    const kind =
      (raw as AdKey | "") ||
      (adEl.classList.contains("sb-ad-banner") ? "banner" : "side");
    const host = adEl.closest<HTMLElement>("[data-block-id]");
    const block = host?.dataset.blockId
      ? findBlock(siteRef.current, host.dataset.blockId)
      : undefined;
    const spot = adEl.getAttribute("data-ad-spot") ?? undefined;
    const own =
      block?.type === "adSlot" &&
      Array.isArray(block.props.items) &&
      block.props.items.length > 0;
    setAdModal({
      blockId: own ? block.id : undefined,
      kind,
      managerSlot: adEl.getAttribute("data-ad-slot") ?? undefined,
      slotId: block?.type === "adSlot" ? block.id : undefined,
      // Clique num espaço da página: abre "Cada espaço" já nele.
      ...(spot ? { spot, tab: "spot" as const } : {}),
    });
  };

  /** Grava a forma (quadrado ou retângulo grande) de um espaço da coluna da direita. */
  const setSpotShape = (slotId: string, shape: SpotShape, snug?: boolean) =>
    edit(
      setTheme(siteRef.current, {
        adsShapes: withAdShape(siteRef.current.theme, slotId, shape, snug),
      }),
      {
        key: `ad-shape:${slotId}`,
        kind: "Tema",
        label: `Anúncios · ${shape === "retangulo" ? "retângulo grande" : "quadrado"}`,
      }
    );

  /**
   * Clique num anúncio do canvas. Espaço da coluna da direita que troca de forma (`data-ad-shape`): primeiro o aviso
   * (trocar entre quadrado e retângulo grande, ou continuar e mudar a publicidade); os outros abrem o modal direto.
   */
  const clickAd = (clicked: HTMLElement) => {
    // O 2º de dois quadrados juntos: a troca é a do par (vira um retângulo só).
    const lead = clicked.closest<HTMLElement>("[data-ad-lead]")?.dataset.adLead;
    const adEl =
      (lead &&
        centerRef.current?.querySelector<HTMLElement>(
          `[data-ad-slot="${CSS.escape(lead)}"]`
        )) ||
      clicked;
    const shape = adEl.dataset.adShape;
    const slotId = adEl.dataset.adSlot;
    // Sem lugar para o retângulo: direto para a publicidade.
    const room = shape !== "quadrado" || tallRoom(adEl);
    if (!(room || leadsPair(adEl))) {
      openAd(clicked);
      return;
    }
    if ((shape === "quadrado" || shape === "retangulo") && slotId) {
      setShapeAsk({
        adEl,
        hasAd: Boolean(adEl.querySelector(".sb-ad-item")),
        keep: clicked.dataset.adSlot,
        shape,
        slotId,
        snug: !room,
        space: Boolean(adEl.closest(".sb-adspace")),
      });
      return;
    }
    openAd(adEl);
  };

  /** Abre o modal num anúncio de um bloco (botão "Editar" do painel): o espaço daquela posição no canvas. */
  const openBlockAd = (kind: AdKey, blockId?: string) => {
    const el = blockId
      ? centerRef.current?.querySelector<HTMLElement>(
          `[data-block-id="${CSS.escape(blockId)}"] [data-ad-key="${kind}"][data-ad-spot]`
        )
      : null;
    if (el) {
      openAd(el);
      return;
    }
    setAdModal({ kind, pick: true });
  };

  const toggleHidden = (id: string) => {
    const block = findBlock(site, id);
    if (!block) return;
    // Só neste aparelho: o bloco some (ou volta) só nele; o oculto de todas as telas continua pelo `hidden`.
    if (deviceOnly && !block.hidden) {
      const off = scopedStyle(block).display === "none";
      edit(updateBlockStyle(site, id, { display: off ? undefined : "none" }), {
        id,
        kind: off ? "Editado" : "Oculto",
        label: `${off ? "Mostrou" : "Ocultou"} só no ${DEVICE_NAMES[device]} · ${labelOf(block.type)}`,
      });
      return;
    }
    edit(setBlockHidden(site, id, !block.hidden), {
      id,
      kind: block.hidden ? "Editado" : "Oculto",
      label: `${block.hidden ? "Mostrou" : "Ocultou"} · ${labelOf(block.type)}`,
    });
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const mod = e.ctrlKey || e.metaKey;
      const k = e.key.toLowerCase();
      if (aiBusy) return;
      if (mod && k === "s") {
        e.preventDefault();
        void save();
        return;
      }
      // Escrevendo num texto do canvas (o clique já abre a escrita): o Ctrl+D grava o texto e duplica o item. Depois
      // do texto gravado, pela versão nova da função (a desta renderização ainda vê o texto antigo).
      const typing = inlineEdit.current;
      if (mod && k === "d" && selectedId && typing && e.target === typing.el) {
        e.preventDefault();
        typing.finish(true);
        typing.el.blur();
        setTimeout(() => duplicateRef.current(), 60);
        return;
      }
      if (isTyping(e.target)) return;
      const onControl =
        e.target instanceof HTMLButtonElement ||
        e.target instanceof HTMLAnchorElement;
      if (e.code === "Space" && !(mod || onControl)) {
        e.preventDefault();
        setSpaceHeld(true);
        return;
      }
      if (!(mod || e.altKey) && (k === "v" || k === "h")) {
        setTool(k === "h" ? "hand" : "select");
        clearHover();
      } else if (mod && k === "z") {
        e.preventDefault();
        if (e.shiftKey) redo();
        else undo();
      } else if (mod && k === "g" && selectedId) {
        e.preventDefault();
        if (e.shiftKey) ungroupSelection();
        else groupSelection();
      } else if (
        mod &&
        e.altKey &&
        (e.code === "KeyC" || e.code === "KeyV") &&
        selectedId
      ) {
        // Ctrl+Alt+C / Ctrl+Alt+V (⌘⌥ no Mac, onde o Alt troca a letra: vale a tecla, `code`): estilo.
        e.preventDefault();
        if (e.code === "KeyC") copyStyle();
        else pasteStyle();
      } else if (mod && k === "c" && selectedId) {
        // Texto marcado com o mouse (no canvas ou num painel): deixa o navegador copiar o texto.
        if (window.getSelection()?.toString()) return;
        e.preventDefault();
        copySelection();
      } else if (mod && k === "v" && !e.shiftKey) {
        e.preventDefault();
        pasteClip();
      } else if (mod && k === "d" && selectedId) {
        e.preventDefault();
        duplicateSelection();
      } else if ((k === "delete" || k === "backspace") && selectedId) {
        e.preventDefault();
        blockAction("delete");
      } else if (
        selectedId &&
        e.altKey &&
        ["arrowleft", "arrowright", "arrowup", "arrowdown"].includes(k)
      ) {
        e.preventDefault();
        moveSelected(k === "arrowup" || k === "arrowleft" ? -1 : 1);
      } else if (
        selectedId &&
        ["arrowleft", "arrowright", "arrowup", "arrowdown"].includes(k)
      ) {
        e.preventDefault();
        const step = e.shiftKey ? 10 : 1;
        nudge(
          k === "arrowleft" ? -step : k === "arrowright" ? step : 0,
          k === "arrowup" ? -step : k === "arrowdown" ? step : 0
        );
      } else if (k === "escape") {
        setFraming(null);
        setSelectedId(null);
        setReview(false);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  // Clique num lugar vazio fora da página e do painel da direita (barra esquerda, barra do Atlas): tira a seleção. Controles e textos não
  // contam (ver `isEmptyClick`), para editar no painel sem perder o item selecionado.
  useEffect(() => {
    const down = (e: globalThis.PointerEvent) => {
      if (e.button !== 0) return;
      if (!isEmptyClick(e.target, canvasRef.current, e)) return;
      setFraming(null);
      setMulti(null);
      setElPath("");
      setElName("");
      setSelectedId(null);
    };
    document.addEventListener("pointerdown", down);
    return () => document.removeEventListener("pointerdown", down);
  }, []);

  // Soltar o Espaço (ou perder o foco da janela) devolve a ferramenta que estava ativa.
  useEffect(() => {
    const release = () => setSpaceHeld(false);
    const onUp = (e: KeyboardEvent) => {
      if (e.code === "Space") release();
    };
    window.addEventListener("keyup", onUp);
    window.addEventListener("blur", release);
    return () => {
      window.removeEventListener("keyup", onUp);
      window.removeEventListener("blur", release);
    };
  }, []);

  // Ajustes de uma vez, ao abrir (um `edit` só: dois seguidos partiriam do mesmo site e o segundo apagaria o
  // primeiro). (1) Blocos antigos que juntavam duas seções (ex.: faixa "Rolou no fim de semana" + colunas do
  // Portal) viram dois. (2) Regra antiga, com anúncios ligados: cria os blocos de anúncio que faltam.
  useEffect(() => {
    const first = siteRef.current;
    // (3) "Economia, agenda e horóscopo" antigo com valores digitados à mão continua manual (o padrão virou automático).
    const split = keepManualWidgets(splitStackedBlocks(first));
    const next =
      adPlacing === "legacy" && first.theme.ads === "on"
        ? withAdBlocks(split)
        : split;
    if (next === first) return;
    edit(
      next,
      next !== split
        ? { key: "theme-ads", kind: "Tema", label: "Tema · Anúncios" }
        : { label: "Seções separadas em blocos" }
    );
  }, []);

  /**
   * "De onde vêm os posts" do bloco selecionado, quando ele lista posts: tem link para algum post do site (qualquer
   * bloco: vitrine, feed, carrossel…) ou já tem uma origem escolhida (categoria vazia não pode esconder os controles).
   */
  const postSourceOf = (
    block: Block | undefined
  ):
    | {
        item?: string;
        onChange: (next: PostSource | undefined) => void;
        /** Páginas da paginação (posts da origem ÷ posts por página). */
        pages?: number;
        /** Categoria aberta, num bloco do Layout das categorias: a escolha vale só para ela. */
        scope?: string;
        /** Quantos posts diferentes o bloco mostra agora no canvas. */
        shown?: number;
        value?: PostSource;
      }
    | undefined => {
    if (!block) return undefined;
    // Coluna selecionada num bloco com colunas por categoria: a origem é a da coluna (as outras não mudam).
    const per = getBlockDefinition(block.type)?.itemPosts;
    const col =
      per && block.id === selectedId && elPath
        ? selectedItemEl()?.closest<HTMLElement>("[data-sb-item]")
        : null;
    const index = col ? Number(col.dataset.sbItem) : Number.NaN;
    const items = per ? block.props[per.list] : undefined;
    // Bloco salvo antes de ter a lista (ex.: Vitrine): a área ainda sem entrada começa vazia e é criada na escolha.
    const entry =
      per && col && Number.isInteger(index) && index >= 0
        ? ((Array.isArray(items)
            ? (items[index] as Record<string, unknown> | undefined)
            : undefined) ?? {})
        : undefined;
    if (per && entry) {
      const category = String(entry[per.category] ?? "").trim();
      const skip = per.skip ? Number(entry[per.skip]) || 0 : 0;
      const name =
        String(entry.title ?? "").trim() ||
        per.labels?.[index] ||
        `${index + 1}`;
      return {
        item: name,
        onChange: next => {
          const list = Array.isArray(items)
            ? [...(items as Record<string, unknown>[])]
            : [];
          // Quantos itens o bloco desenha (a lista salva pode ser menor, ex.: Vitrine antiga sem áreas).
          const count = Math.max(
            list.length,
            index + 1,
            per.labels?.length ?? 0,
            blockEl(block.id)?.querySelectorAll("[data-sb-item]").length ?? 0
          );
          for (let i = list.length; i < count; i++) list[i] = {};
          // A categoria do bloco inteiro sai (senão filtraria todos os itens). Os outros itens, que a seguiam, passam a
          // tê-la como própria, na mesma posição: só o item escolhido muda na tela.
          const whole = block.posts?.category?.trim();
          if (whole && whole !== PAGE_CATEGORY && whole !== NO_CATEGORY) {
            const baseSkip = Math.max(0, Math.floor(block.posts?.skip ?? 0));
            for (let j = 0; j < count; j++) {
              const other = list[j] as Record<string, unknown>;
              if (j === index || String(other[per.category] ?? "").trim())
                continue;
              list[j] = {
                ...other,
                [per.category]: whole,
                ...(per.skip
                  ? {
                      [per.skip]:
                        baseSkip +
                        (per.starts?.[j] ?? (Number(other[per.skip]) || 0)),
                    }
                  : {}),
              };
            }
          }
          list[index] = {
            ...entry,
            [per.category]: next?.category?.trim() ?? "",
            ...(per.skip
              ? { [per.skip]: Math.max(0, Math.floor(next?.skip ?? 0)) }
              : {}),
          };
          let nextSite = updateBlockProps(siteRef.current, block.id, {
            [per.list]: list,
          });
          // A categoria escolhida para o bloco inteiro filtrava as colunas todas: sai, para cada coluna valer. Quando ela
          // passou para os itens (acima), o "pular" do bloco também passou e sai junto.
          if (block.posts?.category) {
            const moved =
              whole && whole !== PAGE_CATEGORY && whole !== NO_CATEGORY;
            nextSite = setBlockPosts(nextSite, block.id, {
              ...block.posts,
              category: undefined,
              ...(moved ? { skip: undefined } : {}),
            });
          }
          edit(nextSite, {
            id: block.id,
            key: `posts-src:${block.id}:${index}`,
            label: `De onde vêm os posts · coluna ${name}`,
          });
        },
        value: {
          ...(category ? { category } : {}),
          ...(skip ? { skip } : {}),
        },
      };
    }
    // Os posts que o bloco mostra no canvas (links para posts do site); a barra da paginação não conta.
    const node = blockEl(block.id);
    const found = new Set<string>();
    if (node) {
      const norm = (h: string) =>
        h.split(/[?#]/)[0]?.replace(/\/+$/, "").toLowerCase() ?? "";
      const paths = new Set(site.posts.map(p => norm(postPath(p))));
      for (const a of Array.from(node.querySelectorAll("a[href]"))) {
        let h = a.getAttribute("href") ?? "";
        if (basePath && h.startsWith(basePath))
          h = h.slice(basePath.length) || "/";
        if (paths.has(norm(h))) found.add(norm(h));
      }
    }
    // Bloco do Layout das categorias, numa categoria aberta: a escolha vale só para ela (`postsByCategory`).
    const cat =
      route.kind === "category" && rootOf(site, block.id) === "categoryLayout"
        ? route.category
        : undefined;
    const value = blockPostSource(block, cat);
    if (!(value || block.postsByCategory || found.size)) return undefined;
    const paging = pagingOf(value);
    const pages = paging
      ? pageCount(
          visiblePosts(
            withPostSource(
              {
                current:
                  route.kind === "category"
                    ? { category: route.category }
                    : route.kind === "post"
                      ? { post: route.post }
                      : {},
                mode: "edit",
                site,
              } as RenderContext,
              value
            ).site,
            "edit"
          ).length,
          paging.per
        )
      : undefined;
    return {
      onChange: next =>
        edit(setBlockPosts(siteRef.current, block.id, next, cat?.slug), {
          id: block.id,
          key: `posts-src:${block.id}${cat ? `:${cat.slug}` : ""}`,
          label: `De onde vêm os posts · ${labelOf(block.type)}${cat ? ` · ${cat.name}` : ""}`,
        }),
      pages,
      ...(cat ? { scope: cat.name } : {}),
      shown: found.size || undefined,
      value,
    };
  };

  /** Conta os cliques em "Trocar ícone" da barra: o painel abre a biblioteca. */
  const [iconAsk, setIconAsk] = useState(0);

  /** Item selecionado no canvas (não o bloco): com um card selecionado, o próximo clique entra nele (`pickElement`). */
  const selectedItemEl = (): HTMLElement | null => {
    const node = selectedId ? blockEl(selectedId) : null;
    return node && elPath ? elementAt(node, elPath) : null;
  };

  /**
   * O ponto apertado está na moldura do item selecionado, mas num fundo em volta dele? Ex.: o canto da moldura de uma
   * seta girada, onde quem está embaixo do ponteiro é o card de trás. Ali o arrasto leva o item selecionado, como no
   * Canva. Só vale para o que está atrás dele (um contêiner em volta): um item por cima continua sendo pego sozinho.
   */
  const inSelectedFrame = (
    target: HTMLElement,
    x: number,
    y: number
  ): HTMLElement | null => {
    if (!(selectedId && elPath) || multiPaths) return null;
    const sel = selectedItemEl();
    if (!sel || sel === target || !target.contains(sel)) return null;
    // Um retângulo por linha (texto em linha que quebra não cobre o resto do parágrafo); item girado: a moldura dele.
    const hit = Array.from(sel.getClientRects()).some(
      r => x >= r.left && x <= r.right && y >= r.top && y <= r.bottom
    );
    return hit ? sel : null;
  };

  /**
   * Subconta "só posts": o item clicado é de fora de um post (cabeçalho, página)? Então nada acontece. O layout do
   * post fica clicável com um post aberto: é ele que mostra o título e a capa, e a edição ali grava no post (`edit`
   * recusa o que mexer no layout em si).
   */
  const lockedForPosts = (target: EventTarget | null): boolean => {
    if (!postsOnly || !(target instanceof Element)) return false;
    const id = target.closest("[data-block-id]")?.getAttribute("data-block-id");
    if (!id) return false;
    const root = rootOf(site, id);
    if (root === "postLayout" && currentPost) return false;
    return !root?.startsWith("post:");
  };
  const onCanvasClick = (e: MouseEvent<HTMLDivElement>) => {
    if (lockedForPosts(e.target)) {
      e.preventDefault();
      e.stopPropagation();
      return;
    }
    if (handActive) {
      e.preventDefault();
      return;
    }
    // Clique dentro do texto que está sendo editado só move o cursor. Texto dentro de um link (título de matéria,
    // card de post): o clique não pode seguir o link — o endereço é do site, e no editor abria o 404 do Atlas.
    if (inlineEdit.current?.el.contains(e.target as Node)) {
      if ((e.target as HTMLElement).closest("a")) e.preventDefault();
      return;
    }
    // Arrastou para marcar parte do texto e soltou fora dele: o navegador manda o clique para a caixa em volta, mas
    // não foi um clique nela — a seleção fica no texto (senão o próximo arrasto levava a caixa inteira).
    if (pressInEdit.current) {
      pressInEdit.current = false;
      e.preventDefault();
      return;
    }
    // Alças da mídia: o clique nelas não troca a seleção.
    if ((e.target as HTMLElement).closest(".sbe-mediabox")) return;
    // A lupa do cabeçalho é a etiqueta de um campo escondido, e o navegador repete o clique nele: vale o da lupa.
    if (
      e.target instanceof HTMLInputElement &&
      /^(checkbox|radio)$/.test(e.target.type) &&
      document.elementFromPoint(e.clientX, e.clientY) !== e.target
    )
      return;
    lastPoint.current = { x: e.clientX, y: e.clientY };
    if (justDragged.current) {
      justDragged.current = false;
      e.preventDefault();
      return;
    }
    const target = e.target as HTMLElement;
    // Vídeo em pé (stories): o play abre o vídeo como o visitante vê; Ctrl/Cmd + clique abre qualquer cartão.
    const reel = target.closest<HTMLElement>(".sb-short[data-reel]");
    if (reel && (target.closest(".sb-short-play") || e.ctrlKey || e.metaKey)) {
      e.preventDefault();
      setReels(reelsAround(reel));
      return;
    }
    // "Mostrar mais" de uma lista (feed de notícias, arquivo): como no site, abre as próximas — e a coluna da direita
    // cresce com elas, mostrando mais espaços de anúncio. O botão fica selecionado; o texto dele se edita com dois cliques.
    const more =
      e.shiftKey || e.ctrlKey || e.metaKey || e.altKey
        ? null
        : target.closest<HTMLElement>(MORE_BUTTON);
    if (more) {
      e.preventDefault();
      showMore(more);
      // No site ele some no fim da lista; aqui fica, para editar o texto e as cores.
      more.style.display = "";
    } else revealFor(target);
    const anchor = target.closest("a");
    if (anchor) {
      e.preventDefault();
      // Clique comum só seleciona para editar; Ctrl/Cmd + clique abre o link (outra página, vídeo do botão…).
      if (e.ctrlKey || e.metaKey) {
        const popup = anchor.getAttribute("data-sb-video");
        if (popup) {
          setVideo({
            label: anchor.getAttribute("aria-label") || "Vídeo",
            src: popup,
          });
          return;
        }
        const href = anchor.getAttribute("href") ?? "";
        if (href.length > 1 && href.startsWith("#")) {
          target.ownerDocument
            .getElementById(href.slice(1))
            ?.scrollIntoView({ behavior: "smooth", block: "start" });
          return;
        }
        if (href.startsWith(basePath)) {
          goTo(href.slice(basePath.length) || "/");
          return;
        }
      }
    }
    // Na moldura do selecionado, no fundo atrás dele (o canto da moldura de uma seta girada): continua selecionado.
    if (!e.shiftKey && inSelectedFrame(target, e.clientX, e.clientY)) return;
    const block = target.closest<HTMLElement>("[data-block-id]");
    const blockId = block?.dataset.blockId ?? null;
    // "+" no meio de uma seção ou coluna vazia: abre os Elementos, para encher ela.
    if (
      blockId &&
      !(e.shiftKey || e.metaKey || e.ctrlKey) &&
      can("layout") &&
      onEmptyPlus(target, e.clientX, e.clientY, zoom)
    ) {
      browseFor({ id: blockId, place: "inside" });
      return;
    }
    // Signo da grade do Horóscopo: como no site, o clique mostra a previsão dele (grava o signo do bloco, e os dados
    // automáticos buscam o novo). A seleção segue normal, para as cores dos signos continuarem na barra.
    const signBtn = target.closest<HTMLElement>(".sb-hub-signs [data-sign]");
    const signValue = signBtn?.dataset.sign;
    if (blockId && signValue && block?.dataset.blockType === "hubWidgets") {
      const hub = findBlock(siteRef.current, blockId);
      if (hub && hub.props.sign !== signValue)
        edit(updateBlockProps(siteRef.current, blockId, { sign: signValue }), {
          id: blockId,
          key: `${blockId}-sign`,
          label: `Signo · ${signBtn.getAttribute("aria-label") ?? signValue}`,
        });
    }
    // Item solto: o clique pega o item inteiro (mover, redimensionar, trocar a mídia), não a imagem de dentro. Já
    // selecionado, o clique seguinte entra nele (o texto de uma cópia solta, um botão dela), menos na foto e nos ícones.
    if (block && freeWrapOf(block)) {
      const free = findBlock(siteRef.current, blockId ?? "");
      const enter =
        blockId === selectedId &&
        free?.type !== "image" &&
        free?.type !== "kitSocialIcons" &&
        !isPlainText(free);
      if (!enter) {
        select(blockId);
        // Espaço de anúncio: o primeiro clique seleciona (mover, crescer) e o seguinte abre a publicidade. Na regra
        // antiga, abre direto.
        const ad = target.closest<HTMLElement>(".sb-ad");
        if (ad && free?.type === AD_SPACE && adPlacing === "legacy")
          clickAd(ad);
        return;
      }
    }
    const start = pointed(target, e.clientX, e.clientY);
    const picked = block ? pickElement(start, selectedItemEl()) : null;
    const el =
      block && picked
        ? pastClearGroupAt(picked, start, block, e.clientX, e.clientY)
        : picked;
    const path = block && el ? pathWithin(el, block) : "";

    // Shift + clique num item do mesmo bloco: soma (ou tira) da seleção, para mover, alinhar, agrupar, duplicar,
    // salvar ou excluir juntos.
    if (e.shiftKey && block && blockId === selectedId && path && elPath) {
      const paths = toggleMember(multiPaths ?? [elPath], path);
      selectMany(block, paths, paths.includes(path) ? path : paths[0]);
      return;
    }

    select(blockId);
    // Membro de um grupo: o primeiro clique pega o grupo todo; com algo do grupo já selecionado, entra no item. O que
    // está dentro de um membro (o título de um cartão agrupado) é um item independente: o clique pega só ele.
    const group = groupOfMember(
      findBlock(siteRef.current, blockId ?? "")?.groups,
      path
    );
    const inside =
      group &&
      blockId === selectedId &&
      elPath &&
      memberAt(group, elPath) !== undefined;
    if (block && group && !inside) {
      selectMany(block, group, memberAt(group, path));
      return;
    }

    if (block && el) {
      setElPath(path);
      setElName(elementLabel(el, path));
    }
    setFocusHint(h => ({
      n: h.n + 1,
      // A moldura da mídia do post é o item; o campo da mídia se acha pela imagem ou vídeo que ela guarda.
      ...hintOf(
        el?.classList.contains("sb-post-media")
          ? (el.querySelector(MEDIA_IN_FRAME) ?? el)
          : el,
        basePath,
        { x: e.clientX, y: e.clientY }
      ),
    }));
    // Clicar num anúncio abre o modal dele (mídia, link e tempo), como o de novo post; na coluna da direita, antes,
    // o aviso de trocar entre quadrado e retângulo grande.
    const adEl = target.closest<HTMLElement>(".sb-ad");
    if (adEl && !(e.shiftKey || e.ctrlKey || e.metaKey || e.altKey)) {
      clickAd(adEl);
      return;
    }
    // Um clique só seleciona o item (tamanho, cores, letra, alças); escrever no texto é com dois cliques
    // (`onCanvasDoubleClick`).
  };

  const showGuides = (gx?: number, gy?: number) => {
    const rect = canvasRef.current?.getBoundingClientRect();
    const v = guideVRef.current;
    const h = guideHRef.current;
    if (!(rect && v && h)) return;
    if (gx === undefined) v.style.display = "none";
    else {
      v.style.display = "block";
      v.style.left = `${gx}px`;
      v.style.top = `${rect.top}px`;
      v.style.height = `${rect.height}px`;
    }
    if (gy === undefined) h.style.display = "none";
    else {
      h.style.display = "block";
      h.style.top = `${gy}px`;
      h.style.left = `${rect.left}px`;
      h.style.width = `${rect.width}px`;
    }
  };

  /** Mostra (ou esconde, com `null`) as duas linhas da borda de conteúdo do template. */
  const showBounds = (b: { left: number; right: number } | null) => {
    const box = boundsRef.current;
    const rect = canvasRef.current?.getBoundingClientRect();
    if (!box) return;
    if (!(b && rect)) {
      box.style.display = "none";
      return;
    }
    box.style.display = "block";
    const [l, r] = Array.from(box.children) as HTMLElement[];
    for (const [line, x] of [
      [l, b.left],
      [r, b.right],
    ] as const) {
      if (!line) continue;
      line.style.left = `${x}px`;
      line.style.top = `${rect.top}px`;
      line.style.height = `${rect.height}px`;
    }
  };

  /** Guias de encaixe (com os itens dos blocos à vista) e a borda do template na tela enquanto arrasta. */
  const snapLinesFor = (
    frame: HTMLElement,
    block: HTMLElement,
    items: HTMLElement | HTMLElement[]
  ): SnapLines => {
    const c = canvasRef.current?.getBoundingClientRect();
    const lines = collectSnapLines(
      frame,
      block,
      items,
      c ? { bottom: c.bottom, top: c.top } : undefined
    );
    const first = Array.isArray(items) ? items[0] : items;
    showBounds(first ? contentBounds(first, frame) : null);
    return lines;
  };

  /** Guias para redimensionar `el`: o que está por perto, o espaço do item (bordas e centro) e a borda do template. */
  const resizeLines = (node: HTMLElement, el: HTMLElement): SnapLines => {
    const frame = node.closest<HTMLElement>(".sbe-frame");
    if (!frame) return { xs: [], ys: [] };
    const lines = snapLinesFor(frame, node, el);
    const parent = layoutParent(el);
    if (parent && parent !== frame) {
      const c = contentBox(parent);
      lines.xs.push(c.left, (c.left + c.right) / 2, c.right);
    }
    return lines;
  };

  /** Bordas que andam ao mudar a largura, conforme o lado de onde o item cresce. */
  const widthEdges = (
    r: DOMRect,
    anchor: "center" | "left" | "right",
    perUnit: number
  ): MovingEdge[] =>
    anchor === "center"
      ? [
          { base: r.left + r.width / 2, slope: perUnit / 2 },
          { base: r.left + r.width / 2, slope: -perUnit / 2 },
        ]
      : anchor === "left"
        ? [{ base: r.left, slope: perUnit }]
        : [{ base: r.right, slope: -perUnit }];

  /**
   * Imagem da página (bloco de imagem solto na lista, não dentro de outro) arrastada no computador e solta em cima
   * de outro bloco: vira item solto dele, na mesma posição. Sem isso o deslocamento só valia na tela larga e, no
   * celular e no tablet, a imagem voltava para o lugar antigo da página (às vezes bem longe, depois de um bloco alto).
   * Devolve se prendeu.
   */
  const pinMediaOnDrop = (blockId: string, landing: DOMRect): boolean => {
    if (device !== "desktop") return false;
    const block = findBlock(siteRef.current, blockId);
    const found = ancestorsOf(siteRef.current, blockId);
    if (!(block && found) || block.type !== "image" || block.place)
      return false;
    if (found.ancestors.length > 0) return false;
    const cx = landing.left + landing.width / 2;
    const cy = landing.top + landing.height / 2;
    const host = (rootBlocks(siteRef.current, found.root) ?? []).find(b => {
      if (b.id === blockId || b.hidden) return false;
      const r = blockEl(b.id)?.getBoundingClientRect();
      return (
        r &&
        r.height > 0 &&
        cx >= r.left &&
        cx <= r.right &&
        cy >= r.top &&
        cy <= r.bottom
      );
    });
    const hostRect = host ? blockEl(host.id)?.getBoundingClientRect() : null;
    if (!(host && hostRect)) return false;
    const place = {
      w: (landing.width / hostRect.width) * 100,
      x: ((landing.left - hostRect.left) / hostRect.width) * 100,
      y: ((landing.top - hostRect.top) / hostRect.height) * 100,
    };
    const next = pinToBlock(siteRef.current, blockId, host.id, place);
    if (next === siteRef.current) return false;
    edit(next, {
      id: blockId,
      key: `pin:${blockId}`,
      label: `Imagem presa em · ${labelOf(host.type)}`,
    });
    setSelectedId(blockId);
    setElPath("");
    setMulti(null);
    suggestSeats(blockId);
    flash("Imagem presa ao bloco.");
    return true;
  };

  /**
   * Os itens soltos de dentro de `els` (`looseKids`), medidos para ficarem no lugar enquanto eles andam. Os que já
   * andam por conta própria (`skip`: os outros itens do grupo) ficam de fora.
   */
  const stayingKids = (
    node: HTMLElement,
    els: HTMLElement[],
    skip: HTMLElement[] = []
  ): StayingKid[] => {
    const nodeId = node.dataset.blockId ?? "";
    const out: StayingKid[] = [];
    let use: TranslateUse | undefined;
    for (const el of els) {
      if (el === node) continue;
      for (const k of looseKids(el)) {
        if (skip.includes(k) || out.some(o => o.el === k)) continue;
        // Bloco dentro da caixa (a coluna de um bloco de colunas): o deslocamento é o do próprio bloco.
        const own = k.dataset.blockId;
        const block = findBlock(siteRef.current, own ?? nodeId);
        if (!block) continue;
        const path = own ? "" : pathWithin(k, node);
        const base = parseTranslate(savedTranslate(block, path));
        // O parallax e o "segue o mouse" andam pelo `translate` (o script grava inline); o deslocamento livre o
        // apagaria. O mesmo vale para o que o template ou o efeito de hover fazem com ele: vai junto com a caixa.
        const f = block.fx?.[path];
        if (f && ((f.parallax ?? 0) !== 0 || (f.mouse ?? 0) !== 0)) continue;
        use ??= translateUses(k.ownerDocument);
        if (translateTaken(k, use, base)) continue;
        out.push({
          base,
          basis: measureTranslateBasis(k, base, zoom),
          block: block.id,
          el: k,
          off: base,
          path,
        });
      }
    }
    return out;
  };

  /** O deslocamento que desfaz nos itens soltos o deslocamento de tela (dx, dy) de quem os contém. */
  const aimKids = (kids: StayingKid[], dx: number, dy: number) => {
    for (const k of kids) {
      const t = k.basis(-dx, -dy);
      k.off = { x: k.base.x + t.x, y: k.base.y + t.y };
    }
  };

  /** Ao vivo, no arrasto: na tela, os itens soltos ficam onde estavam. */
  const holdKids = (kids: StayingKid[], dx: number, dy: number) => {
    aimKids(kids, dx, dy);
    for (const k of kids)
      k.el.style.setProperty("translate", formatTranslate(k.off), "important");
  };

  const releaseKids = (kids: StayingKid[]) => {
    for (const k of kids) k.el.style.removeProperty("translate");
  };

  /** Grava em `site` o deslocamento com que cada item solto ficou no lugar. */
  const keepKids = (site: Site, kids: StayingKid[]): Site => {
    let next = site;
    for (const k of kids) {
      const x = Math.round(k.off.x);
      const y = Math.round(k.off.y);
      const patch = {
        translate: x === 0 && y === 0 ? undefined : formatTranslate({ x, y }),
      };
      next = k.path
        ? updateElementStyle(next, k.block, k.path, patch)
        : updateBlockStyle(next, k.block, patch);
    }
    return next;
  };

  /** Quanto `el` anda na tela quando o `translate` dele vai de `from` para `to`. */
  const screenShift = (el: HTMLElement, from: Offset, to: Offset): Offset => {
    const s = el.style;
    const keep = ["translate", "transition"].map(
      p => [p, s.getPropertyValue(p), s.getPropertyPriority(p)] as const
    );
    s.setProperty("transition", "none", "important");
    s.setProperty("translate", formatTranslate(from), "important");
    const a = el.getBoundingClientRect();
    s.setProperty("translate", formatTranslate(to), "important");
    const b = el.getBoundingClientRect();
    for (const [p, v, pri] of keep)
      if (v) s.setProperty(p, v, pri);
      else s.removeProperty(p);
    return { x: b.left - a.left, y: b.top - a.top };
  };

  /**
   * Grava o deslocamento (bloco ou elemento) e, em texto em linha, garante que o `translate` valha. `kids`: os itens
   * soltos de dentro dele, que ficam no lugar (na mesma alteração).
   */
  const commitOffset = (
    blockId: string,
    elP: string,
    x: number,
    y: number,
    inline: boolean,
    key: string,
    kids: StayingKid[] = []
  ) => {
    const block = findBlock(siteRef.current, blockId);
    if (!block) return;
    const zero = x === 0 && y === 0;
    const patch = {
      ...(inline && !zero ? { display: "inline-block" } : {}),
      translate: zero ? undefined : formatTranslate({ x, y }),
    };
    edit(
      keepKids(
        elP
          ? updateElementStyle(siteRef.current, blockId, elP, patch)
          : updateBlockStyle(siteRef.current, blockId, patch),
        kids
      ),
      { id: blockId, key, label: `Moveu · ${labelOf(block.type)}` }
    );
  };

  /**
   * Mover qualquer item livremente: segure e arraste. Leva o item sob o ponteiro — o mesmo que o clique selecionaria
   * (`dragsSelected`): um item nunca arrasta junto o que está em volta dele nem os vizinhos. Encaixa nas
   * bordas/centros vizinhos (Alt desliga), Shift trava o eixo. O deslocamento aparece ao vivo no DOM e só vai para o
   * site quando solta.
   */
  const startFreeMove = (e: PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0 || e.ctrlKey || e.metaKey) return;
    const target = e.target as HTMLElement;
    if (target.closest(".sb-header .sb-logo, .sb-header .sb-logo-img")) return;
    // Item solto: no computador o arrasto muda o lugar dele (`place`); no tablet/celular ele fica no fluxo do bloco
    // e anda pelo deslocamento daquele aparelho, como qualquer item.
    const freeWrap =
      device === "desktop" ? target.closest<HTMLElement>(".sb-free") : null;
    if (freeWrap && canvasRef.current?.contains(freeWrap)) {
      startPlaceMove(e, freeWrap);
      return;
    }
    // Vários itens selecionados (seleção por área, Shift+clique): apertar em qualquer um deles — ou no que está
    // dentro dele, ou no espaço entre eles, dentro da moldura da seleção — arrasta todos juntos, como no Canva. Clicar
    // sem arrastar continua escolhendo só o item clicado.
    const groupHit = multiGrab(target, e.clientX, e.clientY);
    if (groupHit) {
      startGroupMove(e, groupHit.node, groupHit.paths, groupHit.primary);
      return;
    }
    // Na moldura do selecionado, mas no fundo atrás dele (o canto da moldura de uma seta girada): leva o selecionado.
    const framed = inSelectedFrame(target, e.clientX, e.clientY);
    const start = pointed(target, e.clientX, e.clientY);
    const picked = framed ?? pickElement(start, selectedItemEl());
    const pickedBlock = picked?.closest<HTMLElement>("[data-block-id]");
    if (!(picked && pickedBlock)) return;

    // Itens que vão juntos: a seleção múltipla ou o grupo, agarrando um dos próprios itens (o fundo do cartão). O
    // que está DENTRO de um deles (o título, o ícone) é independente e vai sozinho, como o clique faria. Com um item
    // do grupo já selecionado sozinho, o arrasto leva só ele.
    const pickedId = pickedBlock.dataset.blockId ?? "";
    const pickedPath = pathWithin(picked, pickedBlock);
    if (
      multiPaths &&
      pickedId === selectedId &&
      multiPaths.includes(pickedPath)
    ) {
      startGroupMove(e, pickedBlock, multiPaths, pickedPath);
      return;
    }
    const group = groupOfMember(
      findBlock(siteRef.current, pickedId)?.groups,
      pickedPath
    );
    const insideGroup =
      group &&
      pickedId === selectedId &&
      elPath &&
      memberAt(group, elPath) !== undefined;
    if (group && !insideGroup) {
      startGroupMove(e, pickedBlock, group, memberAt(group, pickedPath));
      return;
    }

    const selBlock = selectedId ? blockEl(selectedId) : null;
    const selEl = selBlock
      ? elPath
        ? elementAt(selBlock, elPath)
        : selBlock
      : null;
    const useSel = Boolean(
      selBlock && (framed || dragsSelected(selEl, picked, start))
    );
    const node = useSel && selBlock ? selBlock : pickedBlock;
    const el = useSel && selEl ? selEl : picked;
    const blockId = node.dataset.blockId;
    if (!blockId) return;
    const elP = useSel ? elPath : pathWithin(el, node);
    const block = findBlock(siteRef.current, blockId);
    if (!block) return;

    const base = parseTranslate(savedTranslate(block, elP));
    const startX = e.clientX;
    const startY = e.clientY;
    const frame = node.closest<HTMLElement>(".sbe-frame");
    let started = false;
    let inline = false;
    /** Quanto o texto em linha pulou ao virar `inline-block`. */
    let jump = { x: 0, y: 0 };
    let rect: DOMRect | null = null;
    let lines: SnapLines | null = null;
    let off = { ...base };
    // Tela → translate (medido ao começar): dentro de algo girado ou escalado o item continua seguindo o ponteiro.
    let toTranslate = (x: number, y: number) => ({ x: x / zoom, y: y / zoom });
    let kids: StayingKid[] = [];

    // Encaixe entre seções: arrastando a seção inteira (ou o único conteúdo dela), segurar parado na divisa entre duas
    // abre o espaço ali e soltar leva a seção para lá, como as setas. Longe da divisa, o arrasto livre de sempre.
    const sections = (rootBlocks(siteRef.current, mainRoot) ?? []).map(
      b => b.id
    );
    const whole = sections.includes(blockId) && fillsSection(node, el);
    const ownAt = sections.indexOf(blockId);
    let open: (OpenSlot & { slot: SectionSlot }) | null = null;
    let waiting: { index: number; timer: number } | null = null;
    // Seções que ganharam margem para abrir o espaço: o estilo inline de antes, para devolver ao soltar.
    const opened = new Map<
      HTMLElement,
      { above: boolean; orig: number; prev: string; prio: string; prop: string }
    >();
    let last = { dx: 0, dy: 0 };
    let frameId = 0;
    // Perto da borda de cima/baixo do canvas a página rola sozinha; o item segue o ponteiro (soma o que rolou).
    let scroll: EdgeScroll | null = null;
    let lastEv: globalThis.PointerEvent | null = null;
    const slotBoxes = (): SlotBox[] =>
      sections.flatMap(id => {
        const r = blockEl(id)?.getBoundingClientRect();
        return r ? [{ bottom: r.bottom, id, top: r.top }] : [];
      });
    /** Quanto a seção arrastada desceu (px de tela) porque um espaço abriu acima dela. */
    const lift = () => {
      let px = 0;
      for (const [host, o] of opened) {
        if (!o.above) continue;
        px +=
          (Number.parseFloat(getComputedStyle(host)[o.prop as "marginTop"]) -
            o.orig) *
          zoom;
      }
      return px;
    };
    const setGap = (
      host: HTMLElement,
      prop: string,
      above: boolean,
      px: number
    ) => {
      if (!opened.has(host)) {
        const cs = getComputedStyle(host);
        opened.set(host, {
          above,
          orig:
            Number.parseFloat(
              cs[prop === "margin-top" ? "marginTop" : "marginBottom"]
            ) || 0,
          prev: host.style.getPropertyValue(prop),
          prio: host.style.getPropertyPriority(prop),
          prop: prop === "margin-top" ? "marginTop" : "marginBottom",
        });
      }
      const o = opened.get(host);
      if (!o) return;
      host.style.transition = "margin .24s cubic-bezier(.2,.8,.2,1)";
      host.style.setProperty(prop, `${o.orig + px}px`, "important");
    };
    const slotHost = (slot: SectionSlot) => {
      const host = blockEl(slot.target.id);
      return host
        ? {
            host,
            prop:
              slot.target.place === "before" ? "margin-top" : "margin-bottom",
          }
        : null;
    };
    const closeSlot = () => {
      if (!open) return;
      const h = slotHost(open.slot);
      if (h) setGap(h.host, h.prop, false, 0);
      open = null;
    };
    const openSlot = (slot: SectionSlot) => {
      closeSlot();
      const h = slotHost(slot);
      if (!(h && rect)) return;
      // O espaço tem a altura do item (com limites), para ele caber ali.
      const gapCss = Math.min(Math.max(rect.height / zoom, 72), 360);
      const sectionAt = sections.indexOf(slot.target.id);
      const above =
        slot.target.place === "before" ? sectionAt <= ownAt : sectionAt < ownAt;
      setGap(h.host, h.prop, above, gapCss);
      open = { gap: gapCss * zoom, index: slot.index, slot };
    };
    const clearWait = () => {
      if (waiting) window.clearTimeout(waiting.timer);
      waiting = null;
    };
    const trackSlot = (y: number) => {
      const near = slotNear(
        sectionSlots(slotBoxes(), blockId, open),
        y,
        36,
        open
      );
      if (open && near?.index === open.index) return;
      if (open) closeSlot();
      if (!near) {
        clearWait();
        return;
      }
      if (waiting?.index === near.index) return;
      clearWait();
      // Só abre se o item ficar parado ali um instante (passar por cima não mexe na página).
      waiting = {
        index: near.index,
        timer: window.setTimeout(() => {
          if (waiting?.index === near.index) {
            waiting = null;
            const fresh = sectionSlots(slotBoxes(), blockId).find(
              s => s.index === near.index
            );
            if (fresh) openSlot(fresh);
          }
        }, 380),
      };
    };
    /** Caixa tracejada no espaço aberto (ou a linha da divisa enquanto espera). */
    const paintSlot = () => {
      const box = slotRef.current;
      if (!box) return;
      const ref = open ?? (waiting ? { index: waiting.index } : null);
      const slot = ref
        ? sectionSlots(slotBoxes(), blockId, open).find(
            s => s.index === ref.index
          )
        : undefined;
      const host = slot ? blockEl(slot.target.id) : null;
      if (!(slot && host)) {
        box.style.display = "none";
        return;
      }
      const r = host.getBoundingClientRect();
      const h = open ? Math.max(0, open.gap - 16) : 3;
      box.style.display = "block";
      box.className = open ? "sbe-slot on" : "sbe-slot";
      box.style.left = `${r.left + 12}px`;
      box.style.width = `${Math.max(0, r.width - 24)}px`;
      box.style.top = `${slot.y - h / 2}px`;
      box.style.height = `${h}px`;
    };
    const follow = () => {
      const t = toTranslate(last.dx + jump.x, last.dy + jump.y - lift());
      off = { x: base.x + t.x, y: base.y + t.y };
      el.style.setProperty("translate", formatTranslate(off), "important");
    };
    const tick = () => {
      // O espaço abre/fecha com transição: a cada quadro o item continua sob o ponteiro e a caixa acompanha.
      follow();
      paintSlot();
      paintSelection();
      frameId = requestAnimationFrame(tick);
    };
    const restoreGaps = () => {
      for (const [host, o] of opened) {
        host.style.transition = "";
        const prop = o.prop === "marginTop" ? "margin-top" : "margin-bottom";
        if (o.prev) host.style.setProperty(prop, o.prev, o.prio);
        else host.style.removeProperty(prop);
      }
      opened.clear();
      if (slotRef.current) slotRef.current.style.display = "none";
    };

    const apply = (ev: globalThis.PointerEvent) => {
      let dx = ev.clientX - startX;
      let dy = ev.clientY - startY;
      if (!started) {
        if (Math.hypot(dx, dy) < 4) return;
        started = true;
        scroll = edgeScroll(canvasRef.current, () => {
          if (lastEv) apply(lastEv);
        });
        if (whole) frameId = requestAnimationFrame(tick);
        rect = el.getBoundingClientRect();
        lines = frame ? snapLinesFor(frame, node, el) : null;
        inline = getComputedStyle(el).display === "inline";
        if (inline) jump = toInlineBlock(el);
        toTranslate = measureTranslateBasis(el, base, zoom);
        kids = stayingKids(node, [el]);
        document.body.style.cursor = "grabbing";
        document.body.style.userSelect = "none";
        setSelectedId(blockId);
        setElPath(elP);
        setMulti(null);
        const text = (el.textContent ?? "").trim().slice(0, 24);
        setElName(elP ? `${itemName(el)}${text ? ` · ${text}` : ""}` : "");
      }
      scroll?.at(ev.clientX, ev.clientY);
      const sc = scroll?.scrolled() ?? { x: 0, y: 0 };
      dx += sc.x;
      dy += sc.y;
      if (ev.shiftKey) {
        if (Math.abs(dx) > Math.abs(dy)) dy = 0;
        else dx = 0;
      }
      let gx: number | undefined;
      let gy: number | undefined;
      if (lines && rect && !ev.altKey) {
        const s = snap(rect, dx, dy, lines);
        dx = s.dx;
        dy = s.dy;
        gx = s.gx;
        gy = s.gy;
      }
      last = { dx, dy };
      if (whole) trackSlot(ev.clientY);
      follow();
      holdKids(kids, dx, dy);
      // Com o espaço aberto, as guias de encaixe livre não valem (o item vai entrar na divisa).
      if (open) showGuides();
      else showGuides(...scrolledGuides(gx, gy, sc));
      paintSelection();
    };
    const move = (ev: globalThis.PointerEvent) => {
      lastEv = ev;
      apply(ev);
    };

    const up = () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
      window.removeEventListener("pointercancel", up);
      cancelAnimationFrame(frameId);
      scroll?.stop();
      clearWait();
      const slot = open?.slot;
      if (!started) return;
      document.body.style.cursor = "";
      document.body.style.userSelect = "";
      showGuides();
      showBounds(null);
      // Onde a imagem pousou (ainda com o deslocamento do arrasto), para prendê-la ao bloco que ficou embaixo.
      const landing = el.getBoundingClientRect();
      el.style.removeProperty("translate");
      restoreGaps();
      releaseKids(kids);
      if (inline) el.style.removeProperty("display");
      justDragged.current = true;
      setTimeout(() => {
        justDragged.current = false;
      }, 0);
      if (slot) {
        // Soltou no espaço aberto: a seção vai para a divisa e o item encaixa (sem o deslocamento livre).
        let next = moveBlockTo(siteRef.current, blockId, slot.target);
        if (next !== siteRef.current && (base.x || base.y))
          next = elP
            ? updateElementStyle(next, blockId, elP, { translate: undefined })
            : updateBlockStyle(next, blockId, { translate: undefined });
        if (next !== siteRef.current)
          edit(next, { id: blockId, label: `Moveu · ${labelOf(block.type)}` });
        return;
      }
      if (pinMediaOnDrop(blockId, landing)) return;
      commitOffset(
        blockId,
        elP,
        Math.round(off.x),
        Math.round(off.y),
        inline,
        `move:${blockId}:${elP}`,
        kids
      );
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
    window.addEventListener("pointercancel", up);
  };

  /** Arrasta vários itens do bloco juntos (seleção múltipla ou grupo), com encaixe pela caixa que envolve todos. */
  const startGroupMove = (
    e: PointerEvent<HTMLDivElement>,
    node: HTMLElement,
    paths: string[],
    primary?: string
  ) => {
    const blockId = node.dataset.blockId;
    const block = blockId ? findBlock(siteRef.current, blockId) : undefined;
    if (!(blockId && block)) return;
    const items: {
      base: { x: number; y: number };
      el: HTMLElement;
      inline: boolean;
      jump: { x: number; y: number };
      /** Quanto somar ao `translate` deste item para ele andar (dx, dy) px do site. */
      own: ToTranslate;
      path: string;
    }[] = [];
    for (const p of paths) {
      const el = elementAt(node, p);
      if (el)
        items.push({
          base: parseTranslate(savedTranslate(block, p)),
          el,
          inline: false,
          jump: { x: 0, y: 0 },
          own: (x, y) => ({ x, y }),
          path: p,
        });
    }
    if (!items.length) return;
    const startX = e.clientX;
    const startY = e.clientY;
    const frame = node.closest<HTMLElement>(".sbe-frame");
    let started = false;
    let rect: ReturnType<typeof memberRect> = null;
    let lines: SnapLines | null = null;
    /** Quanto todos andaram, em px inteiros do site. */
    let delta = { x: 0, y: 0 };
    let kids: StayingKid[] = [];
    let scroll: EdgeScroll | null = null;
    let lastEv: globalThis.PointerEvent | null = null;

    const apply = (ev: globalThis.PointerEvent) => {
      let dx = ev.clientX - startX;
      let dy = ev.clientY - startY;
      if (!started) {
        if (Math.hypot(dx, dy) < 4) return;
        started = true;
        scroll = edgeScroll(canvasRef.current, () => {
          if (lastEv) apply(lastEv);
        });
        rect = memberRect(node, paths);
        lines = frame
          ? snapLinesFor(
              frame,
              node,
              items.map(i => i.el)
            )
          : null;
        for (const i of items) {
          i.inline = getComputedStyle(i.el).display === "inline";
          if (i.inline) i.jump = toInlineBlock(i.el);
        }
        // Cada um com a sua conversão: um deles pode ter escala própria (o texto que cresceu pela quina) ou estar
        // dentro de algo girado. Com a do primeiro para todos, ele não acompanhava o grupo.
        for (const i of items) {
          const own = measureSiteShift(i.el, i.base, zoom);
          const { x, y } = i.jump;
          i.own = (sx, sy) => own(sx + x / zoom, sy + y / zoom);
        }
        const els = items.map(i => i.el);
        kids = stayingKids(node, els, els);
        document.body.style.cursor = "grabbing";
        document.body.style.userSelect = "none";
        selectMany(node, paths, primary);
      }
      scroll?.at(ev.clientX, ev.clientY);
      const sc = scroll?.scrolled() ?? { x: 0, y: 0 };
      dx += sc.x;
      dy += sc.y;
      if (ev.shiftKey) {
        if (Math.abs(dx) > Math.abs(dy)) dy = 0;
        else dx = 0;
      }
      let gx: number | undefined;
      let gy: number | undefined;
      if (lines && rect && !ev.altKey) {
        const sn = snap(rect, dx, dy, lines);
        dx = sn.dx;
        dy = sn.dy;
        gx = sn.gx;
        gy = sn.gy;
      }
      delta = { x: Math.round(dx / zoom), y: Math.round(dy / zoom) };
      for (const i of items) {
        const by = i.own(delta.x, delta.y);
        i.el.style.setProperty(
          "translate",
          fineTranslate({ x: i.base.x + by.x, y: i.base.y + by.y }),
          "important"
        );
      }
      holdKids(kids, delta.x * zoom, delta.y * zoom);
      showGuides(...scrolledGuides(gx, gy, sc));
      paintSelection();
    };
    const move = (ev: globalThis.PointerEvent) => {
      lastEv = ev;
      apply(ev);
    };

    const up = () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
      window.removeEventListener("pointercancel", up);
      scroll?.stop();
      if (!started) return;
      document.body.style.cursor = "";
      document.body.style.userSelect = "";
      showGuides();
      showBounds(null);
      for (const i of items) {
        i.el.style.removeProperty("translate");
        if (i.inline) i.el.style.removeProperty("display");
      }
      releaseKids(kids);
      justDragged.current = true;
      setTimeout(() => {
        justDragged.current = false;
      }, 0);
      edit(
        keepKids(
          shiftElements(
            siteRef.current,
            blockId,
            items.map(i => i.path),
            delta.x,
            delta.y,
            new Set(items.filter(i => i.inline).map(i => i.path)),
            new Map(items.map(i => [i.path, i.own]))
          ),
          kids
        ),
        {
          id: blockId,
          key: `move:${blockId}:group`,
          label: `Moveu ${items.length} itens · ${labelOf(block.type)}`,
        }
      );
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
    window.addEventListener("pointercancel", up);
  };

  /**
   * Reordenar arrastando: o item acompanha o mouse e, ao passar sobre um irmão, os dois trocam de
   * lugar ao vivo. "Item" move o componente sob o ponteiro (sobe até achar um nível com irmãos);
   * "Bloco" move o bloco inteiro. Shift inverte o modo só nesse arrasto.
   */
  const startSortMove = (
    e: PointerEvent<HTMLDivElement>,
    wantBlock: boolean
  ) => {
    if (e.button !== 0 || e.ctrlKey || e.metaKey) return;
    const target = e.target as HTMLElement;
    if (target.closest(".sb-header .sb-logo, .sb-header .sb-logo-img")) return;
    const start = pointed(target, e.clientX, e.clientY);
    const picked = pickElement(start, selectedItemEl());
    const pickedBlock = picked?.closest<HTMLElement>("[data-block-id]");
    if (!(picked && pickedBlock)) return;

    const selBlock = selectedId ? blockEl(selectedId) : null;
    const selEl = selBlock
      ? elPath
        ? elementAt(selBlock, elPath)
        : selBlock
      : null;
    const useSel = Boolean(selBlock && dragsSelected(selEl, picked, start));
    const node = useSel && selBlock ? selBlock : pickedBlock;
    let el: HTMLElement = useSel && selEl ? selEl : picked;
    const blockId = node.dataset.blockId;
    if (!blockId) return;

    const isItem = (c: Element) =>
      !["STYLE", "SCRIPT", "LINK"].includes(c.tagName);
    const siblingsOf = (x: HTMLElement) =>
      Array.from(x.parentElement?.children ?? []).filter(
        isItem
      ) as HTMLElement[];

    let block = wantBlock;
    if (!block) {
      // Sobe até um nível que tenha irmãos para trocar; sem nenhum, move o bloco todo.
      while (el !== node && siblingsOf(el).length < 2 && el.parentElement)
        el = el.parentElement;
      if (el === node) block = true;
    }

    let items: HTMLElement[];
    let parent: HTMLElement | null;
    if (block) {
      el = node;
      parent = node.parentElement;
      if (!parent || parent.classList.contains("sb")) return;
      items = Array.from(parent.children).filter(
        c => (c as HTMLElement).dataset.blockId
      ) as HTMLElement[];
      if (items.length < 2) return;
    } else {
      parent = el.parentElement;
      if (!parent) return;
      items = siblingsOf(el);
    }

    // Ordem visual de hoje (CSS `order` salvo, senão a do DOM).
    const orderOf = (x: HTMLElement) =>
      Number.parseInt(getComputedStyle(x).order, 10) || 0;
    items = items
      .map((x, i) => ({ i, o: orderOf(x), x }))
      .sort((a, b) => a.o - b.o || a.i - b.i)
      .map(v => v.x);
    const startOrder = items.slice();

    const elP = block ? "" : pathWithin(el, node);
    const model = findBlock(siteRef.current, blockId);
    if (!model) return;
    const base = parseTranslate(savedTranslate(model, elP));
    const parentPath = block ? "" : pathWithin(parent, node);

    startSort({
      base,
      el,
      items,
      onDrop: (finalOrder, converted) => {
        justDragged.current = true;
        setTimeout(() => {
          justDragged.current = false;
        }, 0);
        const same = finalOrder.every((x, i) => x === startOrder[i]);
        if (same) return;
        if (block) {
          const at = finalOrder.indexOf(el);
          const next = finalOrder[at + 1];
          const prev = finalOrder[at - 1];
          const ref = next ?? prev;
          if (!ref?.dataset.blockId) return;
          const moved = moveBlockTo(siteRef.current, blockId, {
            id: ref.dataset.blockId,
            place: next ? "before" : "after",
          });
          if (moved === siteRef.current) return;
          edit(moved, {
            id: blockId,
            label: `Moveu · ${labelOf(model.type)}`,
          });
          return;
        }
        edit(
          setElementOrders(
            siteRef.current,
            blockId,
            finalOrder.map((x, k) => ({ order: k, path: pathWithin(x, node) })),
            converted
              ? {
                  patch: { display: "flex", flexDirection: "column" },
                  path: parentPath,
                }
              : undefined
          ),
          { id: blockId, label: `Reordenou · ${labelOf(model.type)}` }
        );
      },
      onStart: () => {
        setSelectedId(blockId);
        setElPath(elP);
        setMulti(null);
        const text = (el.textContent ?? "").trim().slice(0, 24);
        setElName(elP ? `${itemName(el)}${text ? ` · ${text}` : ""}` : "");
      },
      parent,
      parentIsReactStyled: !block && parent === node,
      scroller: canvasRef.current,
      startX: e.clientX,
      startY: e.clientY,
      zoom,
    });
  };

  const frameImg = () => {
    const node = framing ? blockEl(framing.blockId) : null;
    const el = node && framing ? elementAt(node, framing.path) : null;
    return el instanceof HTMLImageElement ? el : null;
  };

  /** Mostra o enquadramento ao vivo no DOM (sem gravar): a moldura passa a cortar o que sobra. */
  const paintFrame = (img: HTMLImageElement, f: Frame) => {
    for (const [k, v] of Object.entries(frameDecls(f)))
      img.style.setProperty(k, v, "important");
    if (img.parentElement)
      img.parentElement.style.setProperty(
        "overflow",
        f.z > 1 ? "hidden" : "",
        "important"
      );
    paintSelection();
  };

  /** Medidas do lugar (na tela e no site) e da foto que está sendo ajustada. */
  const photoSlot = (img: HTMLImageElement, f: Frame) => {
    const w = img.offsetWidth || 1;
    const h = img.offsetHeight || 1;
    const r = img.getBoundingClientRect();
    // O retângulo da tela já traz o zoom e o deslocamento da foto: descontados, sobra o lugar dela.
    const cx = r.left + r.width / 2 - ((f.x * (f.z - 1)) / 200) * w * zoom;
    const cy = r.top + r.height / 2 - ((f.y * (f.z - 1)) / 200) * h * zoom;
    return {
      left: cx - (w * zoom) / 2,
      photo: { h: img.naturalHeight || h, w: img.naturalWidth || w },
      slot: { h, w },
      top: cy - (h * zoom) / 2,
    };
  };

  /** A foto inteira, apagada, por cima da moldura: mostra o que está cortado e tem os cantos para aumentar. */
  const photoRef = useRef<HTMLDivElement | null>(null);
  const paintWhole = (f: Frame) => {
    const box = photoRef.current;
    const img = frameImg();
    if (!box) return;
    // Foto menor que o lugar (zoom abaixo de 100%): não há corte para mostrar.
    if (!img || f.z < 1) {
      box.style.display = "none";
      return;
    }
    const s = photoSlot(img, f);
    const r = wholePhoto(s.slot, s.photo, f);
    box.style.display = "block";
    box.style.left = `${s.left + r.left * zoom}px`;
    box.style.top = `${s.top + r.top * zoom}px`;
    box.style.width = `${r.width * zoom}px`;
    box.style.height = `${r.height * zoom}px`;
  };
  // A cada redesenho e a cada rolagem do canvas, a foto apagada acompanha a moldura.
  useLayoutEffect(() => {
    if (!framing) return;
    const paint = () => paintWhole(currentFrame());
    paint();
    const later = requestAnimationFrame(paint);
    const canvas = canvasRef.current;
    canvas?.addEventListener("scroll", paint);
    return () => {
      cancelAnimationFrame(later);
      canvas?.removeEventListener("scroll", paint);
    };
  });

  /** Puxar um canto da foto: ela cresce dentro da moldura, com o canto oposto parado. */
  const startPhotoPull = (
    e: PointerEvent<HTMLElement>,
    corner: { sx: -1 | 1; sy: -1 | 1 }
  ) => {
    const img = frameImg();
    if (!img) return;
    e.preventDefault();
    e.stopPropagation();
    const f0 = currentFrame();
    const { photo, slot } = photoSlot(img, f0);
    const startX = e.clientX;
    const startY = e.clientY;
    let cur = f0;
    const move = (ev: globalThis.PointerEvent) => {
      cur = pullPhoto(
        slot,
        photo,
        f0,
        corner,
        (ev.clientX - startX) / zoom,
        (ev.clientY - startY) / zoom
      );
      paintFrame(img, cur);
      paintWhole(cur);
    };
    const up = () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
      window.removeEventListener("pointercancel", up);
      clearPaintedFrame(img);
      if (cur !== f0) commitFrame(cur);
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
    window.addEventListener("pointercancel", up);
  };

  /** "Soltar imagem": a foto sai da moldura e vira uma imagem solta no bloco, no mesmo lugar; a moldura fica vazia. */
  const detachPhoto = () => {
    const img = frameImg();
    const cell = img?.closest<HTMLElement>("[data-sb-frame]");
    const node = img?.closest<HTMLElement>("[data-block-id]");
    const id = node?.dataset.blockId;
    const field = cell?.dataset.sbFrame;
    if (!(img && cell && node && id && field)) return;
    const src = String(findBlock(siteRef.current, id)?.props[field] ?? "");
    const host =
      freeWrapOf(node)?.parentElement?.closest<HTMLElement>(
        "[data-block-id]"
      ) ?? node;
    const hostId = host.dataset.blockId;
    if (!(src && hostId)) return;
    const r = cell.getBoundingClientRect();
    const res = addFreeMedia(
      withoutPhotoFrame(
        updateBlockProps(siteRef.current, id, { [field]: "" }),
        id,
        pathWithin(img, node)
      ),
      hostId,
      src,
      dropPlace(
        // Um pouco para o lado, para se ver que saiu.
        { x: r.left + r.width / 2 + 24, y: r.top + r.height / 2 + 24 },
        host.getBoundingClientRect()
      )
    );
    if (!res.id) return;
    setFraming(null);
    edit(res.site, { id: res.id, kind: "Novo", label: "Soltou a imagem" });
    setSelectedId(res.id);
    setElPath("");
    setMulti(null);
    flash("Imagem solta. Arraste; parada em cima da moldura, ela volta.");
  };

  const clearPaintedFrame = (img: HTMLImageElement) => {
    for (const k of Object.keys(frameDecls({ x: 0, y: 0, z: 1 })))
      img.style.removeProperty(k);
    img.parentElement?.style.removeProperty("overflow");
  };

  const commitFrame = (f: Frame) => {
    if (!framing) return;
    const block = findBlock(siteRef.current, framing.blockId);
    if (!block) return;
    frameLive.current = f;
    edit(
      updateElementStyle(siteRef.current, framing.blockId, framing.path, {
        frame: isDefaultFrame(f) ? undefined : formatFrame(f),
      }),
      {
        id: framing.blockId,
        key: `frame:${framing.blockId}:${framing.path}`,
        label: `Enquadrou · ${labelOf(block.type)}`,
      }
    );
  };

  const currentFrame = (): Frame => {
    const block = framing ? findBlock(siteRef.current, framing.blockId) : null;
    return parseFrame(
      framing ? block?.elStyles?.[framing.path]?.frame : undefined
    );
  };

  const zoomFrame = (delta: number) => {
    const f = currentFrame();
    const z = Math.min(FRAME_ZOOM_MAX, Math.max(FRAME_ZOOM_MIN, f.z + delta));
    commitFrame({ ...f, z: Math.round(z * 100) / 100 });
  };

  /** Arrastar a foto dentro da moldura: acompanha o ponteiro e grava ao soltar. */
  const startFramePan = (e: PointerEvent<HTMLElement>) => {
    const img = frameImg();
    if (!img) return;
    e.preventDefault();
    const f0 = currentFrame();
    const w = img.offsetWidth || 1;
    const h = img.offsetHeight || 1;
    const nw = img.naturalWidth || w;
    const nh = img.naturalHeight || h;
    const fit = Math.max(w / nw, h / nh);
    // Quanto a foto anda (px) por unidade de x/y: parte do corte (`object-position`) + parte do zoom.
    const sensX = (w * (f0.z - 1) + f0.z * Math.max(0, nw * fit - w)) / 200;
    const sensY = (h * (f0.z - 1) + f0.z * Math.max(0, nh * fit - h)) / 200;
    const startX = e.clientX;
    const startY = e.clientY;
    let moved = false;
    let cur = f0;
    const move = (ev: globalThis.PointerEvent) => {
      const dx = (ev.clientX - startX) / zoom;
      const dy = (ev.clientY - startY) / zoom;
      if (!moved && Math.hypot(dx, dy) < 3) return;
      moved = true;
      document.body.style.cursor = "grabbing";
      cur = {
        ...f0,
        x: sensX > 0.01 ? Math.max(-100, Math.min(100, f0.x + dx / sensX)) : 0,
        y: sensY > 0.01 ? Math.max(-100, Math.min(100, f0.y + dy / sensY)) : 0,
      };
      paintFrame(img, cur);
      paintWhole(cur);
    };
    const up = () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
      window.removeEventListener("pointercancel", up);
      document.body.style.cursor = "";
      if (!moved) return;
      clearPaintedFrame(img);
      justDragged.current = true;
      setTimeout(() => {
        justDragged.current = false;
      }, 0);
      commitFrame(cur);
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
    window.addEventListener("pointercancel", up);
  };

  // Trocar de aparelho volta o zoom para "cabe na tela".
  useEffect(() => setUserZoom(null), [device]);

  /**
   * Zoom no conteúdo: pinça no trackpad (o Chrome/Edge/Firefox mandam Ctrl + roda; o Safari, eventos `gesture*`),
   * Ctrl + roda do mouse e pinça com dois dedos na tela (tablet/celular, arrastando os dois dedos também move). O ponto
   * sob os dedos fica no lugar. Durante o gesto o zoom vai direto na moldura (sem redesenhar o editor a cada
   * movimento) e as barras flutuantes somem; ao terminar, vira estado.
   */
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const root = canvas.closest<HTMLElement>(".sbe");
    let live: number | null = null;
    let commit: ReturnType<typeof setTimeout> | undefined;
    const zoomAt = (next: number, x: number, y: number) => {
      const frame = canvas.querySelector<HTMLElement>(".sbe-frame");
      if (!frame) return;
      const before = live ?? zoomRef.current;
      const after = clampCanvasZoom(next);
      if (after === before) return;
      const r0 = frame.getBoundingClientRect();
      frame.style.zoom = String(after);
      const r1 = frame.getBoundingClientRect();
      const { dx, dy } = anchorScroll({
        frameAfter: r1,
        frameBefore: r0,
        point: { x, y },
        zoomAfter: after,
        zoomBefore: before,
      });
      canvas.scrollLeft += dx;
      canvas.scrollTop += dy;
      live = after;
      root?.classList.add("sbe-zooming");
      clearTimeout(commit);
      commit = setTimeout(() => {
        root?.classList.remove("sbe-zooming");
        if (live !== null) setUserZoom(live);
        live = null;
      }, 180);
    };
    const current = () => live ?? zoomRef.current;

    const onWheel = (ev: WheelEvent) => {
      // Sem Ctrl a roda rola a página; enquadrando uma foto, a roda é o zoom da foto.
      if (!ev.ctrlKey || framingRef.current) return;
      ev.preventDefault();
      zoomAt(wheelZoom(current(), ev.deltaY), ev.clientX, ev.clientY);
    };

    // Safari (pinça no trackpad): `scale` é relativo ao começo do gesto.
    let gestureStart = 1;
    type GestureLike = Event & {
      clientX: number;
      clientY: number;
      scale: number;
    };
    const onGestureStart = (ev: Event) => {
      ev.preventDefault();
      gestureStart = current();
    };
    const onGestureChange = (ev: Event) => {
      ev.preventDefault();
      const g = ev as GestureLike;
      zoomAt(gestureStart * g.scale, g.clientX, g.clientY);
    };

    // Dois dedos na tela.
    let pinch: { d0: number; mx: number; my: number; z0: number } | null = null;
    const two = (ev: TouchEvent) => {
      const [a, b] = [ev.touches[0], ev.touches[1]];
      if (!(a && b)) return null;
      return {
        d: Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY),
        x: (a.clientX + b.clientX) / 2,
        y: (a.clientY + b.clientY) / 2,
      };
    };
    const onTouchStart = (ev: TouchEvent) => {
      const t = ev.touches.length === 2 ? two(ev) : null;
      if (!t) return;
      ev.preventDefault();
      pinch = { d0: t.d, mx: t.x, my: t.y, z0: current() };
    };
    const onTouchMove = (ev: TouchEvent) => {
      const t = pinch && ev.touches.length >= 2 ? two(ev) : null;
      if (!(pinch && t)) return;
      ev.preventDefault();
      // Arrastar os dois dedos também move a tela.
      canvas.scrollLeft -= t.x - pinch.mx;
      canvas.scrollTop -= t.y - pinch.my;
      pinch.mx = t.x;
      pinch.my = t.y;
      zoomAt(pinchZoom(pinch.z0, pinch.d0, t.d), t.x, t.y);
    };
    const onTouchEnd = (ev: TouchEvent) => {
      if (ev.touches.length < 2) pinch = null;
    };

    canvas.addEventListener("wheel", onWheel, { passive: false });
    canvas.addEventListener("gesturestart", onGestureStart);
    canvas.addEventListener("gesturechange", onGestureChange);
    canvas.addEventListener("touchstart", onTouchStart, { passive: false });
    canvas.addEventListener("touchmove", onTouchMove, { passive: false });
    canvas.addEventListener("touchend", onTouchEnd);
    canvas.addEventListener("touchcancel", onTouchEnd);
    return () => {
      clearTimeout(commit);
      root?.classList.remove("sbe-zooming");
      canvas.removeEventListener("wheel", onWheel);
      canvas.removeEventListener("gesturestart", onGestureStart);
      canvas.removeEventListener("gesturechange", onGestureChange);
      canvas.removeEventListener("touchstart", onTouchStart);
      canvas.removeEventListener("touchmove", onTouchMove);
      canvas.removeEventListener("touchend", onTouchEnd);
      canvas.removeEventListener("touchcancel", onTouchEnd);
    };
  }, []);

  /** Roda do mouse sobre a imagem enquadrada = zoom (precisa de listener não passivo). */
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!(framing && canvas)) return;
    const onWheel = (ev: WheelEvent) => {
      const img = frameImg();
      if (
        !(
          img &&
          imageAt(img.parentElement ?? img, ev.clientX, ev.clientY) === img
        )
      )
        return;
      ev.preventDefault();
      zoomFrame(-ev.deltaY * 0.003);
    };
    // A foto inteira apagada fica por cima do canvas: a roda nela também dá zoom.
    const over = photoRef.current;
    const onOver = (ev: WheelEvent) => {
      ev.preventDefault();
      zoomFrame(-ev.deltaY * 0.003);
    };
    canvas.addEventListener("wheel", onWheel, { passive: false });
    over?.addEventListener("wheel", onOver, { passive: false });
    return () => {
      canvas.removeEventListener("wheel", onWheel);
      over?.removeEventListener("wheel", onOver);
    };
  });

  /**
   * Duplo clique num texto: edita ali mesmo, no canvas. Enter ou clicar fora confirma; Esc cancela.
   * Só quando dá para saber qual campo do bloco guarda o texto (ver `inlineTextPatch`); senão avisa e deixa
   * a edição para o painel da direita, que já está aberto naquele campo.
   */
  const startInlineEdit = (
    e: MouseEvent<HTMLDivElement>,
    block: HTMLElement,
    opts: { caret: boolean; notify: boolean }
  ) => {
    const blockId = block.dataset.blockId;
    const found = blockId ? findBlock(siteRef.current, blockId) : undefined;
    const def = found ? getBlockDefinition(found.type) : undefined;
    // O texto clicado; por baixo de uma camada transparente (o link que cobre o card), é ele que se edita.
    const under = textAt(block, e.clientX, e.clientY);
    const from =
      under?.parentElement && !(e.target as Node).contains(under)
        ? under.parentElement
        : (e.target as HTMLElement);
    // Campos de formulário e a busca têm o próprio comportamento com o teclado.
    const typing = (n: Node | null | undefined) =>
      Boolean(
        n?.parentElement?.closest("input,select,textarea,.sb-header-search")
      );
    const hosts = textHosts(from, block).filter(
      h => !typing(h.firstChild ?? h)
    );
    if (
      !(blockId && found && def) ||
      (!hosts.length && !under) ||
      typing(under)
    )
      return;
    const post = route.kind === "post" ? route.post : undefined;
    // Cada candidato com o texto dele e as partes formatadas (a palavra em destaque muda junto, se outro campo a
    // guarda); fica o primeiro que algum campo guarda.
    // `text`: só um pedaço do texto do elemento (ver as partes, abaixo).
    const attempt = (el: HTMLElement, text?: string) => {
      const original = text ?? el.textContent ?? "";
      const pieces =
        text === undefined
          ? [...el.querySelectorAll("*")]
              .map(c => c.textContent ?? "")
              .filter(t => t.trim() && t.trim() !== original.trim())
          : [];
      const hint = {
        n: 0,
        // A moldura da mídia do post é o item; o campo da mídia se acha pela imagem ou vídeo que ela guarda.
        ...hintOf(
          el.classList.contains("sb-post-media")
            ? (el.querySelector(MEDIA_IN_FRAME) ?? el)
            : el,
          basePath,
          { x: e.clientX, y: e.clientY }
        ),
        ...(text === undefined ? {} : { value: text }),
      };
      const target = (
        site: Site,
        props: Record<string, unknown>,
        text: string
      ) =>
        inlineTarget({
          currentPost: post,
          defaults: def.defaults,
          fields: def.fields,
          hint,
          newText: text,
          oldText: original,
          pieces,
          props,
          site,
        });
      return target(siteRef.current, found.props, original)
        ? { el, original, target }
        : null;
    };
    type Found = NonNullable<ReturnType<typeof attempt>>;
    // Texto que nenhum campo guarda inteiro (parte de um campo, uma linha dele, um de vários iguais): a sonda desenha
    // o bloco fora da tela trocando cada candidato e vê qual muda o texto clicado.
    const probed = (node: Text): Found["target"] | null => {
      const live = node.parentElement?.closest<HTMLElement>("[data-block-id]");
      if (live?.dataset.blockId !== blockId) return null;
      const hits = probeText(
        siteRef.current,
        { basePath, metrics, path },
        blockId,
        live,
        node
      );
      // Frase com mais de um campo: grava no único cujo pedaço recebeu a edição (o resto ficou igual).
      return hits
        ? (site: Site, _props: Record<string, unknown>, text: string) => {
            const ok = hits.flatMap(h => {
              const t = probeTarget(site, blockId, h, text);
              return t ? [t] : [];
            });
            return ok.length === 1 ? (ok[0] ?? null) : null;
          }
        : null;
    };
    const inClick = (n: Node) =>
      under
        ? n === under || n.contains(under)
        : n === e.target || n.contains(e.target as Node);
    const host = hosts[0];
    let chosen: Found | null = host ? attempt(host) : null;
    // Texto de campos diferentes lado a lado (o título e, num `<em>`, o destaque guardado em outro campo): cada nó
    // de dentro é uma parte; o texto todo fica editável e a edição vale para a parte em que caiu.
    let parts: { node: Node; target: Found["target"] | null }[] = [];
    if (host && !chosen) {
      parts = [...host.childNodes].map(node => ({
        node,
        target: squash(node.textContent ?? "")
          ? ((node.nodeType === Node.ELEMENT_NODE
              ? attempt(node as HTMLElement)
              : attempt(host, node.textContent ?? "")
            )?.target ?? null)
          : null,
      }));
      const clicked = parts.find(p => inClick(p.node));
      if (
        clicked &&
        !clicked.target &&
        under &&
        squash(clicked.node.textContent ?? "") === squash(under.data)
      )
        clicked.target = probed(under);
      if (
        parts.filter(p => squash(p.node.textContent ?? "")).length > 1 &&
        (clicked ? clicked.target : parts.some(p => p.target))
      )
        chosen = {
          el: host,
          original: host.textContent ?? "",
          target: () => null,
        };
      else parts = [];
    }
    for (const h of hosts.slice(1)) {
      if (chosen) break;
      chosen = attempt(h);
    }
    const alone = !chosen && under?.parentElement ? probed(under) : null;
    if (alone && under?.parentElement) {
      const h = under.parentElement;
      parts = [...h.childNodes].map(node => ({
        node,
        target: node === under ? alone : null,
      }));
      chosen = { el: h, original: h.textContent ?? "", target: () => null };
    }
    if (!chosen) {
      if (opts.notify) {
        e.preventDefault();
        flash(
          layoutRef.current === "dock"
            ? "Esse texto é automático ou vem de mais de um lugar. Veja no painel da direita."
            : "Esse texto é automático ou vem de mais de um lugar. Veja no painel Editar."
        );
      }
      return;
    }
    const { el, original, target } = chosen;
    e.preventDefault();
    clearHover();
    const snap = snapDom(el);
    // O elemento mostra quebras de linha (`white-space: pre-line`…)? Então o texto colado em parágrafos, ou com
    // Shift+Enter, grava com as quebras; senão elas sumiriam na tela e o texto é juntado numa linha, como antes.
    const keepLines = /^(pre|break-spaces)/.test(
      el.ownerDocument.defaultView?.getComputedStyle(el).whiteSpace ?? ""
    );
    const clean = (v: string) => (keepLines ? textLines(v) : squash(v));
    el.contentEditable = "plaintext-only";
    if (el.contentEditable !== "plaintext-only") el.contentEditable = "true";
    el.setAttribute("data-sbe-editing", "");
    // Onde caiu o clique (no meio da frase, por exemplo) fica o cursor; sem ponto, o texto vem todo selecionado.
    const doc = el.ownerDocument;
    let caret: Range | null = null;
    if (opts.caret) {
      const at = doc.caretPositionFromPoint?.(e.clientX, e.clientY);
      if (at && el.contains(at.offsetNode)) {
        caret = doc.createRange();
        caret.setStart(at.offsetNode, at.offset);
      } else {
        const r = doc.caretRangeFromPoint?.(e.clientX, e.clientY);
        if (r && el.contains(r.startContainer)) caret = r;
      }
      // Texto por baixo de uma camada: o navegador põe o cursor na camada; aqui ele vai para o texto.
      if (!caret && under && el.contains(under)) {
        caret = doc.createRange();
        caret.setStart(under, offsetAt(under, e.clientX, e.clientY));
      }
      caret?.collapse(true);
    }
    el.focus();
    const range = caret ?? doc.createRange();
    // Com partes, o duplo clique seleciona só a parte clicada: digitar por cima de tudo misturaria os campos.
    const picked = parts.find(p => p.target && inClick(p.node));
    if (!caret) range.selectNodeContents(picked?.node ?? el);
    const sel = doc.defaultView?.getSelection();
    sel?.removeAllRanges();
    sel?.addRange(range);

    let done = false;
    const finish = (commit: boolean) => {
      if (done) return;
      done = true;
      el.removeEventListener("blur", onBlur);
      el.removeEventListener("keydown", onKey);
      // `innerText` conta as quebras do jeito que aparecem (o colar pode criar `<br>`); `textContent` as perderia. Sem
      // o `text-transform` do tema: um rótulo em maiúsculas na tela grava como foi escrito.
      // Com partes, o texto delas (`textContent`, como as partes guardam): o `innerText` deixa de fora o que está
      // escondido e as compararia errado.
      el.setAttribute("data-sbe-raw", "");
      const typed = parts.length
        ? squash(el.textContent ?? "")
        : clean(el.innerText ?? el.textContent ?? "");
      el.removeAttribute("data-sbe-raw");
      // Texto de cada parte agora, se o navegador manteve os nós dela.
      const after =
        parts.length > 0 &&
        el.childNodes.length === parts.length &&
        parts.every((p, i) => el.childNodes[i] === p.node)
          ? parts.map(p => p.node.textContent ?? "")
          : undefined;
      el.removeAttribute("contenteditable");
      el.removeAttribute("data-sbe-editing");
      inlineEdit.current = null;
      // O texto não fica marcado: com ele marcado, o Ctrl+C copiava as letras em vez do item.
      const marked = doc.defaultView?.getSelection();
      if (marked?.anchorNode && el.contains(marked.anchorNode))
        marked.removeAllRanges();
      setEditEnded(n => n + 1);
      // O React ainda guarda os nós de antes: o canvas volta a eles (texto e partes formatadas) para ele atualizar do
      // jeito dele. Se não der, o jeito seguro é refazer o canvas.
      try {
        restoreDom(snap);
      } catch {
        setFrameKey(k => k + 1);
      }
      if (
        !commit ||
        !typed ||
        typed === (parts.length ? squash(original) : clean(original))
      )
        return;
      const now = siteRef.current;
      const current = findBlock(now, blockId);
      if (!current) return;
      let where: InlineTarget | null;
      let label = typed;
      if (parts.length > 0) {
        const hits = editedParts(
          snap.kids.map(k => k.node.textContent ?? ""),
          typed,
          after
        ).filter(h => parts[h.index]?.target);
        const hit = hits.length === 1 ? hits[0] : undefined;
        where = hit
          ? (parts[hit.index]?.target?.(now, current.props, hit.text) ?? null)
          : null;
        // Uma parte só pode ficar vazia (o destaque apagado); o resto do texto continua na tela.
        if (hit && !hit.text && where?.kind !== "block") where = null;
        if (!where) {
          const panel =
            layoutRef.current === "dock"
              ? "painel da direita"
              : "painel Editar";
          const before = hit
            ? squash(snap.kids[hit.index]?.node.textContent ?? "")
            : "";
          flash(
            hit && /\d/.test(before) && !/\p{L}/u.test(before)
              ? "Esse número aceita só números."
              : `Edite uma parte do texto por vez, ou pelo ${panel}.`
          );
          return;
        }
        label = hit?.text || typed;
      } else where = target(now, current.props, typed);
      if (!where) return;
      const key = `inline:${blockId}:${squash(original)}`;
      if (where.kind === "block") {
        edit(updateBlockProps(now, blockId, where.patch), {
          id: blockId,
          key,
          kind: "Editado",
          label: `Texto · ${labelOf(current.type)}`,
        });
      } else if (where.kind === "post") {
        edit(updatePost(now, where.id, where.patch), {
          key,
          kind: "Editado",
          label: `${where.what} do post · ${label}`,
        });
      } else if (where.kind === "category") {
        edit(renameCategory(now, where.id, where.name), {
          key,
          kind: "Editado",
          label: `Categoria · ${label}`,
        });
      } else if (where.kind === "page") {
        edit(updatePage(now, where.id, { title: where.title }), {
          key,
          label: `Renomeou a página · ${where.title}`,
        });
      } else if (where.kind === "theme") {
        edit(setTheme(now, where.patch), {
          key,
          label: "Configurações do site",
        });
      } else if (where.kind === "site") {
        edit(
          { ...now, name: where.name },
          { key: "site-name", label: "Nome do site" }
        );
      } else {
        edit(setMenu(now, where.menu), {
          key,
          kind: "Editado",
          label: "Menu do site",
        });
      }
    };
    const onBlur = () => finish(true);
    const onKey = (ev: globalThis.KeyboardEvent) => {
      if (ev.key === " " && el.closest("button")) {
        ev.preventDefault();
        doc.execCommand("insertText", false, " ");
        return;
      }
      if (ev.key !== "Enter" && ev.key !== "Escape") return;
      // Shift+Enter num texto que mostra quebras: nova linha (Enter sozinho confirma).
      if (ev.key === "Enter" && ev.shiftKey && keepLines) return;
      ev.preventDefault();
      ev.stopPropagation();
      finish(ev.key === "Enter");
      el.blur();
    };
    el.addEventListener("blur", onBlur);
    el.addEventListener("keydown", onKey);
    inlineEdit.current = { el, finish };
  };

  useEffect(() => {
    const id = writeNext.current;
    const block = id ? blockEl(id) : null;
    const el = block?.querySelector<HTMLElement>(".sb-tb > *");
    if (!(block && el)) return;
    writeNext.current = null;
    const r = el.getBoundingClientRect();
    startInlineEdit(
      {
        clientX: r.left + r.width / 2,
        clientY: r.top + r.height / 2,
        preventDefault: () => undefined,
        target: el,
      } as unknown as MouseEvent<HTMLDivElement>,
      block,
      { caret: false, notify: false }
    );
  });

  const onCanvasDoubleClick = (e: MouseEvent<HTMLDivElement>) => {
    if (lockedForPosts(e.target)) {
      e.preventDefault();
      e.stopPropagation();
      return;
    }
    if (handActive || inlineEdit.current?.el.contains(e.target as Node)) return;
    const target = e.target as HTMLElement;
    const block = target.closest<HTMLElement>("[data-block-id]");
    const el = block ? imageAt(block, e.clientX, e.clientY) : null;
    // Dois cliques num texto: escreve ali, com o cursor onde o clique caiu (para acrescentar ou apagar).
    if (block && !el && !target.closest("img")) {
      startInlineEdit(e, block, { caret: true, notify: true });
      return;
    }
    if (!(block?.dataset.blockId && el)) return;
    const path = pathWithin(el, block);
    if (!path) return;
    e.preventDefault();
    select(block.dataset.blockId);
    setElPath(path);
    setElName("imagem");
    setFraming({ blockId: block.dataset.blockId, path });
  };

  /** Mãozinha: arrastar o canvas rola a tela na direção do arrasto. */
  const startPan = (e: PointerEvent<HTMLDivElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    e.preventDefault();
    const x = e.clientX;
    const y = e.clientY;
    const left = canvas.scrollLeft;
    const top = canvas.scrollTop;
    canvas.classList.add("panning");
    const move = (ev: globalThis.PointerEvent) => {
      canvas.scrollLeft = left - (ev.clientX - x);
      canvas.scrollTop = top - (ev.clientY - y);
    };
    const up = () => {
      canvas.classList.remove("panning");
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
      window.removeEventListener("pointercancel", up);
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
    window.addEventListener("pointercancel", up);
  };

  const onMovePointerDown = (e: PointerEvent<HTMLDivElement>) => {
    // Arrastar a partir de um espaço vazio (fundo de card/seção, ou fora da página) marca uma área de seleção.
    if (
      e.button === 0 &&
      !(e.ctrlKey || e.metaKey) &&
      pressOnBackground(e.target as HTMLElement, e.clientX, e.clientY)
    ) {
      startMarquee(e);
      return;
    }
    // Movimento livre em qualquer aparelho: no tablet e no celular ele vale só naquele aparelho (`setMoveDevice`).
    if (dragMode === "free") startFreeMove(e);
    else startSortMove(e, (dragMode === "block") !== e.shiftKey);
  };

  /**
   * O ponto apertado é "fundo"? Fora da página, ou um contêiner sem texto próprio nem fundo/borda (o espaço vazio de
   * uma seção ou de um card transparente). Texto, imagem, link, botão, forma, caixa pintada (`paintedShape`) e item
   * solto não são fundo: arrastar neles move. O que já está selecionado (e a moldura dele) também move.
   */
  /**
   * Seleção múltipla agarrada: o item da seleção que contém `target` (o texto de dentro de um card selecionado conta
   * como o card) ou, entre os itens, o ponto dentro da moldura que envolve todos. `null` = fora da seleção.
   */
  const multiGrab = (target: HTMLElement, x: number, y: number) => {
    if (!(multiPaths && selectedId)) return null;
    const node = blockEl(selectedId);
    if (!node?.contains(target)) return null;
    const primary = multiPaths.find(p => elementAt(node, p)?.contains(target));
    const r = primary ? null : memberRect(node, multiPaths);
    const inside =
      r &&
      x >= r.left &&
      x <= r.left + r.width &&
      y >= r.top &&
      y <= r.top + r.height;
    return primary || inside
      ? { node, paths: multiPaths, primary: primary ?? multiPaths[0] }
      : null;
  };

  const pressOnBackground = (
    target: HTMLElement,
    x: number,
    y: number
  ): boolean => {
    const canvas = canvasRef.current;
    if (!canvas?.contains(target) || target.closest(".sbe-mediabox, .sbq-bar"))
      return false;
    const frame = target.closest(".sbe-frame");
    if (!frame) return true;
    if (
      target.closest(".sb-free, .sb-header .sb-logo, .sb-header .sb-logo-img")
    )
      return false;
    const block = selectedId ? blockEl(selectedId) : null;
    const sel = block && elPath ? elementAt(block, elPath) : block;
    // Área invisível selecionada que cobre quase o bloco todo: o vazio dela é o fundo da seção (dali o arrasto marca
    // uma área, como no Canva) — antes arrastar ali levava a área inteira, com tudo dentro, para longe.
    const wideClear =
      sel &&
      block &&
      sel !== block &&
      !showsOwnBox(getComputedStyle(sel)) &&
      (() => {
        const a = sel.getBoundingClientRect();
        const b = block.getBoundingClientRect();
        return a.width * a.height >= 0.8 * b.width * b.height;
      })();
    if (!wideClear && (sel?.contains(target) || inSelectedFrame(target, x, y)))
      return false;
    if (multiGrab(target, x, y)) return false;
    if (pickElement(target, null, false) !== target) return false;
    if (paintedShape(target)) return false;
    if (
      target.matches(
        "img,video,iframe,svg,svg *,input,textarea,select,button,a,canvas,.sb-fig"
      ) ||
      isEmptyImage(target as Element)
    )
      return false;
    if (!target.firstElementChild) return false;
    const ownText = Array.from(target.childNodes).some(
      n => n.nodeType === Node.TEXT_NODE && (n.textContent ?? "").trim()
    );
    return !ownText;
  };

  /** Itens de `block` que cabem inteiros no retângulo (px de tela): os de fora de tudo (o de dentro vai junto). */
  const itemsInside = (
    block: HTMLElement,
    r: { bottom: number; left: number; right: number; top: number }
  ): string[] => {
    const paths: string[] = [];
    for (const el of Array.from(block.querySelectorAll<HTMLElement>("*"))) {
      if (["STYLE", "SCRIPT", "LINK", "BR"].includes(el.tagName)) continue;
      if (el.closest("[data-block-id]") !== block) continue;
      const b = el.getBoundingClientRect();
      if (b.width < 3 || b.height < 3) continue;
      if (
        b.left < r.left - 1 ||
        b.right > r.right + 1 ||
        b.top < r.top - 1 ||
        b.bottom > r.bottom + 1
      )
        continue;
      const item = pickElement(el) ?? el;
      const path = pathWithin(item, block);
      if (path) paths.push(path);
    }
    return normalizeMembers(paths);
  };

  /**
   * Seleção por área, como no Canva: arraste a partir de um espaço vazio e solte; o que ficou inteiro dentro do
   * retângulo é selecionado (no bloco onde o arrasto começou; fora da página, no bloco com mais itens dentro).
   * Shift soma à seleção que já existe.
   */
  const startMarquee = (e: PointerEvent<HTMLDivElement>) => {
    const box = marqueeRef.current;
    if (!box) return;
    const x0 = e.clientX;
    const y0 = e.clientY;
    const additive = e.shiftKey;
    const startTarget = e.target as HTMLElement;
    let startBlock = startTarget.closest<HTMLElement>(
      ".sbe-frame [data-block-id]"
    );
    for (
      let w = freeWrapOf(startBlock);
      startBlock && w;
      w = freeWrapOf(startBlock)
    )
      startBlock =
        w.parentElement?.closest<HTMLElement>("[data-block-id]") ?? null;
    let rect = { bottom: y0, left: x0, right: x0, top: y0 };
    let started = false;
    const move = (ev: globalThis.PointerEvent) => {
      if (!started) {
        if (Math.hypot(ev.clientX - x0, ev.clientY - y0) < 5) return;
        started = true;
        document.body.style.userSelect = "none";
        box.style.display = "block";
      }
      rect = {
        bottom: Math.max(y0, ev.clientY),
        left: Math.min(x0, ev.clientX),
        right: Math.max(x0, ev.clientX),
        top: Math.min(y0, ev.clientY),
      };
      box.style.left = `${rect.left}px`;
      box.style.top = `${rect.top}px`;
      box.style.width = `${rect.right - rect.left}px`;
      box.style.height = `${rect.bottom - rect.top}px`;
    };
    const up = () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
      window.removeEventListener("pointercancel", up);
      if (!started) return;
      box.style.display = "none";
      document.body.style.userSelect = "";
      justDragged.current = true;
      setTimeout(() => {
        justDragged.current = false;
      }, 0);
      // Bloco: o do começo do arrasto; fora da página, o que tem mais itens dentro do retângulo.
      let block = startBlock;
      let paths = block ? itemsInside(block, rect) : [];
      if (!block) {
        for (const b of Array.from(
          canvasRef.current?.querySelectorAll<HTMLElement>(
            ".sbe-frame [data-block-id]"
          ) ?? []
        )) {
          if (freeWrapOf(b)) continue;
          const found = itemsInside(b, rect);
          if (found.length > paths.length) {
            block = b;
            paths = found;
          }
        }
      }
      const id = block?.dataset.blockId;
      if (!(block && id)) {
        setSelectedId(null);
        return;
      }
      if (additive && multiPaths && id === selectedId)
        paths = normalizeMembers([...multiPaths, ...paths]);
      else if (additive && elPath && id === selectedId)
        paths = normalizeMembers([elPath, ...paths]);
      if (paths.length === 0) {
        setSelectedId(null);
        return;
      }
      if (paths.length === 1) {
        const only = paths[0] as string;
        const el = elementAt(block, only);
        select(id);
        setElPath(only);
        setElName(el ? elementLabel(el, only) : "");
        return;
      }
      selectMany(block, paths);
      flash(
        `${paths.length} itens selecionados. Arraste para mover juntos · Ctrl+G agrupa · Ctrl+D duplica · Ctrl+C copia · Delete exclui.`
      );
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
    window.addEventListener("pointercancel", up);
  };

  /** Lugar livre para a cópia de `els` (partes do bloco `node`, ou um item solto dele): ver `findCopyRoom`. */
  const roomFor = (
    node: HTMLElement,
    els: HTMLElement[],
    opened?: HTMLElement | null
  ) =>
    // Celular e tablet: o item solto fica no fluxo do bloco, não por cima.
    device === "desktop"
      ? findCopyRoom(node, els, {
          opened,
          pathOf: el => pathWithin(el, node),
          zoom,
        })
      : null;

  /** Bloco inteiro: a cópia entra logo abaixo; a de um item solto, logo embaixo dele, com um espacinho. */
  const duplicateWhole = () => {
    if (!selected) return;
    const res = duplicateBlock(site, selected.id);
    if (!res.id) return;
    let next = res.site;
    const wrap = freeWrapOf(blockEl(selected.id));
    const host = wrap?.parentElement;
    if (selected.place && wrap && host) {
      const hr = host.getBoundingClientRect();
      const r = wrap.getBoundingClientRect();
      const kept = selected.reserve;
      const room = roomFor(
        host,
        [wrap],
        kept ? elementAt(host, kept.path) : null
      );
      const at = room
        ? cleanPlace({
            ...selected.place,
            x: selected.place.x + (room.dx / hr.width) * 100,
            y: ((r.top - hr.top + room.dy) / room.hostAfter) * 100,
          })
        : undefined;
      next = setBlockPlace(next, res.id, at ?? shiftPlace(selected.place, hr));
      // A cópia não herda o espaço aberto para o original: abre o dela, se precisou.
      next = releaseReserve(next, res.id, 0);
      if (room?.margin)
        next = reserveFreeSpace(
          next,
          res.id,
          { add: room.add, ...room.margin },
          hr.height / zoom
        );
    }
    edit(next, {
      id: res.id,
      kind: "Novo",
      label: `Duplicou · ${labelOf(selected.type)}`,
    });
    setSelectedId(res.id);
    setElPath("");
    setMulti(null);
    if (selected.place) suggestSeats(res.id);
  };

  /**
   * Ctrl+D, o "Duplicar" da barra e o do painel: duplica o que estiver selecionado, seja o que for. Sem item, o bloco
   * inteiro. Com itens: o item de lista que ele é (ou de que faz parte) entra de novo na lista; um card de post
   * duplica o post; um link do menu duplica o item do menu; qualquer outra parte do modelo (título, foto, botão,
   * quadro) vira uma cópia solta no mesmo bloco, um pouco deslocada, para arrastar e editar. Tudo num Ctrl+Z.
   */
  const duplicateSelection = () => {
    if (!selected) return;
    const paths = multiPaths ?? (elPath ? [elPath] : []);
    const node = blockEl(selected.id);
    const def = getBlockDefinition(selected.type);
    // Bloco inteiro, a parte de fora do bloco (o caminho sem ponto é a seção dele) ou algo dentro de um item solto.
    if (
      !(node && def) ||
      selected.place ||
      paths.length === 0 ||
      paths.every(p => !p.includes("."))
    ) {
      duplicateWhole();
      return;
    }
    const stored = (key: string) => selected.props[key] ?? def.defaults[key];
    const listLength = (key: string) => {
      const v = stored(key);
      return Array.isArray(v) ? v.length : -1;
    };
    const siblingsOf = (el: HTMLElement) =>
      el.parentElement
        ? Array.from(el.parentElement.children).filter(
            c => !["LINK", "SCRIPT", "STYLE"].includes(c.tagName)
          )
        : [];
    const countField = def.fields.find(
      f => f.key === "limit" && f.kind === "number"
    );
    const inHeader = rootOf(site, selected.id) === "header";
    // Todos os elementos do bloco (sem os itens soltos): a cópia solta oculta os que não são a parte copiada.
    const all: string[] = [];
    for (const el of Array.from(node.querySelectorAll<HTMLElement>("*"))) {
      if (["STYLE", "SCRIPT", "LINK"].includes(el.tagName)) continue;
      if (el.closest(".sb-free") && node.contains(el.closest(".sb-free")))
        continue;
      const p = pathWithin(el, node);
      if (p) all.push(p);
    }

    const items: { index: number; key: string }[] = [];
    const itemPaths: string[] = [];
    const posts: string[] = [];
    const menuLinks: { href?: string; label: string }[] = [];
    const loose: string[] = [];
    for (const path of paths) {
      const el = elementAt(node, path);
      if (!el) continue;
      const hint = hintOf(el, basePath);
      const matches = matchItem(def.fields, selected.props, def.defaults, {
        ...hint,
        n: 0,
      });
      // Item de lista do bloco (ele ou o item de que ele faz parte): o mais de dentro que bate em posição e tamanho.
      const listed = matches.flatMap(m =>
        m.kind === "item" ? [{ index: m.index, key: m.field.key }] : []
      );
      let item: { index: number; key: string; path: string } | undefined;
      for (let a: HTMLElement | null = el; a && a !== node && !item; ) {
        const sibs = siblingsOf(a);
        const pos = sibs.indexOf(a);
        const hit = listed.find(
          m => m.index === pos && listLength(m.key) === sibs.length
        );
        if (hit) item = { ...hit, path: pathWithin(a, node) };
        a = a.parentElement;
      }
      if (item) {
        if (!items.some(i => i.key === item.key && i.index === item.index)) {
          items.push({ index: item.index, key: item.key });
          itemPaths.push(item.path);
        }
        continue;
      }
      // Card de uma lista que vem dos posts: duplica o post (a cópia aparece logo abaixo dele).
      const card = el.closest("[data-repeat-list] > *");
      const post =
        card && node.contains(card) && countField && hint.itemHref
          ? site.posts.find(p => postPath(p) === hint.itemHref)
          : undefined;
      if (post) {
        if (!posts.includes(post.id)) posts.push(post.id);
        continue;
      }
      // Link do menu do site (no cabeçalho ou numa barra de navegação).
      const link = el.closest("a");
      if (link && node.contains(link) && (inHeader || link.closest("nav"))) {
        const label = squash(link.textContent ?? "");
        const href = hintOf(link, basePath).href;
        if (duplicateMenuItem(site.menu, label, href)) {
          menuLinks.push({ href, label });
          continue;
        }
      }
      const whole = pathWithin(textAround(el, node), node);
      if (!loose.includes(whole)) loose.push(whole);
    }

    let next = site;
    const done: string[] = [];
    if (items.length) {
      next = updateBlockProps(
        next,
        selected.id,
        duplicateItemsPatch(stored, items)
      );
      done.push(items.length === 1 ? "1 item" : `${items.length} itens`);
    }
    if (posts.length) {
      let count = Number(selected.props.limit ?? def.defaults.limit ?? 0);
      for (const id of posts) {
        const copy = duplicatePost(next, id);
        if (!copy) continue;
        next = copy.site;
        count++;
      }
      if (count > 0)
        next = updateBlockProps(next, selected.id, { limit: count });
      done.push(posts.length === 1 ? "1 post" : `${posts.length} posts`);
    }
    for (const { href, label } of menuLinks) {
      const menu = duplicateMenuItem(next.menu, label, href);
      if (menu) next = setMenu(next, menu);
    }
    if (menuLinks.length)
      done.push(
        menuLinks.length === 1
          ? "1 item do menu"
          : `${menuLinks.length} itens do menu`
      );
    const hostBox = node.getBoundingClientRect();
    // No computador a cópia entra logo embaixo do original, e o que vem depois desce (`Block.reserve`).
    const looseEls = loose.flatMap(p => elementAt(node, p) ?? []);
    const wake = calmHover(looseEls, node);
    const room = roomFor(node, looseEls);
    const looseIds: string[] = [];
    for (const path of loose) {
      const el = elementAt(node, path);
      const r = el?.getBoundingClientRect();
      const place = r
        ? room
          ? loosePlace(
              {
                height: r.height,
                left: r.left + room.dx,
                top: r.top + room.dy,
                // Folga do arredondamento (uma casa da %): sem ela a última palavra do título caía para outra linha.
                width: r.width + 1.5 * zoom,
              },
              {
                height: room.hostAfter,
                left: hostBox.left,
                top: hostBox.top,
                width: hostBox.width,
              },
              0
            )
          : loosePlace(r, hostBox)
        : undefined;
      if (!(el && place)) continue;
      const res = addFreeBlock(
        next,
        selected.id,
        cutoutBlock(selected, path, all, looseLook(el), besideText(el, node)),
        place
      );
      if (!res.id) continue;
      next = res.site;
      looseIds.push(res.id);
    }
    wake();
    const [firstLoose] = looseIds;
    if (room?.margin && firstLoose)
      next = reserveFreeSpace(
        next,
        firstLoose,
        { add: room.add, ...room.margin },
        hostBox.height / zoom,
        looseIds
      );
    if (looseIds.length)
      done.push(
        looseIds.length === 1
          ? "1 cópia solta"
          : `${looseIds.length} cópias soltas`
      );
    if (next === site) {
      flash("Não deu para duplicar isto. Selecione o bloco e use Ctrl+D.");
      return;
    }
    edit(next, {
      id: selected.id,
      kind: "Novo",
      label: `Duplicou ${done.join(", ")} · ${labelOf(selected.type)}`,
    });
    // A cópia fica selecionada: a solta para arrastar; o item de lista, no lugar dele (logo depois do original).
    const [onlyLoose] = looseIds;
    const [onlyItem] = itemPaths;
    if (paths.length === 1 && onlyLoose) {
      select(onlyLoose);
      suggestSeats(onlyLoose);
      flash(
        room?.margin
          ? "Cópia criada logo abaixo do original. Arraste para onde quiser: o espaço aberto fecha sozinho."
          : room
            ? "Cópia criada ao lado do original. Arraste para onde quiser."
            : "Cópia criada: arraste para onde quiser. Clique nela de novo para editar o texto."
      );
    } else if (paths.length === 1 && onlyItem) {
      const cut = onlyItem.lastIndexOf(".");
      const copyPath = `${onlyItem.slice(0, cut + 1)}${Number(onlyItem.slice(cut + 1)) + 1}`;
      setMulti(null);
      setElPath(copyPath);
      flash("Duplicado: a cópia entrou logo depois do original.");
    } else {
      setMulti(null);
      flash(
        paths.length === 1 && posts.length
          ? "Post duplicado: a cópia aparece logo depois dele e já está nos seus posts para editar."
          : paths.length === 1 && menuLinks.length
            ? "Item do menu duplicado (o menu é o mesmo em todas as páginas)."
            : `Duplicado: ${done.join(", ")}.`
      );
    }
  };

  const duplicateRef = useRef(duplicateSelection);
  duplicateRef.current = duplicateSelection;

  /** Setas do teclado empurram o item selecionado (Shift = 10 px). */
  const nudge = (dx: number, dy: number) => {
    if (!selectedId) return;
    const block = findBlock(site, selectedId);
    const node = blockEl(selectedId);
    if (!(block && node)) return;
    if (multiPaths) {
      shiftMembers(node, multiPaths, dx, dy, `nudge:${selectedId}:group`);
      return;
    }
    const host = freeWrapOf(node)?.parentElement;
    if (block.place && !elPath && host) {
      edit(
        setBlockPlace(
          site,
          block.id,
          movePlace(
            block.place,
            dx * zoom,
            dy * zoom,
            host.getBoundingClientRect()
          )
        ),
        {
          id: block.id,
          key: `nudge:${block.id}`,
          label: "Moveu · Mídia solta",
        }
      );
      return;
    }
    const target = elPath ? elementAt(node, elPath) : node;
    const base = parseTranslate(savedTranslate(block, elPath));
    const inline = target
      ? getComputedStyle(target).display === "inline"
      : false;
    const kids = target ? stayingKids(node, [target]) : [];
    if (target && kids.length) {
      const d = screenShift(target, base, { x: base.x + dx, y: base.y + dy });
      aimKids(kids, d.x, d.y);
    }
    commitOffset(
      selectedId,
      elPath,
      base.x + dx,
      base.y + dy,
      inline,
      `nudge:${selectedId}:${elPath}`,
      kids
    );
  };

  /** Arrastar a logo do cabeçalho na horizontal: grava `logoX` (% da largura da barra). */
  const onLogoPointerDown = (e: PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0) return;
    const logo = (e.target as HTMLElement).closest<HTMLElement>(
      ".sb-header .sb-logo, .sb-header .sb-logo-img"
    );
    const imgItem = logo?.classList.contains("sb-logo-img") ?? false;
    const bar = logo?.closest<HTMLElement>(".sb-header");
    const id = bar?.closest<HTMLElement>("[data-block-id]")?.dataset.blockId;
    if (!(logo && bar && id)) return;
    e.preventDefault();
    const startRect = logo.getBoundingClientRect();
    const grab = e.clientX - (startRect.left + startRect.width / 2);
    // A posição é em % da área de conteúdo (a barra menos o recuo lateral), não da tela inteira.
    const area = () => {
      const b = bar.getBoundingClientRect();
      const scale = bar.offsetWidth ? b.width / bar.offsetWidth : 1;
      const pad = Number.parseFloat(getComputedStyle(bar).paddingLeft) * scale;
      return { left: b.left + pad, width: b.width - 2 * pad };
    };
    if (area().width <= 0) return;
    const half = (startRect.width / 2 / area().width) * 100;
    let pct = Number.NaN;
    const move = (ev: globalThis.PointerEvent) => {
      const a = area();
      const raw = ((ev.clientX - grab - a.left) / a.width) * 100;
      pct = Math.round(Math.min(100 - half, Math.max(half, raw)) * 10) / 10;
      bar.style.setProperty(imgItem ? "--sb-ix" : "--sb-lx", String(pct / 100));
    };
    const up = () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
      window.removeEventListener("pointercancel", up);
      if (Number.isNaN(pct)) return;
      const prop = imgItem ? "imgX" : "logoX";
      edit(updateBlockProps(siteRef.current, id, { [prop]: pct }), {
        id,
        key: `${prop}:${id}`,
        label: imgItem ? "Moveu a logo" : "Moveu o nome",
      });
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
    window.addEventListener("pointercancel", up);
  };

  // Contorno em overlay: o fundo dos blocos filhos cobriria um outline no próprio bloco.
  /** Cantos do elemento para os contornos do editor acompanharem (um círculo tem contorno redondo, sem canto quadrado). */
  const radiusOf = (el: HTMLElement) => {
    const r = getComputedStyle(el).borderTopLeftRadius;
    return r.endsWith("%") ? r : `${(Number.parseFloat(r) || 0) * zoom}px`;
  };

  /**
   * Área do carrossel sob o mouse: contorno tracejado em volta dele e o botão que seleciona ele inteiro (os cartões
   * cobrem tudo, então não sobrava onde clicar).
   */
  const areaRef = useRef<HTMLElement | null>(null);
  const areaBoxRef = useRef<HTMLDivElement | null>(null);
  const areaTagRef = useRef<HTMLButtonElement | null>(null);
  const areaHide = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const paintArea = () => {
    const box = areaBoxRef.current;
    const tag = areaTagRef.current;
    const view = canvasRef.current?.getBoundingClientRect();
    if (!(box && tag)) return;
    const el = areaRef.current;
    const r = el?.isConnected ? el.getBoundingClientRect() : null;
    const block = el?.closest<HTMLElement>("[data-block-id]");
    if (
      !(r && view) ||
      el === selectedItemEl() ||
      (el &&
        block &&
        block.dataset.blockId === selectedId &&
        !elPath &&
        fillsBlock(el, block)) ||
      r.bottom < view.top + 24 ||
      r.top > view.bottom - 24
    ) {
      box.style.display = "none";
      tag.style.display = "none";
      return;
    }
    const left = Math.max(r.left, view.left);
    const right = Math.min(r.right, view.right);
    const top = Math.max(r.top, view.top);
    const bottom = Math.min(r.bottom, view.bottom);
    box.style.display = "block";
    box.style.left = `${left}px`;
    box.style.top = `${top}px`;
    box.style.width = `${right - left}px`;
    box.style.height = `${bottom - top}px`;
    // Em cima da borda de baixo: não cobre o nome do cartão (em cima) nem as setas (no meio).
    tag.style.display = "flex";
    tag.style.left = `${left + 8}px`;
    tag.style.top = `${bottom - tag.offsetHeight / 2 - (r.bottom > view.bottom ? tag.offsetHeight / 2 + 4 : 0)}px`;
  };
  const showArea = (el: HTMLElement | null) => {
    clearTimeout(areaHide.current);
    if (el === areaRef.current) return;
    if (!el) {
      // Some um instante depois: dá tempo de chegar ao botão, que fica na borda.
      areaHide.current = setTimeout(() => {
        areaRef.current = null;
        paintArea();
      }, 350);
      return;
    }
    areaRef.current = el;
    paintArea();
  };
  const selectArea = () => {
    const el = areaRef.current;
    const block = el?.closest<HTMLElement>("[data-block-id]");
    const id = block?.dataset.blockId;
    if (!(el && block && id)) return;
    areaRef.current = null;
    hoverRef.current = null;
    if (fillsBlock(el, block)) {
      // Destaque de tela cheia: o carrossel é o bloco (duplicar é duplicar o bloco).
      select(id);
    } else {
      const at = pathWithin(el, block);
      selectElement(id, at, elementLabel(el, at));
    }
    paintHover();
  };

  /**
   * "+" da página: em cima e embaixo do bloco sob o mouse (ou do selecionado, que é o que vale no toque) e, sempre, no
   * fim da página. Abre o menu da seção nova naquele ponto. Só nos blocos da página aberta: no cabeçalho e no rodapé,
   * que se repetem em todas, bloco novo entra pelas Camadas.
   */
  const plusRef = useRef<HTMLDivElement | null>(null);
  const plusHost = useRef<string | null>(null);
  const plusHide = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const plusOn =
    !postsOnly && !handActive && !framing && !aiBusy && can("layout");
  /** Blocos da página que ocupam lugar na tela, na ordem. */
  const pageBoxes = () =>
    (rootBlocks(site, mainRoot) ?? []).flatMap(b => {
      const r = b.hidden ? undefined : blockEl(b.id)?.getBoundingClientRect();
      return r && r.height > 4 ? [{ id: b.id, r }] : [];
    });
  /** Bloco da página (o de fora) em que `el` está. */
  const pageBlockOf = (el: Element | null | undefined): string | null => {
    const ids = new Set((rootBlocks(site, mainRoot) ?? []).map(b => b.id));
    for (
      let b = el?.closest<HTMLElement>("[data-block-id]");
      b;
      b = b.parentElement?.closest<HTMLElement>("[data-block-id]")
    )
      if (ids.has(b.dataset.blockId ?? "")) return b.dataset.blockId ?? null;
    return null;
  };
  /** Item clicável da página embaixo de onde o "+" ficaria (14 px é o raio dele). */
  const itemUnder = (x: number, y: number): DOMRect | null => {
    for (const dy of [0, -13, 13])
      for (const hit of document.elementsFromPoint(x, y + dy)) {
        if (!hit.closest(".sbe-frame")) continue;
        const item = hit.closest("a,button,select,input,svg,[role=button]");
        if (item?.closest(".sbe-frame")) return item.getBoundingClientRect();
        break;
      }
    return null;
  };
  const plusTargets = useRef<(DropTarget | null)[]>([null, null, null]);
  const paintPlus = () => {
    const box = plusRef.current;
    const canvas = canvasRef.current;
    if (!box) return;
    const frame = canvas?.querySelector(".sbe-frame")?.getBoundingClientRect();
    const view = canvas?.getBoundingClientRect();
    if (!(plusOn && frame && view) || inlineEdit.current) {
      box.style.display = "none";
      return;
    }
    box.style.display = "block";
    const page = pageBoxes();
    const last = page[page.length - 1];
    const id =
      plusHost.current ??
      (selectedId ? pageBlockOf(blockEl(selectedId)) : null);
    const cur = id ? page.find(b => b.id === id) : undefined;
    // Página vazia: entre o cabeçalho e o rodapé.
    const foot = site.footer
      .map(b => blockEl(b.id)?.getBoundingClientRect())
      .find(r => r && r.height > 4);
    const end = last?.r.bottom ?? foot?.top ?? frame.top + 80;
    const spots: [number, DropTarget][] = [
      cur
        ? [cur.r.top, { id: cur.id, place: "before" }]
        : [Number.NaN, { end: true, root: mainRoot }],
      cur && cur !== last
        ? [cur.r.bottom, { id: cur.id, place: "after" }]
        : [Number.NaN, { end: true, root: mainRoot }],
      [end, { end: true, root: mainRoot }],
    ];
    const left = Math.max(frame.left, view.left);
    const right = Math.min(frame.right, view.right);
    // Bloco inteiro selecionado: as alças de altura ficam no meio das bordas; o "+" sai para o lado.
    const aside = !elPath && Boolean(cur) && selectedId === cur?.id;
    // Item encostado na borda do bloco: a alça de cima (ou de baixo) dele ficava atrás do "+" e não dava para puxar.
    const handles = Array.from(
      mediaBoxRef.current?.querySelectorAll(".n,.s") ?? []
    )
      .map(x => x.getBoundingClientRect())
      .filter(r => r.width > 0);
    plusTargets.current = spots.map(s => s[1]);
    Array.from(box.children).forEach((row, i) => {
      const y = spots[i]?.[0] ?? Number.NaN;
      const el = row as HTMLElement;
      // Na borda da tela, o "+" fica por dentro (o do topo da página encostaria na barra).
      const shown = y > view.top - 2 && y < view.bottom + 2;
      el.style.display = shown ? "flex" : "none";
      if (!shown) return;
      el.style.left = `${left}px`;
      el.style.width = `${right - left}px`;
      el.style.top = `${Math.min(Math.max(y, view.top + 16), view.bottom - 16)}px`;
      const at = Math.min(Math.max(y, view.top + 16), view.bottom - 16);
      const covers = handles.some(
        r =>
          Math.abs(r.top + r.height / 2 - at) < 26 &&
          Math.abs(r.left + r.width / 2 - (left + right) / 2) < 60
      );
      // Botão, link ou ícone rente à borda (o "Ver mais" no fim da lista): o "+" sai do caminho do clique.
      const under = itemUnder((left + right) / 2, at);
      const step = under ? under.right - (left + right) / 2 + 26 : 0;
      const dodge = step > 0 && step < (right - left) / 2 - 90;
      if (dodge)
        el.style.setProperty("--plus-x", `${Math.max(120, step * 2)}px`);
      else el.style.removeProperty("--plus-x");
      el.classList.toggle(
        "aside",
        covers || dodge || (aside && (i < 2 || cur === last))
      );
    });
  };
  const paintPlusNow = useRef(paintPlus);
  paintPlusNow.current = paintPlus;
  const showPlus = (id: string | null) => {
    clearTimeout(plusHide.current);
    if (id === plusHost.current) return;
    if (id) {
      plusHost.current = id;
      paintPlus();
      return;
    }
    // Some um instante depois: dá tempo de chegar ao "+", que fica na borda do bloco.
    plusHide.current = setTimeout(() => {
      plusHost.current = null;
      paintPlusNow.current();
    }, 350);
  };

  const paintHover = () => {
    const box = hoverBoxRef.current;
    const el = hoverRef.current;
    paintArea();
    paintPlus();
    if (!box) return;
    if (!(el?.isConnected && hasArea(el))) {
      hoverRef.current = null;
      box.style.display = "none";
      return;
    }
    const r = itemRect(el);
    box.style.display = "block";
    box.style.left = `${r.left}px`;
    box.style.top = `${r.top}px`;
    box.style.width = `${r.width}px`;
    box.style.height = `${r.height}px`;
    box.style.borderRadius = radiusOf(el);
    const label = box.firstElementChild as HTMLElement | null;
    const type = el.closest<HTMLElement>("[data-block-id]")?.dataset.blockType;
    // A própria seção (o fundo dela): o nome do bloco, não "área".
    if (label)
      label.textContent =
        type && (el.dataset.blockId || isContainer(type))
          ? labelOf(type)
          : type === AD_SPACE
            ? labelOf(type)
            : `${type ?? ""} › ${itemName(el)}`;
  };
  /** Mouse numa linha das Camadas: a área daquele item acende no canvas, inclusive a caixa invisível. */
  const hoverLayer = (at: { blockId: string; path: string } | null) => {
    const block = at ? blockEl(at.blockId) : null;
    hoverRef.current =
      block && at ? (at.path ? elementAt(block, at.path) : block) : null;
    paintHover();
  };
  const hoverPick = (start: HTMLElement, x: number, y: number) => {
    const picked = pickElement(start, selectedItemEl());
    const block = picked?.closest<HTMLElement>("[data-block-id]");
    return picked && block
      ? pastClearGroupAt(picked, start, block, x, y)
      : picked;
  };
  const onCanvasOver = (e: MouseEvent<HTMLDivElement>) => {
    const t = e.target as HTMLElement;
    // Botão apertado: é um arrasto, o contorno do que passa por baixo só atrapalha.
    if (e.buttons & 1) return;
    showCarNav(handActive ? null : t.closest<CarBox>("[data-sb-nav]"));
    showPlus(pageBlockOf(t));
    const inBlock = t.closest<HTMLElement>("[data-block-id]");
    showArea(
      handActive || inlineEdit.current || postsOnly || !inBlock
        ? null
        : carouselOf(t, inBlock)
    );
    const el =
      handActive ||
      inlineEdit.current ||
      inSelectedFrame(t, e.clientX, e.clientY)
        ? null
        : hoverPick(pointed(t, e.clientX, e.clientY), e.clientX, e.clientY);
    if (el === hoverRef.current) return;
    hoverRef.current = el;
    paintHover();
  };
  const clearHover = () => {
    hoverRef.current = null;
    paintHover();
  };
  // O site mudou (arrastou, desfez, duplicou): o contorno do mouse vai para onde o item está agora, em vez de ficar
  // no lugar antigo.
  useLayoutEffect(() => {
    paintHover();
  }, [canvasSite, path, device, frameKey]);

  // Carrosséis, galerias e abas do site funcionam no canvas (setas, bolinhas, miniaturas), parados: o script do site
  // roda no modo do editor e é religado a cada mudança no site — cada carrossel volta ao slide em que estava.
  useLayoutEffect(() => {
    const root = canvasRef.current;
    if (!root) return;
    return startEditFx(root);
  }, [canvasSite, path, device, frameKey]);

  /** ‹ 2/5 › em cima do canto do carrossel com o mouse nele: troca o slide (vale também para os que não têm setas). */
  const carNavRef = useRef<HTMLDivElement | null>(null);
  const carNavBox = useRef<CarBox | null>(null);
  const carNavHide = useRef<ReturnType<typeof setTimeout> | undefined>(
    undefined
  );
  const paintCarNav = () => {
    const bar = carNavRef.current;
    const box = carNavBox.current;
    const view = canvasRef.current?.getBoundingClientRect();
    if (!bar) return;
    const at = box?.isConnected ? box.__sbAt?.() : undefined;
    const r = box?.getBoundingClientRect();
    if (
      !(at && at[1] > 1 && r && view) ||
      r.bottom < view.top + 40 ||
      r.top > view.bottom - 40
    ) {
      bar.style.display = "none";
      return;
    }
    bar.style.display = "flex";
    const label = bar.querySelector("span");
    if (label) label.textContent = `${at[0] + 1}/${at[1]}`;
    bar.style.left = `${Math.min(r.right, view.right) - bar.offsetWidth - 8}px`;
    // Logo acima do canto do carrossel, para não cobrir o conteúdo; sem espaço (topo do canvas), por dentro.
    const above = r.top - bar.offsetHeight - 6;
    bar.style.top = `${above >= view.top + 4 ? above : Math.max(r.top, view.top) + 8}px`;
  };
  const showCarNav = (box: CarBox | null) => {
    clearTimeout(carNavHide.current);
    if (box === carNavBox.current) return;
    if (!box) {
      // Saindo do carrossel: some um instante depois (dá tempo de chegar ao ‹ ›, que fica logo acima dele).
      carNavHide.current = setTimeout(() => {
        carNavBox.current = null;
        paintCarNav();
      }, 350);
      return;
    }
    carNavBox.current = box;
    paintCarNav();
  };
  const stepCarNav = (step: number) => {
    carNavBox.current?.__sbNav?.(step);
    paintCarNav();
  };
  // O slide anda (transição) ou a faixa rola: a moldura da seleção, o destaque e o ‹ › vão junto.
  const paintMoving = useRef(() => {});
  paintMoving.current = () => {
    paintHover();
    paintSelection();
    paintCarNav();
  };
  const paintFollow = useRef(() => {});
  paintFollow.current = () => {
    paintHover();
    if (shapeDrag.current) return;
    paintSelectionBox();
    paintMedia();
  };
  const selectedRef = useRef(selectedItemEl);
  selectedRef.current = selectedItemEl;
  useEffect(() => {
    const root = canvasRef.current;
    if (!root) return;
    let raf = 0;
    const later = () => {
      if (!raf)
        raf = requestAnimationFrame(() => {
          raf = 0;
          paintMoving.current();
        });
    };
    // O cartão que cresce com o mouse em cima (e volta): o contorno acompanha quadro a quadro. Antes ele só acertava
    // no fim da transição, e ficavam dois contornos desencontrados.
    let until = 0;
    let follow = 0;
    const step = () => {
      follow = 0;
      paintFollow.current();
      if (performance.now() < until) follow = requestAnimationFrame(step);
    };
    const onRun = (e: TransitionEvent) => {
      const hover = hoverRef.current;
      const t = e.target as HTMLElement;
      const sel = selectedRef.current();
      if (!(hover && t.contains?.(hover)) && !(sel && t.contains?.(sel)))
        return;
      until = performance.now() + 700;
      if (!follow) follow = requestAnimationFrame(step);
    };
    root.addEventListener("transitionrun", onRun, true);
    root.addEventListener("transitionend", later, true);
    root.addEventListener("scroll", later, { capture: true, passive: true });
    return () => {
      root.removeEventListener("transitionrun", onRun, true);
      if (follow) cancelAnimationFrame(follow);
      root.removeEventListener("transitionend", later, true);
      root.removeEventListener("scroll", later, true);
      if (raf) cancelAnimationFrame(raf);
    };
  }, []);

  type PublishOutcome = { ok: true } | { error: string; ok: false };
  /** Publicação em andamento e a que espera a vez (pedida no meio de outra): uma de cada vez, como no servidor. */
  const publishRunRef = useRef<Promise<PublishOutcome> | null>(null);
  const publishNextRef = useRef<Promise<PublishOutcome> | null>(null);

  const publishOnce = async (password?: string): Promise<PublishOutcome> => {
    if (!onPublish)
      return { error: "Publicar não está disponível.", ok: false };
    const startedAt = Date.now();
    setPublishing(true);
    setPublishClock({
      expectedMs: expectedPublishTime(publish?.domain),
      startedAt,
    });
    setPublishError("");
    const fail = (error: string) => {
      setPublishError(error);
      return { error, ok: false as const };
    };
    try {
      // Capa trocada no canvas ainda subindo: espera ela chegar (e o editor gravá-la no site) antes de salvar.
      if (uploadsRef.current > 0) {
        while (uploadsRef.current > 0)
          await new Promise(resolve => setTimeout(resolve, 250));
        await new Promise(resolve => setTimeout(resolve, 150));
      }
      if (!(await save()))
        return fail("Não foi possível salvar antes de publicar.");
      // O que foi salvo agora é o que vai ao ar; o que mudar durante a publicação continua na lista de pendentes.
      const sent = logRef.current;
      const result = await onPublish(siteRef.current, password);
      if (!result.ok) return fail(result.error);
      rememberPublishTime(publish?.domain, Date.now() - startedAt);
      setLog(l => l.filter(e => !sent.includes(e)));
      setReview(false);
      flash(
        publish?.domain ? `Publicado em ${publish.domain}` : "Site publicado"
      );
      return { ok: true };
    } catch {
      return fail("Não foi possível publicar. Tente novamente.");
    } finally {
      // Outra na fila: o "Publicando…" continua até ela terminar.
      if (!publishNextRef.current) {
        setPublishing(false);
        setPublishClock(null);
      }
    }
  };

  /**
   * Publica; se já houver uma publicação rodando (post criado enquanto o anterior ainda subia), publica de novo assim
   * que ela terminar, com o que mudou nesse meio-tempo. Pedidos seguidos viram uma publicação só.
   */
  const doPublish = (password?: string): Promise<PublishOutcome> => {
    const running = publishRunRef.current;
    if (running) {
      publishNextRef.current ??= running.then(() => {
        publishNextRef.current = null;
        return doPublish(password);
      });
      return publishNextRef.current;
    }
    const run = publishOnce(password).finally(() => {
      if (publishRunRef.current === run) publishRunRef.current = null;
    });
    publishRunRef.current = run;
    return run;
  };

  // "Criar post" publica sozinho (o link só aparece com o post no ar). Só quando o site já tem endereço e não pede a
  // senha da VPS. Com outras alterações pendentes (layout, blocos…), não publica sozinho: o botão do aviso avisa que
  // elas vão junto.
  const publishPost: PostPublish | undefined =
    onPublish && publish?.domain && !publish.askPassword
      ? {
          expectedMs: expectedPublishTime(publish.domain),
          others: log.filter(e => !e.label.startsWith("Post ·")).length,
          run: () => doPublish(),
        }
      : undefined;

  // ---------- Sincronizar fotos ----------
  /** Progresso do "Sincronizar fotos" (`null` = parado). */
  const [mediaSync, setMediaSync] = useState<{
    done: number;
    total: number;
  } | null>(null);

  /** Baixa no Storj as fotos que estão em outro site e troca os links (uma alteração só, que o Ctrl+Z desfaz). */
  const runMediaSync = async (all: string[]) => {
    if (!onSyncMedia) return;
    const map: Record<string, string> = {};
    // Foto de um template cujo site de origem saiu do ar (ex.: marketingraiz.com) já tem a que fica no lugar: troca
    // direto, sem tentar baixar.
    for (const url of all) {
      const next = DEAD_PHOTO_SWAPS[url];
      if (next) map[url] = next;
    }
    const swapped = Object.keys(map).length;
    const urls = all.filter(url => !map[url]);
    const failed: MediaSyncResult[] = [];
    setMediaSync({ done: 0, total: urls.length });
    for (let at = 0; at < urls.length; at += 6) {
      const batch = urls.slice(at, at + 6);
      try {
        for (const result of await onSyncMedia(batch)) {
          if (result.newUrl) map[result.url] = result.newUrl;
          else failed.push(result);
        }
      } catch (error) {
        const message =
          error instanceof Error && error.message
            ? error.message
            : "falha ao falar com o servidor";
        for (const url of batch) failed.push({ error: message, url });
      }
      setMediaSync({
        done: Math.min(at + batch.length, urls.length),
        total: urls.length,
      });
    }
    setMediaSync(null);
    const count = Object.keys(map).length;
    if (count)
      edit(replaceMediaUrls(siteRef.current, map), {
        kind: "Editado",
        label: `Sincronizou ${count} ${count === 1 ? "foto" : "fotos"} para o Atlas`,
      });
    if (failed.length) {
      const sample = failed
        .slice(0, 5)
        .map(f => `${f.url} (${f.error ?? "falhou"})`)
        .join(" · ");
      setConfirm({
        confirmLabel: "OK",
        message: `Não deu para baixar ${failed.length} de ${urls.length}: ${sample}${failed.length > 5 ? " …" : ""}. Elas continuam com o link antigo; tente sincronizar de novo ou troque a imagem à mão.`,
        onConfirm: () => {},
        title: count
          ? `${count} ${count === 1 ? "foto sincronizada" : "fotos sincronizadas"}`
          : "Nenhuma foto sincronizada",
      });
    } else
      flash(
        `${count} ${count === 1 ? "foto sincronizada" : "fotos sincronizadas"}${swapped ? ` (${swapped} ${swapped === 1 ? "trocada por uma foto nova" : "trocadas por fotos novas"}: o site de origem saiu do ar)` : ""}. Publique para o site no ar usar as novas.`
      );
  };

  const syncMedia = () => {
    if (!onSyncMedia || mediaSync) return;
    const urls = externalImageUrls(siteRef.current);
    if (!urls.length) {
      flash("Todas as fotos do site já estão no Atlas.");
      return;
    }
    setConfirm({
      confirmLabel: "Sincronizar",
      message:
        "As fotos que estão em outros sites (como o WordPress antigo) serão baixadas, guardadas no Atlas e os links trocados pelos novos, em todo o site e nos posts. Depois é só publicar. Dá para desfazer com Ctrl+Z.",
      onConfirm: () => void runMediaSync(urls),
      title: `Sincronizar ${urls.length} ${urls.length === 1 ? "foto" : "fotos"} de outros sites?`,
    });
  };

  const [loadingOriginal, setLoadingOriginal] = useState(false);
  const restoreOriginal = async () => {
    if (loadingOriginal) return;
    let source = originalSite;
    if (!source && loadOriginal) {
      setLoadingOriginal(true);
      try {
        source = await loadOriginal();
      } catch {
        source = undefined;
      } finally {
        setLoadingOriginal(false);
      }
      if (!source) {
        flash("Não deu para carregar o site original. Tente de novo.");
        return;
      }
    }
    if (!source) return;
    const original = source;
    setConfirm({
      confirmLabel: "Restaurar",
      message: "Suas alterações serão desfeitas (dá para voltar com Ctrl+Z).",
      onConfirm: () => {
        edit(structuredClone(original), {
          kind: "Removido",
          label: "Restaurou o site original",
        });
        setLog([]);
        setSelectedId(null);
        setPath("/");
      },
      title: "Restaurar o site original do template?",
    });
  };

  // Estrutura exibida nas camadas: o que aparece no canvas.
  const layerSections: LayerSection[] = [
    { blocks: site.header, key: "header", label: "Cabeçalho" },
    ...(mainRoot === "header"
      ? []
      : [
          {
            blocks: rootBlocks(site, mainRoot) ?? [],
            key: mainRoot,
            label: rootLabel(site, mainRoot),
          },
        ]),
    ...(mainRoot.startsWith("post:")
      ? [
          {
            blocks: site.postLayout,
            key: "postLayout",
            label: "Layout dos posts",
          },
        ]
      : []),
    { blocks: site.footer, key: "footer", label: "Rodapé" },
  ];

  const crumbs = (() => {
    if (!selected) return [];
    const found = ancestorsOf(site, selected.id);
    if (!found) return [];
    return [
      { label: rootLabel(site, found.root) },
      ...found.ancestors.map(b => ({ id: b.id, label: labelOf(b.type) })),
      // Com um elemento selecionado, o próprio bloco vira um passo clicável para voltar a editá-lo inteiro.
      ...(elPath ? [{ id: selected.id, label: labelOf(selected.type) }] : []),
    ];
  })();

  // Tamanho escolhido no menu da tela (modelo ou personalizado). Sem escolha, o Padrão: no computador a largura desta
  // janela (a da prévia e do site abertos nesta tela), nunca menos que 1280 — com 1280 fixo, numa tela de 1920 a
  // prévia mostrava outro arranjo —; no tablet 820 e no celular 390.
  const devW = screenWidth(device, screenSizes, screenW);
  // Zoom escolhido (pinça, Ctrl + roda); sem ele, o site cabe na largura.
  const zoom = userZoom ?? fitZoom(availW, devW);
  zoomRef.current = zoom;

  const pageLabel =
    route.kind === "page"
      ? route.page.title
      : route.kind === "post"
        ? route.post.title
        : route.kind === "category"
          ? route.category.name
          : "Página";

  const changes = log.length;
  const changesLabel = changes
    ? `${changes} ${changes === 1 ? "alteração" : "alterações"}`
    : "Sem alterações";
  const pill =
    saveState === "saving" || (dirty && autoSave && saveState !== "error")
      ? { cls: "saving", text: "Salvando…" }
      : saveState === "error"
        ? { cls: "error", text: "Erro ao salvar" }
        : dirty
          ? { cls: "unsaved", text: "Não salvo" }
          : { cls: "", text: changesLabel };

  // Mede a barra de cima a cada mudança do que ela mostra: começa do nível 0 (tudo por extenso) e sobe um nível
  // por vez, antes da pintura, até nada vazar e sobrar espaço para o nome da página.
  const topKey = [
    availW,
    layout,
    pill.text,
    mediaSync ? `${mediaSync.done}/${mediaSync.total}` : "",
    site.theme.ads,
    maintOn,
    maintBusy,
    people.length,
    publish?.domain ?? site.name,
    publish?.liveStatus ?? "",
    publishClock ? 1 : 0,
    pageLabel,
  ].join("|");
  const topLevel = topFit.key === topKey ? topFit.level : 0;
  // Barra de cima: o que sai primeiro quando aperta (indicadores, depois o domínio, depois o texto dos botões).
  // O nível vem da medição abaixo, não de larguras fixas: os botões variam por site (Manutenção, Sincronizar
  // fotos, pessoas), e com limites fixos tudo se espremia e o nome da página sumia.
  const topRoomy = topLevel < 1;
  const topCompact = topLevel >= 2;
  const topAdsDot = topLevel >= 3;
  const topPublishIcon = topLevel >= 4;
  const topCrumbIcon = topLevel >= 5;
  useLayoutEffect(() => {
    const el = topRef.current;
    if (!el?.clientWidth) return;
    const crumb = el.querySelector<HTMLElement>(".sbe-crumb");
    const fits =
      el.scrollWidth <= el.clientWidth + 1 &&
      (topCrumbIcon || !crumb || crumb.clientWidth >= TOP_CRUMB_MIN);
    if (fits) {
      if (topFit.key !== topKey) setTopFit({ key: topKey, level: topLevel });
    } else if (topLevel < TOP_LEVELS) {
      setTopFit({ key: topKey, level: topLevel + 1 });
    }
  }, [topKey, topLevel, topFit.key, topCrumbIcon]);

  const currentPage = route.kind === "page" ? route.page : undefined;
  const currentPost = route.kind === "post" ? route.post : undefined;

  // Subconta "só posts": ao abrir um post, o 1º bloco dele já fica selecionado — o painel "Editar" mostra o texto
  // do post na hora. No celular a lista cobre o canvas, então sem isto não havia como chegar ao editor do post.
  const firstPostBlock =
    currentPost?.blocks.find(b => !b.hidden) ?? currentPost?.blocks[0];
  useEffect(() => {
    if (postsOnly && firstPostBlock && !selectedId) select(firstPostBlock.id);
  }, [postsOnly, currentPost?.id]);

  /** Estilo do elemento (ou do bloco inteiro) selecionado; vale para o painel e para a barra do canvas. */
  /**
   * Caminho onde o estilo do item é gravado. Dentro de um item de lista repetida (cards de posts, linhas do feed —
   * `data-repeat-list`), o item vira `*`: a cor (ou outro estilo) vale para o mesmo elemento em todos os itens,
   * inclusive os posts que entrarem depois. Fora disso, o próprio caminho.
   */
  const stylePathFor = (path: string): string => {
    if (!(selected && path)) return path;
    const node = blockEl(selected.id);
    const el = node ? elementAt(node, path) : null;
    const item = el?.closest<HTMLElement>("[data-repeat-list] > *");
    if (!(node && item && node.contains(item))) return path;
    const itemPath = pathWithin(item, node);
    if (!(itemPath && path.startsWith(itemPath))) return path;
    const segs = itemPath.split(".");
    segs[segs.length - 1] = "*";
    return segs.join(".") + path.slice(itemPath.length);
  };
  /** Estilo que o item mostra: o da lista inteira (`*`) com o próprio por cima. */
  const itemStyle = (block: Block, path: string) => ({
    ...(block.elStyles?.[stylePathFor(path)] ?? {}),
    ...(block.elStyles?.[path] ?? {}),
  });

  /** O item (ou o bloco inteiro) selecionado tem ajuste só do aparelho da tela? Mostra o aviso com "Voltar ao geral". */
  const devicePaths = elPath
    ? [...new Set([elPath, stylePathFor(elPath)])]
    : [];
  const deviceNote =
    Boolean(selected) &&
    !postsOnly &&
    (elPath
      ? devicePaths.some(p => hasDeviceStyle(selected, device, p))
      : hasDeviceStyle(selected, device));
  const clearDeviceStyle = () => {
    if (!selected) return;
    let byDevice = selected.byDevice;
    for (const p of elPath ? devicePaths : [undefined])
      byDevice = withoutDeviceStyle(byDevice, device, p);
    edit(setBlockByDevice(site, selected.id, byDevice), {
      id: selected.id,
      label: `Voltou ao geral no ${DEVICE_NAMES[device]} · ${labelOf(selected.type)}`,
    });
  };

  const applyStyleAt = (
    path: string,
    patch: Record<string, string | number | undefined>,
    what: string
  ) => {
    if (!selected) return;
    const now = siteRef.current;
    const key = path ? stylePathFor(path) : path;
    // Na lista repetida: grava no `*` e tira as mesmas propriedades do item (cor antiga só dele venceria a nova).
    const own =
      key !== path
        ? updateElementStyle(
            now,
            selected.id,
            path,
            Object.fromEntries(Object.keys(patch).map(k => [k, undefined]))
          )
        : now;
    edit(
      path
        ? updateElementStyle(own, selected.id, key, patch)
        : updateBlockStyle(now, selected.id, patch),
      {
        id: selected.id,
        key: `${selected.id}-s${path}-${Object.keys(patch).join()}`,
        label: `${what} · ${labelOf(selected.type)}`,
      }
    );
  };
  const applyStyle = (
    patch: Record<string, string | number | undefined>,
    what: string
  ) => applyStyleAt(elPath, patch, what);

  /**
   * Trazer para frente / Avançar / Recuar / Enviar para trás, para qualquer item ou bloco, contra o que estiver no mesmo
   * lugar em qualquer parte da página (outro item do bloco, outro bloco, cabeçalho, rodapé).
   *
   * 1. O que corta o item (um contêiner com `overflow` de onde ele foi arrastado para fora) passa a mostrar tudo.
   * 2. A pilha vem do navegador (`elementsFromPoint` em vários pontos do item): o que está pintado por cima e por baixo
   *    dele de verdade — z-index de dentro de outro bloco que escapa por cima (o título da Manchete) conta.
   * 3. Em cada nível onde o item disputa com alguém (o ancestral comum dos dois), o lado do item e os rivais viram
   *    camadas próprias (`z-index`, e `position:relative` se preciso) na nova ordem — nada de dentro deles escapa mais.
   */
  const changeLayer = (op: LayerOp, dry = false): LayerCheck => {
    // `dry`: só diz se mudaria algo e o aviso (o menu de Camadas apaga antes do clique o que não faria nada).
    let note = "";
    const say = (message: string) => {
      note = message;
      if (!dry) flash(message);
    };
    const none = (): LayerCheck => ({ changes: false, note });
    if (!selected) {
      say("Clique num item ou bloco para mudar a camada.");
      return none();
    }
    const node = blockEl(selected.id);
    const target = node && elPath ? elementAt(node, elPath) : node;
    const page = node?.closest<HTMLElement>(".sb") ?? null;
    if (!(node && target && page)) return none();
    const box = target.getBoundingClientRect();
    if (box.width < 1 || box.height < 1) return none();

    // Estilo de um elemento: o do bloco, se ele é um; senão o do item, no bloco mais próximo que o contém.
    type Styler = (
      next: Site,
      patch: Record<string, string | number | undefined>
    ) => Site;
    const stylerOf = (el: HTMLElement): Styler | null => {
      const id = el.dataset.blockId;
      if (id) return (next, patch) => updateBlockStyle(next, id, patch);
      const owner = el.parentElement?.closest<HTMLElement>("[data-block-id]");
      const ownerId = owner?.dataset.blockId;
      if (!(owner && ownerId && page.contains(owner))) return null;
      const path = pathWithin(el, owner);
      return path
        ? (next, patch) => updateElementStyle(next, ownerId, path, patch)
        : null;
    };

    // 1) O que corta o item: ancestrais (até a página) com overflow que ele ultrapassa — só se, mostrando tudo,
    // o que aparece é ele (carrossel com outros slides e texto cortado de propósito ficam como estão).
    const exceeds = (r: DOMRect, b: DOMRect) =>
      r.left < b.left - 1 ||
      r.right > b.right + 1 ||
      r.top < b.top - 1 ||
      r.bottom > b.bottom + 1;
    /** A própria caixa aparece: mídia, fundo, borda ou sombra (texto dentro dela não conta). */
    const boxPaints = (el: HTMLElement) => {
      if (
        el.matches("img,video,svg,canvas,iframe,picture,input,textarea,select")
      )
        return true;
      const cs = getComputedStyle(el);
      return (
        cs.backgroundImage !== "none" ||
        !/^(transparent|rgba\(0, 0, 0, 0\))$/.test(cs.backgroundColor) ||
        cs.boxShadow !== "none" ||
        ["top", "right", "bottom", "left"].some(
          side =>
            Number.parseFloat(cs.getPropertyValue(`border-${side}-width`)) >
              0 && cs.getPropertyValue(`border-${side}-style`) !== "none"
        )
      );
    };
    const clippers: HTMLElement[] = [];
    const rounded: { el: HTMLElement; radius: string }[] = [];
    /**
     * Cortado por uma caixa que não dá para abrir: `scroll` = carrossel ou lista com rolagem; `box` = seção que corta o
     * que passa da borda e já esconde outros enfeites por lá (abrir mostraria tudo). Fora dela o item não aparece.
     */
    let stuck: "box" | "scroll" | null = null;
    // A página corta o que passa das laterais (`overflow-x:clip`): o que sobra do item além delas não aparece nunca.
    const sheet = page.getBoundingClientRect();
    const onPage = new DOMRect(
      Math.max(box.left, sheet.left),
      box.top,
      Math.max(
        0,
        Math.min(box.right, sheet.right) - Math.max(box.left, sheet.left)
      ),
      box.height
    );
    // Cortado assim já no template (o título de duas linhas com reticências dos cartões do Seguidores em Alta): é o
    // desenho e fica como está. Só abre o corte que as edições criaram — com os estilos gravados do bloco (as tags
    // dele) desligados por um instante, o item fica no mesmo lugar dentro da caixa e já passava dela. Arrastado
    // (saiu do lugar), abre como sempre.
    const tags = [
      ...(target.closest<HTMLElement>("[data-block-id]")?.children ?? []),
    ].filter((c): c is HTMLStyleElement => c instanceof HTMLStyleElement);
    const byDesign = (up: HTMLElement) => {
      if (!tags.length) return true;
      const now = up.getBoundingClientRect();
      for (const t of tags) t.disabled = true;
      const r = target.getBoundingClientRect();
      const b = up.getBoundingClientRect();
      for (const t of tags) t.disabled = false;
      const moved = [
        [box.left - now.left, r.left - b.left],
        [box.top - now.top, r.top - b.top],
        [box.right - now.right, r.right - b.right],
        [box.bottom - now.bottom, r.bottom - b.bottom],
      ].some(([x, y]) => Math.abs((x as number) - (y as number)) > 1);
      if (moved) return false;
      const left = Math.max(r.left, sheet.left);
      const right = Math.min(r.right, sheet.right);
      return (
        right > left &&
        exceeds(new DOMRect(left, r.top, right - left, r.height), b)
      );
    };
    for (
      let up = target.parentElement;
      up && up !== page && page.contains(up);
      up = up.parentElement
    ) {
      const cs = getComputedStyle(up);
      if (cs.overflowX === "visible" && cs.overflowY === "visible") continue;
      const b = up.getBoundingClientRect();
      // Só abre se aparece algo a mais: o ícone do Igreja que passa da borda direita da página continua como está.
      if (!(onPage.width > 0 && exceeds(onPage, b) && stylerOf(up))) continue;
      if (byDesign(up)) continue;
      const clamp = cs.getPropertyValue("-webkit-line-clamp");
      const ownText =
        (up.textContent ?? "").replace(target.textContent ?? "", "").trim() !==
        "";
      if (clamp && clamp !== "none" && ownText) continue;
      const inside = [...up.querySelectorAll<HTMLElement>("*")].filter(
        e => !target.contains(e)
      );
      const others = inside.some(e => {
        if (e.contains(target)) return false;
        const r = e.getBoundingClientRect();
        return r.width > 0 && r.height > 0 && exceeds(r, b);
      });
      if (others) {
        stuck =
          stuck === "scroll" || /auto|scroll/.test(cs.overflowX + cs.overflowY)
            ? "scroll"
            : "box";
        continue;
      }
      // Cantos arredondados: o que preenche a caixa até a quina ganha o mesmo arredondado (senão a quina aparece).
      const radius = cs.borderRadius;
      const corners = /[1-9]/.test(radius)
        ? inside.filter(e => {
            const r = e.getBoundingClientRect();
            return (
              boxPaints(e) &&
              r.width > 0 &&
              r.height > 0 &&
              [
                [b.left + 1, b.top + 1],
                [b.right - 1, b.top + 1],
                [b.left + 1, b.bottom - 1],
                [b.right - 1, b.bottom - 1],
              ].some(
                ([x, y]) =>
                  (x as number) >= r.left &&
                  (x as number) <= r.right &&
                  (y as number) >= r.top &&
                  (y as number) <= r.bottom
              )
            );
          })
        : [];
      if (corners.some(e => !stylerOf(e))) {
        stuck = stuck ?? "box";
        continue;
      }
      clippers.push(up);
      for (const e of corners) rounded.push({ el: e, radius });
    }

    // 2) A pilha em vários pontos do item (só os que estão na tela), com todo o site recebendo o ponteiro e sem os
    // cortes de cima — como vai ficar.
    const probe = document.createElement("style");
    probe.textContent =
      ".sbe-frame .sb,.sbe-frame .sb *{pointer-events:auto!important}";
    document.head.appendChild(probe);
    for (const c of clippers)
      c.style.setProperty("overflow", "visible", "important");
    const view = canvasRef.current?.getBoundingClientRect();
    // O que vaza da caixa do item também é dele (os enfeites da seção do Instafan descem sobre a seção de baixo): os
    // pontos cobrem a caixa e tudo o que tem dentro.
    const area = { b: box.bottom, l: box.left, r: box.right, t: box.top };
    for (const d of target.querySelectorAll("*")) {
      const q = d.getBoundingClientRect();
      if (q.width < 1 || q.height < 1) continue;
      area.l = Math.min(area.l, q.left);
      area.r = Math.max(area.r, q.right);
      area.t = Math.min(area.t, q.top);
      area.b = Math.max(area.b, q.bottom);
    }
    const left = Math.max(area.l + 1, view?.left ?? 0);
    const right = Math.min(area.r - 1, view?.right ?? innerWidth);
    const top = Math.max(area.t + 1, view?.top ?? 0);
    const bottom = Math.min(area.b - 1, view?.bottom ?? innerHeight);
    // Ícone em SVG conta como um item só: o `<svg>` de fora (as formas de dentro não são itens).
    const isItem = (c: Element): c is HTMLElement =>
      c instanceof HTMLElement || c instanceof SVGSVGElement;
    const itemOf = (e: Element): HTMLElement | null => {
      if (e instanceof HTMLElement) return e;
      if (!(e instanceof SVGElement)) return null;
      let root: SVGElement = e;
      for (let o = e.ownerSVGElement; o; o = o.ownerSVGElement) root = o;
      return root as unknown as HTMLElement;
    };
    const range = document.createRange();
    /**
     * Pinta algo neste ponto: caixa que aparece, `::before`/`::after` ou o próprio texto ali. O vão de uma caixa só com
     * texto (o respiro em cima de um rótulo) não cobre nada — passar dele não muda o que se vê.
     */
    const inkAt = (el: HTMLElement, x: number, y: number) => {
      if (boxPaints(el)) return true;
      if (
        ["::before", "::after"].some(pseudo => {
          const content = getComputedStyle(el, pseudo).content;
          return content !== "none" && content !== "normal";
        })
      )
        return true;
      for (const n of el.childNodes) {
        if (n.nodeType !== Node.TEXT_NODE || !n.textContent?.trim()) continue;
        range.selectNodeContents(n);
        // Por dentro da linha (a caixa do texto já sobra acima e abaixo das letras): encostar na beirada não conta.
        for (const q of range.getClientRects())
          if (x > q.left && x < q.right && y > q.top + 1 && y < q.bottom - 1)
            return true;
      }
      return false;
    };
    const stacks: HTMLElement[][] = [];
    if (right > left && bottom > top) {
      // Um ponto a cada ~40 px (de 7 a 21 por lado): numa seção inteira, o enfeite que só encosta num canto também conta.
      const across = Math.min(20, Math.max(6, Math.ceil((right - left) / 40)));
      const down = Math.min(20, Math.max(6, Math.ceil((bottom - top) / 40)));
      for (let i = 0; i <= across; i++)
        for (let j = 0; j <= down; j++) {
          const x = left + ((right - left) * i) / across;
          const y = top + ((bottom - top) * j) / down;
          const stack: HTMLElement[] = [];
          for (const hit of document.elementsFromPoint(x, y)) {
            const e = itemOf(hit);
            if (!e || stack.includes(e) || !page.contains(e) || e === page)
              continue;
            // Os contêineres do item ficam (só servem de caminho); o item e os outros, só onde pintam.
            if ((e !== target && e.contains(target)) || inkAt(e, x, y))
              stack.push(e);
          }
          stacks.push(stack);
        }
    }
    for (const c of clippers) c.style.removeProperty("overflow");
    probe.remove();

    // Visível de verdade: sem opacidade zero no caminho (camadas escondidas de carrossel não contam).
    const seen = (el: HTMLElement) => {
      for (let e: HTMLElement | null = el; e && e !== page; e = e.parentElement)
        if (Number(getComputedStyle(e).opacity) < 0.05) return false;
      return true;
    };
    const flexItem = (el: HTMLElement) =>
      /flex|grid/.test(
        el.parentElement ? getComputedStyle(el.parentElement).display : ""
      );
    /** Camada própria (contexto de empilhamento): o que tem dentro dela fica junto, acima ou abaixo dos outros. */
    const isLayer = (el: HTMLElement) => {
      const cs = getComputedStyle(el);
      return (
        cs.position === "fixed" ||
        cs.position === "sticky" ||
        (cs.zIndex !== "auto" && (cs.position !== "static" || flexItem(el))) ||
        Number(cs.opacity) < 1 ||
        cs.transform !== "none" ||
        cs.translate !== "none" ||
        cs.rotate !== "none" ||
        cs.scale !== "none" ||
        // 3D (o produto que gira da Sorveteria): o que tem dentro fica preso nela, como no transform.
        cs.perspective !== "none" ||
        cs.transformStyle === "preserve-3d" ||
        cs.filter !== "none" ||
        cs.backdropFilter !== "none" ||
        cs.clipPath !== "none" ||
        cs.maskImage !== "none" ||
        cs.isolation === "isolate" ||
        cs.mixBlendMode !== "normal" ||
        /transform|translate|rotate|scale|perspective|opacity|filter|clip-path|mask/.test(
          cs.willChange
        ) ||
        /paint|layout|strict|content/.test(cs.contain) ||
        cs.contentVisibility === "auto" ||
        cs.containerType !== "normal"
      );
    };
    const zOf = (el: HTMLElement) =>
      Number.parseInt(getComputedStyle(el).zIndex, 10) || 0;
    /**
     * Quem pinta um elemento do fluxo: o contêiner com posição (e sem camada) mais perto dele. Ele leva junto o que está
     * no fluxo dentro dele, na camada 0 e no lugar dele no HTML (a faixa de destaques do PagaTG, que sobe sobre o hero).
     */
    const holder = (el: HTMLElement): HTMLElement | null => {
      for (
        let u = el.parentElement;
        u && u !== page && !layerNow(u);
        u = u.parentElement
      )
        if (getComputedStyle(u).position !== "static") return u;
      return null;
    };
    // Camada de pintura de cada um entre os da mesma disputa: o z-index de quem é camada, 0 de quem tem posição (ou
    // está no fluxo dentro de quem tem), -0,5 do que está no fluxo normal (pintado antes de tudo que tem posição).
    const bases = new Map<HTMLElement, number>();
    const base = (el: HTMLElement) => {
      // Caixa que deixa de ser camada nesta troca (ver `canOpen`): o lugar dela sem a camada.
      const loose = opens.has(el) ? ownOf.get(el) : undefined;
      if (loose !== undefined) return loose;
      let z = bases.get(el);
      if (z === undefined) {
        const cs = getComputedStyle(el);
        if (isLayer(el)) z = cs.zIndex === "auto" ? 0 : zOf(el);
        else z = cs.position === "static" && !holder(el) ? -0.5 : 0;
        bases.set(el, z);
      }
      return z;
    };
    /** O mais alto que algo de dentro pinta na disputa (z-index de filho que escapa de um contêiner sem camada). */
    const peaks = new Map<HTMLElement, number>();
    const peak = (el: HTMLElement): number => {
      let top = peaks.get(el);
      if (top !== undefined) return top;
      top = base(el);
      if (!layerNow(el))
        for (const c of el.children)
          if (isItem(c)) top = Math.max(top, peak(c));
      peaks.set(el, top);
      return top;
    };
    /**
     * O item no lugar que está sendo testado: com um z-index gravado (`written`, camada própria mesmo com o número de
     * hoje) ou sem nada gravado (`bared`, de volta ao contêiner que o pinta, se no template ele fica no fluxo).
     */
    const written = new Set<HTMLElement>();
    const bared = new Set<HTMLElement>();
    /** Quem decide o empate no HTML: o próprio, ou, no fluxo, o contêiner que o pinta. */
    const anchorOf = (x: HTMLElement, zx: number) => {
      if (written.has(x)) return x;
      if (bared.has(x)) return holder(x) ?? x;
      return zx === base(x) &&
        !layerNow(x) &&
        getComputedStyle(x).position === "static"
        ? (holder(x) ?? x)
        : x;
    };
    /** `x` (camada zx) pinta por cima de `y` (camada zy)? Empate: quem vem depois no HTML. */
    const above = (x: HTMLElement, zx: number, y: HTMLElement, zy: number) => {
      if (zx !== zy) return zx > zy;
      const ax = anchorOf(x, zx);
      const ay = anchorOf(y, zy);
      const [p, q] = ax === ay ? [x, y] : [ax, ay];
      return Boolean(
        q.compareDocumentPosition(p) & Node.DOCUMENT_POSITION_FOLLOWING
      );
    };
    /** Quem pinta por conta própria dentro da camada `ctx`: as camadas e o que tem posição (sem entrar nas camadas). */
    const members = (ctx: HTMLElement) => {
      const out: HTMLElement[] = [];
      const walk = (el: HTMLElement) => {
        for (const c of el.children) {
          if (!isItem(c)) continue;
          if (layerNow(c)) {
            out.push(c);
            continue;
          }
          if (getComputedStyle(c).position !== "static") out.push(c);
          walk(c);
        }
      };
      walk(ctx);
      return out;
    };
    /**
     * Pinta algo por conta própria (fundo, borda, sombra, texto, mídia, `::before`/`::after`) — sozinho ou com o que
     * está no fluxo dentro dele, que é pintado junto. Camada conta sempre (o que tem dentro vai com ela).
     */
    const paints = (el: HTMLElement): boolean => {
      if (isLayer(el) || boxPaints(el)) return true;
      if (
        ["::before", "::after"].some(pseudo => {
          const content = getComputedStyle(el, pseudo).content;
          return content !== "none" && content !== "normal";
        })
      )
        return true;
      for (const n of el.childNodes) {
        if (n.nodeType === Node.TEXT_NODE && n.textContent?.trim()) return true;
        if (
          n instanceof Element &&
          isItem(n) &&
          getComputedStyle(n).position === "static" &&
          paints(n)
        )
          return true;
      }
      return false;
    };
    /** Ordem de pintura entre membros da mesma camada: z-index, depois a ordem no HTML. */
    const byPaint = (x: HTMLElement, y: HTMLElement) =>
      base(x) - base(y) || (above(x, base(x), y, base(y)) ? 1 : -1);
    /**
     * A disputa entre o item e um rival, como o navegador decide: dentro da camada mais próxima que tem os dois
     * (`ctx`), cada um é representado pela camada mais alta dele ali dentro. Sem camada no caminho, o item é ele mesmo
     * (vira camada ao receber o z-index — só ele muda, não o contêiner com tudo dentro); o rival, o mais alto com
     * posição ou ele mesmo.
     */
    /**
     * Contêiner do item que só é camada pelo z-index (o conteúdo do hero com `z-index:2`) e que, sem ele, fica na
     * mesma ordem com tudo o que encosta nele: deixa de ser camada (`z-index:auto`) para só o item mudar — senão todo o
     * conteúdo subiria junto (e passaria por cima do cabeçalho fixo ao rolar a página).
     */
    /** Contêineres do item que deixam de ser camada nesta troca (ver `canOpen`). */
    const opens = new Set<HTMLElement>();
    const layerNow = (el: HTMLElement) => !opens.has(el) && isLayer(el);
    const opened = new Map<HTMLElement, boolean>();
    /** Camada de pintura de cada contêiner sem a camada dele. */
    const ownOf = new Map<HTMLElement, number>();
    const canOpen = (el: HTMLElement, ctx: HTMLElement) => {
      const known = opened.get(el);
      if (known !== undefined) return known;
      let ok = false;
      const cs = getComputedStyle(el);
      if (
        el !== target &&
        cs.zIndex !== "auto" &&
        !/fixed|sticky/.test(cs.position) &&
        stylerOf(el)
      ) {
        // O z-index pode estar no próprio elemento (estilo do bloco): volta como estava.
        const was = [
          el.style.getPropertyValue("z-index"),
          el.style.getPropertyPriority("z-index"),
        ] as const;
        el.style.setProperty("z-index", "auto", "important");
        const still = isLayer(el);
        // Sem a camada: no fluxo (item de flex sem posição) ou com posição.
        const own =
          getComputedStyle(el).position === "static" && !holder(el) ? -0.5 : 0;
        if (was[0]) el.style.setProperty("z-index", was[0], was[1]);
        else el.style.removeProperty("z-index");
        ownOf.set(el, own);
        if (!still) {
          const k = base(el);
          const meet = (x: HTMLElement, y: HTMLElement) => {
            const r = x.getBoundingClientRect();
            const q = y.getBoundingClientRect();
            return (
              Math.min(r.right, q.right) - Math.max(r.left, q.left) > 3 &&
              Math.min(r.bottom, q.bottom) - Math.max(r.top, q.top) > 3
            );
          };
          const inner = [el, ...members(el)].filter(
            d => d !== target && !target.contains(d) && paints(d)
          );
          // O item não conta: a ordem dele é a que muda.
          const outer = members(ctx).filter(
            m =>
              !(
                m.contains(el) ||
                el.contains(m) ||
                m.contains(target) ||
                target.contains(m)
              ) && paints(m)
          );
          ok = inner.every(d =>
            outer.every(
              m =>
                !meet(d, m) ||
                above(el, k, m, base(m)) ===
                  above(d, d === el ? own : base(d), m, base(m))
            )
          );
          // Volta para o fluxo (item de flex sem posição): o que está no fluxo depois dele no HTML e encosta nele
          // passaria a cobri-lo.
          if (ok && own === -0.5)
            ok = ![...ctx.querySelectorAll<HTMLElement>("*")].some(
              d =>
                !(
                  el.contains(d) ||
                  d.contains(el) ||
                  d.contains(target) ||
                  target.contains(d)
                ) &&
                Boolean(
                  el.compareDocumentPosition(d) &
                    Node.DOCUMENT_POSITION_FOLLOWING
                ) &&
                getComputedStyle(d).position === "static" &&
                !isLayer(d) &&
                (boxPaints(d) ||
                  [...d.childNodes].some(
                    n => n.nodeType === Node.TEXT_NODE && n.textContent?.trim()
                  )) &&
                meet(d, el)
            );
        }
      }
      opened.set(el, ok);
      return ok;
    };
    const duel = (rival: HTMLElement) => {
      let lca: HTMLElement | null = target.parentElement;
      while (lca && !lca.contains(rival)) lca = lca.parentElement;
      if (!(lca && page.contains(lca))) return null;
      let ctx: HTMLElement = page;
      for (
        let c: HTMLElement | null = lca;
        c && c !== page;
        c = c.parentElement
      )
        if (layerNow(c)) {
          ctx = c;
          break;
        }
      let a: HTMLElement = target;
      for (
        let e: HTMLElement | null = target;
        e && e !== lca;
        e = e.parentElement
      )
        if (e === target || layerNow(e)) a = e;
      let layer: HTMLElement | null = null;
      let placed: HTMLElement | null = null;
      for (
        let e: HTMLElement | null = rival;
        e && e !== lca;
        e = e.parentElement
      )
        if (layerNow(e)) layer = e;
        else if (getComputedStyle(e).position !== "static") placed = e;
      return { a, b: layer ?? placed ?? rival, ctx };
    };
    /** Uma disputa: o representante do item (`a`) e os rivais dentro da mesma camada. */
    interface Level {
      a: HTMLElement;
      rivals: Set<HTMLElement>;
    }
    const levels = new Map<HTMLElement, Level>();
    const levelOf = new Map<HTMLElement, Level>();
    /** Votos de "x está pintado por cima de y", par a par, somados de todos os pontos (o item conta como `target`). */
    const votes = new Map<HTMLElement, Map<HTMLElement, number>>();
    const over = (x: HTMLElement, y: HTMLElement) =>
      (votes.get(x)?.get(y) ?? 0) - (votes.get(y)?.get(x) ?? 0);
    /** Quem está logo acima e logo abaixo do item em algum ponto: os candidatos de Avançar e Recuar. */
    const nextUp = new Set<HTMLElement>();
    const nextDown = new Set<HTMLElement>();
    /** O que cada rival representa nos pontos do item (ele e o que tem dentro e pinta junto com ele). */
    const hitsOf = new Map<HTMLElement, Set<HTMLElement>>();
    /**
     * Textura ou brilho por cima de tudo (o grão do Universo): sem texto, não recebe o ponteiro e quase transparente ou
     * misturado. Não cobre o item — o design o quer por cima de tudo, e passar dele levaria o resto junto.
     */
    const overlays = new Map<HTMLElement, boolean>();
    const overlay = (el: HTMLElement) => {
      let is = overlays.get(el);
      if (is === undefined) {
        const cs = getComputedStyle(el);
        is =
          !(el.textContent ?? "").trim() &&
          cs.pointerEvents === "none" &&
          (Number(cs.opacity) < 0.35 || cs.mixBlendMode !== "normal");
        overlays.set(el, is);
      }
      return is;
    };
    // Quem conta como rival num ponto: fora do item e dos contêineres dele, visível, e não um contêiner de algo que
    // já apareceu ali (o fundo dele fica embaixo; quem conta é o de dentro).
    const counts = (stack: HTMLElement[], e: HTMLElement, k: number) =>
      !(target.contains(e) || e.contains(target)) &&
      seen(e) &&
      !overlay(e) &&
      !stack.slice(0, k).some(x => x !== e && e.contains(x));
    // Antes de tudo, de fora para dentro, os contêineres do item que dá para desfazer (valem para todas as disputas).
    let reach: HTMLElement | null = null;
    for (const stack of stacks) {
      if (!stack.some(e => target.contains(e))) continue;
      stack.forEach((e, k) => {
        if (!counts(stack, e, k)) return;
        let l: HTMLElement | null = target.parentElement;
        while (l && !l.contains(e)) l = l.parentElement;
        if (l && (!reach || l.contains(reach))) reach = l;
      });
    }
    const outside: HTMLElement[] = [];
    for (
      let e = target.parentElement;
      reach && e && e !== reach && page.contains(e);
      e = e.parentElement
    )
      outside.unshift(e);
    for (const e of outside) {
      if (!isLayer(e)) continue;
      let ctx: HTMLElement = page;
      for (let c = e.parentElement; c && c !== page; c = c.parentElement)
        if (layerNow(c)) {
          ctx = c;
          break;
        }
      if (canOpen(e, ctx)) opens.add(e);
    }
    // Avançar/Recuar passam de uma camada só. Caixa de fora que é camada pelo z-index (a "área" trazida para frente,
    // com o título dentro): sem abrir, passar do fundo dela é passar do título junto. Abre quando tem mais de uma
    // coisa ali (ela e o de dentro) e, sem a camada, nada além do item troca de lado.
    if (op === "forward" || op === "backward") {
      const rivals = new Set<HTMLElement>();
      for (const stack of stacks)
        if (stack.some(e => target.contains(e)))
          stack.forEach((e, k) => {
            if (counts(stack, e, k)) rivals.add(e);
          });
      for (const e of rivals) {
        let lca: HTMLElement | null = target.parentElement;
        while (lca && !lca.contains(e)) lca = lca.parentElement;
        const chain: HTMLElement[] = [];
        for (let up = e.parentElement; up && up !== lca; up = up.parentElement)
          chain.push(up);
        for (const up of chain) {
          if (!layerNow(up)) continue;
          // Abrir só separa o que tem posição ou camada própria lá dentro; o que está no fluxo continua pintado junto
          // com ela (a legenda do Holofote, com o texto dentro, passa inteira — sem mexer nela).
          const inner = [...rivals].filter(r => r !== up && up.contains(r));
          const apart = inner.filter(
            r => getComputedStyle(r).position !== "static" || isLayer(r)
          );
          const together = boxPaints(up) || inner.some(r => !apart.includes(r));
          if (apart.length + (together ? 1 : 0) < 2) continue;
          let ctx: HTMLElement = page;
          for (let c = up.parentElement; c && c !== page; c = c.parentElement)
            if (layerNow(c)) {
              ctx = c;
              break;
            }
          if (canOpen(up, ctx)) opens.add(up);
        }
      }
    }
    // Com as caixas abertas já decididas, a camada de cada um pode ter mudado (o de dentro passa a ser pintado fora).
    bases.clear();
    peaks.clear();
    /**
     * Embaixo do fundo de um contêiner do item que fica onde está (não vai junto com o item contra `e`): o item só
     * chegaria lá sumindo atrás desse fundo — o botão do hero escondido sob a faixa escura de números não conta.
     */
    const buried = (
      stack: HTMLElement[],
      at: number,
      e: HTMLElement,
      k: number
    ) =>
      stack.slice(at + 1, k).some(f => {
        if (
          f === target ||
          !f.contains(target) ||
          f.contains(e) ||
          layerNow(f) ||
          !boxPaints(f)
        )
          return false;
        for (let u = f.parentElement; u && !u.contains(e); u = u.parentElement)
          if (layerNow(u)) return false;
        return true;
      });
    /** Algo ficou de fora por estar embaixo do fundo da caixa do item (ver `buried`). */
    let walled = false;
    for (const stack of stacks) {
      const at = stack.findIndex(e => target.contains(e));
      if (at < 0) continue;
      // A pilha do ponto resumida, de cima para baixo: um lugar por rival (quem o representa) e o item.
      const seq: HTMLElement[] = [];
      stack.forEach((e, k) => {
        if (k === at) {
          seq.push(target);
          return;
        }
        if (!counts(stack, e, k)) return;
        if (k > at && buried(stack, at, e, k)) {
          walled = true;
          return;
        }
        const pair = duel(e);
        if (!pair) return;
        const hits = hitsOf.get(pair.b) ?? new Set<HTMLElement>();
        hitsOf.set(pair.b, hits.add(e));
        if (seq.includes(pair.b)) return;
        const level = levels.get(pair.ctx) ?? {
          a: pair.a,
          rivals: new Set<HTMLElement>(),
        };
        levels.set(pair.ctx, level);
        if (level.a !== pair.a) return;
        level.rivals.add(pair.b);
        levelOf.set(pair.b, level);
        seq.push(pair.b);
      });
      seq.forEach((x, i) => {
        const row = votes.get(x) ?? new Map<HTMLElement, number>();
        votes.set(x, row);
        for (const y of seq.slice(i + 1)) row.set(y, (row.get(y) ?? 0) + 1);
      });
      const mine = seq.indexOf(target);
      if (mine > 0) nextUp.add(seq[mine - 1] as HTMLElement);
      if (mine < seq.length - 1) nextDown.add(seq[mine + 1] as HTMLElement);
    }

    let next = siteRef.current;
    for (const c of clippers)
      next = stylerOf(c)?.(next, { overflow: "visible" }) ?? next;
    for (const { el, radius } of rounded)
      next = stylerOf(el)?.(next, { borderRadius: radius }) ?? next;
    const unclipped = clippers.length > 0;

    /**
     * Fundo do bloco: imagem, vídeo ou véu sem texto cobrindo (quase) o bloco todo, ou o próprio fundo da seção. "Enviar
     * para trás" e "Recuar" não passam dele — o item sumiria atrás do fundo; "Avançar" e "Trazer para frente" sim.
     */
    const fills = (el: HTMLElement) => {
      const block = el.closest<HTMLElement>("[data-block-id]");
      if (!block) return false;
      const r = el.getBoundingClientRect();
      const b = block.getBoundingClientRect();
      const w = Math.min(r.right, b.right) - Math.max(r.left, b.left);
      const h = Math.min(r.bottom, b.bottom) - Math.max(r.top, b.top);
      return w > 0 && h > 0 && w * h >= 0.85 * b.width * b.height;
    };
    /** O item fica (quase) todo dentro da caixa: atrás dela, sumiria. */
    const hides = (h: HTMLElement) => {
      const r = h.getBoundingClientRect();
      const w = Math.min(r.right, box.right) - Math.max(r.left, box.left);
      const v = Math.min(r.bottom, box.bottom) - Math.max(r.top, box.top);
      return w > 0 && v > 0 && w * v >= 0.85 * box.width * box.height;
    };
    const backdrop = (el: HTMLElement) => {
      // A cor ou imagem de fundo da seção de outro bloco, com o item todo em cima dela (o título arrastado para dentro
      // do hero do Grana na Hora): nos pontos do item, o rival só pinta o fundo de uma caixa que ocupa o bloco e tem o
      // conteúdo dele dentro. Só encostando (a foto do PagaTG sob a seção de baixo), não — Recuar volta para trás dela.
      const hits = [...(hitsOf.get(el) ?? [])];
      if (
        hits.length &&
        hits.every(
          h => boxPaints(h) && h.children.length > 0 && fills(h) && hides(h)
        )
      )
        return true;
      if ((el.textContent ?? "").trim()) return false;
      const cs = getComputedStyle(el);
      if (
        !(
          /absolute|fixed/.test(cs.position) ||
          el.matches("img,video,picture,svg,canvas,iframe")
        )
      )
        return false;
      return fills(el);
    };
    /** Para trás parou no fundo do bloco (que ficaria por cima do item). */
    let floored = false;
    /** Algum rival não subiu: subindo, cobriria outra coisa (ver `place`). */
    let held = false;
    /** Avançar/Recuar: o vizinho que o item passa, e se passou de mais de uma camada (sem lugar exato entre elas). */
    let passed: HTMLElement | undefined;
    let extra = false;
    /** Avançar/Recuar: não há lugar para o item passar do vizinho sem outro item mudar de camada. */
    let blocked = false;
    for (const el of [...nextDown])
      if (backdrop(el)) {
        nextDown.delete(el);
        floored = true;
      }

    const me = (level: Level, el: HTMLElement) =>
      el === level.a ? target : el;
    /**
     * Ordem de hoje na disputa, de baixo para cima: a que o navegador pinta nos pontos do item; entre quem nunca se
     * cruzou ali, o z-index e a ordem no HTML.
     */
    const orderOf = (level: Level) => {
      const left = new Set([level.a, ...level.rivals]);
      const fallback = (x: HTMLElement, y: HTMLElement) =>
        zOf(x) - zOf(y) ||
        (x.compareDocumentPosition(y) & Node.DOCUMENT_POSITION_FOLLOWING
          ? -1
          : 1);
      const out: HTMLElement[] = [];
      while (left.size) {
        const all = [...left];
        const free = all.filter(
          x => !all.some(y => y !== x && over(me(level, x), me(level, y)) > 0)
        );
        const pick = (free.length ? free : all).sort(
          fallback
        )[0] as HTMLElement;
        out.push(pick);
        left.delete(pick);
      }
      return out;
    };
    /**
     * Avançar/Recuar: o vizinho mais perto do item entre os candidatos (o que fica entre ele e os outros). Os que nunca
     * se cruzam nos pontos do item (o cabeçalho fixo que só encosta no alto) se ordenam pela camada de pintura.
     */
    const nearest = (cands: Set<HTMLElement>, up: boolean) =>
      [...cands].sort((x, y) =>
        up ? over(x, y) || byPaint(x, y) : over(y, x) || byPaint(y, x)
      )[0];

    /**
     * Representante que é um contêiner do item (camada que não deu para desfazer, como o conteúdo do hero com
     * `z-index`): mudar a ordem dele leva junto tudo o que tem dentro. Rival que encosta em outra coisa de dentro (a
     * onda do rodapé do hero sob o texto e o outro botão) fica do mesmo lado — só o item devia mudar.
     */
    const pinnedOf = (level: Level) => {
      const out = new Set<HTMLElement>();
      if (level.a === target) return out;
      const inner = [
        level.a,
        ...level.a.querySelectorAll<HTMLElement>("*"),
      ].filter(
        e =>
          !(target.contains(e) || e.contains(target)) &&
          (boxPaints(e) ||
            [...e.childNodes].some(
              n => n.nodeType === Node.TEXT_NODE && n.textContent?.trim()
            )) &&
          seen(e)
      );
      const meets = (x: DOMRect, y: DOMRect) =>
        Math.min(x.right, y.right) - Math.max(x.left, y.left) > 3 &&
        Math.min(x.bottom, y.bottom) - Math.max(x.top, y.top) > 3;
      const boxes = inner.map(e => e.getBoundingClientRect());
      for (const r of level.rivals) {
        const q = r.getBoundingClientRect();
        if (boxes.some(b => meets(b, q))) out.add(r);
      }
      return out;
    };
    /** A ordem que cada disputa quer; `pin` = sem passar dos rivais presos (ver `pinnedOf`). */
    const ordersFor = (pin: boolean) => {
      const out = new Map<Level, HTMLElement[]>();
      for (const level of levels.values()) {
        const now = orderOf(level);
        const mine = now.indexOf(level.a);
        const rest = now.filter(el => el !== level.a);
        const pinned = pin ? pinnedOf(level) : new Set<HTMLElement>();
        let want = now;
        if (op === "front") {
          // Logo abaixo do primeiro rival preso que já estava em cima dele (sem preso: no topo).
          const stop = rest.findIndex(
            el => pinned.has(el) && now.indexOf(el) > mine
          );
          want =
            stop < 0
              ? [...rest, level.a]
              : [...rest.slice(0, stop), level.a, ...rest.slice(stop)];
        }
        if (op === "back") {
          // Para trás de tudo, menos do fundo do bloco (e dos presos) que já estava embaixo dele.
          const floor = rest.reduce(
            (m, el, i) =>
              (backdrop(el) || pinned.has(el)) && now.indexOf(el) < mine
                ? i
                : m,
            -1
          );
          want = [
            ...rest.slice(0, floor + 1),
            level.a,
            ...rest.slice(floor + 1),
          ];
          if (rest.some(el => backdrop(el) && now.indexOf(el) < mine))
            floored = true;
        }
        out.set(level, want);
      }
      if (op === "forward" || op === "backward") {
        // Recuar não passa de um rival preso (o grupo iria junto); Avançar passa (ver abaixo).
        const held = new Set(
          pin && op === "backward"
            ? [...levels.values()].flatMap(level => [...pinnedOf(level)])
            : []
        );
        const step = nearest(
          new Set(
            [...(op === "forward" ? nextUp : nextDown)].filter(
              el => !held.has(el)
            )
          ),
          op === "forward"
        );
        passed = step;
        const level = step ? levelOf.get(step) : undefined;
        const want = level ? out.get(level) : undefined;
        if (step && level && want) {
          const rest = want.filter(el => el !== level.a);
          const at = rest.indexOf(step);
          rest.splice(op === "forward" ? at + 1 : at, 0, level.a);
          out.set(level, rest);
        }
      }
      return out;
    };
    // Muda algo? Em alguma disputa o item troca de lado com alguém.
    const differs = (o: Map<Level, HTMLElement[]>) =>
      [...o].some(([level, want]) => {
        const now = orderOf(level);
        return want.some((el, i) => el !== now[i]);
      });
    // Primeiro sem levar o resto do contêiner junto. Se assim nada muda: para frente, vale mesmo levando (pôr o item
    // por cima é o pedido); para trás, não — o grupo inteiro iria para trás de quem encosta nele.
    const raise = op === "front" || op === "forward";
    let orders = ordersFor(true);
    let grouped = false;
    if (!differs(orders)) {
      const all = ordersFor(false);
      if (differs(all)) {
        if (raise) orders = all;
        else grouped = true;
      }
    }
    const changed = differs(orders);

    const write = (el: HTMLElement, z: number) => {
      const cs = getComputedStyle(el);
      // z-index vale em item de flex/grid sem posição; fora disso, `relative` (sem mexer no lugar).
      const place = cs.position === "static" && !flexItem(el);
      next =
        stylerOf(el)?.(next, {
          zIndex: z,
          ...(place ? { position: "relative" } : {}),
        }) ?? next;
    };
    /**
     * Sem o z-index (e a posição) que as Camadas gravaram no item: o lugar que o template dá a ele. É o único jeito de
     * voltar para trás do que vem depois no HTML sem passar do fundo da página — o "Recuar" depois de um "Avançar".
     * O estilo do template se lê desligando por um instante os estilos gravados do bloco (as tags dele).
     */
    const bareOf = (el: HTMLElement) => {
      const owner = el.parentElement?.closest<HTMLElement>("[data-block-id]");
      if (!owner || el.dataset.blockId || !page.contains(owner)) return null;
      const tags = [...owner.children].filter(
        (c): c is HTMLStyleElement => c instanceof HTMLStyleElement
      );
      if (!tags.length) return null;
      const cs = getComputedStyle(el);
      const now = { position: cs.position, z: cs.zIndex };
      for (const t of tags) t.disabled = true;
      const tpl = {
        position: getComputedStyle(el).position,
        z: getComputedStyle(el).zIndex,
      };
      for (const t of tags) t.disabled = false;
      if (tpl.position === now.position && tpl.z === now.z) return null;
      const st = el.style;
      const kept = ["z-index", "position"].map(
        p => [p, st.getPropertyValue(p), st.getPropertyPriority(p)] as const
      );
      st.setProperty("z-index", tpl.z, "important");
      st.setProperty("position", tpl.position, "important");
      // No fluxo: pintado pelo contêiner com posição em volta (ou com o fluxo da página, -0,5).
      const flow = !isLayer(el) && tpl.position === "static";
      const z = isLayer(el)
        ? tpl.z === "auto"
          ? 0
          : zOf(el)
        : flow && !holder(el)
          ? -0.5
          : 0;
      for (const [p, v, prio] of kept)
        if (v) st.setProperty(p, v, prio);
        else st.removeProperty(p);
      return {
        flow,
        patch: {
          zIndex: undefined,
          ...(tpl.position === now.position ? {} : { position: undefined }),
        },
        z,
      };
    };
    /**
     * Grava a ordem da disputa mexendo só no representante do item: o z-index que o põe acima de tudo o que fica
     * embaixo e abaixo do que fica em cima — e que não o faz trocar de lado com quem o cobre e não está na disputa (o
     * véu do hero sob o conteúdo dele). Negativo só dentro de uma camada, que segura o fundo dela embaixo.
     *
     * Sem nenhum que sirva: se tudo o que tem de ficar em cima está num contêiner que não tem o que fica embaixo, o
     * contêiner vira camada (`isolation`) e o item vai para trás de tudo ali dentro — sem tocar nos outros (um degradê
     * desenhado por cima da foto continua por cima). Senão o item fica no menor possível e só sobe quem precisa.
     */
    const place = (level: Level, want: HTMLElement[], ctx: HTMLElement) => {
      try {
        placeIn(level, want, ctx);
      } finally {
        written.clear();
        bared.clear();
      }
    };
    const placeIn = (level: Level, want: HTMLElement[], ctx: HTMLElement) => {
      const a = level.a;
      const at = want.indexOf(a);
      const under = want.slice(0, at);
      const overs = want.slice(at + 1);
      const box = a.getBoundingClientRect();
      const touches = (el: HTMLElement) => {
        const r = el.getBoundingClientRect();
        return (
          Math.min(r.right, box.right) - Math.max(r.left, box.left) > 3 &&
          Math.min(r.bottom, box.bottom) - Math.max(r.top, box.top) > 3
        );
      };
      // Quem cobre o representante e não está na disputa (nem é parte de um rival, nem contêiner dele) e pinta algo
      // que aparece (os slides escondidos do carrossel, com opacidade 0, não contam — nem sobem).
      const others = members(ctx).filter(
        el =>
          !(
            el.contains(a) ||
            a.contains(el) ||
            [...level.rivals].some(r => r.contains(el) || el.contains(r))
          ) &&
          touches(el) &&
          paints(el) &&
          seen(el)
      );
      const now = base(a);
      const low = [
        ...under,
        ...others.filter(el => !above(el, base(el), a, now)),
      ];
      const high = [
        ...overs,
        ...others.filter(el => above(el, base(el), a, now)),
      ];
      /**
       * O mais alto que um rival de baixo pinta em cima do item: ele e o que tem dentro que encosta no item — menos o
       * que fica em cima (o título com z-index dentro da caixa escura do PagaTG: passar da caixa não é passar dele).
       */
      const bare = bareOf(a);
      const crests = new Map<HTMLElement, number>();
      const crest = (el: HTMLElement): number => {
        let top = crests.get(el);
        if (top !== undefined) return top;
        // O rival conta sempre (encosta no item em algum ponto, mesmo que só na beirada); o de dentro, se encosta.
        const r = el.getBoundingClientRect();
        const meets =
          low.includes(el) ||
          (Math.min(r.right, box.right) > Math.max(r.left, box.left) &&
            Math.min(r.bottom, box.bottom) > Math.max(r.top, box.top));
        top = meets ? base(el) : Number.NEGATIVE_INFINITY;
        if (!layerNow(el))
          for (const c of el.children)
            if (isItem(c) && !high.includes(c)) top = Math.max(top, crest(c));
        crests.set(el, top);
        return top;
      };
      /** Um lugar para o item: um z-index gravado (camada própria) ou sem nada gravado (`bare`, ver `bareOf`). */
      interface Try {
        bare?: true;
        z: number;
      }
      const as = (t: Try) => {
        bared.delete(a);
        written.delete(a);
        if (t.bare && bare?.flow) bared.add(a);
        else written.add(a);
      };
      const fits = (t: Try) => {
        as(t);
        return (
          low.every(r => above(a, t.z, r, crest(r))) &&
          high.every(r => above(r, base(r), a, t.z))
        );
      };
      const lowest = isLayer(ctx)
        ? Math.min(0, ...high.map(r => Math.floor(base(r)) - 1))
        : 0;
      const highest = Math.max(0, ...low.map(r => Math.ceil(crest(r)) + 1));
      const tries: Try[] = [];
      for (let z = lowest; z <= highest; z++) tries.push({ z });
      // Sem o que as Camadas gravaram: às vezes o único lugar (no fluxo, -0,5; ou no contêiner que o pinta, antes
      // de quem vem depois dele no HTML), mesmo com um número igual a um dos outros.
      if (bare) tries.push({ bare: true, z: bare.z });
      const put = (t: Try) => {
        if (t.bare && bare) next = stylerOf(a)?.(next, bare.patch) ?? next;
        else write(a, t.z);
      };
      // De baixo para cima (no mesmo número, sem nada gravado pinta antes: no lugar do contêiner).
      const up = (x: Try, y: Try) =>
        x.z - y.z || (x.bare ? -1 : 0) - (y.bare ? -1 : 0);
      // No topo: o menor que basta; embaixo: o maior que basta; no meio, qualquer um entre os vizinhos.
      if (!high.length || low.length) tries.sort(up);
      else tries.sort((x, y) => up(y, x));
      const fit = tries.find(fits);
      if (fit !== undefined) {
        put(fit);
        return;
      }
      // Avançar/Recuar sem lugar entre os dois vizinhos (eles pintam juntos — a faixa e as fotos dentro da mesma
      // mídia do hero): passa do vizinho, mesmo passando de outros, sem mexer em ninguém. Só na disputa do passo.
      const was = orderOf(level);
      const stepped = want.some((el, i) => el !== was[i]);
      const step = !stepped
        ? undefined
        : op === "forward"
          ? [...tries].sort(up).find(t => {
              as(t);
              return low.every(r => above(a, t.z, r, crest(r)));
            })
          : op === "backward"
            ? [...tries]
                .sort((x, y) => up(y, x))
                .find(t => {
                  as(t);
                  return high.every(r => above(r, base(r), a, t.z));
                })
            : undefined;
      if (step !== undefined) {
        put(step);
        extra = true;
        return;
      }
      bared.delete(a);
      // Daqui em diante o item sempre recebe um z-index (camada própria).
      written.add(a);
      // O contêiner de tudo o que fica em cima, abaixo da camada da disputa.
      let box2: HTMLElement | null = a.parentElement;
      while (box2 && !high.every(r => box2?.contains(r)))
        box2 = box2.parentElement;
      if (
        box2 &&
        box2 !== ctx &&
        ctx.contains(box2) &&
        stylerOf(box2) &&
        !low.some(r => box2?.contains(r)) &&
        low.every(r => above(box2 as HTMLElement, 0, r, crest(r)))
      ) {
        next = stylerOf(box2)?.(next, { isolation: "isolate" }) ?? next;
        write(a, Math.min(-1, ...high.map(r => Math.floor(base(r)) - 1)));
        return;
      }
      // Avançar/Recuar mexem só no item: sem lugar para ele sozinho, ninguém sobe no lugar dele (ver `blocked`).
      if (op === "forward" || op === "backward") {
        if (stepped) blocked = true;
        return;
      }
      const z = Math.max(
        0,
        ...low.map(r => {
          const top = crest(r);
          return above(a, Math.ceil(top), r, top)
            ? Math.ceil(top)
            : Math.ceil(top) + 1;
        })
      );
      write(a, z);
      let prev = { el: a, z };
      const all = members(ctx);
      for (const r of [...high].sort(byPaint)) {
        const own = base(r);
        if (above(r, own, a, z) && above(r, own, prev.el, prev.z)) continue;
        // Vira camada própria sem baixar nada do que tem dentro.
        let rz = Math.max(Math.ceil(peak(r)), prev.z);
        if (!above(r, rz, prev.el, prev.z)) rz++;
        // Subindo, o rival não pode cobrir quem hoje fica por cima dele e não está na disputa (as manchas de luz do
        // hero do Instafan por cima do texto e do botão): aí o item fica na frente dele.
        const rb = r.getBoundingClientRect();
        const covers = all.some(m => {
          if (
            m === r ||
            m.contains(r) ||
            r.contains(m) ||
            m.contains(a) ||
            a.contains(m) ||
            high.includes(m) ||
            low.includes(m) ||
            !(paints(m) && seen(m))
          )
            return false;
          const q = m.getBoundingClientRect();
          return (
            Math.min(q.right, rb.right) - Math.max(q.left, rb.left) > 3 &&
            Math.min(q.bottom, rb.bottom) - Math.max(q.top, rb.top) > 3 &&
            above(m, base(m), r, own) &&
            !above(m, base(m), r, rz)
          );
        });
        if (covers) {
          held = true;
          continue;
        }
        write(r, rz);
        prev = { el: r, z: rz };
      }
    };
    if (changed)
      for (const el of opens)
        next = stylerOf(el)?.(next, { zIndex: "auto" }) ?? next;
    if (changed)
      for (const [ctx, level] of levels) {
        const want = orders.get(level);
        if (want) place(level, want, ctx);
      }
    if (blocked) {
      say(
        op === "forward"
          ? "Não dá para avançar só este item: o que está logo acima dele só fica embaixo se outros itens mudarem de camada."
          : "Não dá para recuar só este item: o que está logo abaixo dele só fica em cima se outros itens mudarem de camada."
      );
      return none();
    }

    // Cortado por uma caixa que não dá para abrir: a parte de fora não aparece, por cima de nada.
    const stuckNote =
      stuck === "scroll"
        ? "Este item está dentro de um carrossel ou caixa com rolagem, que corta o que sai dela: fora dali ele não aparece. Arraste-o de volta para dentro."
        : stuck
          ? "Este item passou da borda da seção dele, e a seção corta o que sai dela: fora dali ele não aparece. Arraste-o de volta para dentro da seção."
          : "";
    if (!(changed || unclipped)) {
      // Para frente com a parte cortada: o que falta é a borda, não a camada.
      say(
        stuckNote && (raise || levels.size === 0)
          ? stuckNote
          : levels.size === 0 && !walled
            ? "Nada se sobrepõe a este item, então não há camada para trocar. Arraste-o até encostar em outro e tente de novo."
            : raise
              ? "Já está na frente."
              : grouped
                ? "Já está atrás do que dá sem mexer no resto: mais para trás, o grupo em que ele está (com os textos e botões em volta) iria junto."
                : floored
                  ? "Já está atrás de tudo, menos do fundo do bloco: atrás da imagem ou do véu que cobre o bloco, o item sumiria."
                  : walled
                    ? "Já está atrás do que dá: mais para trás, ele sumiria atrás do fundo da caixa em que está."
                    : "Já está atrás."
      );
      return none();
    }
    if (dry) return { changes: true, note: "" };
    edit(next, {
      id: selected.id,
      key: `layer:${selected.id}:${elPath}`,
      label: `Camada · ${labelOf(selected.type)}`,
    });
    // O vizinho é uma caixa que é camada e tem dentro outra camada (o título com z-index na "área" trazida para
    // frente): passou das duas. Texto comum dentro da caixa não conta — é parte dela.
    const step = passed;
    const hits = [...((step && hitsOf.get(step)) ?? [])];
    if (
      hits.length > 1 &&
      hits.some(
        h =>
          h !== step &&
          (getComputedStyle(h).position !== "static" || isLayer(h))
      )
    )
      extra = true;
    if (stuckNote && raise) flash(stuckNote);
    else if (held && !raise)
      flash(
        "Foi para trás do que dava sem mexer no resto: mais para trás, o que está embaixo dele teria de subir e cobriria outros textos ou botões."
      );
    else if (extra && (op === "forward" || op === "backward"))
      flash(
        op === "forward"
          ? "Passou de mais de uma camada: não há como parar entre as que estavam logo acima dele sem mudar outros itens de lugar (uma caixa presa ao que tem dentro, ou itens no mesmo nível)."
          : "Passou de mais de uma camada: não há como parar entre as que estavam logo abaixo dele sem mudar outros itens de lugar (uma caixa presa ao que tem dentro, ou itens no mesmo nível)."
      );
    return { changes: true, note: "" };
  };

  // Barra de edição junto do que foi clicado: o que ela mostra depende do elemento (texto, caixa, imagem ou vídeo).
  // Agrupar e alinhar: o que a barra rápida mostra para a seleção atual.
  const savedGroup =
    selected && elPath ? groupOfMember(selected.groups, elPath) : undefined;
  const arrange: Arrange = {
    canMove: true,
    count: multiPaths?.length ?? 1,
    // Vários itens: "grupo" só se forem exatamente os do grupo salvo. Um item só: se faz parte de um grupo.
    grouped: multiPaths
      ? Boolean(
          savedGroup &&
            savedGroup.length === multiPaths.length &&
            multiPaths.every(p => savedGroup.includes(p))
        )
      : Boolean(savedGroup),
    onAlign: alignSelection,
    onDelete: () => blockAction("delete"),
    onDuplicate: duplicateSelection,
    onGroup: groupSelection,
    onSave: elementLibrary ? openSaveElement : undefined,
    onUngroup: ungroupSelection,
    styleClip: {
      from: styleClip?.from,
      onCopy: copyStyle,
      onPaste: styleClip ? pasteStyle : undefined,
    },
  };

  const quick = (() => {
    if (!selected || framing || handActive || aiBusy) return null;
    const node = canvasRef.current ? blockEl(selected.id) : null;
    const el = node ? (elPath ? elementAt(node, elPath) : node) : null;
    if (!(el && canvasRef.current)) return null;
    const def = getBlockDefinition(selected.type);
    const vars = themeVars(site.theme);
    const resolve = (c: string) => {
      const m = /^var\((--sb-[a-z-]+)\)$/.exec(c);
      return m?.[1] ? (vars[m[1]] ?? c) : c;
    };
    const view = selectedView ?? selected;
    const style = (elPath ? itemStyle(view, elPath) : view.style) ?? {};
    const own = Array.from(el.childNodes).some(
      n => n.nodeType === Node.TEXT_NODE && (n.textContent ?? "").trim()
    );
    // Moldura da mídia do post: a barra mostra o que ela guarda (imagem ou vídeo).
    // Caixa que só embrulha um vídeo: é o vídeo.
    // Bloco Imagem inteiro (a foto solta): é a foto — "Adicionar imagem" poria outra atrás dela.
    const wholeImage = !elPath && selected.type === "image";
    const inner =
      el.classList.contains("sb-post-media") || wholeImage
        ? el.querySelector(MEDIA_IN_FRAME)
        : wrappedVideo(el);
    const mediaEl = inner ?? el;
    const kind: QuickKind =
      mediaEl instanceof HTMLImageElement || isEmptyImage(mediaEl)
        ? "image"
        : mediaEl instanceof HTMLVideoElement ||
            mediaEl instanceof HTMLIFrameElement
          ? "video"
          : (elPath && own) || (!elPath && isPlainText(selected))
            ? "text"
            : "box";
    const cs = getComputedStyle(el);
    // Caixa com texto dentro (cartão-link): o estado dos botões vem do primeiro texto dela, que é o que a pessoa vê.
    const textOf = (e: HTMLElement) => (own ? e : firstTextElement(e));
    const selId = selected.id;
    const selPath = elPath;
    const readText = () => {
      // Na hora do clique o canvas pode já ter sido redesenhado: procura o elemento de novo (o antigo não tem estilo).
      const fresh = blockEl(selId);
      const now = fresh ? (selPath ? elementAt(fresh, selPath) : fresh) : null;
      const target = textOf(now?.isConnected ? now : el);
      const t = getComputedStyle(target);
      return {
        align: cs.textAlign,
        bold: Number.parseInt(t.fontWeight, 10) >= 600,
        family: fontName(t.fontFamily),
        italic: t.fontStyle === "italic",
        ...readLiveSpacing(target),
        size: Number.parseFloat(t.fontSize) || 16,
        underline: t.textDecorationLine.includes("underline"),
        weight: Number.parseInt(t.fontWeight, 10) || 400,
      };
    };
    const live: LiveText = { ...readText(), read: readText };
    let media: QuickMedia | undefined;
    if (def && (kind === "image" || kind === "video")) {
      const target = mediaTarget({
        currentPost,
        defaults: def.defaults,
        fields: def.fields,
        hint: wholeImage
          ? {
              field: "src",
              n: focusHint.n,
              value: String(selected.props.src ?? ""),
            }
          : focusHint,
        props: selected.props,
        site,
        video: kind === "video",
      });
      if (target) {
        const mode = mediaMode(target.value);
        media = {
          field:
            target.kind === "post"
              ? { key: "coverImage", kind: "image", label: "Imagem" }
              : target.field,
          mode: kind === "video" && mode === "image" ? "imported" : mode,
          onChange: value =>
            edit(
              applyMedia(siteRef.current, selected.id, target, value, {
                defaults: def.defaults,
                props: selected.props,
              }),
              {
                id: selected.id,
                key: `media:${selected.id}:${focusHint.n}`,
                label: `Mídia · ${labelOf(selected.type)}`,
              }
            ),
          onUpload: onUploadImage,
          value: target.value,
        };
      }
    }
    // Caixa com imagem de fundo própria (o selo sobre a foto, um cartão com fundo): o campo dessa imagem.
    // `url("…")` (o que os blocos gravam; a textura `data:` tem `'` e `)` dentro) ou sem aspas.
    const ownBg = bgUrlOf(el.getAttribute("style") ?? "");
    // A foto que aparece de fato: o "Fundo" do item (estilo) ou o CSS do template podem cobrir a do campo — aí
    // trocar o campo não mudaria nada na tela, e a troca vai para o fundo do item (`bgImageMedia`).
    const shownBgUrl = bgUrlOf(cs.backgroundImage);
    const fieldShown =
      !/url\(/i.test(String(style.background ?? "")) &&
      (!shownBgUrl ||
        !ownBg ||
        shownBgUrl === ownBg ||
        shownBgUrl.endsWith(ownBg) ||
        (() => {
          try {
            return new URL(ownBg, location.href).href === shownBgUrl;
          } catch {
            return false;
          }
        })());
    if (
      def &&
      !media &&
      ownBg &&
      fieldShown &&
      (kind === "box" || kind === "text")
    ) {
      const target = mediaTarget({
        currentPost,
        defaults: def.defaults,
        fields: def.fields,
        hint: { ...focusHint, field: undefined, value: ownBg },
        props: selected.props,
        site,
      });
      if (target && target.kind !== "post")
        media = {
          card: true,
          field: target.field,
          mode: "image",
          onChange: value =>
            edit(
              applyMedia(siteRef.current, selected.id, target, value, {
                defaults: def.defaults,
                props: selected.props,
              }),
              {
                id: selected.id,
                key: `media:${selected.id}:${focusHint.n}`,
                label: `Mídia · ${labelOf(selected.type)}`,
              }
            ),
          onUpload: onUploadImage,
          value: target.value,
        };
    }
    // Cartão ou caixa de um item de lista (não a imagem em si): a imagem do item entra na barra — trocar ou pôr uma.
    if (def && !media && (kind === "box" || kind === "text")) {
      // Os links de dentro do próprio cartão primeiro: o do post que ele mostra.
      const inside = [
        ...new Set(
          Array.from(el.querySelectorAll("a[href]"))
            .map(a => stripBase(a.getAttribute("href") ?? "", basePath))
            .filter(h => h && !h.startsWith("#"))
        ),
      ];
      const target = cardMediaTarget({
        defaults: def.defaults,
        fields: def.fields,
        hint: inside.length
          ? { ...focusHint, levels: [inside, ...(focusHint.levels ?? [])] }
          : focusHint,
        props: selected.props,
        site,
      });
      if (target)
        media = {
          card: true,
          field:
            target.kind === "post"
              ? { key: "coverImage", kind: "image", label: "Imagem" }
              : target.field,
          mode: "image",
          onChange: value =>
            edit(
              applyMedia(siteRef.current, selected.id, target, value, {
                defaults: def.defaults,
                props: selected.props,
              }),
              {
                id: selected.id,
                key: `media:${selected.id}:${focusHint.n}`,
                label: `Mídia · ${labelOf(selected.type)}`,
              }
            ),
          onUpload: onUploadImage,
          value: target.value,
        };
    }
    // Qualquer outra caixa: trocar a foto de fundo que ela mostra (venha de onde vier) ou pôr uma — grava no fundo
    // do próprio item, por cima do template.
    let bgImageMedia = false;
    if (def && !media && kind === "box" && !inner) {
      bgImageMedia = true;
      const path = elPath;
      media = {
        card: true,
        field: { key: "background", kind: "image", label: "Imagem de fundo" },
        mode: "image",
        onChange: value => {
          const fresh = blockEl(selId);
          const now = fresh ? (path ? elementAt(fresh, path) : fresh) : null;
          const live = getComputedStyle(now?.isConnected ? now : el);
          const patch = {
            background: backgroundWithImage(
              live.backgroundImage,
              live.backgroundColor,
              value
            ),
          };
          edit(
            path
              ? updateElementStyle(siteRef.current, selId, path, patch)
              : updateBlockStyle(siteRef.current, selId, patch),
            {
              id: selId,
              key: `bgimg:${selId}:${path}`,
              label: `Imagem de fundo · ${labelOf(selected.type)}`,
            }
          );
        },
        onUpload: onUploadImage,
        value: shownBgUrl ?? "",
      };
    }
    // A imagem que o item mostra (ele mesmo, o fundo dele ou a maior de dentro): o tamanho do lugar dela vira o
    // "Tamanho ideal" do campo, e uma <img> ganha o enquadramento na barra (zoom e posição, como nos anúncios).
    const shown = ((): HTMLElement | null => {
      if (mediaEl instanceof HTMLImageElement || isEmptyImage(mediaEl))
        return mediaEl;
      if (ownBg || shownBgUrl || bgImageMedia) return el;
      let best: HTMLElement | null = null;
      let area = 0;
      for (const x of Array.from(
        el.querySelectorAll<HTMLElement>("img,.sb-img-empty,[style*='url(']")
      )) {
        const r = x.getBoundingClientRect();
        if (r.width * r.height > area) {
          best = x;
          area = r.width * r.height;
        }
      }
      return best;
    })();
    const shownRect = shown?.getBoundingClientRect();
    const mediaIdeal =
      shownRect && shownRect.width > 8 && shownRect.height > 8
        ? {
            h: Math.round(shownRect.height / zoom),
            w: Math.round(shownRect.width / zoom),
          }
        : undefined;
    if (media && mediaIdeal) media.ideal = mediaIdeal;
    // Imagem de fundo: o enquadramento grava por qual lado ela enche o lugar (`axis`), medido aqui.
    const shownBg =
      shown && !(shown instanceof HTMLImageElement)
        ? bgUrlOf(getComputedStyle(shown).backgroundImage)
        : undefined;
    if (
      media &&
      node &&
      shown &&
      (shown instanceof HTMLImageElement || shownBg)
    ) {
      const framePath = pathWithin(shown, node);
      const blockId = selected.id;
      const box = shown.getBoundingClientRect();
      const axisNow = (): "h" | "w" | undefined => {
        if (!shownBg) return undefined;
        const a = imageAspect(shownBg);
        return a && box.height > 0 && a > box.width / box.height ? "h" : "w";
      };
      axisNow();
      if (framePath)
        media.frame = {
          onChange: value =>
            edit(
              updateElementStyle(siteRef.current, blockId, framePath, {
                frame:
                  value && shownBg
                    ? formatFrame({ ...parseFrame(value), axis: axisNow() })
                    : value,
              }),
              {
                id: blockId,
                key: `frame:${blockId}:${framePath}`,
                label: `Enquadramento · ${labelOf(selected.type)}`,
              }
            ),
          value: String(selected.elStyles?.[framePath]?.frame ?? ""),
        };
    }
    // Item que é um link (botão, item de menu, "Especial" do cabeçalho): o campo que guarda o endereço vira o
    // botão "Link" da barra, para trocar ali mesmo, sem procurar no painel.
    let link: QuickLink | undefined;
    const anchor = el.closest("a");
    if (def && anchor && node?.contains(anchor)) {
      for (const m of matchItem(
        def.fields,
        selected.props,
        def.defaults,
        focusHint
      )) {
        const what = {
          id: selected.id,
          label: `Link · ${labelOf(selected.type)}`,
        };
        if (m.kind === "field" && m.field.kind === "url") {
          const key = m.field.key;
          link = {
            onChange: value =>
              edit(
                updateBlockProps(siteRef.current, selected.id, {
                  [key]: value,
                }),
                what
              ),
            value: String(selected.props[key] ?? def.defaults[key] ?? ""),
          };
          break;
        }
        if (m.kind === "item") {
          const urlKey = m.field.itemFields?.find(f => f.kind === "url")?.key;
          const list = selected.props[m.field.key];
          if (!(urlKey && Array.isArray(list))) continue;
          const listKey = m.field.key;
          const index = m.index;
          link = {
            onChange: value =>
              edit(
                updateBlockProps(siteRef.current, selected.id, {
                  [listKey]: (list as Record<string, unknown>[]).map((it, i) =>
                    i === index ? { ...it, [urlKey]: value } : it
                  ),
                }),
                what
              ),
            value: String(
              (list[index] as Record<string, unknown> | undefined)?.[urlKey] ??
                ""
            ),
          };
          break;
        }
      }
    }
    // Link no meio de outros iguais (ícones de redes sociais, itens de uma lista) sem texto que diga qual é: pela
    // posição — o 2º ícone é o 2º item da única lista do bloco com campo de link e o mesmo número de itens.
    if (!link && def && anchor && node?.contains(anchor)) {
      const row = Array.from(anchor.parentElement?.children ?? []).filter(
        c => c.tagName === "A"
      );
      const index = row.indexOf(anchor);
      const lists = def.fields.filter(f => {
        const v = selected.props[f.key] ?? def.defaults[f.key];
        return (
          f.kind === "list" &&
          f.itemFields?.some(i => i.kind === "url") &&
          Array.isArray(v) &&
          v.length === row.length
        );
      });
      const field = lists.length === 1 ? lists[0] : undefined;
      const urlKey = field?.itemFields?.find(f => f.kind === "url")?.key;
      if (field && urlKey && index >= 0 && row.length > 1) {
        const listKey = field.key;
        const list = (selected.props[listKey] ??
          def.defaults[listKey]) as Record<string, unknown>[];
        link = {
          onChange: value =>
            edit(
              updateBlockProps(siteRef.current, selected.id, {
                [listKey]: list.map((it, i) =>
                  i === index ? { ...it, [urlKey]: value } : it
                ),
              }),
              { id: selected.id, label: `Link · ${labelOf(selected.type)}` }
            ),
          value: String(list[index]?.[urlKey] ?? ""),
        };
      }
    }
    // Qualquer outro item (texto, ícone, imagem, link sem campo): o link fica no próprio bloco (`Block.links`) e o
    // site publicado torna o item clicável.
    if (!link && elPath && node) {
      const own = selected.links?.[elPath];
      const raw =
        anchor && node.contains(anchor) ? anchor.getAttribute("href") : "";
      const shown =
        raw && basePath && raw.startsWith(basePath)
          ? raw.slice(basePath.length) || "/"
          : (raw ?? "");
      const path = elPath;
      link = {
        onChange: value =>
          edit(setElementLink(siteRef.current, selected.id, path, value), {
            id: selected.id,
            label: `Link · ${labelOf(selected.type)}`,
          }),
        value: own ?? (shown === "#" ? "" : shown),
      };
    }
    // Vídeo de link (YouTube, Vimeo): o "Link" da barra é o endereço do vídeo, já preenchido (clicar num vídeo toca o
    // vídeo, não leva a outra página). Trocar o link troca o vídeo.
    if (kind === "video" && media?.mode === "link") {
      link = {
        onChange: media.onChange,
        value: media.value,
        video: true,
      };
      media = undefined;
    }
    // Tudo o que está empilhado no ponto do último clique, de cima para baixo.
    const layers: LayerHit[] = [];
    const pt = lastPoint.current;
    if (pt && canvasRef.current) {
      const seen = new Set<string>();
      for (const hit of document.elementsFromPoint(pt.x, pt.y)) {
        if (!(hit instanceof HTMLElement)) continue;
        const owner = hit.closest<HTMLElement>("[data-block-id]");
        const blockId = owner?.dataset.blockId;
        if (!(owner && blockId && canvasRef.current.contains(owner))) continue;
        const path = hit === owner ? "" : pathWithin(hit, owner);
        const key = `${blockId}:${path}`;
        if (seen.has(key)) continue;
        seen.add(key);
        const text = (hit.textContent ?? "").trim().slice(0, 22);
        layers.push({
          blockId,
          holds: hit !== el && hit.contains(el),
          label: path
            ? `${itemName(hit)}${text ? ` · ${text}` : ""}`
            : labelOf(owner.dataset.blockType ?? ""),
          on: blockId === selected.id && path === elPath,
          path,
        });
      }
    }
    // A mídia de um post fica numa moldura que corta; borda, cantos e sombra vão nela, senão a sombra seria cortada.
    const wrap =
      (kind === "image" || kind === "video") &&
      el.parentElement?.classList.contains("sb-post-media")
        ? el.parentElement
        : null;
    const effectPath = wrap && node ? pathWithin(wrap, node) : elPath;
    // Cores do bloco que não são de um elemento (anel do ícone do signo, fundo dos signos ao passar o mouse): viram
    // botões de cor na barra quando o item clicado é o que elas pintam.
    const blockColors: QuickBlockColor[] = [];
    if (selected.type === "hubWidgets" && elPath) {
      const prop = (key: string, label: string, title: string) => ({
        label,
        onPick: (c: string) =>
          edit(updateBlockProps(siteRef.current, selected.id, { [key]: c }), {
            id: selected.id,
            key: `${selected.id}-p${key}`,
            label: `${title} · ${labelOf(selected.type)}`,
          }),
        title,
        value: String(selected.props[key] ?? "") || undefined,
      });
      // Título de uma coluna (Economia, Agenda, Horóscopo): a linha colorida embaixo dele.
      const column = el.closest(".sb-hub-title")?.closest(".sb-hub-editoria");
      const barKey = column?.classList.contains("sb-hub-e0")
        ? "ecoBar"
        : column?.classList.contains("sb-hub-e1")
          ? "agendaBar"
          : column?.classList.contains("sb-hub-e2")
            ? "horoBar"
            : null;
      if (barKey)
        blockColors.push(
          prop(barKey, "Faixa", "Cor da linha colorida embaixo do título")
        );
      if (el.closest(".sb-hub-horo-icon"))
        blockColors.push(
          prop("horoRing", "Anel", "Cor do anel em volta do ícone")
        );
      if (el.closest(".sb-hub-signs button"))
        blockColors.push(
          prop(
            "horoHover",
            "Ao passar o mouse",
            "Fundo dos signos ao passar o mouse e do marcado"
          ),
          prop("horoSelBg", "Marcado: fundo", "Fundo do signo marcado"),
          prop("horoSelText", "Marcado: ícone", "Cor do ícone do signo marcado")
        );
    }
    // "Redes sociais": a cor de todos os ícones fica sempre na barra (o elemento solto num bloco escuro pode nascer
    // apagado, na cor do texto de fora).
    if (selected.type === "kitSocialIcons")
      blockColors.push({
        label: "Ícones",
        onPick: (c: string) =>
          edit(updateBlockProps(siteRef.current, selected.id, { color: c }), {
            id: selected.id,
            key: `${selected.id}-pcolor`,
            label: `Cor dos ícones · ${labelOf(selected.type)}`,
          }),
        title: "Cor de todos os ícones",
        value: String(selected.props.color ?? "") || undefined,
      });
    // Ícone do bloco "Redes sociais": trocar a rede, a cor só dele ou excluir, pela barra. Com o elemento inteiro
    // selecionado (solto num bloco, o clique seleciona ele todo), vale o ícone sob o último clique.
    let social: QuickSocial | undefined;
    const icon =
      selected.type === "kitSocialIcons"
        ? (el.closest(".sb-soc-i") ??
          (pt && node
            ? (document
                .elementsFromPoint(pt.x, pt.y)
                .map(h => h.closest(".sb-soc-i"))
                .find(h => h && node.contains(h)) ?? null)
            : null))
        : null;
    if (icon?.parentElement) {
      const index = Array.from(icon.parentElement.children).indexOf(icon);
      const items = (
        Array.isArray(selected.props.items)
          ? selected.props.items
          : SOCIAL_DEFAULT_ITEMS
      ) as {
        border?: string;
        color?: string;
        hover?: string;
        network: string;
        url: string;
      }[];
      const item = items[index];
      if (item) {
        const save = (next: typeof items, what: string, key: string) =>
          edit(
            updateBlockProps(siteRef.current, selected.id, { items: next }),
            {
              id: selected.id,
              key: `${selected.id}-soc${index}-${key}`,
              label: `${what} · ${labelOf(selected.type)}`,
            }
          );
        const setItem = (
          patch: Partial<(typeof items)[number]>,
          what: string
        ) =>
          save(
            items.map((it, i) => (i === index ? { ...it, ...patch } : it)),
            what,
            Object.keys(patch).join()
          );
        social = {
          border: item.border || undefined,
          color: item.color || undefined,
          hover: item.hover || undefined,
          network: item.network,
          onBorder: c => setItem({ border: c }, "Borda do ícone"),
          onColor: c => setItem({ color: c }, "Cor do ícone"),
          onDuplicate: () => {
            const next = [
              ...items.slice(0, index + 1),
              { ...item },
              ...items.slice(index + 1),
            ];
            let out = updateBlockProps(siteRef.current, selected.id, {
              items: next,
            });
            // Solto num bloco: a caixa alarga na mesma proporção, para a cópia ficar na mesma fileira.
            const place = selected.place;
            if (place && items.length > 0)
              out = setBlockPlace(out, selected.id, {
                ...place,
                w: Math.min(100, (place.w * (items.length + 1)) / items.length),
              });
            edit(out, {
              id: selected.id,
              kind: "Novo",
              label: `Ícone duplicado · ${labelOf(selected.type)}`,
            });
          },
          onHover: c => setItem({ hover: c }, "Cor ao passar o mouse"),
          onNetwork: id => {
            const next = SOCIAL_NETWORKS.find(n => n.id === id);
            // Link ainda é o de exemplo da rede antiga (ou vazio): vira o da nova. Link próprio fica.
            setItem(
              { network: id, url: swapNetworkUrl(item.url, item.network, id) },
              `Rede · ${next?.label ?? id}`
            );
          },
          onRemove: () => {
            save(
              items.filter((_, i) => i !== index),
              "Ícone excluído",
              "remove"
            );
            setElPath("");
          },
        };
      }
    }
    // Ícone de rede social que veio no template (rodapé, barra do topo…): trocar a rede, duplicar ou excluir, só ele.
    const tplLink =
      elPath && !social && def && node && selected.type !== "kitSocialIcons"
        ? el.closest("a")
        : null;
    const tplSocial =
      tplLink && def && node?.contains(tplLink) && tplLink.parentElement
        ? (() => {
            const sibs = Array.from(tplLink.parentElement.children).filter(
              c => !["LINK", "SCRIPT", "STYLE"].includes(c.tagName)
            );
            return socialItemAt({
              count: sibs.length,
              fields: def.fields,
              name:
                tplLink.getAttribute("aria-label") ??
                tplLink.getAttribute("title") ??
                undefined,
              position: sibs.indexOf(tplLink),
              stored: key => selected.props[key] ?? def.defaults[key],
            });
          })()
        : undefined;
    if (tplSocial) {
      const { index, key, network, url } = tplSocial;
      const save = (next: unknown, what: string, kind?: "Novo") =>
        edit(updateBlockProps(siteRef.current, selected.id, { [key]: next }), {
          id: selected.id,
          key: `${selected.id}-tsoc${key}${index}-${what}`,
          kind,
          label: `${what} · ${labelOf(selected.type)}`,
        });
      social = {
        network,
        onDuplicate: () =>
          save(tplSocial.duplicate(), "Ícone duplicado", "Novo"),
        onNetwork: id => {
          const net = SOCIAL_NETWORKS.find(n => n.id === id);
          save(tplSocial.setNetwork(id), `Rede · ${net?.label ?? id}`);
          // Link próprio (o perfil de verdade na rede antiga) não muda sozinho: avisa para trocar.
          if (
            net &&
            url &&
            url !== "#" &&
            swapNetworkUrl(url, network, id) === url
          )
            flash(
              `Ícone trocado para ${net.label}. Confira o link dele no botão Link (continua o da rede antiga).`
            );
        },
        onRemove: () => {
          save(tplSocial.remove(), "Ícone excluído");
          setElPath("");
        },
      };
    }
    const swapEl = iconToSwap(el);
    const iconBlock = swapEl?.closest<HTMLElement>("[data-block-id]");
    const iconPath =
      swapEl && iconBlock?.dataset.blockId === selected.id
        ? pathWithin(swapEl as HTMLElement, iconBlock)
        : "";
    // Fileira de itens (caixa flex em linha, como os ícones das redes sociais): a barra alinha os itens.
    const rowKids = Array.from(el.children).filter(
      c => c instanceof HTMLElement && hasSize(c)
    );
    const row =
      kind === "box" &&
      /flex/.test(cs.display) &&
      cs.flexDirection === "row" &&
      rowKids.length >= 2
        ? { align: rowAlign(cs.justifyContent) }
        : undefined;
    return {
      blockColors,
      effectPath,
      effectStyle:
        (effectPath ? selected.elStyles?.[effectPath] : selected.style) ?? {},
      hasText: (el.textContent ?? "").trim().length > 0 && kind !== "image",
      kind,
      layers: layers.slice(0, 12),
      link,
      live: canvasRef.current
        ? readLiveColors(el, canvasRef.current)
        : undefined,
      liveText: live,
      media,
      mediaIdeal,
      resolve,
      row,
      social,
      style,
      // Com um link ou botão selecionado, o ícone de dentro dele é que muda.
      swapIcon: iconPath
        ? () => {
            if (iconPath !== elPath)
              selectElement(selected.id, iconPath, "ícone");
            setIconAsk(n => n + 1);
          }
        : undefined,
    };
  })();

  // Painel "Fonte": o texto selecionado (o mesmo da barra flutuante) ou, aberto pelo tema, o site inteiro.
  const fontPanel = (() => {
    if (leftTab !== "fonte") return null;
    const onItem = fontTarget === "item";
    const text =
      onItem &&
      quick &&
      (quick.kind === "text" || (quick.hasText && quick.kind === "box"))
        ? quick
        : null;
    const vars = themeVars(site.theme);
    const theme = {
      body: String(vars["--sb-font-body"]),
      heading: String(vars["--sb-font-heading"]),
    };
    const editTheme = (patch: Record<string, string>, what: string) =>
      edit(setTheme(siteRef.current, patch), {
        key: `theme-${Object.keys(patch).join()}`,
        kind: "Tema",
        label: `Tema · ${what}`,
      });
    const needText = () => flash("Selecione um texto no site para mudar.");
    const own = fontName(String(text?.style.fontFamily ?? ""));
    return (
      <FontPanel
        current={
          onItem ? (own ?? text?.liveText?.family) : fontName(theme.heading)
        }
        custom={customFonts(site.theme)}
        key={fontTarget}
        onClose={closeFonts}
        onPick={(family, weight) => {
          if (!onItem)
            return editTheme(
              {
                fontAccent: family,
                fontAll: "on",
                fontBody: family,
                fontHeading: family,
              },
              "Fonte"
            );
          if (!text) return needText();
          applyStyle(
            weight
              ? { fontFamily: family, fontWeight: weight }
              : { fontFamily: family },
            "Fonte"
          );
        }}
        onPickPair={(heading, body) =>
          editTheme(
            {
              fontAccent: body,
              fontAll: "on",
              fontBody: body,
              fontHeading: heading,
            },
            "Combinação de fontes"
          )
        }
        onPickStyle={(style, name) =>
          text
            ? applyStyle(stylePatch(style, text.style), `Estilo ${name}`)
            : needText()
        }
        onReset={
          own
            ? () => applyStyle({ fontFamily: undefined }, "Fonte do site")
            : undefined
        }
        onTheme={editTheme}
        onUploadFont={can("theme") ? onUploadFont : undefined}
        ready={!onItem || Boolean(text)}
        site={site}
        target={fontTarget}
        theme={theme}
        weight={
          text
            ? Number(text.style.fontWeight) || text.liveText?.weight
            : undefined
        }
      />
    );
  })();

  const tree = (
    // `data-local-feedback="off"`: o Atlas escurece todo botão tocado por até 2 s; no editor cada clique é instantâneo e
    // o item escolhido já fica marcado, então o escurecimento só deixava vários itens cinza ao mesmo tempo.
    <div
      className={[
        "sbe",
        `sbe-${layout}`,
        !docked && (leftOpen || rightOpen) ? "sbe-drawer-open" : "",
        aiBusy ? "sbe-ailock" : "",
      ]
        .filter(Boolean)
        .join(" ")}
      data-local-feedback="off"
      ref={rootRef}
    >
      <style>{editorCss}</style>

      {/* Os painéis ficam montados: recolher e expandir é uma animação da largura (`.collapsed`). */}
      <aside
        aria-hidden={!(leftOpen || railShown)}
        className={[
          "sbe-panel-card sbe-left",
          leftOpen ? "" : "collapsed",
          railShown ? "with-rail" : "",
        ]
          .filter(Boolean)
          .join(" ")}
        inert={!(leftOpen || railShown)}
        style={
          panelW.left && docked
            ? ({
                "--pw": `${panelW.left}px`,
                width: panelW.left + (postsOnly ? 0 : RAIL_W),
              } as CSSProperties)
            : undefined
        }
      >
        {/* Coluna de ícones (some no celular, que tem a barra de baixo) e, ao lado, o painel da aba aberta. */}
        <nav
          aria-label="Ferramentas do site"
          className="sbe-rail"
          hidden={postsOnly}
        >
          {universo ? (
            <button
              aria-pressed={leftOpen && leftTab === "telas"}
              className={leftOpen && leftTab === "telas" ? "on" : ""}
              onClick={() => pickLeftTab("telas")}
              type="button"
            >
              <Icon name="layout-template" size={18} />
              Telas
            </button>
          ) : null}
          <button
            aria-pressed={leftOpen && leftTab === "camadas"}
            className={leftOpen && leftTab === "camadas" ? "on" : ""}
            onClick={() => pickLeftTab("camadas")}
            type="button"
          >
            <Icon name="layers" size={18} />
            Camadas
          </button>
          <button
            aria-pressed={leftOpen && leftTab === "elementos"}
            className={leftOpen && leftTab === "elementos" ? "on" : ""}
            hidden={!can("layout")}
            onClick={() => pickLeftTab("elementos")}
            type="button"
          >
            <Icon name="layout-template" size={18} />
            Elementos
          </button>
          <button
            aria-pressed={leftOpen && leftTab === "texto"}
            className={leftOpen && leftTab === "texto" ? "on" : ""}
            hidden={!can("layout")}
            onClick={() => pickLeftTab("texto")}
            type="button"
          >
            <Icon name="type" size={18} />
            Texto
          </button>
          <button
            aria-pressed={leftOpen && leftTab === "midia"}
            className={leftOpen && leftTab === "midia" ? "on" : ""}
            onClick={() => pickLeftTab("midia")}
            type="button"
          >
            <Icon name="image" size={18} />
            Mídia
          </button>
          <button
            aria-pressed={leftOpen && leftTab === "paginas"}
            className={leftOpen && leftTab === "paginas" ? "on" : ""}
            onClick={() => pickLeftTab("paginas")}
            type="button"
          >
            <Icon name="file-text" size={18} />
            Páginas
          </button>
          <button
            aria-pressed={leftOpen && leftTab === "chat"}
            className={leftOpen && leftTab === "chat" ? "on" : ""}
            hidden={!can("ai")}
            onClick={() => {
              pickLeftTab("chat");
              setAiOpened(true);
            }}
            type="button"
          >
            <Icon name="sparkles" size={18} />
            <span>IA{ai ? null : <span className="sbe-soon">BREVE</span>}</span>
          </button>
          <hr />
          {/* Não é aba: abre o modal "Vídeos no site". */}
          <button
            onClick={() => setVideos(true)}
            title="Vídeos do YouTube (vídeos, Shorts e lives) ou de outras plataformas: coloque em posts, Vídeos curtos e anúncios"
            type="button"
          >
            <Icon name="video" size={18} />
            Vídeos
          </button>
        </nav>
        <div aria-hidden={!leftOpen} className="sbe-leftmain" inert={!leftOpen}>
          {postsOnly ? (
            <p className="sbe-postsonly-head">
              <Icon name="file-text" size={16} />
              <span>
                <b>Posts</b>
                Você cria, edita e publica os posts deste site.
              </span>
            </p>
          ) : leftTab === "fonte" ? null : (
            <h3 className="sbe-paneltitle">{LEFT_TITLES[leftTab]}</h3>
          )}
          {leftTab === "fonte" && fontPanel}
          {universo && leftTab === "telas" && (
            <UniversoScreensPanel
              onOpen={screen => {
                goTo(screen.path);
                setUniversoScreen(screen);
                select(screen.blockId);
                revealCanvas();
                revealInCanvas(screen.blockId);
              }}
              path={path}
              site={canvasSite}
            />
          )}

          {leftTab === "elementos" && (
            <ElementsPanel
              adSpaces={adPlacing === "all" && can("ads")}
              library={elementLibrary}
              onAdd={type => {
                addBlock(type);
                revealCanvas();
              }}
              onConfirm={setConfirm}
              onDrag={item => {
                draggingElement.current = item;
                if (!item) paintDropLine(null);
              }}
              onInsertSaved={el => {
                insertSaved(el);
                revealCanvas();
              }}
              version={elementsVersion}
            />
          )}

          {leftTab === "texto" && (
            <TextPanel
              custom={customFonts(site.theme)}
              onAi={
                ai && can("ai")
                  ? () => {
                      setLeftTab("chat");
                      setAiOpened(true);
                    }
                  : undefined
              }
              onDrag={item => {
                draggingElement.current = item;
                if (!item) {
                  paintDropLine(null);
                  clearHover();
                }
              }}
              onInsert={el => {
                placeText(el);
                revealCanvas();
              }}
              onTheme={(patch, what) =>
                edit(setTheme(site, patch), {
                  key: `theme-${Object.keys(patch).join()}`,
                  kind: "Tema",
                  label: `Tema · ${what}`,
                })
              }
              onUploadFont={can("theme") ? onUploadFont : undefined}
              theme={{
                body: String(themeVars(site.theme)["--sb-font-body"]),
                heading: String(themeVars(site.theme)["--sb-font-heading"]),
              }}
            />
          )}

          {leftTab === "midia" && (
            <MediaPanel
              library={library}
              onConfirm={setConfirm}
              onDragItem={item => {
                draggingUrl.current = item?.url ?? "";
                if (!item) {
                  endDwell();
                  clearHover();
                }
              }}
              onPick={item => {
                revealCanvas();
                if (item.copy)
                  void keepPhoto(item).then(url =>
                    pickMediaRef.current({ ...item, copy: false, url })
                  );
                else pickMedia(item);
              }}
              version={mediaVersion}
            />
          )}

          {leftTab === "camadas" && (
            <LayersPanel
              elementGone={elementGone}
              elementHidden={elementHidden}
              elPath={elPath}
              getElements={getElements}
              legacyAds={adPlacing === "legacy"}
              onAdd={type => addBlock(type)}
              onAddInside={
                can("layout")
                  ? id => browseFor({ id, place: "inside" })
                  : undefined
              }
              onAddSection={can("layout") ? openPlus : undefined}
              onHover={hoverLayer}
              onInsert={insertAt}
              onMove={moveTo}
              onSelect={id => {
                select(id);
                revealCanvas();
                revealInCanvas(id);
              }}
              onSelectElement={(id, elementPath, label) => {
                selectElement(id, elementPath, label);
                revealCanvas();
                revealInCanvas(id, elementPath);
              }}
              onShowElement={showElement}
              onStep={stepItemInLayers}
              onToggleHidden={toggleHidden}
              pageKey={mainRoot}
              sections={layerSections}
              selectedId={selectedId}
            />
          )}

          {leftTab === "paginas" && (
            <div className="sbe-scroll">
              <ContentPanel
                confirm={setConfirm}
                currentPage={currentPage}
                currentPath={path}
                currentPost={currentPost}
                edit={edit}
                goTo={goTo}
                onOpenPart={openPart}
                onUploadImage={onUploadImage}
                parts={sharedParts(site, route)}
                postsOnly={postsOnly}
                setPath={setPath}
                site={site}
                siteUrl={
                  publish?.domain ? `https://${publish.domain}` : undefined
                }
              />
            </div>
          )}

          {ai && aiOpened ? (
            <div
              style={{
                display: leftTab === "chat" ? "flex" : "none",
                flex: 1,
                flexDirection: "column",
                minHeight: 0,
              }}
            >
              <AiPanel
                ai={ai}
                getContext={() => {
                  const current = siteRef.current;
                  const r = resolveRoute(current, path, "edit");
                  const picked = selectedId
                    ? findBlock(current, selectedId)
                    : undefined;
                  return {
                    currentRoot: rootForRoute(r),
                    currentTitle:
                      r.kind === "page"
                        ? r.page.title
                        : r.kind === "post"
                          ? r.post.title
                          : undefined,
                    selected: picked
                      ? { id: picked.id, type: picked.type }
                      : undefined,
                  };
                }}
                getSite={() => siteRef.current}
                onApply={(next, change, turn) =>
                  edit(
                    // A IA ligou os anúncios num site da regra antiga: a faixa entra em cada página, como no botão.
                    adPlacing === "legacy" &&
                      next.theme.ads === "on" &&
                      siteRef.current.theme.ads !== "on"
                      ? withAdBlocks(next)
                      : next,
                    {
                      key: turn,
                      kind: "Editado",
                      label: `IA · ${change ?? "Editou o site"}`,
                    }
                  )
                }
                onBusy={setAiBusy}
                onUploadImage={onUploadImage}
                storageKey={storageKey}
              />
            </div>
          ) : null}

          {!ai && leftTab === "chat" && (
            <>
              <div className="sbe-empty">
                <div className="ico">
                  <Icon name="sparkles" size={20} />
                </div>
                <span className="tag">EM BREVE</span>
                <h4>Editar com a IA</h4>
                <p>
                  Em breve você poderá pedir mudanças no site conversando com a
                  Atlas IA. Por enquanto, edite pelo painel lateral.
                </p>
                <button
                  className="sbe-btn round"
                  onClick={() => setLeftTab("camadas")}
                  type="button"
                >
                  Ver camadas
                </button>
              </div>
              <div className="sbe-fake-input">
                Pergunte qualquer coisa…
                <span>
                  <Icon name="arrow-up" size={14} />
                </span>
              </div>
            </>
          )}

          <div className="sbe-leftfoot">
            <button
              className="sbe-btn round"
              hidden={!can("posts")}
              onClick={() => setNewPost(true)}
              title="Criar um post: escolha a categoria e o que ele mostra"
              type="button"
            >
              <Icon name="plus" size={14} />
              Novo post
            </button>
            <button
              className="sbe-btn round"
              hidden={postsOnly || !can("ads")}
              onClick={() => setAdModal({ kind: "banner", pick: true })}
              title="Anúncios do site: imagens, vídeos e links de cada posição"
              type="button"
            >
              <Icon name="image" size={14} />
              Anúncios
            </button>
          </div>
        </div>
      </aside>

      {leftOpen && docked ? (
        <div
          aria-hidden="true"
          className="sbe-resizer"
          onDoubleClick={() => resetPanel("left")}
          onPointerDown={e => startResize("left", e)}
          title="Arraste para ajustar · duplo clique volta ao padrão"
        />
      ) : null}
      <div className="sbe-center" ref={centerRef}>
        {banner ? <div className="sbe-banner">{banner}</div> : null}
        {maintenance && maintOn ? (
          <div className="sbe-banner sbe-maint-banner" role="status">
            <span>
              <b>Site em manutenção.</b>{" "}
              {publish?.domain
                ? `Quem abre ${publish.domain} vê a página de manutenção. Pode editar à vontade: o site volta quando você desligar.`
                : "Quando você publicar, o endereço vai mostrar a página de manutenção até você desligar."}
            </span>
            <button
              className="sbe-link"
              onClick={() => setMaintDialog({ mode: "on" })}
              type="button"
            >
              Editar mensagem
            </button>
          </div>
        ) : null}
        {recoverable ? (
          <div className="sbe-banner sbe-recover" role="alert">
            <span>
              Há alterações deste site que não chegaram a ser salvas. Quer
              recuperá-las?
            </span>
            <button
              className="sbe-lime"
              onClick={() => {
                // Com a base da cópia: junta só o que a pessoa fez com o site de agora (o que outras pessoas salvaram
                // depois fica). Cópia antiga, sem base: o rascunho é de antes, e post que não está nele foi criado
                // depois (talvez por outra pessoa) e fica.
                const base = storageKey
                  ? readDraftBase(browserStore(), storageKey)
                  : null;
                const doRascunho = new Set(recoverable.posts.map(p => p.id));
                edit(
                  base
                    ? mergeSites(base, recoverable, site)
                    : {
                        ...recoverable,
                        posts: [
                          ...site.posts.filter(p => !doRascunho.has(p.id)),
                          ...recoverable.posts,
                        ],
                      },
                  { kind: "Editado", label: "Alterações recuperadas" }
                );
                setRecoverable(null);
              }}
              type="button"
            >
              Recuperar
            </button>
            <button
              className="sbe-btn"
              onClick={() => {
                if (storageKey) clearDraft(browserStore(), storageKey);
                setRecoverable(null);
              }}
              type="button"
            >
              Descartar
            </button>
          </div>
        ) : null}
        {saveState === "error" && saveError ? (
          <div className="sbe-banner sbe-recover" role="alert">
            <span>{saveError}</span>
            <button
              className="sbe-btn"
              onClick={() => void save()}
              type="button"
            >
              Tentar de novo
            </button>
          </div>
        ) : null}
        <div className="sbe-top" ref={topRef}>
          <div
            className="sbe-crumb"
            title={topCrumbIcon ? pageLabel : undefined}
          >
            <Icon name="globe" size={14} />
            {topRoomy ? (
              <>
                <span>{publish?.domain ?? site.name}</span>
                <Icon name="chevron-right" size={12} />
              </>
            ) : null}
            {topCrumbIcon ? null : (
              <strong className="sbe-where" title={pageLabel}>
                {pageLabel}
              </strong>
            )}
          </div>
          <div aria-label="Ferramentas" className="sbe-tools" role="toolbar">
            <button
              aria-pressed={!handActive}
              className={handActive ? "sbe-ibtn" : "sbe-ibtn on"}
              onClick={() => {
                setTool("select");
                setSpaceHeld(false);
              }}
              title="Selecionar (V) — clique para inspecionar, duplo clique no texto para editar"
              type="button"
            >
              <Icon name="mouse-pointer-2" size={15} />
            </button>
            <button
              aria-pressed={handActive}
              className={handActive ? "sbe-ibtn on" : "sbe-ibtn"}
              onClick={() => {
                setTool("hand");
                clearHover();
              }}
              title="Mão (H) — arraste para mover a tela. Segure Espaço para usar rapidinho"
              type="button"
            >
              <Icon name="hand" size={15} />
            </button>
          </div>
          <div className="sbe-tools sbe-tools-bar">
            <button
              aria-pressed={quickOn}
              className={quickOn ? "sbe-ibtn on" : "sbe-ibtn"}
              onClick={() => showQuickBar(!quickOn)}
              title={
                quickOn
                  ? "Esconder a barra de opções do item selecionado (a seleção continua; edite pelo painel da direita)"
                  : "Mostrar a barra de opções do item selecionado"
              }
              type="button"
            >
              <Icon name="panel-top" size={15} />
            </button>
          </div>
          <div style={{ display: "flex", flexShrink: 0, gap: 2 }}>
            <button
              className="sbe-ibtn"
              disabled={history.past.length === 0}
              onClick={undo}
              title="Desfazer (Ctrl+Z)"
              type="button"
            >
              <Icon name="undo-2" size={15} />
            </button>
            <button
              className="sbe-ibtn"
              disabled={history.future.length === 0}
              onClick={redo}
              title="Refazer (Ctrl+Shift+Z)"
              type="button"
            >
              <Icon name="redo-2" size={15} />
            </button>
          </div>
          {/* Seletor de modo de arrastar (Item | Bloco | Livre), desativado: o arrasto é sempre livre.
             Para reativar, descomente este bloco e o `setDragMode` na declaração de `dragMode`.
          <div
            className="sbe-seg mini"
            title="Como arrastar no canvas (Shift inverte Item/Bloco)"
          >
            {(
              [
                ["item", "Item"],
                ["block", "Bloco"],
                ["free", "Livre"],
              ] as const
            ).map(([value, label]) => (
              <button
                className={dragMode === value ? "on" : ""}
                key={value}
                onClick={() => setDragMode(value)}
                type="button"
              >
                {label}
              </button>
            ))}
          </div>
          */}
          {onSyncMedia && !postsOnly && can("content") ? (
            <button
              className="sbe-sync"
              disabled={mediaSync !== null}
              onClick={syncMedia}
              title="Baixa as fotos que estão em outros sites (ex.: o WordPress antigo), guarda no Atlas e troca os links"
              type="button"
            >
              <Icon
                className={mediaSync ? "sbe-spin" : undefined}
                name={mediaSync ? "loader-circle" : "image"}
                size={14}
              />
              {mediaSync
                ? `${mediaSync.done}/${mediaSync.total}`
                : topCompact
                  ? null
                  : "Sincronizar fotos"}
            </button>
          ) : null}
          <button
            aria-label={`Anúncios ${site.theme.ads === "on" ? "ligados" : "desligados"}`}
            aria-pressed={site.theme.ads === "on"}
            className={site.theme.ads === "on" ? "sbe-ads on" : "sbe-ads off"}
            hidden={postsOnly || !can("ads")}
            onClick={() => setAds(site.theme.ads !== "on")}
            title="Mostrar ou esconder os espaços de anúncio"
            type="button"
          >
            <i aria-hidden="true" />
            {topAdsDot
              ? null
              : topCompact
                ? "Anúncios"
                : `Anúncios ${site.theme.ads === "on" ? "ligados" : "desligados"}`}
          </button>
          {maintenance ? (
            <div className="sbe-maint">
              <button
                aria-checked={maintOn}
                aria-label="Modo manutenção"
                className={maintOn ? "sbe-mswitch on" : "sbe-mswitch"}
                disabled={maintBusy}
                onClick={() => void toggleMaintenance()}
                role="switch"
                title={
                  maintOn
                    ? "Manutenção ligada: o site mostra a página de manutenção. Clique para desligar."
                    : "Ligar o modo manutenção: o site mostra uma página de manutenção no lugar."
                }
                type="button"
              >
                <span aria-hidden="true" className="track">
                  <span />
                </span>
                {topCompact ? null : (
                  <span>{maintBusy ? "Salvando…" : "Manutenção"}</span>
                )}
              </button>
              {maintOn ? (
                <button
                  aria-label="Editar a mensagem da manutenção"
                  className="sbe-ibtn"
                  onClick={() => setMaintDialog({ mode: "on" })}
                  title="Editar a mensagem da manutenção"
                  type="button"
                >
                  <Icon name="pencil" size={14} />
                </button>
              ) : null}
            </div>
          ) : null}
          {presence ? (
            <PeopleMenu
              following={following}
              onFocus={id => setFocusPeer(f => ({ id, n: (f?.n ?? 0) + 1 }))}
              onFollow={setFollowing}
              pageName={pageNameOf}
              people={people}
            />
          ) : null}
          {topRoomy && publish?.domain && publish.liveStatus ? (
            <span
              className={`sbe-pill ${LIVE_PILL[publish.liveStatus].cls}`}
              title={`${publish.domain} — ${LIVE_PILL[publish.liveStatus].hint}`}
            >
              <i />
              {LIVE_PILL[publish.liveStatus].text}
            </span>
          ) : null}
          <SaveControl
            autoSave={autoSave}
            autoSaveLocked={forceAutoSave}
            cls={pill.cls}
            compact={!topRoomy}
            error={saveState === "error" ? saveError : undefined}
            onAutoSave={changeAutoSave}
            onSave={() => void save()}
            saving={saveState === "saving"}
            text={pill.text}
            unsaved={dirty}
          />
          {publish ? (
            <button
              aria-label="Revisar e publicar"
              className="sbe-lime"
              onClick={() =>
                // Alteração replicável pendente: pergunta antes; o próximo clique já abre a revisão.
                pendingReplica ? askReplica(pendingReplica) : setReview(true)
              }
              title={
                publishClock
                  ? "Publicando o site: o que foi salvo vai ao ar em instantes (links de posts novos abrem quando terminar)"
                  : "Revisar e publicar"
              }
              type="button"
            >
              {publishClock ? (
                <PublishingLabel
                  run={publishClock}
                  short={layout === "phone" || topCompact}
                />
              ) : (
                <>
                  <Icon name="rocket" size={14} />
                  {layout === "phone" || topPublishIcon
                    ? null
                    : topCompact
                      ? "Publicar"
                      : "Revisar e publicar"}
                </>
              )}
            </button>
          ) : null}
          {exitHref ? (
            <a
              aria-busy={exiting}
              className="sbe-ibtn"
              href={exitHref}
              onClick={e => {
                if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0)
                  return;
                e.preventDefault();
                if (!exiting) void exitTo(exitHref);
              }}
              style={{ marginLeft: 2 }}
              title={exiting ? "Salvando antes de sair…" : "Sair do editor"}
            >
              <Icon name={exiting ? "save" : "x"} size={16} />
            </a>
          ) : null}
        </div>

        <div className="sbe-bar2">
          <div className="sbe-seg">
            {DEVICES.map(d => (
              <button
                className={device === d.id ? "on" : ""}
                key={d.id}
                onClick={() => setDevice(d.id)}
                title={
                  d.id === "desktop"
                    ? `${d.label} (${screenWidth("desktop", screenSizes, screenW)}px)`
                    : `${d.label} (${screenWidth(d.id, screenSizes, screenW)}px)`
                }
                type="button"
              >
                <Icon name={d.icon} size={14} />
              </button>
            ))}
          </div>
          {postsOnly ? null : (
            <button
              aria-pressed={deviceOnly}
              className={deviceOnly ? "sbe-only on" : "sbe-only"}
              onClick={() => setDeviceOnly(v => !v)}
              title={
                deviceOnly
                  ? `O que você muda agora vale só no ${DEVICE_NAMES[device]}. Clique para voltar a mudar em todas as telas.`
                  : `Mudar só no ${DEVICE_NAMES[device]}: tamanho, posição, cores, ocultar… O resto continua se adaptando sozinho.`
              }
              type="button"
            >
              <Icon name="crosshair" size={13} />
              {deviceOnly
                ? `Só no ${DEVICE_NAMES[device]}`
                : "Só neste aparelho"}
            </button>
          )}
          {selected?.place && device === "desktop" && !deviceOnly ? (
            <button
              aria-pressed={Boolean(seatFor)}
              className={seatFor ? "sbe-only on" : "sbe-only"}
              onClick={() =>
                seatFor ? setSeatFor(null) : suggestSeats(selected.id, true)
              }
              title="Ver e escolher onde este item fica no tablet e no celular"
              type="button"
            >
              <Icon name="smartphone" size={13} />
              No tablet e no celular
            </button>
          ) : null}
          {selected?.type === AD_SPACE && adPlacing === "all" && can("ads") ? (
            <AdSpaceBar
              block={selected}
              onChange={props =>
                edit(updateBlockProps(siteRef.current, selected.id, props), {
                  id: selected.id,
                  label: "Espaço de anúncio",
                })
              }
            />
          ) : null}
          <ScreenSizeMenu
            defaultWidth={screenWidth(device, {}, screenW)}
            device={device}
            onChange={w => pickScreenSize(device, w)}
            value={screenSizes[device]}
            width={devW}
            zoom={zoom}
          />
          {userZoom !== null ? (
            <button
              className="sbe-link"
              onClick={() => setUserZoom(null)}
              title="Voltar ao zoom que faz o site caber na tela"
              type="button"
            >
              Ajustar à tela
            </button>
          ) : null}
          <span className="sbe-spacer" />
          {availW >= 1000 && (handActive || postsOnly) ? (
            <span className="sbe-muted">
              {handActive
                ? "Arraste para mover a tela · V volta para a seta"
                : "Abra um post na lista · Duplo clique no título ou no texto edita · Clique na capa troca a imagem · Ctrl+Z desfaz"}
            </span>
          ) : null}
          {originalSite || loadOriginal ? (
            <button
              aria-busy={loadingOriginal}
              className="sbe-link"
              disabled={loadingOriginal}
              onClick={() => void restoreOriginal()}
              type="button"
            >
              {loadingOriginal
                ? "Carregando o original…"
                : "Restaurar original"}
            </button>
          ) : null}
        </div>

        {currentPost ? (
          <PostShareBar
            compact={availW < 560}
            onReview={
              publish
                ? () =>
                    pendingReplica
                      ? askReplica(pendingReplica)
                      : setReview(true)
                : undefined
            }
            pending={changes}
            post={currentPost}
            publishing={publishClock}
            siteUrl={publish?.domain ? `https://${publish.domain}` : undefined}
          />
        ) : null}

        {/* biome-ignore lint/a11y/noStaticElementInteractions: o canvas recebe clique, hover e arrasto dos itens */}
        <div
          className={["sbe-canvas", framing && "framing", handActive && "hand"]
            .filter(Boolean)
            .join(" ")}
          onClickCapture={onCanvasClick}
          // No Mac, Ctrl + clique é o clique direito (abre o menu e não dispara o clique): vale como Ctrl + clique
          // (abrir o link), como no Windows.
          onContextMenuCapture={e => {
            if (!e.ctrlKey || e.metaKey) return;
            e.preventDefault();
            onCanvasClick(e);
          }}
          onDoubleClickCapture={onCanvasDoubleClick}
          onDragLeave={e => {
            if (!e.currentTarget.contains(e.relatedTarget as Node)) {
              endDwell();
              clearHover();
              paintDropLine(null);
            }
          }}
          onDragOver={onCanvasDragOver}
          onDragStart={e => e.preventDefault()}
          onDrop={e => {
            if (postsOnly) {
              e.preventDefault();
              return;
            }
            onCanvasDrop(e);
          }}
          // Link ou botão do site clicado para selecionar não fica com foco: o `:focus` do template (o botão que
          // encolhe 10%) mudava o tamanho dele enquanto estava selecionado.
          onFocusCapture={e => {
            const t = e.target as HTMLElement;
            if (
              t.matches("a,button") &&
              t.closest(".sbe-frame") &&
              !t.isContentEditable
            )
              t.blur();
          }}
          onPointerDownCapture={e => {
            pressInEdit.current = Boolean(
              inlineEdit.current?.el.contains(e.target as Node)
            );
            if (lockedForPosts(e.target) && e.button === 0 && !handActive) {
              e.stopPropagation();
              return;
            }
            if (inlineEdit.current?.el.contains(e.target as Node)) return;
            if ((e.target as HTMLElement).closest(".sbe-mediabox")) return;
            // Mãozinha (ou botão do meio do mouse): arrastar leva a tela, sem selecionar nem mover nada.
            if (e.button === 1 || (handActive && e.button === 0)) {
              startPan(e);
              return;
            }
            if (framing && e.button === 0) {
              const img = frameImg();
              if (
                img &&
                imageAt(img.parentElement ?? img, e.clientX, e.clientY) === img
              ) {
                startFramePan(e);
                return;
              }
              setFraming(null);
            }
            // Ponto clicado: sem nada selecionado, o próximo elemento adicionado entra abaixo daqui.
            if (e.button === 0)
              clickTarget.current = {
                path,
                target: insertTargetAt(e.clientX, e.clientY, "click"),
              };
            onLogoPointerDown(e);
            onMovePointerDown(e);
          }}
          onPointerLeave={e => {
            clearHover();
            if (!areaTagRef.current?.contains(e.relatedTarget as Node))
              showArea(null);
            if (!plusRef.current?.contains(e.relatedTarget as Node))
              showPlus(null);
            if (!carNavRef.current?.contains(e.relatedTarget as Node))
              showCarNav(null);
          }}
          // Começou a arrastar: some o contorno do que estava sob o mouse (ele ficava parado no lugar antigo).
          onPointerMove={e => {
            if (!(e.buttons & 1) || (!hoverRef.current && !areaRef.current))
              return;
            if (Math.abs(e.movementX) + Math.abs(e.movementY) < 1) return;
            clearTimeout(areaHide.current);
            areaRef.current = null;
            clearHover();
            // Arrastando: o "+" sai da frente e volta quando o mouse passar de novo.
            plusHost.current = null;
            if (plusRef.current) plusRef.current.style.display = "none";
          }}
          onPointerOver={onCanvasOver}
          onScroll={() => {
            paintHover();
            paintSelection();
          }}
          onSubmitCapture={e => e.preventDefault()}
          ref={canvasRef}
        >
          {leader ? (
            <div className="sbe-following-at">
              <FollowBadge leader={leader} onStop={() => setFollowing(null)} />
            </div>
          ) : null}
          <div className="sbe-hoverbox" ref={hoverBoxRef}>
            <span />
          </div>
          <div className="sbe-dropline" ref={dropLineRef}>
            <span />
          </div>
          <div className="sbe-selbox" ref={selBoxRef} />
          <div aria-hidden="true" className="sbe-selsize" ref={selSizeRef} />
          <div aria-hidden="true" className="sbe-selgap" ref={selGapRef}>
            <span />
          </div>
          <div className="sbe-members" ref={membersRef} />
          <div className="sbe-marquee" ref={marqueeRef} />
          <div className="sbe-slotprev" ref={slotPreviewRef} />
          <div className="sbe-mediabox" ref={mediaBoxRef}>
            {(["nw", "ne", "sw", "se"] as const).map(c => (
              <i
                className={`h ${c}`}
                key={c}
                onPointerDown={e => startMediaResize(e, "corner", c)}
                title="Arraste para diminuir ou aumentar, sem cortar"
              />
            ))}
            {(["w", "e"] as const).map(c => (
              <i
                className={`h ${c}`}
                key={c}
                onPointerDown={e => startMediaResize(e, "side", c)}
                title="Arraste para cortar a largura (o que passar da moldura some)"
              />
            ))}
            <i
              className="h s"
              onPointerDown={e => startMediaResize(e, "height")}
              title="Arraste para mudar a altura"
            />
            <i
              className="h n"
              onPointerDown={e => startMediaResize(e, "top")}
              title="Arraste para mudar a altura para cima"
            />
          </div>
          <div className="sbe-guide v" ref={guideVRef} />
          <div className="sbe-guide h" ref={guideHRef} />
          <div className="sbe-slot" ref={slotRef} />
          <div className="sbe-bounds" ref={boundsRef}>
            <i />
            <i />
          </div>
          {presence ? (
            <LiveCursors
              activity={presenceAct}
              canvasRef={canvasRef}
              changed={remoteChange}
              device={device}
              focus={focusPeer}
              follow={following}
              onFollowEnd={() => setFollowing(null)}
              onGo={goWhere}
              onPeerSaved={rev => {
                if (rev !== revRef.current) void pullNow.current();
              }}
              onPeers={setPeople}
              path={path}
              presence={presence}
              savedRev={savedRev}
              selection={presenceSel}
              zoom={zoom}
            />
          ) : null}
          <div
            className={deviceOnly ? "sbe-frame sbe-scoped" : "sbe-frame"}
            data-device={device}
            style={
              {
                background: site.theme.bg,
                width: devW,
                zoom,
              } as CSSProperties
            }
          >
            <SiteRenderer
              basePath={basePath}
              // A largura do aparelho vem da moldura (container query), como no site no ar com a tela.
              frameQueries
              key={frameKey}
              metrics={metrics}
              mode="edit"
              path={path}
              site={canvasSite}
            />
          </div>
        </div>
        {/* biome-ignore lint/a11y/noStaticElementInteractions: só tira o "+" da frente do arrasto; os botões são os de dentro */}
        <div
          className="sbe-plus"
          // Arrastando um elemento ou uma mídia por cima do +: ele sai da frente, para soltar no que está embaixo.
          onDragEnter={() => {
            clearTimeout(plusHide.current);
            plusHost.current = null;
            paintPlus();
          }}
          onPointerEnter={() => clearTimeout(plusHide.current)}
          onPointerLeave={() => showPlus(null)}
          ref={plusRef}
        >
          {(["antes", "depois", "fim"] as const).map((where, i) => (
            <div className={where === "fim" ? "row end" : "row"} key={where}>
              <button
                aria-label={
                  where === "fim"
                    ? "Nova seção no fim da página"
                    : `Nova seção ${where} deste bloco`
                }
                onClick={e => {
                  const target = plusTargets.current[i];
                  if (target) openPlus(target, e.currentTarget);
                }}
                title="Nova seção"
                type="button"
              >
                <Icon name="plus" size={16} />
                {where === "fim" ? <span>Nova seção</span> : null}
              </button>
            </div>
          ))}
        </div>
        {seatFor?.style && selected?.id === seatFor.id && selected.place
          ? (() => {
              const p = looseParts(selected.id);
              const hostId = p?.host.dataset.blockId;
              return p && hostId ? (
                <SeatCard
                  basePath={basePath}
                  color={(() => {
                    const t = p.wrap.querySelector(".sb-tb>*");
                    const c = canvasRef.current;
                    return t && c ? readLiveColors(t, c).color : undefined;
                  })()}
                  fold={seatFor.fold}
                  hostId={hostId}
                  item={selected}
                  key={selected.id}
                  metrics={metrics}
                  neighbors={() => {
                    const now = looseParts(selected.id);
                    return now ? readNeighbors(now.host, now.wrap) : [];
                  }}
                  onApply={acceptSeats}
                  onClose={() => {
                    seatOff.current.add(selected.id);
                    setSeatFor(null);
                  }}
                  path={path}
                  site={site}
                  style={seatFor.style}
                  text={selected.type === TEXT_BOX}
                  width={Math.round(
                    p.wrap.getBoundingClientRect().width / zoom
                  )}
                />
              ) : null;
            })()
          : null}
        <div className="sbe-areabox" ref={areaBoxRef} />
        <button
          className="sbe-areatag"
          onClick={selectArea}
          onPointerEnter={() => clearTimeout(areaHide.current)}
          onPointerLeave={() => showArea(null)}
          ref={areaTagRef}
          title="Selecionar o carrossel inteiro"
          type="button"
        >
          <Icon name="group" />
          Carrossel
        </button>
        <div
          className="sbe-carnav"
          onPointerEnter={() => clearTimeout(carNavHide.current)}
          onPointerLeave={e => {
            if (!carNavBox.current?.contains(e.relatedTarget as Node))
              showCarNav(null);
          }}
          ref={carNavRef}
        >
          <button
            aria-label="Slide anterior"
            onClick={() => stepCarNav(-1)}
            title="Slide anterior"
            type="button"
          >
            <Icon name="chevron-left" />
          </button>
          <span />
          <button
            aria-label="Próximo slide"
            onClick={() => stepCarNav(1)}
            title="Próximo slide"
            type="button"
          >
            <Icon name="chevron-right" />
          </button>
        </div>

        {framing
          ? (() => {
              const rect = canvasRef.current?.getBoundingClientRect();
              const photo = frameImg();
              return (
                <>
                  <div
                    className="sbe-photo"
                    onDoubleClick={() => setFraming(null)}
                    onPointerDown={e => {
                      if (e.button === 0) startFramePan(e);
                    }}
                    ref={photoRef}
                    role="presentation"
                  >
                    {photo ? (
                      // biome-ignore lint/performance/noImgElement: pacote sem Next; é a cópia apagada da foto em ajuste
                      <img
                        alt=""
                        draggable={false}
                        src={photo.currentSrc || photo.src}
                      />
                    ) : null}
                    {(
                      [
                        ["nw", -1, -1],
                        ["ne", 1, -1],
                        ["sw", -1, 1],
                        ["se", 1, 1],
                      ] as const
                    ).map(([c, sx, sy]) => (
                      <i
                        className={c}
                        key={c}
                        onPointerDown={e => startPhotoPull(e, { sx, sy })}
                      />
                    ))}
                  </div>
                  <div
                    className="sbe-framebar"
                    style={{
                      left: rect ? rect.left + rect.width / 2 : "50%",
                      top: rect ? rect.top + 12 : 12,
                    }}
                  >
                    <span>Arraste a foto; os cantos mudam o tamanho</span>
                    <button onClick={() => zoomFrame(-0.25)} type="button">
                      −
                    </button>
                    <button onClick={() => zoomFrame(0.25)} type="button">
                      +
                    </button>
                    <button
                      onClick={() => commitFrame({ x: 0, y: 0, z: 1 })}
                      type="button"
                    >
                      Restaurar
                    </button>
                    {photo?.closest("[data-sb-frame]") ? (
                      <button onClick={detachPhoto} type="button">
                        Soltar imagem
                      </button>
                    ) : null}
                    <button onClick={() => setFraming(null)} type="button">
                      Concluir
                    </button>
                  </div>
                </>
              );
            })()
          : null}

        <div className="sbe-movebar" ref={moveBarRef}>
          <button
            aria-label="Mover para antes"
            onClick={() => moveSelected(-1)}
            type="button"
          >
            <Icon name="arrow-up" size={15} />
          </button>
          <button
            aria-label="Mover para depois"
            onClick={() => moveSelected(1)}
            type="button"
          >
            <Icon name="arrow-down" size={15} />
          </button>
        </div>

        {quick && (quickOn || arrange.count > 1) ? (
          <QuickBar
            arrange={arrange}
            barRef={el => {
              quickRef.current?.removeEventListener(
                "mousedown",
                keepInlineEdit
              );
              quickRef.current = el;
              el?.addEventListener("mousedown", keepInlineEdit);
            }}
            blockColors={quick.blockColors}
            checkLayer={op => changeLayer(op, true)}
            customFonts={customFonts(site.theme)}
            effectStyle={quick.effectStyle}
            fontsOpen={leftOpen && leftTab === "fonte" && fontTarget === "item"}
            hasText={quick.hasText}
            key={`${selected?.id}:${elPath}:${focusHint.n}`}
            kind={quick.kind}
            layers={quick.layers}
            link={quick.link}
            liveColors={quick.live}
            liveText={quick.liveText}
            media={quick.media}
            onClose={() => {
              showQuickBar(false);
              flash(
                "Barra de opções escondida — o item continua selecionado. Para ela voltar, use o botão da barra no topo do canvas."
              );
            }}
            onEffect={(patch, what) => {
              const path = quick.effectPath;
              // "Círculo" numa imagem ou vídeo: deixa a moldura quadrada, senão sai uma elipse (e sobra o retângulo).
              if (selected && patch.borderRadius === "50%") {
                const node = blockEl(selected.id);
                const el = node && path ? elementAt(node, path) : null;
                if (el?.classList.contains("sb-post-media")) {
                  edit(
                    updateBlockProps(
                      updateElementStyle(
                        siteRef.current,
                        selected.id,
                        path,
                        patch
                      ),
                      selected.id,
                      { mediaRatio: 1 }
                    ),
                    {
                      id: selected.id,
                      key: `${selected.id}-s${path}-circle`,
                      label: `${what} · ${labelOf(selected.type)}`,
                    }
                  );
                  return;
                }
                if (
                  el instanceof HTMLImageElement ||
                  el instanceof HTMLVideoElement
                ) {
                  const size = Math.round(
                    Math.min(el.offsetWidth, el.offsetHeight)
                  );
                  applyStyleAt(
                    path,
                    { ...patch, height: size, objectFit: "cover", width: size },
                    what
                  );
                  return;
                }
              }
              applyStyleAt(path, patch, what);
            }}
            onFonts={() => openFonts("item")}
            onLayer={changeLayer}
            onOpenPanel={
              docked
                ? undefined
                : () => {
                    setLeftOpen(false);
                    setRightOpen(true);
                  }
            }
            onPickLayer={(blockId, path, label) => {
              selectElement(blockId, path, label);
              revealInCanvas(blockId, path);
            }}
            onRefit={paintQuick}
            onStyle={applyStyle}
            // Rede social já tem a lista de redes na barra; a biblioteca fica no painel.
            onSwapIcon={quick.social ? undefined : quick.swapIcon}
            posts={(() => {
              const src = postSourceOf(selected);
              return src ? { ...src, site } : undefined;
            })()}
            resolve={quick.resolve}
            row={quick.row}
            social={quick.social}
            style={quick.style}
          />
        ) : null}

        {reels ? (
          <ReelPopup
            index={reels.index}
            items={reels.items}
            onClose={() => setReels(null)}
          />
        ) : null}

        {video ? (
          <VideoPopup
            label={video.label}
            onClose={() => setVideo(null)}
            src={video.src}
          />
        ) : null}

        {plusMenu ? (
          <SectionMenu
            at={plusMenu.at}
            onBrowse={() => browseFor(plusMenu.target)}
            onClose={() => setPlusMenu(null)}
            onPick={addSection}
          />
        ) : null}

        {confirm ? (
          <ConfirmDialog onClose={() => setConfirm(null)} request={confirm} />
        ) : null}

        {saving && elementLibrary ? (
          <SaveElementModal
            categoryChoice={saving.fromCategory}
            defaultName={saving.name}
            loadOptions={async () => {
              if (!elementLibrary.overview)
                return {
                  categories: customCategories(await elementLibrary.list()),
                };
              const o = await elementLibrary.overview();
              return {
                canShare: o.canShare,
                categories: customCategories(o.items),
              };
            }}
            onClose={() => setSaving(null)}
            onSave={async (name, followCategory, category, scope) => {
              // Do Layout das categorias: grava se o elemento segue a categoria da página (ou age como comum), a não
              // ser que ele já tenha uma origem de posts escolhida.
              const block =
                saving.fromCategory && !saving.block.posts?.category
                  ? {
                      ...saving.block,
                      posts: {
                        ...saving.block.posts,
                        category: followCategory ? PAGE_CATEGORY : NO_CATEGORY,
                      },
                    }
                  : saving.block;
              await elementLibrary.save(name, block, category, scope);
              setElementsVersion(v => v + 1);
              flash(
                scope === "global"
                  ? `“${name}” salvo para todos em ${categoryLabel(category, true)} (aba Elementos).`
                  : `“${name}” salvo em ${categoryLabel(category)} (aba Elementos).`
              );
            }}
            partial={saving.partial}
          />
        ) : null}

        {shapeAsk ? (
          <AdShapeDialog
            ask={shapeAsk}
            keepSuffix="e mudar a publicidade"
            onClose={() => setShapeAsk(null)}
            onKeep={() =>
              // O espaço de agora no canvas (o clicado pode ter sido redesenhado).
              openAd(
                centerRef.current?.querySelector<HTMLElement>(
                  `[data-ad-slot="${CSS.escape(shapeAsk.keep ?? shapeAsk.slotId)}"]`
                ) ?? shapeAsk.adEl
              )
            }
            onSwitch={() =>
              setSpotShape(
                shapeAsk.slotId,
                shapeAsk.shape === "quadrado" ? "retangulo" : "quadrado",
                shapeAsk.snug
              )
            }
            theme={site.theme}
          />
        ) : null}

        {adModal ? (
          <AdsModal
            initialSlot={adModal.managerSlot}
            initialView={adModal.tab === "posts" ? "posts" : "home"}
            labelOf={labelOf}
            onClose={() => setAdModal(null)}
            onSite={(next, label, key) =>
              edit(next, { key, kind: "Editado", label })
            }
            onUpload={onUploadImage}
            site={site}
          />
        ) : null}

        {newPost ? (
          <PostModal
            container={centerRef.current}
            currentPath={path}
            onApply={applied =>
              edit(applied.site, { kind: applied.kind, label: applied.label })
            }
            onClose={savedAt => {
              setNewPost(false);
              // Salvou algo: o canvas vai para a página em que a pessoa estava na prévia.
              if (savedAt && savedAt !== path) goTo(savedAt);
            }}
            onOpen={to => {
              setNewPost(false);
              goTo(to);
            }}
            onPreviewImage={onPreviewImage}
            onUploadImage={onUploadImage}
            postsOnly={postsOnly}
            publishPost={publishPost}
            site={site}
            siteUrl={publish?.domain ? `https://${publish.domain}` : undefined}
          />
        ) : null}

        {videos ? (
          <VideoModal
            container={centerRef.current}
            onApply={(next, label) => edit(next, { kind: "Editado", label })}
            onClose={() => setVideos(false)}
            onInfo={onVideoInfo}
            onLoad={onLoadVideos}
            onOpen={to => goTo(to)}
            onResolveChannel={onResolveChannel}
            onUploadImage={onUploadImage}
            site={site}
          />
        ) : null}

        {idle ? (
          <IdleDialog
            error={saveError}
            now={idle.now}
            onContinue={() => {
              lastActive.current = Date.now();
              setIdle(null);
              void pullNow.current();
            }}
            onSave={() => void save()}
            save={idleSave}
            since={idle.since}
            sync={idleSync}
          />
        ) : null}
        {review && publish ? (
          <ReviewDialog
            changes={log}
            error={publishError}
            onClose={() => setReview(false)}
            onPick={id => {
              setReview(false);
              select(id);
            }}
            onPublish={pw => void doPublish(pw)}
            publish={{
              ...publish,
              // Salva antes de abrir a configuração: ela publica o que está gravado.
              onSetup: publish.onSetup
                ? () => {
                    void save().then(ok => {
                      if (!ok) {
                        setPublishError(
                          "Não foi possível salvar antes de publicar."
                        );
                        return;
                      }
                      setReview(false);
                      publish.onSetup?.();
                    });
                  }
                : undefined,
            }}
            publishing={publishing}
            subtitle={changesLabel}
          />
        ) : null}
        {/* Setinhas nas bordas: recolhem os painéis para o site ganhar a tela toda (e trazem de volta). */}
        <button
          aria-label={
            leftOpen
              ? "Recolher o painel da esquerda"
              : "Mostrar o painel da esquerda"
          }
          className="sbe-edge left"
          onClick={() => togglePanel("left")}
          title={
            leftOpen
              ? "Recolher o painel da esquerda"
              : "Mostrar o painel da esquerda"
          }
          type="button"
        >
          <Icon
            name="chevron-right"
            size={13}
            style={leftOpen ? { transform: "scaleX(-1)" } : undefined}
          />
        </button>
        <button
          aria-label={
            rightOpen
              ? "Recolher o painel da direita"
              : "Mostrar o painel da direita"
          }
          className="sbe-edge right"
          onClick={() => togglePanel("right")}
          title={
            rightOpen
              ? "Recolher o painel da direita"
              : "Mostrar o painel da direita"
          }
          type="button"
        >
          <Icon
            name="chevron-right"
            size={13}
            style={rightOpen ? undefined : { transform: "scaleX(-1)" }}
          />
        </button>
      </div>

      {rightOpen && docked ? (
        <div
          aria-hidden="true"
          className="sbe-resizer"
          onDoubleClick={() => resetPanel("right")}
          onPointerDown={e => startResize("right", e)}
          title="Arraste para ajustar · duplo clique volta ao padrão"
        />
      ) : null}
      <aside
        aria-hidden={!rightOpen}
        className={
          rightOpen
            ? "sbe-panel-card sbe-right"
            : "sbe-panel-card sbe-right collapsed"
        }
        inert={!rightOpen}
        style={
          panelW.right && docked
            ? ({
                "--pw": `${panelW.right}px`,
                width: panelW.right,
              } as CSSProperties)
            : undefined
        }
      >
        {postsOnly && !selected ? (
          <div className="sbe-postsonly-note">
            <b>Editando posts</b>
            <p>
              {layout === "phone"
                ? 'Abra um post na aba Páginas (ou crie um em "Novo post") e toque no título, na capa, no texto, imagem ou vídeo do post para editar.'
                : 'Abra um post na lista à esquerda (ou crie um em "Novo post") e clique no título, na capa, no texto, imagem ou vídeo do post para editar.'}{" "}
              O layout, o cabeçalho, o menu e as páginas do site são editados
              pela conta principal.
            </p>
            {currentPost && firstPostBlock ? (
              <button
                className="sbe-btn"
                onClick={() => select(firstPostBlock.id)}
                type="button"
              >
                Editar este post
              </button>
            ) : null}
          </div>
        ) : (
          <>
            {deviceNote ? (
              <div className="sbe-devnote">
                <Icon
                  name={DEVICES.find(d => d.id === device)?.icon ?? "monitor"}
                  size={13}
                />
                <span>Ajustado só no {DEVICE_NAMES[device]}</span>
                <button
                  onClick={clearDeviceStyle}
                  title={`Tirar os ajustes só do ${DEVICE_NAMES[device]} ${elPath ? "deste item" : "deste bloco"}: ele volta a ser igual às outras telas.`}
                  type="button"
                >
                  Voltar ao geral
                </button>
              </div>
            ) : null}
            {colorModeOpen ? (
              <ColorModeEditor
                base={colorBase}
                basePath={basePath}
                onClose={() => setColorModeOpen(false)}
                onTheme={(patch, what) =>
                  edit(setTheme(siteRef.current, patch), {
                    key: `theme-${Object.keys(patch).join()}`,
                    kind: "Tema",
                    label: `Tema · ${what}`,
                  })
                }
                path={path}
                site={site}
                width={screenW}
              />
            ) : null}
            <Inspector
              canPlaceAds={adPlacing === "all"}
              canSaveElement={Boolean(elementLibrary)}
              colorBase={colorBase}
              crumbs={crumbs}
              currentPage={currentPage}
              currentPost={site.posts.find(
                p => postPath(p).replace(/\/$/, "") === path.replace(/\/$/, "")
              )}
              elLabel={elPath ? elName : ""}
              elPath={elPath}
              focusHint={focusHint}
              getLiveColors={readColors}
              getLiveSpacing={readSpacing}
              iconAsk={iconAsk}
              itemLink={quick?.link}
              itemMedia={quick?.media}
              library={library}
              mediaIdeal={quick?.mediaIdeal}
              onAction={blockAction}
              onAlign={
                elPath || (selected?.place && device === "desktop")
                  ? to => alignSelection(to, "auto")
                  : undefined
              }
              onAnchor={anchor =>
                selected &&
                edit(setBlockAnchor(site, selected.id, anchor), {
                  id: selected.id,
                  label: `Âncora · ${labelOf(selected.type)}`,
                })
              }
              onBlockProp={(blockId, key, value) =>
                edit(updateBlockProps(site, blockId, { [key]: value }), {
                  key: `${blockId}-${key}`,
                  label: "Texto do post",
                })
              }
              onCategory={(id, name) =>
                edit(renameCategory(site, id, name), {
                  key: `cat-name-${id}`,
                  label: `Categoria · ${name}`,
                })
              }
              onColorMode={() => {
                // O fundo do template pode ter mudado desde a escolha do modo: o site publicado usa o medido agora.
                if (site.theme.colorBase !== colorBase)
                  edit(setTheme(siteRef.current, { colorBase }), {
                    key: "theme-colorBase",
                    kind: "Tema",
                    label: "Tema · Modo de cor",
                  });
                setColorModeOpen(true);
              }}
              onDuplicatePost={(postId, countKey, count) => {
                if (!selected) return;
                const copy = duplicatePost(site, postId);
                if (!copy) return;
                edit(
                  updateBlockProps(copy.site, selected.id, {
                    [countKey]: count,
                  }),
                  {
                    id: selected.id,
                    key: `${selected.id}-dup-${copy.post.id}`,
                    label: `Duplicou “${copy.post.title}” · ${labelOf(selected.type)}`,
                  }
                );
              }}
              onFonts={openFonts}
              onFx={(patch, what) =>
                selected &&
                edit(updateBlockFx(site, selected.id, elPath, patch), {
                  id: selected.id,
                  key: `${selected.id}-fx${elPath}-${Object.keys(patch).join()}`,
                  label: `${what} · ${labelOf(selected.type)}`,
                })
              }
              onLayer={changeLayer}
              onMenu={menu =>
                edit(setMenu(site, menu), {
                  key: "menu-edit",
                  label: "Menu do site",
                })
              }
              onOpenAd={openBlockAd}
              onOpenPath={goTo}
              onPage={(patch, what) => {
                if (!currentPage) return;
                // Cor vazia sai (o objeto de cores some quando não sobra nenhuma).
                const colors = Object.fromEntries(
                  Object.entries(patch.colors ?? {}).filter(([, v]) => v)
                );
                edit(
                  updatePage(site, currentPage.id, {
                    ...patch,
                    colors: Object.keys(colors).length ? colors : undefined,
                  }),
                  { label: `${what} · ${currentPage.title}` }
                );
              }}
              onPost={(id, patch, what) =>
                edit(updatePost(site, id, patch), {
                  key: `post-${id}-${Object.keys(patch).join()}`,
                  label: `${what} do post · ${site.posts.find(p => p.id === id)?.title ?? ""}`,
                })
              }
              onProp={(key, value) => {
                if (!selected) return;
                const navigating =
                  universoScreen?.blockId === selected.id &&
                  (key === "editorState" || key === "editorOption");
                const screenProps = navigating
                  ? {
                      editorState: universoScreen.editorState,
                      ...(universoScreen.editorOption === undefined
                        ? {}
                        : { editorOption: universoScreen.editorOption }),
                    }
                  : {};
                if (navigating) setUniversoScreen(null);
                // O bloco pode gravar outros campos junto (`derive`), ex.: copiar as categorias para a lista própria.
                const def = getBlockDefinition(selected.type);
                const extra = def?.derive?.(
                  key,
                  { ...def.defaults, ...selected.props, [key]: value },
                  site
                );
                edit(
                  updateBlockProps(site, selected.id, {
                    ...screenProps,
                    [key]: value,
                    ...extra,
                  }),
                  {
                    id: selected.id,
                    key: `${selected.id}-${key}`,
                    label: `Editou · ${labelOf(selected.type)}`,
                  }
                );
              }}
              onReplicate={
                pendingReplica
                  ? {
                      run: () => askReplica(pendingReplica),
                      targets: pendingReplica.targets,
                    }
                  : undefined
              }
              onResetOrder={() =>
                selected &&
                edit(clearElementOrders(site, selected.id), {
                  id: selected.id,
                  label: `Voltou à ordem original · ${labelOf(selected.type)}`,
                })
              }
              onResolveChannel={onResolveChannel}
              onSelect={select}
              onSiteName={name =>
                edit(
                  { ...site, name: name || site.name },
                  { key: "site-name", label: "Nome do site" }
                )
              }
              onStyle={applyStyle}
              onSwapIcon={quick?.swapIcon}
              onTheme={(patch, what) => {
                if (patch.ads !== undefined) {
                  setAds(patch.ads === "on");
                  return;
                }
                edit(setTheme(site, patch), {
                  key: `theme-${Object.keys(patch).join()}`,
                  kind: "Tema",
                  label: `Tema · ${what}`,
                });
              }}
              onUploadImage={onUploadImage}
              postSource={postSourceOf(selected ?? undefined)}
              selected={selectedView}
              sharedNote={
                selected
                  ? (() => {
                      const root = ancestorsOf(site, selected.id)?.root;
                      return root ? sharedNote(site, root) : undefined;
                    })()
                  : undefined
              }
              site={site}
              styleClip={arrange.styleClip}
              stylePath={elPath ? stylePathFor(elPath) : undefined}
            />
          </>
        )}
      </aside>

      {/* Gaveta aberta (tablet): o fundo escurece e tocar nele fecha. */}
      {layout === "overlay" && (leftOpen || rightOpen) ? (
        // biome-ignore lint/a11y/noStaticElementInteractions: fundo da gaveta; o teclado fecha pelo botão do painel
        <div className="sbe-scrim" onClick={revealCanvas} />
      ) : null}

      {/* Celular: no lugar do balão da Atlas IA (escondido nesta tela), o atalho para criar um post. */}
      {layout === "phone" && can("posts") ? (
        <button
          className="sbe-newpost-fab"
          onClick={() => {
            revealCanvas();
            setNewPost(true);
          }}
          type="button"
        >
          <Icon name="plus" size={18} />
          Novo post
        </button>
      ) : null}

      {layout === "phone" ? (
        <nav aria-label="Painéis do editor" className="sbe-phonenav">
          {(
            [
              ...(universo
                ? [["telas", "layout-template", "Telas"] as const]
                : []),
              ["camadas", "layers", "Camadas"],
              ["elementos", "layout-template", "Elementos"],
              ["texto", "type", "Texto"],
              ["midia", "image", "Mídia"],
              ["paginas", "file-text", "Páginas"],
              ["chat", "sparkles", "IA"],
            ] as const
          )
            .filter(([tab]) => !postsOnly || tab === "paginas")
            .filter(
              ([tab]) =>
                ((tab !== "elementos" && tab !== "texto") || can("layout")) &&
                (tab !== "chat" || can("ai"))
            )
            .map(([tab, icon, label]) => {
              const on = leftOpen && leftTab === tab;
              return (
                <button
                  aria-pressed={on}
                  className={on ? "on" : ""}
                  key={tab}
                  onClick={() => {
                    if (on) {
                      setLeftOpen(false);
                      return;
                    }
                    setLeftTab(tab);
                    if (tab === "chat") setAiOpened(true);
                    setRightOpen(false);
                    setLeftOpen(true);
                  }}
                  type="button"
                >
                  <Icon name={icon} size={18} />
                  {label}
                </button>
              );
            })}
          <button
            onClick={() => {
              revealCanvas();
              setVideos(true);
            }}
            type="button"
          >
            <Icon name="video" size={18} />
            Vídeos
          </button>
          <button
            aria-pressed={rightOpen}
            className={[rightOpen ? "on" : "", selected ? "dot" : ""]
              .filter(Boolean)
              .join(" ")}
            onClick={() => togglePanel("right")}
            type="button"
          >
            <Icon name="pencil" size={18} />
            Editar
          </button>
        </nav>
      ) : null}

      {maintenance && maintDialog ? (
        <MaintenanceDialog
          config={maintenance}
          domain={publish?.domain ?? null}
          mode={maintDialog.mode}
          needPassword={maintDialog.needPassword}
          onClose={() => setMaintDialog(null)}
          onDone={(on, text, applied) => {
            const was = siteRef.current.theme.maintenance === "on";
            applyMaintenanceState(on, text);
            flash(
              !on
                ? "Manutenção desligada: o site voltou ao ar."
                : was
                  ? "Mensagem da manutenção salva."
                  : applied
                    ? "Manutenção ligada: o site mostra a página de manutenção."
                    : "Manutenção ligada: vale quando você publicar."
            );
          }}
          site={site}
        />
      ) : null}

      {toast ? (
        <div className="sbe-toast">
          <Icon name="circle-check" size={15} />
          {toast}
        </div>
      ) : null}
    </div>
  );
  // Todo campo de link do editor (painel, barra, menu, texto) escolhe entre as páginas e categorias deste site.
  return (
    <LinkTargetsContext.Provider value={linkTargetList}>
      {tree}
    </LinkTargetsContext.Provider>
  );
}
