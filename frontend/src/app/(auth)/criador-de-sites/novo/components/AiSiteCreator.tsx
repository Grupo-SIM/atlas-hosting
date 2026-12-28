"use client";

import type { Site } from "@repo/site-builder";
import { SiteRenderer } from "@repo/site-builder";
import {
  ArrowLeft,
  ArrowUp,
  Check,
  Eye,
  ImagePlus,
  Loader,
  PanelLeft,
  Sparkles,
  X,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  type CSSProperties,
  type DragEvent,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { toast } from "sonner";
import { AtlasLoader } from "@/components/ui/atlas-loader";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  MAX_ATTACHMENTS,
  splitAttachments,
  withAttachments,
} from "@/lib/site-builder/ai/attachments";
import type { AiChat, AiChatMessage } from "@/lib/site-builder/ai/chats";
import {
  AI_CREATOR_HREF,
  savePendingPrompt,
  takePendingPrompt,
} from "@/lib/site-builder/ai/pending-prompt";
import { type AiTopup, creditsLabel } from "@/lib/site-builder/ai/pricing";
import { uploadEditorFile } from "@/lib/site-builder/editor-client";
import { createAiBuilderTopup, createAiSite } from "../../ai-actions";
import AiChatList from "./AiChatList";
import AiCodeDialog from "./AiCodeDialog";
import AiCursors, { type AiCursorsHandle } from "./AiCursors";
import AiMessageText, { CopyButton } from "./AiMessageText";
import AiPublish, { type AiPublishInfo } from "./AiPublish";
import { hasPlan, projectName } from "./ai-message";

interface ChatMessage extends AiChatMessage {
  /** O que a IA está fazendo agora (só enquanto o pedido está aberto). */
  status?: string;
}

/** Imagem anexada na mensagem que ainda não foi enviada. */
interface Attachment {
  id: string;
  name: string;
  /** Miniatura local; HEIC não tem (o navegador não abre), e aparece quando o envio a converte. */
  preview?: string;
  /** Endereço na biblioteca da conta; vazio enquanto envia. */
  url?: string;
}

const isImage = (file: File) =>
  file.type.startsWith("image/") || /\.hei[cf]$/i.test(file.name);
const isHeic = (file: File) => /hei[cf]/i.test(`${file.type} ${file.name}`);

type StreamEvent =
  | { type: "ping" }
  | { text: string; type: "status" }
  | {
      blockId?: string;
      site: Site;
      text: string;
      tool?: string;
      type: "change";
    }
  | {
      changes: string[];
      credits: number | null;
      failed: boolean;
      message: string;
      /** O servidor já guardou o site; sem isso, quem salva é o navegador. */
      saved?: boolean;
      site: Site;
      type: "done";
    };

/** Lê o fluxo NDJSON da rota do chat, um evento por linha. */
async function* readEvents(response: Response): AsyncGenerator<StreamEvent> {
  if (!response.body) return;
  const reader = response.body.pipeThrough(new TextDecoderStream()).getReader();
  let buffer = "";
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += value;
    let at = buffer.indexOf("\n");
    while (at >= 0) {
      const line = buffer.slice(0, at).trim();
      buffer = buffer.slice(at + 1);
      if (line) yield JSON.parse(line) as StreamEvent;
      at = buffer.indexOf("\n");
    }
  }
}

/** Larguras dos aparelhos da prévia: as mesmas do editor de sites. */
const DEVICES = [
  { id: "desktop", label: "Desktop", width: 1280 },
  { id: "tablet", label: "Tablet", width: 820 },
  { id: "mobile", label: "Celular", width: 390 },
] as const;
type Device = (typeof DEVICES)[number]["id"];

/** Exemplos: nome, resumo do cartão e o pedido que vai para o campo. */
const SUGGESTIONS: [string, string, string][] = [
  [
    "Restaurante",
    "Cardápio, fotos do ambiente e reserva pelo WhatsApp",
    "Landing page para um restaurante com destaques do cardápio, fotos do ambiente e botão de reserva pelo WhatsApp",
  ],
  [
    "Portfólio",
    "Galeria de trabalhos, sobre mim e contato",
    "Landing page de fotógrafo com galeria de trabalhos, sobre mim e botão de contato pelo WhatsApp",
  ],
  [
    "Clínica",
    "Serviços, equipe e botão para marcar consulta",
    "Landing page para clínica odontológica com serviços, equipe e botão para marcar consulta pelo WhatsApp",
  ],
  [
    "Produto digital",
    "Benefícios, depoimentos, garantia e checkout",
    "Landing page para vender um e-book com benefícios, depoimentos, garantia e botão para o checkout",
  ],
];

