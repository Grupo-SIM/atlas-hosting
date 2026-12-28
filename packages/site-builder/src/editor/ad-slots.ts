import { createElement } from "react";
import { flushSync } from "react-dom";
import { createRoot } from "react-dom/client";
import {
  AD_FORMATS,
  type AdFormat,
  type AdManager,
  type AdType,
  isFreeSlot,
  type ManagedAd,
  postSlotId,
} from "../blocks/ad-manager.js";
import {
  AD_KEYS,
  type AdItem,
  type AdKey,
  type AdSpec,
  adPagesOf,
  adSpec,
  adSpots,
  FEED_AD_EVERY,
  globalAds,
  isPostAdKey,
  postAdMedia,
  postAdsRule,
  type SpotShape,
} from "../blocks/ads.js";
import { categoryPath, postPath } from "../blocks/helpers.js";
import { AD_SPACE } from "../model/ad-access.js";
import type { Site } from "../model/index.js";
import { ensureFlowFit } from "../renderer/FlowFit.js";
import { SiteRenderer } from "../renderer/SiteRenderer.js";
import { leadsPair, tallRoom } from "./ad-place.js";
import { layoutPostAds } from "./PostAdsPanel.js";
import { MORE_BUTTON, showAllMore } from "./show-more.js";
import { findBlock } from "./tree.js";

/**
 * Espaços de anúncio do site inteiro para o modal Anúncios (`editor/AdsModal.tsx`) e a conversão dos anúncios antigos
 * para o gerenciador (`blocks/ad-manager.ts`). Os espaços saem dos próprios blocos: cada página (e uma categoria e um
 * post, que valem por todos) é desenhada fora da tela e o `[data-ad-slot]` de cada `AdBox` vira um espaço.
 */

/** Formato do anúncio: o tamanho da imagem e em quais espaços ela pode entrar. */
export interface AdFormatInfo {
  desc: string;
  /** Desenho do cartão: onde o anúncio fica na página de exemplo (em %). */
  icon: { height: string; left: string; top: string; width: string };
  id: AdFormat;
  name: string;
}

export const FORMAT_INFO: AdFormatInfo[] = [
  {
    desc: "Banner horizontal no topo ou entre os blocos da página.",
    icon: { height: "14%", left: "6%", top: "14%", width: "88%" },
    id: "faixa",
    name: "Faixa larga",
  },
  {
    desc: "Retângulo grande na coluna da direita, ao lado do conteúdo.",
    icon: { height: "76%", left: "70%", top: "14%", width: "24%" },
    id: "lateral",
    name: "Lateral",
  },
  {
    desc: "Colunas da direita, ao lado dos vídeos, na vitrine e nos posts.",
    icon: { height: "30%", left: "66%", top: "30%", width: "26%" },
    id: "quadrado",
    name: "Quadrado",
  },
  {
    desc: "Entre os parágrafos dos posts e entre as notícias das listas.",
    icon: { height: "13%", left: "8%", top: "46%", width: "56%" },
    id: "texto",
    name: "No meio do texto",
  },
];

export const formatInfo = (id: AdFormat): AdFormatInfo =>
  FORMAT_INFO.find(f => f.id === id) ?? (FORMAT_INFO[0] as AdFormatInfo);

/**
 * Tamanho ideal da imagem no formato (os mesmos do CSS dos anúncios: ver `adSpec`). A Lateral é sempre o retângulo
 * grande (300 × 600): num espaço da coluna que é quadrado, o modal pergunta antes se ele vira retângulo
 * (`formatShape`).
 */
export function formatSpec(site: Site, id: AdFormat): AdSpec {
  if (id === "lateral") return adSpec("side", site.theme, 1);
  if (id === "quadrado") return adSpec("square", site.theme);
  return adSpec("banner", site.theme);
}

/** A forma que o anúncio do formato pede num espaço da coluna da direita (que troca entre quadrado e retângulo). */
export const formatShape = (format: AdFormat | null): SpotShape | undefined =>
  format === "lateral"
    ? "retangulo"
    : format === "quadrado"
      ? "quadrado"
      : undefined;

