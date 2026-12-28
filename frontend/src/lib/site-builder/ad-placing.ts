import type { AdPlacing } from "@repo/site-builder";
import { getRealUser } from "@/lib/auth";
import { isMasterAdmin } from "@/lib/permissions/master";

/**
 * Sites na regra antiga dos anúncios (pedido do Lucas, 28/12/2026): nada muda para quem edita — ligar os anúncios ainda
 * cria a faixa no topo de cada página. O Lucas pode colocar espaços neles como em qualquer outro.
 */
const LEGACY_AD_SITES: readonly string[] = [
  "ee52c9f9-cc47-4c0a-8de0-9301ee455224",
];

/** Todos colocam espaços de anúncio; nos sites da regra antiga, só o admin master (mesmo em "Acessar como cliente"). */
export async function adPlacingFor(siteId: string): Promise<AdPlacing> {
  if (!LEGACY_AD_SITES.includes(siteId.toLowerCase())) return "all";
  const real = await getRealUser();
  return real && isMasterAdmin(real) ? "all" : "legacy";
}
