import {
  type AdPlacing,
  adBlocksOf,
  keepAdSpaces,
  type Site,
} from "@repo/site-builder";
import { getRealUser } from "@/lib/auth";
import { isMasterAdmin } from "@/lib/permissions/master";
import { getEffectiveTemplate } from "@/lib/site-builder/templates";

/**
 * Sites na regra antiga dos anúncios (pedido do Lucas, 28/12/2026): nada muda para quem edita — ligar os anúncios ainda
 * cria a faixa no topo de cada página. O Lucas pode colocar espaços neles como em qualquer outro.
 */
const LEGACY_AD_SITES: readonly string[] = [
  "ee52c9f9-cc47-4c0a-8de0-9301ee455224",
];

/**
 * Quem está editando pode **colocar** espaços de anúncio? Só o admin master de verdade (mesmo em "Acessar como
 * cliente"). `siteId` vazio = um template no modo Dev.
 */
export async function adPlacingFor(siteId?: string): Promise<AdPlacing> {
  const real = await getRealUser();
  if (real && isMasterAdmin(real)) return "master";
  return siteId && LEGACY_AD_SITES.includes(siteId.toLowerCase())
    ? "legacy"
    : "user";
}

/**
 * O site que pode ser gravado: de quem não é o master saem os espaços novos (o editor já não os oferece; aqui é a
 * barreira). `templateId`: os espaços do template continuam valendo, para "Restaurar original".
 */
export async function withAllowedAds(
  placing: AdPlacing,
  stored: Site,
  next: Site,
  templateId?: string | null
): Promise<Site> {
  if (placing !== "user") return next;
  const first = keepAdSpaces(stored, next);
  if (!first.dropped.length) return first.site;
  const original = templateId
    ? (await getEffectiveTemplate(templateId))?.site
    : undefined;
  const kept = original
    ? keepAdSpaces(stored, next, adBlocksOf(original).keys())
    : first;
  if (kept.dropped.length)
    console.info(
      `[anuncios] ${kept.dropped.length} espaço(s) novo(s) recusado(s): só o admin master coloca`
    );
  return kept.site;
}
