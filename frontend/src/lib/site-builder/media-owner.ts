import { canEditSite } from "@repo/site-builder";
import type { User } from "@/lib/db/schema";
import { resolveSiteActor } from "@/lib/site-builder/delegation";
import { getStorjUrl } from "@/lib/storj";
import { parseLibraryKey } from "./media-library";

/** Um arquivo da biblioteca como o editor recebe (ver `MediaItem` em `@repo/site-builder/editor`). */
export interface LibraryItem {
  at: string;
  key: string;
  kind: "image" | "video";
  name: string;
  size: number;
  url: string;
}

/**
 * De quem é a biblioteca neste pedido. No editor de um site, é a do dono do site (um admin liberado editando o site
 * de um cliente vê e envia para a biblioteca do cliente); fora de um site (editor de templates), a de quem está usando.
 */
export async function libraryOwner(
  user: User,
  siteId: unknown
): Promise<{ error: string; ok: false } | { ok: true; ownerId: string }> {
  if (typeof siteId === "string" && siteId) {
    const actor = await resolveSiteActor(user, siteId);
    if (!actor) return { error: "Site não encontrado.", ok: false };
    // Usuário da equipe só de visualização não envia arquivos para a conta.
    if (actor.member && !canEditSite(actor.member.permissions))
      return {
        error:
          "Seu acesso é só de visualização: você vê o site, mas não altera.",
        ok: false,
      };
    return { ok: true, ownerId: actor.owner.id };
  }
  return { ok: true, ownerId: user.id };
}

export function libraryItem(key: string, size: number): LibraryItem | null {
  const info = parseLibraryKey(key);
  const url = getStorjUrl(key);
  return info && url ? { ...info, key, size, url } : null;
}