const PLANS_HREF = "/criador-de-sites/novo/ia?planos=1";
/** Primeiro pedido, escrito antes de o projeto existir: a conversa que abre em seguida o envia. */
const FIRST_PROMPT = "atlas:ai-first-prompt:";
const BUILD_PROMPT = "Pode montar a página assim.";
const HEADER_BUTTON =
  "h-9 items-center gap-1.5 whitespace-nowrap rounded-[9px] border border-border bg-foreground/[0.03] px-3 font-medium text-[13px] hover:bg-accent";

/** Mensagem da pessoa: as imagens anexadas em miniatura (clique abre) e o texto. */
function UserMessage({ content }: { content: string }) {
  const { images, text } = splitAttachments(content);
  return (
    <>
      {images.length > 0 && (
        <div className={`flex flex-wrap gap-1.5 ${text ? "mb-2" : ""}`}>
          {images.map((url, i) => (
            <a
              aria-label={`Abrir a imagem ${i + 1}`}
              href={url}
              key={url}
              rel="noreferrer"
              target="_blank"
            >
              <img
                alt={`Anexo ${i + 1}`}
                className={`${images.length > 1 ? "size-20 object-cover" : "max-h-44 max-w-full"} rounded-md`}
                src={url}
              />
            </a>
          ))}
        </div>
      )}
      {text}
    </>
  );
}

