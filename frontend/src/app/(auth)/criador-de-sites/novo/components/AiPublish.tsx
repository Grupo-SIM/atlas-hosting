"use client";

import { Check, ExternalLink, Loader } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { postEditorJson } from "@/lib/site-builder/editor-client";
import PublishSetupModal, {
  type PublishSetup,
  slug,
} from "../../[siteId]/components/PublishSetupModal";

export interface AiPublishInfo {
  /** Publicado numa VPS do cliente: pede a senha dela. */
  askPassword: boolean;
  /** Endereço da publicação atual; `null` se o site nunca foi publicado. */
  domain: string | null;
  setup: PublishSetup;
}

/**
 * Botão "Publicar" da conversa, sem sair da tela: na primeira vez abre o mesmo modal do editor (endereço, hospedagem e
 * pagamento); com o site já publicado, só confirma e atualiza no mesmo endereço.
 */
export default function AiPublish({
  disabled,
  info,
  siteId,
  siteName,
}: {
  /** A IA ainda está mexendo na página, ou ela está vazia. */
  disabled: boolean;
  info: AiPublishInfo;
  siteId: string;
  siteName: string;
}) {
  // Decidido no clique: a primeira publicação atualiza `info.domain` com o modal ainda mostrando o resultado.
  const [open, setOpen] = useState<"setup" | "update" | null>(null);
  return (
    <>
      <button
        className="flex h-9 items-center rounded-[9px] bg-foreground px-3.5 font-semibold text-[13px] text-background hover:bg-foreground/90 disabled:opacity-50"
        disabled={disabled}
        onClick={() => setOpen(info.domain ? "update" : "setup")}
        type="button"
      >
        Publicar
      </button>
      <PublishSetupModal
        {...info.setup}
        defaultLabel={slug(siteName)}
        onOpenChange={next => setOpen(next ? "setup" : null)}
        open={open === "setup"}
        siteId={siteId}
      />
      {open === "update" && info.domain && (
        <UpdateDialog
          askPassword={info.askPassword}
          domain={info.domain}
          onClose={() => setOpen(null)}
          siteId={siteId}
        />
      )}
    </>
  );
}

const secondary =
  "rounded-[var(--sbx-btn-radius)] border border-[color:var(--sbx-line)] bg-[color:var(--sbx-card)] px-4 py-[11px] text-sm disabled:opacity-50";
const primary =
  "flex items-center gap-2 rounded-[var(--sbx-btn-radius)] bg-[color:var(--sbx-cta)] px-5 py-[11px] font-medium text-[color:var(--sbx-cta-ink)] text-sm disabled:opacity-50";

function UpdateDialog({
  askPassword,
  domain,
  onClose,
  siteId,
}: {
  askPassword: boolean;
  domain: string;
  onClose: () => void;
  siteId: string;
}) {
  const [password, setPassword] = useState("");
  const [pending, setPending] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const publish = async () => {
    setPending(true);
    setError(null);
    const result = await postEditorJson<{ ok: true }>(
      `/api/site-builder/sites/${siteId}/publish`,
      { password: password || undefined }
    );
    setPending(false);
    if (result.ok) setDone(true);
    else setError(result.error);
  };

  return (
    <Dialog
      onOpenChange={next => {
        if (!(next || pending)) onClose();
      }}
      open
    >
      <DialogContent className="w-[calc(100vw-32px)] max-w-[460px] gap-5 overflow-hidden rounded-2xl bg-[color:var(--sbx-bg)] p-7 text-[color:var(--sbx-ink)] sm:rounded-2xl [&>*]:min-w-0">
        {done && (
          <div className="flex size-11 items-center justify-center rounded-full bg-[color:var(--sbx-cta)] text-[color:var(--sbx-cta-ink)]">
            <Check className="size-[22px]" />
          </div>
        )}
        <DialogHeader className="gap-1.5 text-left">
          <DialogTitle className="font-medium text-2xl tracking-[-0.02em]">
            {done ? "Site atualizado" : "Publicar alterações"}
          </DialogTitle>
          <DialogDescription>
            {done
              ? "As alterações já estão no ar."
              : "O site no ar passa a mostrar a versão desta conversa."}
          </DialogDescription>
        </DialogHeader>
        {!done && (
          <>
            <div className="flex flex-col gap-1.5">
              <span className="font-medium text-[13px]">Endereço</span>
              <span className="truncate rounded-[10px] border border-[color:var(--sbx-line)] bg-[color:var(--sbx-card)] px-3.5 py-2.5 text-sm">
                {domain}
              </span>
              <Link
                className="w-fit text-[color:var(--sbx-mute)] text-xs underline underline-offset-2"
                href={`/criador-de-sites/${siteId}/publicar`}
              >
                Mudar o endereço ou tirar do ar
              </Link>
            </div>
            {askPassword && (
              <label className="flex flex-col gap-1.5 font-medium text-[13px]">
                Senha SSH da VPS, se ela pedir
                <input
                  autoComplete="off"
                  className="h-[42px] rounded-[10px] border border-[color:var(--sbx-line)] bg-[color:var(--sbx-card)] px-3.5 font-normal text-sm outline-none focus:border-[color:var(--sbx-line-y)]"
                  onChange={e => setPassword(e.target.value)}
                  type="password"
                  value={password}
                />
              </label>
            )}
          </>
        )}
        {error && (
          <p className="text-[13px] text-[color:var(--sbx-err-fg)]">{error}</p>
        )}
        <div className="flex flex-wrap justify-end gap-2">
          <button
            className={secondary}
            disabled={pending}
            onClick={onClose}
            type="button"
          >
            {done ? "Continuar editando" : "Cancelar"}
          </button>
          {done ? (
            <a
              className={primary}
              href={`https://${domain}`}
              rel="noreferrer"
              target="_blank"
            >
              <ExternalLink className="size-[15px]" />
              Abrir o site
            </a>
          ) : (
            <button
              className={primary}
              disabled={pending}
              onClick={() => void publish()}
              type="button"
            >
              {pending && <Loader className="size-[15px] animate-spin" />}
              {pending ? "Publicando..." : "Publicar"}
            </button>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