export const formatSizeText = (spec: AdSpec) => `${spec.w} × ${spec.h} px`;

/** O espaço aceita anúncio deste formato? */
export const slotAccepts = (slot: AdSlot, format: AdFormat | null) =>
  format !== null &&
  (slot.format === format || Boolean(slot.accepts?.includes(format)));

/** Um espaço de anúncio: um lugar numa página onde o anúncio aparece. */
export interface AdSlot {
  /**
   * Formatos que o espaço aceita, além do dele (a coluna da direita aceita retângulo e quadrado e toma a forma do
   * anúncio). Vazio = só `format`.
   */
  accepts?: AdFormat[];
  format: AdFormat;
  /**
   * O espaço existe no bloco mas não aparece na página agora (no computador): um da coluna da direita que não cabe ao
   * lado das notícias, um quadrado livre que o carrossel não mostra… O modal Anúncios não o oferece.
   */
  hidden?: boolean;
  id: string;
  /** Chave antiga do anúncio (`banner`, `side`…, `postInline`): usada só para converter os anúncios antigos. */
  legacyKey: string;
  /**
   * Só aparece depois do "Mostrar mais" de uma lista (a faixa entre as notícias de baixo, a coluna da direita que cresce
   * com elas). É oferecido; a prévia abre a lista sozinha para mostrá-lo.
   */
  more?: boolean;
  /** Id antigo do espaço (`data-ad-spot`), para converter a mídia própria dele. */
  legacySpot?: string;
  /** "Faixa larga 2", "Lateral 1º", "Meio do texto"… (numerados por formato em cada lugar). */
  name: string;
  /** `page:<id>`, `categories` ou `posts`. */
  place: string;
  /** Espaço da coluna da direita que troca entre quadrado e retângulo grande: a forma de agora. */
  shape?: SpotShape;
  /**
   * O último quadrado que aparece na coluna (com as listas abertas): o retângulo grande, que ocupa dois quadrados, não
   * cabe nele — passaria do fim da coluna e não apareceria.
   */
  tight?: boolean;
  /** Dois quadrados juntos sem altura para os 300 × 600: o retângulo fica no lugar exato deles. */
  snug?: boolean;
  /** Espaço posto pela aba Elementos (`blocks/ad-space.tsx`), fora da coluna do template. */
  space?: boolean;
  /** Onde fica na página: "antes de “Vídeos curtos”", "coluna da direita, 1ª posição"… */
  where: string;
}

export interface SlotPlace {
  label: string;
  /** Endereço que a prévia abre (a página, a primeira categoria ou o post mais recente). */
  path: string;
  place: string;
}

/** Os lugares do site que podem ter espaços: cada página, as categorias (juntas) e os posts (juntos). */
export function slotPlaces(site: Site): SlotPlace[] {
  const post = site.posts.find(p => p.status === "published") ?? site.posts[0];
  const cat = site.categories[0];
  return [
    ...site.pages.map(p => ({
      label: p.title || (p.slug ? p.slug : "Início"),
      path: p.slug ? `/${p.slug}/` : "/",
      place: `page:${p.id}`,
    })),
    ...(cat
      ? [{ label: "Categorias", path: categoryPath(cat), place: "categories" }]
      : []),
    ...(post ? [{ label: "Posts", path: postPath(post), place: "posts" }] : []),
  ];
}

const SIDE_ORDER: Record<string, number> = { side: 1, side2: 2, side3: 3 };

/**
 * Posição na coluna da direita: pelo nome do espaço (`…:side4` = 4ª, a coluna do feed completa a altura; `…:free3`
 * = 3ª da coluna livre) ou a chave.
 */
const sidePosition = (id: string, key: string): number =>
  Number(/:(?:side|free)(\d+)$/.exec(id)?.[1] ?? 0) ||
  (/:free$/.test(id) ? 1 : 0) ||
  SIDE_ORDER[key] ||
  0;

