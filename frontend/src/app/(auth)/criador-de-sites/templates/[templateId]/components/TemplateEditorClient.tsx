"use client";

import type { Site } from "@repo/site-builder";
import {
  ChatEditor,
  type ChatEditorControl,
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
import { loadTemplateOriginal } from "../../../original-actions";
import type { TemplateDraftSave } from "../../../template-actions";

/** Pedidos de exemplo da conversa vazia, no modo conversa. */
const CHAT_SUGGESTIONS = [
  "Troque o nome e o título do site para os meus",
  "Mude a cor principal para azul",
  "Troque o e-mail de contato e os links das redes",
];

/** Endereço da prévia na tela que o canvas mostra agora: quem edita no celular abre a prévia no celular, igual. */
function previewOnScreen(href: string): string {
  const frame = document.querySelector<HTMLElement>(".sbe-frame[data-device]");
  const screen = { mobile: "celular", tablet: "tablet" }[
    frame?.dataset.device ?? ""
  ];
  if (!(frame && screen)) return href;
  const width = Number.parseInt(frame.style.width, 10);
  return `${href}?tela=${screen}${width ? `&largura=${width}` : ""}`;
}

/** Hora (e o dia, se não for hoje) de um salvamento, para a faixa do modo Dev. */
function savedLabel(at: number): string {
  const d = new Date(at);
  const time = d.toLocaleTimeString("pt-BR", {
    hour: "2-digit",
    minute: "2-digit",
  });
  return d.toDateString() === new Date().toDateString()
    ? time
    : `${d.toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit" })} ${time}`;
}

/**
 * Editor do template (modo Dev). Tudo o que se edita vai para um **rascunho** (salvo sozinho, ou pelo botão Salvar com o
 * salvamento automático desligado) que só quem edita vê;
 * "Publicar no template" torna a versão fixa: daí em diante quem clicar em "Usar este template" recebe esta versão para
 * customizar. Toda vez que se entra, um aviso pede confirmação.
 */
export default function TemplateEditorClient({
  chatAvailable = false,
  hasDraft: initialDraft,
  hasPublished: initialPublished,
  initialRev,
  initialSite,
  mode = "blocks",
  templateId,
  templateName,
  wordpress = false,
}: {
  /** O template também se edita por conversa (`SiteTemplate.editor === "chat"`): mostra o atalho para trocar de modo. */
  chatAvailable?: boolean;
  /** Já existe rascunho salvo (o editor abre nele). */
  hasDraft: boolean;
  /** Já existe uma versão publicada (diferente do template do código). */
  hasPublished: boolean;
  /** Versão do rascunho de `initialSite` (várias pessoas editam o mesmo template: o editor junta o que cada uma salva). */
  initialRev?: string;
  initialSite: Site;
  templateId: string;
  templateName: string;
  /** `chat`: conversa com a Atlas IA ao lado do site funcionando; `blocks`: o editor de blocos. */
  mode?: "blocks" | "chat";
  /** Lado do modo Dev: template do WordPress (cópia `wp-…`, só o admin master) ou template dos clientes. */
  wordpress?: boolean;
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
  // Lido na hora de sair (depois de esperar o salvamento): o estado do render em que o X foi clicado já está velho.
  const hasDraftRef = useRef(initialDraft);
  useEffect(() => {
    hasDraftRef.current = hasDraft;
  }, [hasDraft]);
  // Situação do último salvamento no rascunho, sempre à vista na faixa: quando foi, se está indo, se falhou.
  const [savedAt, setSavedAt] = useState<number | null>(() =>
    initialDraft && Number(initialRev) > 0 ? Number(initialRev) : null
  );
  const [saving, setSaving] = useState(false);
  const [saveErr, setSaveErr] = useState<string | null>(null);
  const [exitHref, setExitHref] = useState<string | null>(null);
  // Alteração ainda não salva no rascunho (salvamento automático desligado, ou no instante antes de salvar).
  const [unsaved, setUnsaved] = useState(false);
  const editor = useRef<EditorControl | null>(null);
  const chat = useRef<ChatEditorControl | null>(null);
  /** Versão do rascunho que a conversa conhece (o editor de blocos guarda a dele). */
  const chatRev = useRef(initialRev);
  /** Publicar e a prévia leem o rascunho do servidor: o que ainda não foi salvo vai antes. */
  const saveFirst = async () =>
    mode === "chat"
      ? chat.current
        ? chat.current.save()
        : true
      : editor.current
        ? editor.current.save()
        : true;
  const previewHref = `/criador-de-sites/preview/${templateId}`;
  const editorHref = `/criador-de-sites/templates/${templateId}`;

  /** Grava o rascunho (as duas formas de editar usam a mesma rota). */
  const saveDraft = async (site: Site, rev: string | undefined) => {
    // Rota de endereço fixo: continua salvando mesmo com o editor aberto desde antes de um deploy.
    setSaving(true);
    try {
      const result = await postEditorJson<TemplateDraftSave>(
        `/api/site-builder/templates/${templateId}/draft`,
        { content: site, rev }
      );
      if (result.ok) {
        setHasDraft(true);
        hasDraftRef.current = true;
        setSavedAt(Number(result.rev) > 0 ? Number(result.rev) : Date.now());
        setSaveErr(null);
      } else if (!("conflito" in result && result.conflito)) {
        setSaveErr(result.error);
      }
      return result;
    } finally {
      setSaving(false);
    }
  };
  const [hasPublished, setHasPublished] = useState(initialPublished);
  const [confirm, setConfirm] = useState<"discard" | "exit" | "publish" | null>(
    null
  );
  const [pending, startTransition] = useTransition();

  // Publicar e descartar por rotas de endereço fixo: funcionam com o editor aberto desde antes de um deploy.
  const publish = (then?: string) =>
    startTransition(async () => {
      if (!(await saveFirst())) {
        setConfirm(null);
        toast.error("Não foi possível salvar antes de publicar.");
        return;
      }
      const result = await postEditorJson<{ ok: true }>(
        `/api/site-builder/templates/${templateId}/publish`,
        {}
      );
      setConfirm(null);
      if (result.ok) {
        setHasDraft(false);
        hasDraftRef.current = false;
        setHasPublished(true);
        toast.success(
          "Template publicado: quem usar este template agora recebe esta versão."
        );
        if (then) {
          editor.current?.forget();
          window.location.assign(then);
        }
      } else {
        toast.error(result.error);
      }
    });

  // Sair pelo X (o editor já salvou tudo): com rascunho não publicado, lembra que os clientes ainda não o recebem.
  const onExit = (href: string) => {
    if (!hasDraftRef.current) {
      window.location.assign(href);
      return;
    }
    setExitHref(href);
    setConfirm("exit");
  };

  const discard = () =>
    startTransition(async () => {
      const result = await postEditorJson<{ ok: true }>(
        `/api/site-builder/templates/${templateId}/discard`,
        {}
      );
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
  const [status, statusFull, statusState] = saveErr
    ? [
        "NÃO SALVO",
        `${saveErr} — o editor tenta de novo sozinho; não feche a aba até aparecer "Rascunho salvo"`,
        "error",
      ]
    : saving || unsaved
      ? [
          "Salvando no rascunho…",
          "Enviando as alterações para o rascunho do template",
          "saving",
        ]
      : hasDraft
        ? [
            savedAt
              ? `Rascunho salvo às ${savedLabel(savedAt)} · não publicado`
              : "Rascunho salvo · não publicado",
            "Tudo está salvo no rascunho, mas NÃO publicado: os clientes ainda recebem a versão anterior. Clique em Publicar no template para valer para eles",
            "draft",
          ]
        : hasPublished
          ? [
              "Publicado · sem alterações novas",
              "Sem alterações novas — a versão publicada é a que os clientes recebem",
              "clean",
            ]
          : [
              "Sem alterações",
              "Sem alterações — vale o template original",
              "clean",
            ];
  const about =
    "As alterações ficam em rascunho (só quem edita vê). Publicar no template as torna fixas: quem usar o template recebe esta versão. Sites já criados não mudam.";

  const devbar = (
    <div className="sbe-devbar">
      <div className="sbe-devtext" title={about}>
        <code>{"</>"}</code>
        <b>MODO DEV</b>
        <span
          className="sbe-devside"
          data-side={wordpress ? "wp" : "clientes"}
          title={
            wordpress
              ? "Template do WordPress (sites importados): só os admins master dos templates editam"
              : "Template dos clientes: o que aparece na galeria para todos"
          }
        >
          {wordpress ? "WordPress" : "Clientes"}
        </span>
        <span className="sbe-devname">“{templateName}”</span>
        <span
          aria-live="polite"
          className="sbe-devstatus"
          data-state={statusState}
          title={statusFull}
        >
          {status}
        </span>
      </div>
      <div className="sbe-devactions">
        {mode === "chat" ? (
          <a
            className="sbe-btn"
            href={`${editorHref}?blocos=1`}
            title="Abre o mesmo rascunho no editor de blocos (a cena 3D aparece parada)"
          >
            Editor de blocos
          </a>
        ) : chatAvailable ? (
          <a
            className="sbe-btn"
            href={editorHref}
            title="Conversa com a Atlas IA ao lado do site funcionando"
          >
            Editar por conversa
          </a>
        ) : null}
        <a
          className="sbe-btn"
          href={`/criador-de-sites/preview/${templateId}`}
          onClick={e => {
            // A prévia abre na tela que o editor está mostrando (celular, tablet ou computador).
            const href = previewOnScreen(previewHref);
            e.currentTarget.href = href;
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
              tab.location.href = href;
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
          title="O rascunho passa a ser a versão que os clientes recebem"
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
        {mode === "chat" ? (
          <button
            className="sbe-btn"
            disabled={pending}
            onClick={() => {
              // Grava o último pedido antes de sair; com rascunho, o aviso de publicar aparece como no editor.
              void saveFirst().then(() => onExit("/criador-de-sites/novo"));
            }}
            type="button"
          >
            Sair
          </button>
        ) : null}
      </div>
    </div>
  );

  return (
    <>
      {mode === "chat" ? (
        <ChatEditor
          ai={aiConfig}
          banner={devbar}
          controlRef={chat}
          initialSite={initialSite}
          onSave={async site => {
            const result = await saveDraft(site, chatRev.current);
            if (result.ok) {
              chatRev.current = result.rev;
              return { ok: true };
            }
            return {
              error:
                "conflito" in result && result.conflito
                  ? "outra pessoa salvou o rascunho enquanto isso. Recarregue a página para ver a versão dela."
                  : result.error,
              ok: false,
            };
          }}
          onUnsavedChange={setUnsaved}
          onUploadImage={file => uploadSiteMedia(file)}
          previewUrl={previewHref}
          storageKey={`template:${templateId}`}
          suggestions={CHAT_SUGGESTIONS}
        />
      ) : (
        <SiteEditor
          ai={aiConfig}
          banner={devbar}
          basePath={`/criador-de-sites/templates/${templateId}`}
          controlRef={editor}
          elementLibrary={elements}
          exitHref="/criador-de-sites/novo"
          forceAutoSave
          initialRev={initialRev}
          initialSite={initialSite}
          library={library}
          loadOriginal={async () =>
            (await loadTemplateOriginal(templateId)) ?? undefined
          }
          onExit={onExit}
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
            if (result.site) {
              setHasDraft(result.rev !== "");
              if (Number(result.rev) > 0) setSavedAt(Number(result.rev));
            }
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
          onSave={(site, _sync, rev) => saveDraft(site, rev)}
          onSyncMedia={async urls => {
            const result = await postEditorJson<{
              ok: true;
              results: MediaSyncResult[];
            }>(`/api/site-builder/templates/${templateId}/sync-media`, {
              urls,
            });
            if (!result.ok) throw new Error(result.error);
            return result.results;
          }}
          onUnsavedChange={setUnsaved}
          onUploadFont={uploadSiteFontFile}
          onUploadImage={file => uploadSiteMedia(file)}
          onVideoInfo={loadVideoInfo}
          presence={presence}
          storageKey={`template:${templateId}`}
        />
      )}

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
                  {wordpress ? (
                    <>
                      Você vai editar o template <b>“{templateName}”</b> do lado{" "}
                      <b>WordPress</b> (sites importados; só os admins master
                      dos templates).
                    </>
                  ) : (
                    <>
                      Você vai editar o template <b>“{templateName}”</b> do lado{" "}
                      <b>Clientes</b>: a demonstração mostrada a todos na
                      galeria.
                    </>
                  )}
                </p>
                <ul className="list-disc space-y-1 pl-5">
                  <li>
                    Tudo o que você mexer é <b>salvo sozinho no rascunho</b> (a
                    faixa de cima mostra a hora do último salvamento): só quem
                    edita templates vê.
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
                : confirm === "exit"
                  ? "Rascunho salvo, mas não publicado"
                  : "Descartar o rascunho?"}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {confirm === "publish"
                ? "A versão que você está editando passa a ser a do template: todo cliente que clicar em Usar este template recebe esta versão para customizar. Sites já criados não mudam."
                : confirm === "exit"
                  ? `Suas alterações em “${templateName}” estão guardadas no rascunho${savedAt ? ` (salvo às ${savedLabel(savedAt)})` : ""} e continuam aqui quando você voltar. Os clientes só recebem esta versão depois de Publicar no template.`
                  : "As alterações do rascunho serão perdidas e o editor volta à versão publicada (ou ao template original, se nunca foi publicado)."}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={pending}>
              {confirm === "exit" ? "Continuar editando" : "Cancelar"}
            </AlertDialogCancel>
            {confirm === "exit" ? (
              <AlertDialogAction
                disabled={pending}
                onClick={() => {
                  if (exitHref) window.location.assign(exitHref);
                }}
              >
                Sair sem publicar
              </AlertDialogAction>
            ) : null}
            <AlertDialogAction
              disabled={pending}
              onClick={e => {
                if (confirm === "discard") return discard();
                // Publicar fica aberto até terminar (o diálogo mostra "pending"); sair só depois de publicar.
                e.preventDefault();
                publish(
                  confirm === "exit" ? (exitHref ?? undefined) : undefined
                );
              }}
            >
              {confirm === "discard"
                ? "Descartar"
                : confirm === "exit"
                  ? "Publicar e sair"
                  : "Publicar"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
