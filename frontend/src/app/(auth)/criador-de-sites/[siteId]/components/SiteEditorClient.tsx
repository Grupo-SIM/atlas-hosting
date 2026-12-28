"use client";

import type { Site, SiteMetrics } from "@repo/site-builder";
import {
  type AccessRole,
  type AdPlacing,
  type AiConfig,
  editsEverything,
  isPostsOnly,
  type MediaSyncResult,
  SiteEditor,
  type SitePermission,
} from "@repo/site-builder/editor";
import { type ReactNode, useMemo, useState } from "react";
import {
  loadChannelVideos,
  loadShorts,
  loadVideoInfo,
  loadWidgetsData,
  postEditorJson,
  previewEditorImage,
} from "@/lib/site-builder/editor-client";
import { friendlyError } from "@/lib/site-builder/stale-action";
import { resolveYoutubeChannel, type SaveSiteResult } from "../../actions";
import {
  disconnectAi,
  finishAiLogin,
  getAiStatus,
  startAiLogin,
} from "../../ai-actions";
import { elementLibrary } from "../../components/element-library";
import { presenceConfig } from "../../components/presence";
import {
  mediaLibrary,
  uploadSiteFontFile,
  uploadSiteMedia,
} from "../../components/upload-media";
import { useSiteLive } from "../../components/useSiteLive";
import { loadSiteOriginal } from "../../original-actions";
import { setSiteMaintenance } from "../../publish-actions";
import PublishSetupModal, {
  type PublishSetup,
  slug,
} from "./PublishSetupModal";

/** Lê o chat da IA: uma linha JSON por evento (`/api/site-builder/ai/chat`). */
async function streamChat(
  input: Parameters<AiConfig["chat"]>[0],
  onEvent: Parameters<AiConfig["chat"]>[1],
  signal: AbortSignal
) {
  const send = () =>
    fetch("/api/site-builder/ai/chat", {
      body: JSON.stringify(input),
      headers: { "content-type": "application/json" },
      method: "POST",
      signal,
    });
  // Se o pedido nem chegou (rede oscilou, servidor reiniciando), tenta de novo uma vez antes de mostrar erro.
  let res: Response;
  try {
    res = await send();
    if ([502, 503, 504].includes(res.status)) throw new Error("gateway");
  } catch (error) {
    if (signal.aborted) throw error;
    await new Promise(resolve => setTimeout(resolve, 1000));
    res = await send();
  }
  if (!(res.ok && res.body)) {
    const body = (await res.json().catch(() => ({}))) as { error?: string };
    throw new Error(body.error ?? "Falha ao falar com a Atlas IA.");
  }
  const reader = res.body.pipeThrough(new TextDecoderStream()).getReader();
  let buffer = "";
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += value;
    let at = buffer.indexOf("\n");
    while (at >= 0) {
      const line = buffer.slice(0, at).trim();
      buffer = buffer.slice(at + 1);
      if (line) onEvent(JSON.parse(line));
      at = buffer.indexOf("\n");
    }
  }
}

// Fora do componente: o editor refaz a checagem de conexão se esta referência mudar.
export const aiConfig: AiConfig = {
  chat: streamChat,
  disconnect: disconnectAi,
  finishLogin: finishAiLogin,
  startLogin: startAiLogin,
  status: getAiStatus,
};