/** Espaço de dentro do texto dos posts (o mesmo em todos os posts), com a regra de agora em "onde fica". */
function postSlot(site: Site, key: "postInline" | "postSide"): AdSlot {
  const rule = postAdsRule(site, undefined, layoutPostAds(site));
  return key === "postInline"
    ? {
        format: "texto",
        id: postSlotId(key),
        legacyKey: key,
        name: "Meio do texto",
        place: "posts",
        where: rule.count
          ? `a cada ${rule.every} parágrafo${rule.every === 1 ? "" : "s"}, até ${rule.count} ${rule.count === 1 ? "vez" : "vezes"}`
          : "desligado na regra dos posts (0 anúncios no texto)",
      }
    : {
        format: "quadrado",
        id: postSlotId(key),
        legacyKey: key,
        name: "Ao lado do 1º parágrafo",
        place: "posts",
        where: rule.side
          ? "à direita do 1º parágrafo"
          : "desligado na regra dos posts",
      };
}

/** Nome do espaço pelo formato e o número dele no lugar ("Lateral 2º", "Faixa larga 1"). */
const slotName = (format: AdFormat, n: number) =>
  format === "faixa"
    ? `Faixa larga ${n}`
    : format === "lateral"
      ? `Lateral ${n}º`
      : format === "texto"
        ? `No meio do texto ${n}`
        : `Quadrado ${n}`;

/**
 * Números dos espaços de um lugar, por formato, na ordem da página: primeiro os que aparecem (1, 2, 3… sem buraco),
 * depois os que não aparecem agora (`hidden`), continuando a conta.
 */
export function slotNumbers(
  list: { format: AdFormat; hidden?: boolean }[]
): number[] {
  const shown: Partial<Record<AdFormat, number>> = {};
  for (const z of list)
    if (!z.hidden) shown[z.format] = (shown[z.format] ?? 0) + 1;
  const seen: Partial<Record<AdFormat, number>> = {};
  const later: Partial<Record<AdFormat, number>> = {};
  return list.map(z => {
    if (!z.hidden) {
      seen[z.format] = (seen[z.format] ?? 0) + 1;
      return seen[z.format] ?? 1;
    }
    later[z.format] = (later[z.format] ?? 0) + 1;
    return (shown[z.format] ?? 0) + (later[z.format] ?? 1);
  });
}

/**
 * O elemento aparece? Tem tamanho e não está cortado por uma caixa com `overflow` escondido (os espaços da coluna
 * lateral que não cabem na altura das notícias ficam fora dela).
 */
export function shownIn(el: HTMLElement, root: HTMLElement): boolean {
  const r = el.getBoundingClientRect();
  if (!(r.width > 1 && r.height > 1)) return false;
  for (let p = el.parentElement; p && p !== root; p = p.parentElement) {
    if (getComputedStyle(p).overflow === "visible") continue;
    const c = p.getBoundingClientRect();
    const overlap =
      Math.min(r.right, c.right) - Math.max(r.left, c.left) > 1 &&
      Math.min(r.bottom, c.bottom) - Math.max(r.top, c.top) > 1;
    if (!overlap) return false;
  }
  return true;
}

/** Largura do computador em que a prévia (e a leitura dos espaços que aparecem) desenha o site. */
export const AD_PREVIEW_W = 1280;

/**
 * Os espaços que um lugar desenhou (`root` = o HTML da página), na ordem da página. `shown` (com o desenho na tela)
 * diz se cada um aparece: os que não aparecem ficam com `hidden` e numerados depois dos outros. `more`: as listas da
 * página foram abertas até o fim ("Mostrar mais"), com o texto do botão e os espaços que já apareciam antes; os outros
 * que aparecem ficam com `more` e numerados depois dos de antes.
 */
