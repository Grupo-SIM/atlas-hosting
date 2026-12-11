"use client";

import type { Site } from "@repo/site-builder";
import {
  type EditorControl,
  type MediaSyncResult,
  SiteEditor,
} from "@repo/site-builder/editor";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState, useTransition } from "react";
import { toast } from "sonner";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import {
  loadChannelVideos,
  loadShorts,
  loadVideoInfo,
  loadWidgetsData,
  postEditorJson,
  previewEditorImage,
} from "@/lib/site-builder/editor-client";
import { friendlyError } from "@/lib/site-builder/stale-action";
import { aiConfig } from "../../../[siteId]/components/SiteEditorClient";
import { resolveYoutubeChannel } from "../../../actions";
import { elementLibrary } from "../../../components/element-library";
import { presenceConfig } from "../../../components/presence";
import {
  mediaLibrary,
  uploadSiteFontFile,
  uploadSiteMedia,
} from "../../../components/upload-media";
import {
  discardTemplateDraft,
  publishTemplateDraft,
  type TemplateDraftSave,
} from "../../../template-actions";

/** Guarda se a faixa do modo Dev está recolhida. */
const DEVBAR_KEY = "atlas:devbar-collapsed";

/**
 * Editor do template (modo Dev). Tudo o que se edita vai para um **rascunho** (salvo sozinho, ou pelo botão Salvar com o
 * salvamento automático desligado) que só quem edita vê;
 * "Publicar no template" torna a versão fixa: daí em diante quem clicar em "Usar este template" recebe esta versão para
 * customizar. Toda vez que se entra, um aviso pede confirmação.
 */
