"use client";

import { ArchiveRestore, Pencil, RotateCcw, Trash2 } from "lucide-react";
import { useState, useTransition } from "react";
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
import { EditorLink } from "../../components/EditorLink";
import {
  hideWordpressTemplate,
  resetTemplateOverride,
  unhideWordpressTemplate,
} from "../../template-actions";

/**
 * Só o admin master vê: abre o editor do template e, se ele foi editado, descarta as edições. Nos templates do
 * WordPress também "Excluir" (só tira da lista; os sites que usam o template seguem editando em Meus sites) e, em
 * Excluídos, "Voltar para a lista".
 */
export default function MasterTemplateControls({
  edited,
  hidden = false,
  templateId,
  templateName,
  wordpress = false,
}: {
  edited: boolean;
  /** Já está em Excluídos. */
  hidden?: boolean;
  templateId: string;
  templateName: string;
  wordpress?: boolean;
}) {
  const [confirming, setConfirming] = useState(false);
  const [removing, setRemoving] = useState(false);
  const [pending, startTransition] = useTransition();

  const hide = () =>
    startTransition(async () => {
      const result = await hideWordpressTemplate(templateId);
      if (result.ok) toast.success("Template excluído da lista");
      else toast.error(result.error);
    });
  const unhide = () =>
    startTransition(async () => {
      const result = await unhideWordpressTemplate(templateId);
      if (result.ok) toast.success("Template de volta na lista");
      else toast.error(result.error);
    });

  const reset = () =>
    startTransition(async () => {
      const result = await resetTemplateOverride(templateId);
      if (result.ok) toast.success("Template restaurado ao original");
      else toast.error(result.error);
    });

  return (
    <>
      <EditorLink
        className="flex items-center gap-1.5 rounded-full border border-[color:var(--sbx-ink)] bg-[color:var(--sbx-ink)] px-3 py-2 text-[13px] text-[color:var(--sbx-on-ink)]"
        href={`/criador-de-sites/templates/${templateId}`}
        icon={<Pencil className="size-[14px]" />}
        spinnerClassName="size-[14px]"
      >
        Editar template
      </EditorLink>
      {edited ? (
        <button
          className="flex items-center gap-1.5 rounded-full border border-[color:var(--sbx-line)] bg-[color:var(--sbx-card)] px-3 py-2 text-[13px] disabled:opacity-60"
          disabled={pending}
          onClick={() => setConfirming(true)}
          type="button"
        >
          <RotateCcw className="size-[14px]" />
          Descartar edições
        </button>
      ) : null}
      {wordpress && hidden ? (
        <button
          className="flex items-center gap-1.5 rounded-full border border-[color:var(--sbx-line)] bg-[color:var(--sbx-card)] px-3 py-2 text-[13px] disabled:opacity-60"
          disabled={pending}
          onClick={unhide}
          type="button"
        >
          <ArchiveRestore className="size-[14px]" />
          Voltar para a lista
        </button>
      ) : null}
      {wordpress && !hidden ? (
        <button
          aria-label={`Excluir ${templateName} da lista`}
          className="flex items-center gap-1.5 rounded-full border border-[color:var(--sbx-line)] bg-[color:var(--sbx-card)] px-3 py-2 text-[#b42318] text-[13px] disabled:opacity-60"
          disabled={pending}
          onClick={() => setRemoving(true)}
          type="button"
        >
          <Trash2 className="size-[14px]" />
          Excluir
        </button>
      ) : null}
      <AlertDialog onOpenChange={setRemoving} open={removing}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              Excluir "{templateName}" da lista?
            </AlertDialogTitle>
            <AlertDialogDescription>
              Ele sai da lista de Templates do WordPress. Os sites que já usam
              esse template continuam funcionando e editáveis em Meus sites.
              Você pode trazê-lo de volta em Excluídos.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction onClick={hide}>
              Excluir da lista
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
      <AlertDialog onOpenChange={setConfirming} open={confirming}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              Descartar as edições de "{templateName}"?
            </AlertDialogTitle>
            <AlertDialogDescription>
              O template volta a ser o original do código. Os sites já criados
              com ele não mudam.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction onClick={reset}>Descartar</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
