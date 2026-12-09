import { z } from "zod";

/**
 * **Gerenciador de anúncios** (modal Anúncios: "Criar um anúncio novo", "Ver meus anúncios", "Organizar tipos de
 * espaço"), guardado em `theme.adManager` (JSON). Quando existe, é a única fonte do que cada espaço de anúncio mostra;
 * sem ele vale o modelo antigo (`theme.adsConfig`: rodízio por posição, anúncio fixo, mídia própria do espaço). Na
 * primeira vez que o modal grava algo, o antigo é convertido (`migrateAds` em `editor/ad-slots.ts`).
 *
 * - **Espaço** (`slot`): um lugar numa página onde o anúncio aparece. Id `"<lugar>|<bloco>:<posição>"` — lugar =
 *   `page:<id>`, `categories` (as páginas de categoria são o mesmo layout: um espaço vale para todas) ou `posts`;
 *   os de dentro do texto dos posts são `posts|@postSide` e `posts|@postInline`. O `AdBox` põe o id em `data-ad-slot`.
 * - **Tipo**: um grupo de espaços do mesmo formato; cada espaço está em no máximo um tipo. Os anúncios do tipo se
 *   alternam em todos os espaços dele, um de cada vez (filtrados pelas páginas de cada anúncio).
 * - **Anúncio**: uma imagem (ou vídeo) com link — ou várias (`extra`), que viram slide com a barrinha de passagem e
 *   `seconds` por imagem; cada imagem do slide tem o seu link e o seu nome (podem ser anunciantes diferentes) —, num tipo (`grupo`, em todas as páginas do tipo ou só em algumas) ou
 *   num espaço só (`avulso`: substitui o que o espaço mostra). Pausado (`active: false`) não aparece.
 */

export const AD_FORMATS = ["faixa", "lateral", "quadrado", "texto"] as const;
export type AdFormat = (typeof AD_FORMATS)[number];

export interface AdType {
  format: AdFormat;
  id: string;
  name: string;
  /** Segundos por imagem quando o tipo tem mais de um anúncio (vídeo passa até o fim). */
  seconds?: number;
  slots: string[];
}

/** Uma imagem (ou vídeo) do slide de um anúncio, com o link e o nome dela. */
export interface AdSlide {
  frame?: { x: number; y: number; zoom: number };
  /** Link ao clicar nesta imagem. Sem ele (imagens gravadas antes de cada uma ter o seu), vale o do anúncio. */
  link?: string;
  /** Nome desta imagem (só quem edita vê; ex.: o anunciante). */
  name?: string;
  src: string;
}

/** Imagens de um anúncio (a primeira é `src`). */
export const MAX_AD_SLIDES = 10;
/** Segundos por imagem do slide de um anúncio quando não foi escolhido. */
export const AD_SLIDE_SECONDS = 5;

export interface ManagedAd {
  active: boolean;
  /**
   * Imagens depois da primeira (`src`/`frame`): com elas o anúncio vira slide, uma de cada vez, com a barrinha que
   * mostra a passagem.
   */
  extra?: AdSlide[];
  format: AdFormat;
  /** Enquadramento da mídia no espaço (ver `AdFrame` em `ads.tsx`); vem dos anúncios antigos. */
  frame?: { x: number; y: number; zoom: number };
  id: string;
  /** Link ao clicar na primeira imagem (as outras têm o delas, em `extra`). */
  link: string;
  mode: "avulso" | "grupo";
  name: string;
  /** Nome da primeira imagem, quando o anúncio é slide (as outras têm o delas, em `extra`). */
  slideName?: string;
  /** Só com `pagesMode: "some"`: os lugares (`page:<id>`, `categories`, `posts`) onde aparece. */
  pages: string[];
  pagesMode: "all" | "some";
  /** Segundos de cada imagem do slide (só com `extra`; vídeo passa até o fim). */
  seconds?: number;
  /** `avulso`: o espaço que ele substitui. */
  slotId: string | null;
  src: string;
  /** `grupo`: o tipo. */
  typeId: string | null;
}

export interface AdManager {
  ads: ManagedAd[];
  types: AdType[];
}

const num = (lo: number, hi: number, d: number) =>
  z.coerce
    .number()
    .catch(d)
    .transform(v => (Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : d));

const formatSchema = z.enum(AD_FORMATS);

const typeSchema = z.object({
  format: formatSchema,
  id: z.string().min(1),
  name: z.string().catch("Tipo"),
  seconds: num(2, 60, 6).optional().catch(undefined),
  slots: z.array(z.string()).catch([]),
});

const frameSchema = z
  .object({ x: num(0, 100, 50), y: num(0, 100, 50), zoom: num(0.05, 4, 1) })
  .optional()
  .catch(undefined);

const slideSchema = z.object({
  frame: frameSchema,
  link: z.string().optional().catch(undefined),
  name: z.string().optional().catch(undefined),
  src: z.string(),
});