export function scanSlots(
  root: ParentNode,
  site: Site,
  place: SlotPlace,
  labelOf: (type: string) => string,
  shown?: (el: HTMLElement) => boolean,
  more?: { before: Set<string>; label: string }
): AdSlot[] {
  const seen = new Set<string>();
  const out: AdSlot[] = [];
  const box = (el: HTMLElement) =>
    el.querySelector<HTMLElement>(".sb-ad-box") ?? el;
  // Em cada coluna da direita, o último espaço que aparece: se for quadrado, o retângulo grande não cabe nele.
  const tight = new Set<string>();
  if (shown)
    for (const col of root.querySelectorAll(".sb-news-sidecol")) {
      const last = [
        ...col.querySelectorAll<HTMLElement>("[data-ad-slot][data-ad-shape]"),
      ]
        .filter(el => shown(box(el)))
        .pop();
      if (last?.dataset.adShape === "quadrado")
        tight.add(last.dataset.adSlot ?? "");
    }
  const snug = new Set<string>();
  // Espaços da aba Elementos: o quadrado em que o retângulo passaria do bloco ou cobriria um texto.
  if (shown)
    for (const el of root.querySelectorAll<HTMLElement>(
      '.sb-adspace [data-ad-shape="quadrado"]'
    ))
      if (!tallRoom(el))
        (leadsPair(el) ? snug : tight).add(el.dataset.adSlot ?? "");
  for (const el of root.querySelectorAll<HTMLElement>("[data-ad-slot]")) {
    const id = el.dataset.adSlot ?? "";
    if (!id || seen.has(id)) continue;
    seen.add(id);
    const key = el.dataset.adKey ?? "";
    if (key === "postInline" || key === "postSide") {
      out.push(postSlot(site, key));
      continue;
    }
    // O formato do espaço vem do atributo (a classe muda com a forma do anúncio que ele mostra) ou da classe.
    const own = el.dataset.adFormat as AdFormat | undefined;
    const format: AdFormat =
      own && AD_FORMATS.includes(own)
        ? own
        : key === "postSide" || el.classList.contains("sb-ad-square")
          ? "quadrado"
          : el.classList.contains("sb-ad-side")
            ? "lateral"
            : "faixa";
    const accepts = (el.dataset.adAccepts ?? "")
      .split(" ")
      .filter((f): f is AdFormat => AD_FORMATS.includes(f as AdFormat));
    let where = "";
    const host = el.closest<HTMLElement>("[data-block-id]");
    const type = host?.dataset.blockType ?? "";
    const wrap =
      type === AD_SPACE
        ? host?.parentElement?.closest<HTMLElement>("[data-block-id]")
        : null;
    if (wrap) {
      // Solto num bloco (ou numa coluna) pela aba Elementos.
      const n = Number(/(\d+)$/.exec(id)?.[1] ?? 1);
      const inside = labelOf(wrap.dataset.blockType ?? "");
      where = `em “${inside}”${n > 1 ? `, ${n}ª posição` : ""}`;
    } else if (type === "adSlot" || type === AD_SPACE) {
      // Bloco "Anúncio" sozinho: diz o que vem embaixo dele ("antes de “Vídeos curtos”").
      const sib = (start: Element | null, dir: "next" | "prev") => {
        let at = start;
        while (at && !(at as HTMLElement).dataset?.blockType)
          at =
            dir === "next" ? at.nextElementSibling : at.previousElementSibling;
        return at as HTMLElement | null;
      };
      const next = sib(host?.nextElementSibling ?? null, "next");
      const prev = sib(host?.previousElementSibling ?? null, "prev");
      where = !prev
        ? "topo da página"
        : next?.dataset.blockType
          ? `antes de “${labelOf(next.dataset.blockType)}”`
          : "no fim da página";
    } else if (format === "lateral" && sidePosition(id, key)) {
      where = isFreeSlot(id)
        ? `coluna livre, ${sidePosition(id, key)}ª posição`
        : `coluna da direita, ${sidePosition(id, key)}ª posição`;
    } else {
      where = type ? labelOf(type) : "";
      // Faixas livres de uma lista de notícias: entre as notícias (a cada 4) ou no fim dela.
      const strip = /:freetext(\d*)$/.exec(id);
      if (where && strip)
        where = `${where} · depois da ${Number(strip[1] || 1) * FEED_AD_EVERY}ª notícia`;
      else if (where && /:freebanner$/.test(id))
        where = `${where} · no fim da lista`;
      else if (where && isFreeSlot(id)) where = `${where} · espaço livre`;
    }
    const shape = el.dataset.adShape;
    // O que se mede é a caixa do anúncio (o espaço pode ter um rótulo "Publicidade" em cima).
    const hidden = shown ? !shown(box(el)) : false;
    const later = Boolean(more && !hidden && !more.before.has(id));
    out.push({
      ...(accepts.length > 1 ? { accepts } : {}),
      format,
      ...(hidden ? { hidden } : {}),
      id,
      legacyKey: key,
      legacySpot: el.dataset.adSpot,
      ...(later ? { more: true } : {}),
      name: "",
      place: place.place,
      ...(shape === "quadrado" || shape === "retangulo" ? { shape } : {}),
      ...(snug.has(id) ? { snug: true } : {}),
      ...(type === AD_SPACE ? { space: true } : {}),
      ...(tight.has(id) ? { tight: true } : {}),
      where:
        later && more
          ? `${where ? `${where} · ` : ""}depois de “${more.label}”`
          : where,
    });
  }
  // Os nomes por formato contam primeiro os que aparecem: "Lateral 2º" é o 2º que se vê na página (os que só aparecem
  // depois do "Mostrar mais" continuam a conta, como os escondidos).
  const own = out.filter(z => !z.name);
  const nums = slotNumbers(
    own.map(z => ({ format: z.format, hidden: z.hidden || z.more }))
  );
  own.forEach((z, i) => {
    z.name = slotName(z.format, nums[i] ?? i + 1);
  });
  return out;
}

