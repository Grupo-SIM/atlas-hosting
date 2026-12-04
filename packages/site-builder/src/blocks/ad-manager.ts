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
 * - **Anúncio**: uma imagem (ou vídeo) com link, num tipo (`grupo`, em todas as páginas do tipo ou só em algumas) ou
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

export interface ManagedAd {
  active: boolean;
  format: AdFormat;
  /** Enquadramento da mídia no espaço (ver `AdFrame` em `ads.tsx`); vem dos anúncios antigos. */
  frame?: { x: number; y: number; zoom: number };
  id: string;
  link: string;
  mode: "avulso" | "grupo";
  name: string;
  /** Só com `pagesMode: "some"`: os lugares (`page:<id>`, `categories`, `posts`) onde aparece. */
  pages: string[];
  pagesMode: "all" | "some";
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

const adSchema = z.object({
  active: z.boolean().catch(true),
  format: formatSchema,
  frame: z
    .object({ x: num(0, 100, 50), y: num(0, 100, 50), zoom: num(0.05, 4, 1) })
    .optional()
    .catch(undefined),
  id: z.string().min(1),
  link: z.string().catch(""),
  mode: z.enum(["avulso", "grupo"]),
  name: z.string().catch("Anúncio"),
  pages: z.array(z.string()).catch([]),
  pagesMode: z.enum(["all", "some"]).catch("all"),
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

/** O tipo de que o espaço faz parte (no máximo um). */
export const typeOfSlot = (m: AdManager, slotId: string) =>
  m.types.find(t => t.slots.includes(slotId));

/** O anúncio aparece neste lugar? (todas as páginas, ou o lugar está entre as escolhidas) */
export const adShowsInPlace = (ad: ManagedAd, place: string) =>
  ad.pagesMode === "all" || ad.pages.includes(place);

/**
 * O que um espaço mostra: o anúncio avulso dele (o último ativo, se houver), senão os anúncios ativos do tipo dele
 * que valem neste lugar, se alternando. `except` ignora um anúncio (o que está sendo editado).
 */
export function slotAds(
  m: AdManager,
  slotId: string,
  except?: string | null
): { fixed: ManagedAd | null; rotation: ManagedAd[]; type: AdType | null } {
  const ads = m.ads.filter(a => a.active && a.id !== except && a.src.trim());
  const fixed =
    [...ads].reverse().find(a => a.mode === "avulso" && a.slotId === slotId) ??
    null;
  const type = typeOfSlot(m, slotId) ?? null;
  const place = slotPlace(slotId);
  const rotation =
    fixed || !type
      ? []
      : ads.filter(
          a =>
            a.mode === "grupo" &&
            a.typeId === type.id &&
            adShowsInPlace(a, place)
        );
  return { fixed, rotation, type };
}

/** Mídias do espaço para o `AdBox` (imagem/vídeo, link e enquadramento de cada anúncio) e os segundos de cada uma. */
export function slotMedia(
  m: AdManager,
  slotId: string
): {
  items: {
    frame?: ManagedAd["frame"];
    link: string;
    name: string;
    src: string;
  }[];
  seconds: number;
} {
  const { fixed, rotation, type } = slotAds(m, slotId);
  const list = fixed ? [fixed] : rotation;
  return {
    items: list.map(a => ({
      ...(a.frame ? { frame: a.frame } : {}),
      link: a.link,
      name: a.name,
      src: a.src,
    })),
    seconds: type?.seconds ?? 6,
  };
}