export default function TemplateEditorClient({
  hasDraft: initialDraft,
  hasPublished: initialPublished,
  initialRev,
  initialSite,
  originalSite,
  templateId,
  templateName,
}: {
  /** Já existe rascunho salvo (o editor abre nele). */
  hasDraft: boolean;
  /** Já existe uma versão publicada (diferente do template do código). */
  hasPublished: boolean;
  /** Versão do rascunho de `initialSite` (várias pessoas editam o mesmo template: o editor junta o que cada uma salva). */
  initialRev?: string;
  initialSite: Site;
  /** Template do código, para "Restaurar original". */
  originalSite: Site;
  templateId: string;
  templateName: string;
}) {
  const router = useRouter();
  // Imagens e vídeos da conta de quem edita o template (aba "Mídia").
  const library = useMemo(() => mediaLibrary(), []);
  // Meus elementos de quem edita o template.
  const elements = useMemo(() => elementLibrary(), []);
  const presence = useMemo(
    () => presenceConfig(`template:${templateId}`),
    [templateId]
  );
  // O aviso volta toda vez que a página abre: o estado não é guardado em lugar nenhum.
  const [entered, setEntered] = useState(false);
  const [hasDraft, setHasDraft] = useState(initialDraft);
  // Alteração ainda não salva no rascunho (salvamento automático desligado, ou no instante antes de salvar).
  const [unsaved, setUnsaved] = useState(false);
  const editor = useRef<EditorControl | null>(null);
  /** Publicar e a prévia leem o rascunho do servidor: o que ainda não foi salvo vai antes. */
  const saveFirst = async () => (editor.current ? editor.current.save() : true);
  const [hasPublished, setHasPublished] = useState(initialPublished);
  const [confirm, setConfirm] = useState<"discard" | "publish" | null>(null);
  const [pending, startTransition] = useTransition();
  // Faixa do modo Dev recolhida (só "</> MODO DEV"): a escolha fica guardada neste navegador.
  const [collapsed, setCollapsed] = useState(false);
  useEffect(() => {
    try {
      setCollapsed(localStorage.getItem(DEVBAR_KEY) === "1");
    } catch {
      // sem armazenamento (janela privada): começa aberta.
    }
  }, []);
  const toggleBar = (next: boolean) => {
    setCollapsed(next);
    try {
      localStorage.setItem(DEVBAR_KEY, next ? "1" : "0");
    } catch {
      // sem armazenamento: vale só nesta visita.
    }
  };

  const publish = () =>
    startTransition(async () => {
      if (!(await saveFirst())) {
        setConfirm(null);
        toast.error("Não foi possível salvar antes de publicar.");
        return;
      }
      const result = await publishTemplateDraft(templateId);
      setConfirm(null);
      if (result.ok) {
        setHasDraft(false);
        setHasPublished(true);
        toast.success(
          "Template publicado: quem usar este template agora recebe esta versão."
        );
      } else {
        toast.error(result.error);
      }
    });

  const discard = () =>
    startTransition(async () => {
      const result = await discardTemplateDraft(templateId);
      setConfirm(null);
      if (result.ok) {
        toast.success("Rascunho descartado.");
        // O editor guarda o conteúdo em memória: recarrega para abrir na versão fixa. O que não foi salvo também é
        // descartado (sem o aviso de sair nem a cópia para recuperar).
        editor.current?.forget();
        window.location.reload();
      } else {
        toast.error(result.error);
      }
    });

  // Curto na faixa; a frase inteira aparece ao passar o mouse.
  const [status, statusFull] = unsaved
    ? [
        "Alterações não salvas",
        "Há alterações que ainda não foram para o rascunho: clique em Salvar (ou Ctrl+S) na barra de cima",
      ]
    : hasDraft
      ? [
          "Rascunho não publicado",
          "Rascunho salvo, mas NÃO publicado: os clientes ainda veem a versão anterior",
        ]
      : hasPublished
        ? [
            "Sem alterações novas",
            "Sem alterações novas — a versão publicada é a que os clientes recebem",
          ]
        : ["Sem alterações", "Sem alterações — vale o template original"];
  const about =
    "As alterações ficam em rascunho (só quem edita vê). Publicar no template as torna fixas: quem usar o template recebe esta versão. Sites já criados não mudam.";

  return (
    <>
      <SiteEditor
        ai={aiConfig}
        banner={
          collapsed ? (
            <div className="sbe-devbar" data-collapsed="">
              <button
                aria-expanded={false}
                className="sbe-devchip"
                onClick={() => toggleBar(false)}
                title={`Modo Dev · ${statusFull}. Clique para abrir a faixa.`}
                type="button"
              >
                <code>{"</>"}</code>
                <b>MODO DEV</b>
              </button>
            </div>
          ) : (
            <div className="sbe-devbar">
              <div className="sbe-devtext" title={about}>
                <code>{"</>"}</code>
                <b>MODO DEV</b>
                <span className="sbe-devname">“{templateName}”</span>
                <span className="sbe-devstatus" title={statusFull}>
                  {status}
                </span>
              </div>
              <div className="sbe-devactions">
                <a
                  className="sbe-btn"
                  href={`/criador-de-sites/preview/${templateId}`}
                  onClick={e => {
                    if (!unsaved) return;
                    // Salva antes: a prévia mostra o rascunho do servidor. A aba abre já (no clique), senão o
                    // navegador a bloqueia como pop-up; o endereço vai depois de salvar.
                    e.preventDefault();
                    const tab = window.open("", "_blank");
                    void saveFirst().then(ok => {
                      if (!tab) return;
                      if (!ok) {
                        tab.close();
                        toast.error("Não foi possível salvar antes da prévia.");
                        return;
                      }
                      tab.opener = null;
                      tab.location.href = `/criador-de-sites/preview/${templateId}`;
                    });
                  }}
                  rel="noreferrer"
                  target="_blank"
                  title="Abre a prévia do rascunho em outra aba"
                >
                  Pré-visualizar rascunho
                </a>
                <button
                  className="sbe-lime"
                  disabled={!(hasDraft || unsaved) || pending}
                  onClick={() => setConfirm("publish")}
                  type="button"
                >
                  Publicar no template
                </button>
                <button
                  className="sbe-btn"
                  disabled={!hasDraft || pending}
                  onClick={() => setConfirm("discard")}
                  type="button"
                >
                  Descartar rascunho
                </button>
                <button
                  aria-expanded
                  aria-label="Recolher a faixa do modo Dev"
                  className="sbe-devtoggle"
                  onClick={() => toggleBar(true)}
                  title="Recolher (fica só </> MODO DEV)"
                  type="button"
                >
                  <svg
                    aria-hidden="true"
                    fill="none"
                    height="14"
                    stroke="currentColor"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth="2"
                    viewBox="0 0 24 24"
                    width="14"
                  >
                    <path d="m18 15-6-6-6 6" />
                  </svg>
                </button>
              </div>
            </div>
          )
        }
        basePath={`/criador-de-sites/templates/${templateId}`}
        controlRef={editor}
        elementLibrary={elements}
        exitHref="/criador-de-sites/novo"
        initialRev={initialRev}
        initialSite={initialSite}
        library={library}
        onLoadShorts={loadShorts}
        onLoadVideos={loadChannelVideos}
        onLoadWidgets={loadWidgetsData}
        onPreviewImage={previewEditorImage}
        onPull={async rev => {
          const result = await postEditorJson<{
            ok: true;
            rev: string;
            site?: Site;
          }>(`/api/site-builder/templates/${templateId}/latest`, { rev });
          if (!result.ok) return null;
          // Outra pessoa salvou (rascunho novo) ou publicou/descartou (sem rascunho).
          if (result.site) setHasDraft(result.rev !== "");
          return result;
        }}
        onResolveChannel={async input => {
          try {
            const result = await resolveYoutubeChannel(input);
            if (!result.ok) throw new Error(result.error);
            return { id: result.id, name: result.name };
          } catch (error) {
            throw new Error(friendlyError(error));
          }
        }}
        onSave={async (site, _sync, rev) => {
          // Rota de endereço fixo: continua salvando mesmo com o editor aberto desde antes de um deploy.
          const result = await postEditorJson<TemplateDraftSave>(
            `/api/site-builder/templates/${templateId}/draft`,
            { content: site, rev }
          );
          if (result.ok) setHasDraft(true);
          return result;
        }}
        onSyncMedia={async urls => {
          const result = await postEditorJson<{
            ok: true;
            results: MediaSyncResult[];
          }>(`/api/site-builder/templates/${templateId}/sync-media`, { urls });
          if (!result.ok) throw new Error(result.error);
          return result.results;
        }}
        onUnsavedChange={setUnsaved}
        onUploadFont={uploadSiteFontFile}
        onUploadImage={file => uploadSiteMedia(file)}
        onVideoInfo={loadVideoInfo}
        originalSite={originalSite}
        presence={presence}
        storageKey={`template:${templateId}`}
      />

      {/* Aviso de entrada: aparece toda vez e não fecha sem uma escolha. */}
      <AlertDialog onOpenChange={() => undefined} open={!entered}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              {"</>"} Você está entrando no modo Dev
            </AlertDialogTitle>
            <AlertDialogDescription asChild>
              <div className="space-y-2 text-sm">
                <p>
                  Você vai editar o template <b>“{templateName}”</b>, que é uma{" "}
                  <b>demonstração</b> mostrada aos clientes na galeria.
                </p>
                <ul className="list-disc space-y-1 pl-5">
                  <li>
                    O que você mexer fica em <b>rascunho</b>: só quem edita
                    templates vê.
                  </li>
                  <li>
                    Para valer para os clientes, clique em{" "}
                    <b>Publicar no template</b>. A partir daí, quem clicar em{" "}
                    <i>Usar este template</i> recebe esta versão para
                    customizar.
                  </li>
                  <li>Sites que os clientes já criaram não mudam.</li>
                </ul>
              </div>
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel
              onClick={() => router.push("/criador-de-sites/novo")}
            >
              Voltar à galeria
            </AlertDialogCancel>
            <AlertDialogAction onClick={() => setEntered(true)}>
              Entendi, entrar no modo Dev
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <AlertDialog
        onOpenChange={open => !open && setConfirm(null)}
        open={confirm !== null}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              {confirm === "publish"
                ? "Publicar no template?"
                : "Descartar o rascunho?"}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {confirm === "publish"
                ? "A versão que você está editando passa a ser a do template: todo cliente que clicar em Usar este template recebe esta versão para customizar. Sites já criados não mudam."
                : "As alterações do rascunho serão perdidas e o editor volta à versão publicada (ou ao template original, se nunca foi publicado)."}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={pending}>Cancelar</AlertDialogCancel>
            <AlertDialogAction
              disabled={pending}
              onClick={confirm === "publish" ? publish : discard}
            >
              {confirm === "publish" ? "Publicar" : "Descartar"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
