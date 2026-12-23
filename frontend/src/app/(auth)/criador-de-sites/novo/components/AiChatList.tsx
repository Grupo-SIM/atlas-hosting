"use client";

import { MoreHorizontal, Plus } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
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
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import type { AiChat } from "@/lib/site-builder/ai/chats";
import { deleteSite } from "../../actions";
import { EditorLink } from "../../components/EditorLink";

const NEW_HREF = "/criador-de-sites/novo/ia";

/** Histórico de conversas da Atlas IA: cada uma abre o site que estava sendo criado, com o chat. */
export default function AiChatList({
  activeId,
  chats,
  disabled = false,
}: {
  activeId?: string;
  chats: AiChat[];
  /** A IA está trabalhando: trocar de conversa agora interromperia o pedido. */
  disabled?: boolean;
}) {
  const router = useRouter();
  const [removing, setRemoving] = useState<AiChat | null>(null);
  const [pending, startTransition] = useTransition();

  const remove = (chat: AiChat) =>
    startTransition(async () => {
      const data = new FormData();
      data.append("siteId", chat.id);
      try {
        const result = await deleteSite(data);
        if (!result.ok) {
          toast.error(result.error);
          return;
        }
        toast.success("Conversa excluída");
        if (chat.id === activeId) router.replace(NEW_HREF);
        else router.refresh();
      } catch {
        toast.error("Não foi possível excluir a conversa.");
      }
    });

  /** Durante um pedido, o clique avisa em vez de sair da página. */
  const guard = (event: { preventDefault: () => void }) => {
    if (!disabled) return;
    event.preventDefault();
    toast.info("Espere a Atlas IA terminar para trocar de conversa.");
  };

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="p-2.5">
        <Link
          className="flex h-8 items-center gap-2 rounded-[7px] border border-[#2c2c30] px-2.5 text-[#ededed] text-[12.5px] hover:bg-[#222225]"
          href={NEW_HREF}
          onClick={guard}
        >
          <Plus className="size-3.5" />
          Nova conversa
        </Link>
      </div>
      <nav
        aria-label="Conversas"
        className="min-h-0 flex-1 overflow-auto px-2.5 pb-3"
      >
        {chats.length === 0 && (
          <p className="px-2.5 py-1 text-[#6c6c72] text-xs leading-normal">
            Suas conversas aparecem aqui.
          </p>
        )}
        {chats.map((chat, i) => (
          <div key={chat.id}>
            {chat.group !== chats[i - 1]?.group && (
              <p className="px-2.5 pt-3 pb-1 text-[#6c6c72] text-[11px]">
                {chat.group}
              </p>
            )}
            <div
              className={`group flex items-center rounded-[7px] ${chat.id === activeId ? "bg-[#2a2a2e] text-[#ededed]" : "text-[#a1a1a7] hover:bg-[#222225] hover:text-[#ededed]"}`}
            >
              <Link
                aria-current={chat.id === activeId ? "page" : undefined}
                className="flex min-w-0 flex-1 items-center gap-2 py-[7px] pl-2.5 text-[13px]"
                href={`${NEW_HREF}?siteId=${chat.id}`}
                onClick={guard}
                prefetch={false}
              >
                <span className="truncate">{chat.name}</span>
                {chat.published && (
                  <span
                    className="size-1.5 shrink-0 rounded-full bg-[#22a06b]"
                    title="No ar"
                  >
                    <span className="sr-only">No ar</span>
                  </span>
                )}
              </Link>
              <DropdownMenu>
                <DropdownMenuTrigger
                  aria-label={`Opções de ${chat.name}`}
                  className="flex size-7 shrink-0 items-center justify-center rounded-md opacity-60 outline-none hover:bg-[#333338] hover:opacity-100 focus-visible:opacity-100 data-[state=open]:opacity-100 lg:opacity-0 lg:group-hover:opacity-60"
                  disabled={pending || disabled}
                >
                  <MoreHorizontal className="size-3.5" />
                </DropdownMenuTrigger>
                <DropdownMenuContent align="start">
                  <DropdownMenuItem asChild>
                    <EditorLink
                      href={`/criador-de-sites/${chat.id}`}
                      icon={null}
                      spinnerClassName="size-3.5"
                    >
                      Abrir no editor
                    </EditorLink>
                  </DropdownMenuItem>
                  <DropdownMenuItem asChild>
                    <a
                      download
                      href={`/api/site-builder/sites/${chat.id}/code`}
                    >
                      Baixar código
                    </a>
                  </DropdownMenuItem>
                  <DropdownMenuItem
                    className="text-destructive"
                    onSelect={() => setRemoving(chat)}
                  >
                    Excluir
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
          </div>
        ))}
      </nav>
      <AlertDialog
        onOpenChange={open => !open && setRemoving(null)}
        open={Boolean(removing)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              Excluir a conversa "{removing?.name}"?
            </AlertDialogTitle>
            <AlertDialogDescription>
              {removing?.published
                ? "O site criado nela sai do ar e é excluído junto. Não dá para desfazer."
                : "O site criado nela é excluído junto. Não dá para desfazer."}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction onClick={() => removing && remove(removing)}>
              Excluir
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