/**
 * Todos os espaços do site: cada lugar desenhado fora da tela (anúncios ligados, como no editor), lido e descartado.
 * O desenho é na largura do computador, igual à prévia do modal, para saber quais espaços aparecem de verdade (`hidden`
 * nos outros). Só no navegador.
 */
export function collectAdSlots(
  site: Site,
  labelOf: (type: string) => string
): AdSlot[] {
  if (typeof document === "undefined") return [];
  const shown: Site = { ...site, theme: { ...site.theme, ads: "on" } };
  const out: AdSlot[] = [];
  const seen = new Set<string>();
  // Palco invisível na página, com a largura e a moldura (`container: sbf`) da prévia: as medidas saem iguais às dela.
  const stage = document.createElement("div");
  stage.setAttribute("aria-hidden", "true");
  stage.style.cssText = `position:fixed;left:-${AD_PREVIEW_W * 3}px;top:0;width:${AD_PREVIEW_W}px;visibility:hidden;pointer-events:none;contain:layout;container:sbf/inline-size`;
  document.body.appendChild(stage);
  try {
    ensureFlowFit();
  } catch {
    // Sem o script, a coluna que continua fica só com os espaços dela.
  }
  for (const place of slotPlaces(site)) {
    const host = document.createElement("div");
    stage.appendChild(host);
    const root = createRoot(host);
    try {
      flushSync(() =>
        root.render(
          createElement(SiteRenderer, {
            frameQueries: true,
            mode: "edit",
            path: place.path,
            site: shown,
            skipFxRuntime: true,
          })
        )
      );
      window.sbFlowFit?.(host);
      // Sem desenho (página escondida, ambiente sem layout): todos contam como aparecendo.
      const measure = host.offsetWidth > 0;
      const shownBox = (el: HTMLElement) =>
        shownIn(el.querySelector<HTMLElement>(".sb-ad-box") ?? el, host);
      // Listas com "Mostrar mais": guarda os espaços que já aparecem e abre tudo — os que aparecem só depois (entre as
      // notícias de baixo, na coluna que cresce com elas) também são oferecidos.
      const button = host.querySelector<HTMLElement>(MORE_BUTTON);
      const before = new Set(
        measure && button
          ? [...host.querySelectorAll<HTMLElement>("[data-ad-slot]")]
              .filter(shownBox)
              .map(el => el.dataset.adSlot ?? "")
          : []
      );
      const opened = measure && button ? showAllMore(host) : false;
      if (opened) window.sbFlowFit?.(host);
      const found = scanSlots(
        host,
        site,
        place,
        labelOf,
        measure ? el => shownIn(el, host) : undefined,
        opened && button
          ? {
              before,
              label: button.textContent?.trim() || "Mostrar mais",
            }
          : undefined
      );
      // Post curto (ou regra desligada) não desenha os anúncios do texto, mas o espaço existe em todo post.
      if (
        place.place === "posts" &&
        host.querySelector('[data-block-type="postContent"]')
      )
        found.push(postSlot(site, "postSide"), postSlot(site, "postInline"));
      for (const slot of found)
        if (!seen.has(slot.id)) {
          seen.add(slot.id);
          out.push(slot);
        }
    } catch {
      // Página que não desenha fora do editor: fica sem espaços na lista.
    } finally {
      root.unmount();
      host.remove();
    }
  }
  stage.remove();
  return out;
}

