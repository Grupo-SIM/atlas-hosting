"use client";

import { ArrowRight, LayoutTemplate, Sparkles } from "lucide-react";
import Link from "next/link";
import type { CSSProperties, ReactNode } from "react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog";
import { AI_BUILDER_HREF, NATIVE_BUILDER_HREF } from "../navigation";

/** Azul do Atlas em qualquer tema: o modal também abre por cima do chat da IA (preto) e do modo admin (cinza). */
const ATLAS_BLUE = {
  "--accent": "216 34% 17%",
  "--background": "3, 7, 17",
  "--border": "216 34% 17%",
  "--foreground": "213 31% 91%",
  "--muted-foreground": "215 20% 68%",
  "--ring": "202 100% 50%",
} as CSSProperties;

/** Pergunta do menu "Criador de Sites": criar com a Atlas IA ou no criador nativo (lista de sites e templates). */
export function BuilderChoiceDialog({
  onOpenChange,
  open,
}: {
  onOpenChange: (open: boolean) => void;
  open: boolean;
}) {
  const close = () => onOpenChange(false);
  return (
    <Dialog onOpenChange={onOpenChange} open={open}>
      <DialogContent
        className="max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] max-w-2xl gap-6 overflow-y-auto whitespace-normal rounded-2xl border-border bg-[#060d1f] bg-[radial-gradient(80%_70%_at_50%_0%,rgba(0,163,255,0.16),transparent_75%)] p-6 text-foreground outline-none sm:rounded-2xl sm:p-8"
        // Fora de "dialog-content": o tema do chat da IA não repinta este modal.
        data-slot="builder-choice"
        // Sem isto o foco inicial cai no X e desenha uma moldura nele.
        onOpenAutoFocus={event => {
          event.preventDefault();
          (event.currentTarget as HTMLElement).focus();
        }}
        style={ATLAS_BLUE}
      >
        <div className="flex flex-col gap-2 pr-6">
          <DialogTitle className="text-balance font-semibold text-2xl leading-tight">
            Como você quer criar seu site?
          </DialogTitle>
          <DialogDescription>
            Você pode trocar quando quiser, pelo menu Criador de Sites.
          </DialogDescription>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <Choice
            art={<AiArt />}
            href={AI_BUILDER_HREF}
            icon={<Sparkles className="size-[18px]" />}
            onSelect={close}
            text="Descreva o que você precisa e a Atlas IA monta o site na conversa."
            title="Criador com IA"
          />
          <Choice
            art={<NativeArt />}
            href={NATIVE_BUILDER_HREF}
            icon={<LayoutTemplate className="size-[18px]" />}
            onSelect={close}
            text="Abra seus sites ou escolha um template e edite tudo você mesmo."
            title="Criador nativo"
          />
        </div>
      </DialogContent>
    </Dialog>
  );
}

function Choice({
  art,
  href,
  icon,
  onSelect,
  text,
  title,
}: {
  art: ReactNode;
  href: string;
  icon: ReactNode;
  onSelect: () => void;
  text: string;
  title: string;
}) {
  return (
    <Link
      className="group flex flex-col overflow-hidden rounded-xl border border-border bg-[#0a1429] outline-none transition-colors hover:border-[#00a3ff] hover:bg-[#0c1a35] focus-visible:border-[#00a3ff] focus-visible:ring-2 focus-visible:ring-[#00a3ff]/40"
      href={href}
      onClick={onSelect}
    >
      <div
        aria-hidden="true"
        className="hidden h-32 items-center justify-center border-border border-b bg-[#060d1f] px-6 sm:flex"
      >
        {art}
      </div>
      <div className="flex flex-1 flex-col gap-2 p-5">
        <span className="flex items-center gap-2 font-semibold text-base">
          <span className="text-[#00a3ff]">{icon}</span>
          {title}
          <ArrowRight className="ml-auto size-4 text-muted-foreground transition-colors group-hover:text-[#00a3ff]" />
        </span>
        <span className="text-muted-foreground text-sm leading-relaxed">
          {text}
        </span>
      </div>
    </Link>
  );
}

/** Miniatura: o pedido no chat e a resposta. */
function AiArt() {
  return (
    <div className="flex w-full max-w-[210px] flex-col gap-2.5">
      <span className="h-6 w-3/5 self-end rounded-lg rounded-br-sm bg-[#00a3ff]" />
      <span className="h-1.5 w-4/5 rounded-full bg-[#24365a]" />
      <span className="h-1.5 w-3/5 rounded-full bg-[#24365a]" />
      <span className="mt-1 flex h-7 items-center justify-end rounded-lg border border-[#24365a] px-1.5">
        <span className="size-4 rounded bg-[#00a3ff]" />
      </span>
    </div>
  );
}

/** Miniatura: a página com um bloco selecionado no editor. */
function NativeArt() {
  return (
    <div className="flex w-full max-w-[210px] flex-col gap-2 rounded-lg border border-[#24365a] p-2.5">
      <span className="h-1.5 w-1/3 rounded-full bg-[#24365a]" />
      <span className="h-9 rounded border border-[#00a3ff] bg-[#00a3ff]/15" />
      <span className="grid grid-cols-3 gap-2">
        <span className="h-6 rounded bg-[#1a2947]" />
        <span className="h-6 rounded bg-[#1a2947]" />
        <span className="h-6 rounded bg-[#1a2947]" />
      </span>
    </div>
  );
}