export default function SiteEditorClient({
  adPlacing,
  banner,
  domain,
  initialSite,
  maintenanceText,
  metrics,
  hasOriginal = false,
  member,
  publishSetup,
  publishWithPassword,
  siteId,
}: {
  /** Quem coloca espaços de anúncio (só o admin master; ver `lib/site-builder/ad-placing.ts`). */
  adPlacing?: AdPlacing;
  /** Aviso fixo no topo do editor (ex.: editando site de cliente). */
  banner?: ReactNode;
  /** Endereço da última publicação; `null` se o site nunca foi publicado. */
  domain: string | null;
  initialSite: Site;
  /** Mensagem de manutenção do template do site (o switch "Manutenção" vem preenchido com ela). */
  maintenanceText: string;
  /** Ranking dos posts (mais lidos…) do site no ar, para as listas automáticas do canvas. */
  metrics?: SiteMetrics;
  /**
   * Usuário da equipe (subconta) com o nível de acesso dele: sem manutenção, restaurar nem configurar a publicação; IA,
   * Publicar e as partes do site conforme as funções. Só "Posts" (e "Publicar") = a tela própria dos posts.
   */
  member?: { permissions: SitePermission[]; role: AccessRole };
  /** O site veio de um template: mostra "Restaurar original", que só busca o template no clique (`loadSiteOriginal`). */
  hasOriginal?: boolean;
  /** Dados do modal de endereço e servidor (aberto ao publicar pela primeira vez). */
  publishSetup: PublishSetup;
  /** A última publicação foi numa VPS do usuário, que pode exigir a senha SSH. */
  publishWithPassword: boolean;
  siteId: string;
}) {
  const [setupOpen, setSetupOpen] = useState(false);
  const postsOnly = member ? isPostsOnly(member.permissions) : false;
  const memberCan = (p: SitePermission) =>
    !member || member.permissions.includes(p);
  // Só consulta depois de publicado; a primeira publicação recarrega a página.
  const live = useSiteLive(siteId, !!domain);
  // Imagens e vídeos da conta dona do site (aba "Mídia"); tudo o que é enviado no editor entra nela.
  const library = useMemo(() => mediaLibrary(siteId), [siteId]);
  // Meus elementos: blocos que a conta salvou para reusar (os do dono do site).
  const elements = useMemo(() => elementLibrary(siteId), [siteId]);
  const presence = useMemo(() => presenceConfig(`site:${siteId}`), [siteId]);

  return (
    <>
      <SiteEditor
        access={member && !postsOnly ? member : undefined}
        adPlacing={adPlacing}
        ai={postsOnly || !memberCan("ai") ? undefined : aiConfig}
        banner={banner}
        basePath={`/criador-de-sites/${siteId}`}
        elementLibrary={
          postsOnly || !memberCan("layout") ? undefined : elements
        }
        exitHref="/criador-de-sites"
        initialSite={initialSite}
        library={library}
        loadOriginal={
          hasOriginal && !(member && !editsEverything(member.permissions))
            ? async () => (await loadSiteOriginal(siteId)) ?? undefined
            : undefined
        }
        maintenance={
          member
            ? undefined
            : {
                defaultText: maintenanceText,
                onSet: async input => {
                  try {
                    return await setSiteMaintenance({ ...input, siteId });
                  } catch (error) {
                    return { error: friendlyError(error), ok: false };
                  }
                },
              }
        }
        metrics={metrics}
        onLoadShorts={loadShorts}
        onLoadVideos={loadChannelVideos}
        onLoadWidgets={loadWidgetsData}
        onPreviewImage={previewEditorImage}
        onPublish={
          memberCan("publish")
            ? (_site, password) =>
                // Rota de endereço fixo, como o salvar: publica mesmo com o editor aberto desde antes de um deploy.
                postEditorJson<{ ok: true }>(
                  `/api/site-builder/sites/${siteId}/publish`,
                  { password }
                )
            : undefined
        }
        onResolveChannel={async input => {
          try {
            const result = await resolveYoutubeChannel(input);
            if (!result.ok) throw new Error(result.error);
            return { id: result.id, name: result.name };
          } catch (error) {
            throw new Error(friendlyError(error));
          }
        }}
        onSave={(site, sync) =>
          // Rota de endereço fixo: continua salvando mesmo com o editor aberto desde antes de um deploy.
          postEditorJson<SaveSiteResult>(
            `/api/site-builder/sites/${siteId}/save`,
            { content: site, sync }
          )
        }
        onSyncMedia={async urls => {
          const result = await postEditorJson<{
            ok: true;
            results: MediaSyncResult[];
          }>(`/api/site-builder/sites/${siteId}/sync-media`, { urls });
          if (!result.ok) throw new Error(result.error);
          return result.results;
        }}
        onUploadFont={uploadSiteFontFile}
        onUploadImage={file => uploadSiteMedia(file, siteId)}
        onVideoInfo={loadVideoInfo}
        postsOnly={postsOnly}
        presence={presence}
        publish={{
          askPassword: publishWithPassword,
          domain,
          liveStatus: live ?? undefined,
          // Subconta não escolhe endereço nem servidor: só republica onde a conta principal já publicou.
          onSetup: member ? undefined : () => setSetupOpen(true),
        }}
        storageKey={siteId}
      />
      <PublishSetupModal
        {...publishSetup}
        defaultLabel={slug(initialSite.name)}
        onOpenChange={setSetupOpen}
        open={setupOpen}
        siteId={siteId}
      />
    </>
  );
}