const SAFE_SRC = /^(https?:\/\/|\/)/i;
const NUMBER = /^Anúncio (\d+)$/;
const TYPE_NUMBER = /^Tipo (\d+)$/;

/** Próximo "Anúncio N" (um a mais que o maior número usado). */
export function nextAdNumber(m: AdManager): number {
  return (
    m.ads.reduce(
      (max, a) => Math.max(max, Number(NUMBER.exec(a.name.trim())?.[1] ?? 0)),
      0
    ) + 1
  );
}

/** Próximo "Tipo N". */
export function nextTypeNumber(m: AdManager): number {
  return (
    m.types.reduce(
      (max, t) =>
        Math.max(max, Number(TYPE_NUMBER.exec(t.name.trim())?.[1] ?? 0)),
      0
    ) + 1
  );
}

let idSeq = 0;
/** Id novo (anúncio ou tipo). */
export const newId = (prefix: string) =>
  `${prefix}${Date.now().toString(36)}${(idSeq++).toString(36)}`;

const FORMAT_ORDER: AdFormat[] = ["faixa", "lateral", "quadrado", "texto"];
const KEY_ORDER = [...AD_KEYS, "postSide", "postInline"];

/**
 * Converte os anúncios antigos (`theme.adsConfig` e blocos "Anúncio") para o gerenciador, para o site continuar
 * mostrando o mesmo: um tipo por posição antiga e formato (ex.: todas as faixas do topo = Tipo 1, a lateral 1º =
 * Tipo 2); cada mídia do rodízio vira um anúncio do tipo (com as páginas dela); o anúncio fixo de um bloco
 * ("Anúncio 1"), a mídia própria de um espaço e a do bloco (fora do portal) viram anúncios avulsos naquele espaço.
 */
