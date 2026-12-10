import { getBlockDefinition, hasAutoVideos } from "../blocks/registry.js";
import type { Block, Site } from "../model/index.js";
import { allRoots, rootLabel, updateBlockProps } from "./tree.js";

/** Um bloco de vídeo que pode puxar do canal ("Vídeos em alta" ou bloco com `autoVideo`): onde está e se está no automático. */
export interface HubVideosPlace {
  auto: boolean;
  blockId: string;
  /** Nome do canal do bloco (vazio = ainda sem canal). */
  channel: string;
  /** Nome do bloco ("Vídeos em alta (destaque + lista)", "Vídeo com capa"…). */
  label: string;
  /** Página (ou parte do site) onde o bloco está. */
  where: string;
}

const walk = (blocks: Block[]): Block[] =>
  blocks.flatMap(b => [b, ...walk(b.children ?? [])]);

/** Todos os blocos de vídeo do site que podem puxar do canal, na ordem das páginas (botão Vídeos → Automático). */
export function hubVideosPlaces(site: Site): HubVideosPlace[] {
  return allRoots(site).flatMap(([key, blocks]) =>
    walk(blocks)
      .filter(b => hasAutoVideos(b.type))
      .map(b => {
        const channel = (b.props.channel ?? {}) as {
          input?: string;
          name?: string;
        };
        return {
          auto: b.props.auto === "yes",
          blockId: b.id,
          channel: channel.name || channel.input || "",
          label: getBlockDefinition(b.type)?.label ?? b.type,
          where: rootLabel(site, key),
        };
      })
  );
}

/**
 * Liga ou desliga o automático dos blocos de vídeo escolhidos (`ids`; vazio = todos). Ao ligar um bloco sem canal,
 * ele usa o canal do site (`channel`, o do botão "Vídeos"), se houver.
 */
export function setHubVideosAuto(
  site: Site,
  ids: string[],
  on: boolean,
  channel?: { id: string; input: string; name: string }
): Site {
  const all = hubVideosPlaces(site).map(p => p.blockId);
  let next = site;
  for (const id of ids.length ? ids : all) {
    if (!all.includes(id)) continue;
    const block = allRoots(next)
      .flatMap(([, blocks]) => walk(blocks))
      .find(b => b.id === id);
    const own = (block?.props.channel as { id?: string } | undefined)?.id;
    next = updateBlockProps(next, id, {
      auto: on ? "yes" : "no",
      ...(on && !own && channel?.id ? { channel } : {}),
    });
  }
  return next;
}