const adSchema = z.object({
  active: z.boolean().catch(true),
  extra: z
    .array(z.unknown())
    .transform(list =>
      list
        .flatMap(x => {
          const r = slideSchema.safeParse(x);
          return r.success && r.data.src.trim() ? [r.data] : [];
        })
        .slice(0, MAX_AD_SLIDES - 1)
    )
    .optional()
    .catch(undefined),
  format: formatSchema,
  frame: frameSchema,
  id: z.string().min(1),
  link: z.string().catch(""),
  mode: z.enum(["avulso", "grupo"]),
  name: z.string().catch("Anúncio"),
  pages: z.array(z.string()).catch([]),
  pagesMode: z.enum(["all", "some"]).catch("all"),
  seconds: num(2, 60, AD_SLIDE_SECONDS).optional().catch(undefined),
  slideName: z.string().optional().catch(undefined),
  slotId: z.string().nullable().catch(null),
  src: z.string().catch(""),
  typeId: z.string().nullable().catch(null),
});

/** Lê a lista sem perder o resto quando um item está estragado. */
const listOf = <T>(schema: z.ZodType<T>, raw: unknown): T[] =>
  Array.isArray(raw)
    ? raw.flatMap(x => {
        const r = schema.safeParse(x);
        return r.success ? [r.data] : [];
      })
    : [];

let cache: { raw: string; value: AdManager | null } | null = null;

/** O gerenciador do site, ou `null` quando o site ainda usa o modelo antigo de anúncios. */
export function adManagerOf(theme: Record<string, string>): AdManager | null {
  const raw = theme.adManager?.trim() ?? "";
  if (!raw) return null;
  if (cache?.raw === raw) return cache.value;
  let value: AdManager | null = null;
  try {
    const obj = JSON.parse(raw) as Record<string, unknown> | null;
    if (obj && typeof obj === "object")
      value = {
        ads: listOf(adSchema, obj.ads) as ManagedAd[],
        types: listOf(typeSchema, obj.types) as AdType[],
      };
  } catch {
    value = null;
  }
  cache = { raw, value };
  return value;
}

/** O JSON que vai para `theme.adManager`. */
export const serializeAdManager = (m: AdManager): string =>
  JSON.stringify({ ads: m.ads, types: m.types, v: 1 });

/** Id do espaço: o lugar, o bloco e a posição dentro do bloco. */
export const managerSlotId = (place: string, blockId: string, spot: string) =>
  `${place}|${blockId}:${spot}`;

/** Espaços de dentro do texto dos posts (não pertencem a um bloco da página). */
export const postSlotId = (key: "postInline" | "postSide") => `posts|@${key}`;

/** O lugar de um espaço (`page:<id>`, `categories` ou `posts`). */
export const slotPlace = (slotId: string) =>
  slotId.slice(0, Math.max(0, slotId.indexOf("|")));

/**
 * Os espaços de uma coluna: `…:side2`, `…:side3`, `…:side4`… (a 1ª é `…:side`) e os da coluna livre, `…:free2`,
 * `…:free3`… (a 1ª é `…:free`).
 */
const COLUMN_SPOT = /^(.+):(side|free)(\d+)$/;

/**
 * Tipo de um espaço extra da coluna (2º, 3º, 4º… anúncio) que não está em tipo nenhum: o do 1º espaço da mesma
 * coluna. A coluna completa a altura com mais espaços conforme a página; eles mostram os anúncios do 1º (cada um
 * começando num diferente), sem precisar pôr cada espaço novo num tipo.
 */
function columnType(m: AdManager, slotId: string): AdType | null {
  const hit = COLUMN_SPOT.exec(slotId);
  if (!hit || Number(hit[3]) < 2) return null;
  return typeOfSlot(m, `${hit[1]}:${hit[2]}`) ?? null;
}

/**
 * **Espaço livre** (`…:free`, `…:free2`…, `…:freetext`, `…:freebanner`): um lugar vazio do template que vira espaço
 * de anúncio — a coluna da direita de um feed sem "mais lidas", ao lado dos vídeos curtos, a célula vazia da vitrine,
 * a faixa de jogos sem jogos, a faixa "No meio do texto" entre as notícias de uma lista e a faixa larga no fim dela.
 * Sem tipo e sem avulso, ele mostra sozinho os anúncios dos formatos que aceita (na ordem) que já aparecem na mesma
 * página: ver `slotAds`.
 */
const FREE_SPOT = /:free(?:text|banner)?\d*$/;
export const isFreeSlot = (slotId: string) => FREE_SPOT.test(slotId);

/** Quantos anúncios usam o tipo (anúncio "grupo" que aparece nos espaços dele). */
export const adsOfType = (m: AdManager, typeId: string) =>
  m.ads.filter(a => a.typeId === typeId).length;

/**
 * Exclui um tipo de espaço que nenhum anúncio usa (os espaços dele ficam sem tipo, prontos para outro). Com anúncio
 * usando, devolve `null`: primeiro o anúncio muda de tipo ou é excluído, para nunca sumir do site sem a pessoa ver.
 */