export function migrateAds(site: Site, slots: AdSlot[]): AdManager {
  const types: AdType[] = [];
  const ads: ManagedAd[] = [];
  const legacyOf = new Map<string, string>();
  const groups = new Map<string, AdSlot[]>();
  for (const s of slots) {
    // Espaço livre não entra nos tipos: sem tipo, ele mostra os anúncios do formato que já estão na página.
    if (isFreeSlot(s.id)) continue;
    const k = `${s.format}|${s.legacyKey}`;
    groups.set(k, [...(groups.get(k) ?? []), s]);
  }
  const ordered = [...groups.entries()].sort(([a], [b]) => {
    const [fa = "", ka = ""] = a.split("|");
    const [fb = "", kb = ""] = b.split("|");
    return (
      FORMAT_ORDER.indexOf(fa as AdFormat) -
        FORMAT_ORDER.indexOf(fb as AdFormat) ||
      KEY_ORDER.indexOf(ka) - KEY_ORDER.indexOf(kb)
    );
  });
  const general = globalAds(site.theme);
  const inPosts = postAdMedia(site.theme);
  const cfgOf = (key: string) =>
    isPostAdKey(key)
      ? inPosts[key]
      : (AD_KEYS as readonly string[]).includes(key)
        ? general[key as AdKey]
        : undefined;
  for (const [k, list] of ordered) {
    const [format = "faixa", key = ""] = k.split("|");
    const id = newId("t");
    types.push({
      format: format as AdFormat,
      id,
      name: `Tipo ${types.length + 1}`,
      seconds: cfgOf(key)?.seconds ?? 6,
      slots: list.map(s => s.id),
    });
    legacyOf.set(id, key);
  }

  let n = 0;
  const nameOf = (item: AdItem) => item.name?.trim() || `Anúncio ${++n}`;
  // Os nomes já usados ("Anúncio 3") continuam; os novos vêm depois do maior.
  for (const k of [...AD_KEYS, "postSide", "postInline"] as const)
    for (const item of cfgOf(k)?.items ?? [])
      n = Math.max(n, Number(NUMBER.exec(item.name?.trim() ?? "")?.[1] ?? 0));
  const named = new Map<string, string>();
  const adOf = (
    item: AdItem,
    link: string,
    format: AdFormat,
    rest: Pick<ManagedAd, "mode" | "pages" | "pagesMode" | "slotId" | "typeId">
  ): ManagedAd => {
    const key = `${item.src}\n${item.name ?? ""}`;
    const name = named.get(key) ?? nameOf(item);
    named.set(key, name);
    return {
      active: true,
      format,
      ...(item.frame ? { frame: item.frame } : {}),
      id: newId("a"),
      link: item.link?.trim() || link,
      name,
      src: item.src.trim(),
      ...rest,
    };
  };

  // O rodízio de cada posição: cada mídia vira um anúncio do tipo.
  for (const t of types) {
    const cfg = cfgOf(legacyOf.get(t.id) ?? "");
    for (const item of cfg?.items ?? []) {
      if (!SAFE_SRC.test(item.src.trim())) continue;
      const pages = adPagesOf(site, item.pages);
      ads.push(
        adOf(item, cfg?.link ?? "", t.format, {
          mode: "grupo",
          pages,
          pagesMode: pages.length ? "some" : "all",
          slotId: null,
          typeId: t.id,
        })
      );
    }
  }

  // O que valia só num espaço vira um anúncio avulso nele.
  const own = adSpots(site.theme);
  const portal = site.theme.variant === "portal";
  for (const s of slots) {
    const avulso = (item: AdItem, link: string) =>
      ads.push(
        adOf(item, link, s.format, {
          mode: "avulso",
          pages: [],
          pagesMode: "all",
          slotId: s.id,
          typeId: null,
        })
      );
    const spot = s.legacySpot ? own[s.legacySpot] : undefined;
    const spotItem = spot?.items.find(i => SAFE_SRC.test(i.src.trim()));
    if (spot && spotItem) {
      avulso(spotItem, spot.link);
      continue;
    }
    const blockId = s.id.slice(s.id.indexOf("|") + 1, s.id.lastIndexOf(":"));
    const block = s.id.includes("|@") ? undefined : findBlock(site, blockId);
    if (block?.type !== "adSlot") continue;
    const items = Array.isArray(block.props.items)
      ? (block.props.items as AdItem[])
      : [];
    const blockItem = items.find(i => SAFE_SRC.test(String(i.src).trim()));
    if (!portal && blockItem) {
      avulso(blockItem, String(block.props.link ?? ""));
      continue;
    }
    const fixed = String(block.props.adName ?? "").trim();
    if (!fixed) continue;
    const key = s.legacyKey as AdKey;
    const pool = [key, ...AD_KEYS.filter(k => k !== key)].flatMap(k =>
      (general[k]?.items ?? []).map(i => ({ i, link: general[k].link }))
    );
    const hit = pool.find(
      x => x.i.name?.trim() === fixed && SAFE_SRC.test(x.i.src.trim())
    );
    if (hit) avulso(hit.i, hit.link);
  }

  return { ads, types };
}