export default function AiSiteCreator({
  chats = [],
  credits = 0,
  freeToday = false,
  guest = false,
  initialMessages = [],
  initialSite,
  publish,
  siteId,
  topups,
}: {
  chats?: AiChat[];
  credits?: number;
  /** O saldo é só a cota grátis de hoje. */
  freeToday?: boolean;
  /** Visitante sem login (`/criar-com-ia`): o pedido fica guardado e o envio leva para a tela de entrar. */
  guest?: boolean;
  initialMessages?: AiChatMessage[];
  initialSite?: Site;
  /** Endereço atual e opções para publicar sem sair da conversa. */
  publish?: AiPublishInfo;
  siteId?: string;
  topups: AiTopup[];
}) {
  const router = useRouter();
  const [site, setSite] = useState(initialSite);
  const [draft, setDraft] = useState("");
  const [attachments, setAttachments] = useState<Attachment[]>([]);
  /** Arquivo sendo arrastado sobre o chat. */
  const [dropping, setDropping] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>(initialMessages);
  const [busy, setBusy] = useState(false);
  /** A IA já fez a primeira alteração do pedido: só então os cursores aparecem (pensar ainda não é montar). */
  const [building, setBuilding] = useState(false);
  const [creditBalance, setCreditBalance] = useState(credits);
  /** No celular, chat e prévia dividem a tela em abas; no desktop ficam lado a lado. */
  const [view, setView] = useState<"chat" | "chats" | "preview">("chat");
  const [previewUpdated, setPreviewUpdated] = useState(false);
  /** Chat recolhido: a prévia ocupa o espaço todo (botão "Pré-visualizar"). */
  const [chatOpen, setChatOpen] = useState(true);
  /** Barra das conversas, ao lado da sidebar do painel; sem escolha, ela abre até a prévia precisar do espaço. */
  const [chatsOpen, setChatsOpen] = useState<boolean | null>(null);
  const [device, setDevice] = useState<Device>("desktop");
  /** Zoom escolhido nos botões −/+; sem ele, o site cabe na largura disponível. */
  const [userZoom, setUserZoom] = useState<number | null>(null);
  const [availW, setAvailW] = useState(0);
  const stageRef = useRef<HTMLDivElement>(null);
  const frameRef = useRef<HTMLDivElement>(null);
  const cursorsRef = useRef<AiCursorsHandle>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const uploading = attachments.some(a => !a.url);
  /** Página ainda vazia: não há prévia nem controles até a IA criar a primeira seção. */
  const created =
    !!site &&
    (site.header.length > 0 ||
      site.footer.length > 0 ||
      site.pages.some(page => page.slug === "" && page.blocks.length > 0));
  /** Enquanto só há conversa, o chat usa a tela toda; a prévia entra ao lado quando a página começa a nascer. */
  const split = created || building;
  const chatsShown = chatsOpen ?? !split;

  // Largura da área da prévia, para o site caber nela.
  useLayoutEffect(() => {
    const el = stageRef.current;
    if (!el) return;
    const measure = () => setAvailW(el.clientWidth);
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, [site, siteId]);

  // Mensagem nova (ou passo novo da IA): rola o chat até o fim.
  useEffect(() => {
    const el = listRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [messages]);

  const topup = async (amount: number) => {
    setBusy(true);
    const result = await createAiBuilderTopup(amount);
    if (result.ok) window.location.href = result.redirect;
    else toast.error(result.error);
    setBusy(false);
  };

  const start = async (text = draft) => {
    const prompt = withAttachments(
      text,
      attachments.flatMap(a => a.url ?? [])
    );
    if (!prompt || busy || uploading) return;
    setBusy(true);
    if (guest) {
      savePendingPrompt(prompt);
      router.push(`/login?redirect=${encodeURIComponent(AI_CREATOR_HREF)}`);
      return;
    }
    let result: Awaited<ReturnType<typeof createAiSite>>;
    try {
      result = await createAiSite(projectName(text));
    } catch {
      result = { error: "Não foi possível criar o projeto.", ok: false };
    }
    if (!result.ok) {
      toast.error(result.error);
      setBusy(false);
      return;
    }
    try {
      sessionStorage.setItem(FIRST_PROMPT + result.siteId, prompt);
    } catch {
      // Sem sessionStorage (modo privado), a conversa abre vazia e a pessoa escreve de novo.
    }
    // Continua ocupado até o chat abrir: outro clique criaria mais um projeto.
    router.replace(`/criador-de-sites/novo/ia?siteId=${result.siteId}`);
  };

  const save = (content: Site) =>
    fetch(`/api/site-builder/sites/${siteId}/save`, {
      body: JSON.stringify({ content }),
      headers: { "content-type": "application/json" },
      method: "POST",
    }).then(response => {
      if (!response.ok) throw new Error();
    });

  const removeAttachment = (id: string) =>
    setAttachments(current => current.filter(a => a.id !== id));

  /** Anexa imagens (botão, Ctrl+V ou arrastar): cada uma já vai para a biblioteca da conta. */
  const attach = (files: File[]) => {
    if (busy) return;
    if (guest) {
      toast.info("Entre na sua conta para anexar imagens.");
      return;
    }
    const found = files.filter(isImage);
    if (!found.length) {
      if (files.length) toast.error("Anexe só imagens.");
      return;
    }
    const room = MAX_ATTACHMENTS - attachments.length;
    if (found.length > room)
      toast.error(`No máximo ${MAX_ATTACHMENTS} imagens por mensagem.`);
    for (const file of found.slice(0, Math.max(0, room))) {
      const id = crypto.randomUUID();
      const preview = isHeic(file) ? undefined : URL.createObjectURL(file);
      setAttachments(current => [...current, { id, name: file.name, preview }]);
      void uploadEditorFile<{ ok: true; url: string }>(
        "image",
        file,
        siteId
      ).then(result => {
        if (!result.ok) {
          toast.error(result.error);
          removeAttachment(id);
          return;
        }
        setAttachments(current =>
          current.map(a => (a.id === id ? { ...a, url: result.url } : a))
        );
      });
    }
  };

  const send = async (prompt = draft) => {
    const text = withAttachments(
      prompt,
      attachments.flatMap(a => a.url ?? [])
    );
    if (!text || !site || busy || uploading) return;
    const next = [...messages, { content: text, role: "user" as const }];
    /** Atualiza só a resposta em andamento (última mensagem). */
    const update = (patch: Partial<ChatMessage>) =>
      setMessages(current => [
        ...current.slice(0, -1),
        { ...(current.at(-1) as ChatMessage), ...patch },
      ]);
    setMessages([
      ...next,
      { content: "", role: "assistant", status: "Pensando…", steps: [] },
    ]);
    setDraft("");
    setAttachments([]);
    setBusy(true);
    const steps: string[] = [];
    try {
      const response = await fetch("/api/site-builder/ai/create", {
        body: JSON.stringify({
          messages: next
            .filter(m => m.content.trim())
            .map(({ content, role }) => ({ content, role })),
          site,
          siteId,
        }),
        headers: { "content-type": "application/json" },
        method: "POST",
      });
      if (!response.ok) {
        const data = await response.json().catch(() => ({}));
        if (typeof data.credits === "number") setCreditBalance(data.credits);
        throw new Error(data.error || "Não foi possível falar com a IA.");
      }
      let finished = false;
      for await (const event of readEvents(response)) {
        if (event.type === "status") update({ status: event.text });
        else if (event.type === "change") {
          steps.push(event.text);
          setBuilding(true);
          // Os cursores levam a alteração até a prévia, uma de cada vez.
          const apply = () => setSite(event.site);
          if (cursorsRef.current)
            cursorsRef.current.enqueue({
              apply,
              blockId: event.blockId,
              tool: event.tool,
            });
          else apply();
          setPreviewUpdated(true);
          update({ status: "Aplicando alterações…", steps: [...steps] });
        } else if (event.type === "done") {
          finished = true;
          if (typeof event.credits === "number")
            setCreditBalance(event.credits);
          update({
            content: event.message,
            status: undefined,
            steps: event.changes,
          });
          if (event.changes.length && !event.saved)
            await save(event.site).catch(() =>
              toast.error(
                "Não foi possível salvar as alterações. Tente enviar de novo."
              )
            );
          await cursorsRef.current?.drain();
          setSite(event.site);
        }
      }
      if (!finished)
        throw new Error(
          "A conexão caiu antes de a IA terminar. Tente novamente."
        );
    } catch (error) {
      update({
        content:
          error instanceof Error && error.message
            ? error.message
            : "Não foi possível falar com a IA. Tente novamente.",
        status: undefined,
        steps,
      });
    } finally {
      // Conexão caiu no meio: o próximo pedido só pode partir do site com tudo que já chegou.
      await cursorsRef.current?.drain();
      setBuilding(false);
      setBusy(false);
    }
  };

  // Pedido escrito antes do login: já cria o projeto com ele. Se falhar, o texto continua no campo.
  useEffect(() => {
    if (guest || siteId) return;
    const prompt = takePendingPrompt();
    if (!prompt) return;
    setDraft(prompt);
    void start(prompt);
  }, []);

  // Conversa recém-criada: envia o pedido que a pessoa escreveu na tela inicial.
  useEffect(() => {
    if (!siteId) return;
    let prompt: string | null = null;
    try {
      prompt = sessionStorage.getItem(FIRST_PROMPT + siteId);
      sessionStorage.removeItem(FIRST_PROMPT + siteId);
    } catch {
      return;
    }
    if (prompt && !messages.length) void send(prompt);
  }, []);

  /** A imagem pode ser solta em qualquer ponto da conversa; o aviso aparece só sobre o campo do pedido. */
  const dropZone = {
    onDragLeave: (e: DragEvent<HTMLElement>) => {
      if (!e.currentTarget.contains(e.relatedTarget as Node | null))
        setDropping(false);
    },
    onDragOver: (e: DragEvent<HTMLElement>) => {
      if (!e.dataTransfer.types.includes("Files")) return;
      e.preventDefault();
      setDropping(!busy);
    },
    onDrop: (e: DragEvent<HTMLElement>) => {
      if (!e.dataTransfer.types.includes("Files")) return;
      e.preventDefault();
      setDropping(false);
      attach([...e.dataTransfer.files]);
    },
  };
  const dropHint = dropping && (
    <div className="pointer-events-none absolute inset-0 z-[2] flex items-center justify-center rounded-[15px] border border-[var(--ai-accent)] border-dashed bg-card/95 font-medium text-foreground text-sm">
      Solte a imagem aqui
    </div>
  );

  /** Barra das conversas no computador (no celular, elas ficam na aba ou no fim da tela inicial). */
  const chatsBar = chatsShown && !guest && (
    <aside className="hidden w-[240px] shrink-0 flex-col border-border border-r md:flex">
      {/* A linha da borda continua até o alto da tela, atrás da barra do topo (`fixed`: a área da página corta o que passa dela). */}
      <span
        aria-hidden="true"
        className="pointer-events-none fixed -mt-16 -mr-px h-16 w-px self-end bg-border"
      />
      <AiChatList activeId={siteId} chats={chats} disabled={busy} />
    </aside>
  );

  /** Campo do pedido: o mesmo na tela inicial e na conversa. */
  const composer = (
    placeholder: string,
    rows: number,
    submit: () => Promise<void>
  ) => (
    <div className="relative flex flex-col gap-2 rounded-2xl border border-foreground/15 bg-card px-4 pt-3.5 pb-3 shadow-lg focus-within:border-[var(--ai-accent)]">
      {dropHint}
      {attachments.length > 0 && (
        <ul className="flex flex-wrap gap-2 pb-1">
          {attachments.map(a => (
            <li
              className="relative size-14 rounded-lg border border-border bg-card"
              key={a.id}
            >
              {(a.preview ?? a.url) && (
                <img
                  alt={a.name || "Imagem anexada"}
                  className={`size-full rounded-[7px] object-cover ${a.url ? "" : "opacity-40"}`}
                  src={a.preview ?? a.url}
                />
              )}
              {!a.url && (
                <Loader
                  aria-label="Enviando a imagem"
                  className="absolute inset-0 m-auto size-4 animate-spin"
                />
              )}
              <button
                aria-label="Remover a imagem"
                className="absolute -top-1.5 -right-1.5 flex size-5 items-center justify-center rounded-full border border-border bg-background text-foreground/90 hover:text-foreground"
                onClick={() => removeAttachment(a.id)}
                type="button"
              >
                <X className="size-3" />
              </button>
            </li>
          ))}
        </ul>
      )}
      <input
        accept="image/*,.heic,.heif"
        hidden
        multiple
        onChange={e => {
          attach([...(e.target.files ?? [])]);
          e.target.value = "";
        }}
        ref={fileRef}
        type="file"
      />
      <textarea
        aria-label={placeholder}
        className="resize-none bg-transparent text-base leading-normal outline-none placeholder:text-muted-foreground md:text-[15px]"
        disabled={busy}
        onChange={e => setDraft(e.target.value)}
        onKeyDown={e => {
          if (e.key === "Enter" && !e.shiftKey) {
            e.preventDefault();
            void submit();
          }
        }}
        onPaste={e => {
          const files = [...e.clipboardData.files].filter(isImage);
          // Planilhas e editores copiam o texto junto com uma imagem dele: aí vale o texto.
          if (!files.length || e.clipboardData.getData("text/plain").trim())
            return;
          e.preventDefault();
          attach(files);
        }}
        placeholder={placeholder}
        rows={rows}
        value={draft}
      />
      <div className="flex items-center justify-between gap-2">
        <button
          aria-label="Anexar imagem"
          className="flex h-10 shrink-0 items-center gap-1.5 rounded-full border border-border px-3.5 font-medium text-[13px] hover:bg-accent disabled:opacity-40 md:h-9"
          disabled={busy || attachments.length >= MAX_ATTACHMENTS}
          onClick={() => fileRef.current?.click()}
          title="Anexar imagem (ou cole com Ctrl + V)"
          type="button"
        >
          <ImagePlus className="size-3.5" />
          Anexar
        </button>
        <button
          aria-label="Enviar"
          className="ml-auto flex size-10 shrink-0 items-center justify-center rounded-full bg-[var(--ai-accent)] text-[var(--ai-accent-ink)] transition-opacity hover:opacity-90 disabled:opacity-30 md:size-9"
          disabled={busy || uploading || !(draft.trim() || attachments.length)}
          onClick={() => void submit()}
          type="button"
        >
          {busy ? (
            <Loader className="size-[15px] animate-spin" />
          ) : (
            <ArrowUp className="size-[15px]" strokeWidth={2.4} />
          )}
        </button>
      </div>
    </div>
  );

  if (!site || !siteId) {
    return (
      <main
        className={`relative flex text-foreground ${guest ? "h-dvh" : "h-[calc(100dvh-4rem)]"}`}
        data-ai-chat
        {...dropZone}
      >
        {chatsBar}
        <div className="flex min-w-0 flex-1 flex-col overflow-auto px-4 py-8 sm:px-6">
          <div className="m-auto flex w-full max-w-[700px] flex-col">
            <h1 className="text-balance font-medium text-[34px] leading-[1.12] tracking-[-0.03em] sm:text-[40px]">
              Que landing page você quer criar?
            </h1>
            <p className="mt-3.5 mb-7 text-base text-muted-foreground leading-normal">
              Descreva a página em uma conversa e veja a prévia mudar a cada
              pedido.
            </p>
            {composer("Crie uma landing page para um novo negócio", 3, start)}
            <h2 className="mt-8 mb-3 font-medium text-muted-foreground text-sm">
              Comece por um exemplo
            </h2>
            <div className="grid grid-cols-2 gap-2.5">
              {SUGGESTIONS.map(([label, summary, text]) => (
                <button
                  className="flex flex-col gap-1 rounded-xl border border-border bg-foreground/[0.03] px-4 py-3.5 text-left hover:bg-accent disabled:opacity-50"
                  disabled={busy}
                  key={label}
                  onClick={() => setDraft(text)}
                  type="button"
                >
                  <span className="font-medium text-sm">{label}</span>
                  <span className="hidden text-[13px] text-muted-foreground leading-snug sm:block">
                    {summary}
                  </span>
                </button>
              ))}
            </div>
            <p className="mt-6 text-[13px] text-muted-foreground leading-normal">
              {!guest && (
                <>
                  {creditsLabel(creditBalance)}{" "}
                  {freeToday ? "grátis hoje" : "no seu saldo"} ·{" "}
                  <Link
                    className="underline underline-offset-2"
                    href={PLANS_HREF}
                  >
                    ver planos
                  </Link>
                  <br />
                </>
              )}
              A Atlas IA cria só landing pages, sem login, blog, loja ou
              formulário que guarda dados.
            </p>
            {chats.length > 0 && (
              <div className="mt-6 flex flex-col border-border border-t pt-3 md:hidden">
                <AiChatList chats={chats} disabled={busy} />
              </div>
            )}
          </div>
        </div>
      </main>
    );
  }

  const devW = DEVICES.find(d => d.id === device)?.width ?? 1280;
  const fit = availW ? Math.max(0.1, Math.min(1, (availW - 48) / devW)) : 1;
  const zoom = userZoom ?? fit;
  const stepZoom = (delta: number) =>
    setUserZoom(
      Math.min(2, Math.max(0.1, Math.round((zoom + delta) * 10) / 10))
    );

  const tab = (value: "chat" | "chats" | "preview", label: string) => (
    <button
      aria-pressed={view === value}
      className={`relative h-10 flex-1 rounded-lg font-medium text-sm ${view === value ? "bg-accent text-foreground" : "text-muted-foreground"}`}
      onClick={() => {
        setView(value);
        if (value === "preview") setPreviewUpdated(false);
      }}
      type="button"
    >
      {label}
      {value === "preview" && previewUpdated && view !== "preview" && (
        <span className="absolute top-1.5 ml-1 size-2 rounded-full bg-[var(--ai-accent)]" />
      )}
    </button>
  );

  return (
    <main className="flex h-[calc(100dvh-4rem)] text-foreground" data-ai-chat>
      {chatsBar}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex h-14 shrink-0 items-center gap-2 px-3.5 sm:gap-3">
          <Link
            aria-label="Voltar para a galeria de templates"
            className="flex size-9 shrink-0 items-center justify-center rounded-md text-muted-foreground hover:bg-accent"
            href="/criador-de-sites/novo"
          >
            <ArrowLeft className="size-4" />
          </Link>
          <button
            aria-label={
              chatsShown ? "Recolher as conversas" : "Mostrar as conversas"
            }
            aria-pressed={chatsShown}
            className="hidden size-9 shrink-0 items-center justify-center rounded-md text-muted-foreground hover:bg-accent md:flex"
            onClick={() => setChatsOpen(!chatsShown)}
            type="button"
          >
            <PanelLeft className="size-4" />
          </button>
          <span className="truncate font-medium text-sm">{site.name}</span>
          <div className="flex-1" />
          <span className="hidden whitespace-nowrap text-muted-foreground text-xs sm:inline">
            {creditsLabel(creditBalance)}
          </span>
          <DropdownMenu>
            <DropdownMenuTrigger
              className="text-muted-foreground text-xs underline underline-offset-[3px] outline-none hover:text-foreground disabled:opacity-50"
              disabled={busy}
            >
              Recarregar
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="min-w-60">
              {topups.map(pack => (
                <DropdownMenuItem
                  key={pack.credits}
                  onSelect={() => void topup(pack.credits)}
                >
                  <span className="flex-1">+{pack.credits} créditos</span>
                  <span className="text-muted-foreground text-xs">
                    {pack.price.toLocaleString("pt-BR", {
                      currency: "BRL",
                      style: "currency",
                    })}
                  </span>
                </DropdownMenuItem>
              ))}
              {topups.length > 0 && <DropdownMenuSeparator />}
              <DropdownMenuItem asChild>
                <Link href={PLANS_HREF}>Ver planos e créditos</Link>
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
          <span className="hidden h-4 w-px bg-accent lg:block" />
          <button
            aria-pressed={!chatOpen}
            className={`hidden ${split ? "lg:flex" : ""} ${HEADER_BUTTON}`}
            onClick={() => setChatOpen(open => !open)}
            type="button"
          >
            <Eye className="size-[13px]" />
            {chatOpen ? "Pré-visualizar" : "Mostrar chat"}
          </button>
          {created && <AiCodeDialog site={site} siteId={siteId} />}
          {publish && (
            <AiPublish
              disabled={busy || !created}
              info={publish}
              siteId={siteId}
              siteName={site.name}
            />
          )}
        </header>

        <nav className="mx-2.5 flex shrink-0 gap-0.5 rounded-xl border border-border bg-card p-1 lg:hidden">
          {tab("chats", "Conversas")}
          {tab("chat", "Chat")}
          {tab("preview", "Prévia")}
        </nav>

        <div className="relative flex min-h-0 flex-1">
          <aside
            className={`${view === "chats" ? "flex" : "hidden"} relative z-[1] min-w-0 flex-1 flex-col lg:hidden`}
          >
            <AiChatList activeId={siteId} chats={chats} disabled={busy} />
          </aside>

          {chatOpen || !split ? (
            <aside
              className={`${view === "chat" ? "flex" : "hidden"} relative z-[1] min-w-0 flex-1 flex-col overflow-hidden lg:flex ${split ? "lg:w-[390px] lg:flex-none" : ""}`}
              {...dropZone}
            >
              <div
                className="min-h-0 flex-1 overflow-auto px-4 pt-3 pb-4"
                ref={listRef}
              >
                <div
                  className={`mx-auto flex max-w-[700px] flex-col gap-4 text-sm ${split ? "" : "lg:text-[15px]"}`}
                >
                  {messages.length === 0 && (
                    <div className="flex flex-col gap-3 pt-2">
                      <p className="text-foreground/85 leading-[1.6]">
                        Descreva a landing page que você quer. Peça seções,
                        cores ou textos: a prévia atualiza a cada alteração. Se
                        quiser o código em uma linguagem, como React ou PHP, é
                        só pedir. Você também pode anexar ou colar imagens: sua
                        logo, fotos ou o print de um site de referência.
                      </p>
                      <p className="text-muted-foreground text-xs leading-normal">
                        A Atlas IA cria só landing pages, sem banco de dados:
                        nada de formulário que guarda dados, login, blog ou
                        loja.
                      </p>
                      <div className="flex flex-wrap gap-1.5">
                        {SUGGESTIONS.map(([label, , text]) => (
                          <button
                            className="h-9 rounded-full border border-border px-3.5 font-medium text-[13px] hover:bg-accent"
                            disabled={busy}
                            key={label}
                            onClick={() => setDraft(text)}
                            title={text}
                            type="button"
                          >
                            {label}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                  {messages.map((m, i) =>
                    m.role === "user" ? (
                      <div
                        className="max-w-[88%] self-end whitespace-pre-wrap rounded-xl border border-foreground/10 bg-muted px-3.5 py-2.5 leading-normal"
                        key={`${m.role}-${i}`}
                      >
                        <UserMessage content={m.content} />
                      </div>
                    ) : (
                      <div
                        className="flex flex-col gap-3"
                        key={`${m.role}-${i}`}
                      >
                        {!!m.steps?.length && (
                          <ul className="flex flex-col gap-2">
                            {m.steps.map((step, j) => (
                              <li
                                className="flex items-start gap-2 text-foreground/85 leading-snug"
                                key={`${i}-${j}`}
                              >
                                <Check
                                  className="mt-[3px] size-3.5 shrink-0 text-[var(--ai-accent-mark)]"
                                  strokeWidth={3}
                                />
                                {step}
                              </li>
                            ))}
                          </ul>
                        )}
                        {m.status && (
                          <div className="flex h-9 w-fit items-center gap-2 rounded-[9px] border border-[var(--ai-accent)]/40 bg-[var(--ai-accent)]/10 px-3 text-[13px]">
                            <span className="flex gap-[3px]">
                              <span className="size-1 animate-pulse rounded-full bg-[var(--ai-accent)]" />
                              <span className="size-1 animate-pulse rounded-full bg-[var(--ai-accent)] [animation-delay:150ms]" />
                              <span className="size-1 animate-pulse rounded-full bg-[var(--ai-accent)] [animation-delay:300ms]" />
                            </span>
                            {m.status}
                          </div>
                        )}
                        {m.content && (
                          <>
                            <AiMessageText content={m.content} />
                            <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
                              {!(busy || created) &&
                                i === messages.length - 1 &&
                                hasPlan(m.content) && (
                                  <button
                                    className="h-10 rounded-[10px] bg-[var(--ai-accent)] px-4 font-semibold text-[var(--ai-accent-ink)] text-sm hover:opacity-90 disabled:opacity-50"
                                    disabled={uploading}
                                    onClick={() => void send(BUILD_PROMPT)}
                                    type="button"
                                  >
                                    Montar a página
                                  </button>
                                )}
                              <CopyButton
                                label="Copiar resposta"
                                text={m.content}
                              />
                            </div>
                          </>
                        )}
                      </div>
                    )
                  )}
                </div>
              </div>
              <div className="mx-auto w-full max-w-[732px] p-4 pt-1">
                {composer("O que você quer mudar ou criar?", 2, send)}
              </div>
            </aside>
          ) : (
            <button
              className="absolute bottom-3.5 left-3.5 z-[2] hidden h-9 items-center gap-2 rounded-full border border-border bg-card px-3.5 text-[12.5px] text-foreground/90 shadow-lg hover:border-foreground/20 lg:flex"
              onClick={() => setChatOpen(true)}
              type="button"
            >
              <Sparkles className="size-[13px] text-foreground" />
              Atlas IA
              {busy && <Loader className="size-3 animate-spin" />}
            </button>
          )}

          <section
            className={`${view === "preview" ? "flex" : "hidden"} relative min-w-0 flex-1 flex-col lg:my-3 lg:mr-3 lg:rounded-2xl lg:border lg:border-border lg:bg-foreground/[0.03] ${split ? "lg:flex" : "lg:hidden"}`}
          >
            <div
              className={`${created ? "" : "invisible"} relative z-[1] flex shrink-0 justify-center pt-3.5 pb-2`}
            >
              <div className="flex gap-0.5 rounded-lg border border-border bg-card p-[3px]">
                {DEVICES.map(d => (
                  <button
                    aria-pressed={device === d.id}
                    className={`h-[26px] rounded-md px-3 text-xs ${device === d.id ? "bg-accent text-foreground" : "text-muted-foreground hover:text-foreground"}`}
                    key={d.id}
                    onClick={() => {
                      setDevice(d.id);
                      setUserZoom(null);
                    }}
                    type="button"
                  >
                    {d.label}
                  </button>
                ))}
              </div>
            </div>
            <div
              className={`${created ? "overflow-auto" : "overflow-hidden"} relative min-h-0 flex-1 px-6 pb-14`}
              ref={stageRef}
            >
              {/* Página ainda vazia: a logo se desenha enquanto a IA monta a primeira seção. */}
              {building && !created && (
                <div className="absolute inset-0 flex items-center justify-center">
                  <AtlasLoader label="Montando a página" mono />
                </div>
              )}
              <p
                className={`${created ? "" : "invisible"} mx-auto mb-2 truncate text-muted-foreground text-xs`}
                style={{ width: Math.min(devW * zoom, availW || devW) }}
              >
                {site.name} — Página inicial
              </p>
              <div className="relative mx-auto" style={{ width: devW * zoom }}>
                <div
                  className={`${created ? "opacity-100" : "invisible opacity-0"} overflow-clip rounded-xl border border-border shadow-sm transition-opacity duration-500 motion-reduce:transition-none`}
                  ref={frameRef}
                  style={
                    {
                      background: site.theme.bg,
                      contain: "layout",
                      containerName: "sbf",
                      containerType: "inline-size",
                      isolation: "isolate",
                      // Página ainda vazia: a folha não aparece, mas guarda o espaço onde os cursores passeiam.
                      minHeight: 480 / zoom,
                      width: devW,
                      zoom,
                    } as CSSProperties
                  }
                >
                  <SiteRenderer
                    frameQueries
                    path="/"
                    site={site}
                    skipFxRuntime
                  />
                </div>
                <AiCursors
                  active={building}
                  frameRef={frameRef}
                  ref={cursorsRef}
                  stageRef={stageRef}
                />
              </div>
            </div>
            <div
              className={`${created ? "flex" : "hidden"} absolute right-3.5 bottom-3.5 z-[1] h-7 items-center gap-0.5 rounded-[7px] border border-border bg-card px-1 text-[11.5px] text-muted-foreground`}
            >
              <button
                aria-label="Diminuir zoom"
                className="px-1.5 hover:text-foreground"
                onClick={() => stepZoom(-0.1)}
                type="button"
              >
                −
              </button>
              <button
                className="min-w-10 px-1 text-foreground"
                onClick={() => setUserZoom(null)}
                title="Ajustar à largura"
                type="button"
              >
                {Math.round(zoom * 100)}%
              </button>
              <button
                aria-label="Aumentar zoom"
                className="px-1.5 hover:text-foreground"
                onClick={() => stepZoom(0.1)}
                type="button"
              >
                +
              </button>
            </div>
          </section>
        </div>
      </div>
    </main>
  );
}