export function removeAdType(m: AdManager, typeId: string): AdManager | null {
  if (!m.types.some(t => t.id === typeId) || adsOfType(m, typeId) > 0)
    return null;
  return { ...m, types: m.types.filter(t => t.id !== typeId) };
}

/** O tipo de que o espaço faz parte (no máximo um). */
export const typeOfSlot = (m: AdManager, slotId: string) =>
  m.types.find(t => t.slots.includes(slotId));

/**
 * As imagens do anúncio, na ordem do slide (a primeira é `src`), cada uma com o seu link (a sem link próprio, gravada
 * antes, fica com o do anúncio) e o seu nome; sem as vazias.
 */
export const adSlides = (
  ad: Pick<ManagedAd, "extra" | "frame" | "link" | "slideName" | "src">
): AdSlide[] =>
  [
    {
      ...(ad.frame ? { frame: ad.frame } : {}),
      link: ad.link,
      ...(ad.slideName ? { name: ad.slideName } : {}),
      src: ad.src,
    },
    ...(ad.extra ?? []).map(x => ({ ...x, link: x.link ?? ad.link })),
  ].filter(x => x.src.trim());

/** O anúncio aparece neste lugar? (todas as páginas, ou o lugar está entre as escolhidas) */
export const adShowsInPlace = (ad: ManagedAd, place: string) =>
  ad.pagesMode === "all" || ad.pages.includes(place);

/**
 * O que um espaço mostra: o anúncio avulso dele (o último ativo, se houver), senão os anúncios ativos do tipo dele
 * que valem neste lugar, se alternando. `except` ignora um anúncio (o que está sendo editado).
 *
 * Espaço livre sem tipo (`isFreeSlot`): os anúncios do 1º formato de `accepts` que tem anúncio nesta página — os
 * dos tipos desse formato com algum espaço no mesmo lugar (`auto`). `format` = o formato do que o espaço mostra (a
 * coluna que aceita retângulo e quadrado toma a forma dele).
 */
export function slotAds(
  m: AdManager,
  slotId: string,
  except?: string | null,
  accepts?: readonly AdFormat[]
): {
  auto: boolean;
  fixed: ManagedAd | null;
  format: AdFormat | null;
  rotation: ManagedAd[];
  type: AdType | null;
} {
  const ads = m.ads.filter(a => a.active && a.id !== except && a.src.trim());
  const fixed =
    [...ads].reverse().find(a => a.mode === "avulso" && a.slotId === slotId) ??
    null;
  const type = typeOfSlot(m, slotId) ?? columnType(m, slotId);
  const place = slotPlace(slotId);
  const ofTypes = (ids: Set<string>) =>
    ads.filter(
      a =>
        a.mode === "grupo" &&
        a.typeId !== null &&
        ids.has(a.typeId) &&
        adShowsInPlace(a, place)
    );
  if (fixed || type)
    return {
      auto: false,
      fixed,
      format: fixed?.format ?? type?.format ?? null,
      rotation: fixed || !type ? [] : ofTypes(new Set([type.id])),
      type,
    };
  if (isFreeSlot(slotId))
    for (const format of accepts ?? []) {
      const here = m.types.filter(
        t => t.format === format && t.slots.some(s => slotPlace(s) === place)
      );
      const rotation = ofTypes(new Set(here.map(t => t.id)));
      const first = here.find(t => rotation.some(a => a.typeId === t.id));
      if (first)
        return { auto: true, fixed: null, format, rotation, type: first };
    }
  return { auto: false, fixed: null, format: null, rotation: [], type: null };
}

/**
 * Mídias do espaço para o `AdBox` (imagem/vídeo, link e enquadramento) e os segundos de cada uma. Anúncio com várias
 * imagens entra com todas, em sequência, cada uma com o seu link e os segundos dele; anúncio de uma imagem só, com os
 * do tipo.
 */
export function slotMedia(
  m: AdManager,
  slotId: string,
  accepts?: readonly AdFormat[]
): {
  /** Formato do que o espaço mostra (vazio: nada). */
  format: AdFormat | null;
  items: {
    frame?: ManagedAd["frame"];
    link: string;
    name: string;
    seconds?: number;
    src: string;
  }[];
  seconds: number;
} {
  const { fixed, format, rotation, type } = slotAds(m, slotId, null, accepts);
  const list = fixed ? [fixed] : rotation;
  const seconds = type?.seconds ?? 6;
  return {
    format,
    items: list.flatMap(a => {
      const slides = adSlides(a);
      const sec = slides.length > 1 ? (a.seconds ?? AD_SLIDE_SECONDS) : seconds;
      return slides.map(x => ({
        ...(x.frame ? { frame: x.frame } : {}),
        link: x.link ?? a.link,
        name: x.name?.trim() || a.name,
        seconds: sec,
        src: x.src,
      }));
    }),
    seconds,
  };
}
