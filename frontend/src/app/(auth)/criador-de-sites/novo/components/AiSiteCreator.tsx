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
  Minimize2,
  PanelLeft,
  Sparkles,
  X,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  type CSSProperties,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { toast } from "sonner";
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
import { type AiTopup, creditsLabel } from "@/lib/site-builder/ai/pricing";
import { uploadEditorFile } from "@/lib/site-builder/editor-client";
import { createAiBuilderTopup, createAiSite } from "../../ai-actions";
import { EditorLink } from "../../components/EditorLink";
import AiChatList from "./AiChatList";
import AiCodeDialog from "./AiCodeDialog";
import AiCursors, { type AiCursorsHandle } from "./AiCursors";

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

const SUGGESTIONS: [string, string][] = [
  [
    "Restaurante",
    "Landing page para um restaurante com destaques do cardápio, fotos do ambiente e botão de reserva pelo WhatsApp",
  ],
  [
    "Portfólio",
    "Landing page de fotógrafo com galeria de trabalhos, sobre mim e botão de contato pelo WhatsApp",
  ],
  [
    "Clínica",
    "Landing page para clínica odontológica com serviços, equipe e botão para marcar consulta pelo WhatsApp",
  ],
  [
    "Produto digital",
    "Landing page para vender um e-book com benefícios, depoimentos, garantia e botão para o checkout",
  ],
];

const PLANS_HREF = "/criador-de-sites/novo/ia?planos=1";
/** Fundo pontilhado do espaço de criação. */
const DOTS: CSSProperties = {
  backgroundImage:
    "radial-gradient(rgba(255,255,255,.07) 1px, transparent 1px)",
  backgroundSize: "14px 14px",
};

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
  initialMessages = [],
  initialSite,
  siteId,
  topups,
}: {
  chats?: AiChat[];
  credits?: number;
  /** O saldo é só a cota grátis de hoje. */
  freeToday?: boolean;
  initialMessages?: AiChatMessage[];
  initialSite?: Site;
  siteId?: string;
  topups: AiTopup[];
}) {
  const router = useRouter();
  const [site, setSite] = useState(initialSite);
  const [name, setName] = useState("");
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
  /** Coluna de conversas (no celular, a aba "Conversas"). */
  const [chatsOpen, setChatsOpen] = useState(true);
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

  const start = async () => {
    if (!name.trim() || busy) return;
    setBusy(true);
    const result = await createAiSite(name.trim());
    if (!result.ok) {
      toast.error(result.error);
      setBusy(false);
      return;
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

  if (!site || !siteId) {
    return (
      <main
        className="relative flex h-[calc(100dvh-4rem)] flex-col bg-[#18181a] text-[#ededed]"
        style={DOTS}
      >
        <header className="flex h-11 shrink-0 items-center gap-3 border-[#222225] border-b bg-[#141416] px-3.5">
          <Link
            aria-label="Voltar para a galeria de templates"
            className="flex size-7 items-center justify-center rounded-md text-[#a1a1a7] hover:bg-[#222225]"
            href="/criador-de-sites/novo"
          >
            <ArrowLeft className="size-4" />
          </Link>
          <span className="font-medium text-[13.5px]">Criar com Atlas IA</span>
        </header>
        <div className="flex min-h-0 flex-1 flex-col lg:flex-row">
          {chats.length > 0 && (
            <aside className="order-last flex max-h-[38%] shrink-0 flex-col border-[#222225] border-t bg-[#141416] lg:order-first lg:max-h-none lg:w-[232px] lg:border-t-0 lg:border-r">
              <AiChatList chats={chats} disabled={busy} />
            </aside>
          )}
          <div className="flex min-h-0 flex-1 items-center justify-center overflow-auto p-6">
            <div className="w-full max-w-lg space-y-5 rounded-2xl border border-[#2a2a2e] bg-[#1e1e21] p-6 sm:p-8">
              <span className="flex size-11 items-center justify-center rounded-[10px] bg-[#26262a] text-[#d6f34a]">
                <Sparkles className="size-5" />
              </span>
              <div className="space-y-1.5">
                <h1 className="font-medium text-[26px] tracking-[-0.02em]">
                  Que landing page você quer criar?
                </h1>
                <p className="text-[#8a8a90] text-sm">
                  Dê um nome ao projeto. Depois, descreva a página em uma
                  conversa e veja a prévia atualizar a cada pedido.
                </p>
              </div>
              <div className="flex gap-2">
                <input
                  className="h-11 min-w-0 flex-1 rounded-[10px] border border-[#2c2c30] bg-[#242428] px-3.5 text-sm outline-none placeholder:text-white/40 focus:border-[#3a3a40]"
                  onChange={e => setName(e.target.value)}
                  onKeyDown={e => {
                    if (e.key === "Enter") void start();
                  }}
                  placeholder="Ex.: Studio Aurora"
                  value={name}
                />
                <button
                  className="flex h-11 items-center rounded-full bg-[#d6f34a] px-5 font-medium text-[#141416] text-sm disabled:opacity-50"
                  disabled={busy || !name.trim()}
                  onClick={() => void start()}
                  type="button"
                >
                  {busy ? (
                    <Loader className="size-4 animate-spin" />
                  ) : (
                    "Começar"
                  )}
                </button>
              </div>
              <p className="text-[#6c6c72] text-xs">
                {creditsLabel(creditBalance)}{" "}
                {freeToday ? "grátis hoje" : "no seu saldo"} ·{" "}
                <Link
                  className="underline underline-offset-2"
                  href={PLANS_HREF}
                >
                  ver planos
                </Link>
              </p>
            </div>
          </div>
        </div>
      </main>
    );
  }

  /** Página ainda vazia: o espaço fica sem nada (nem folha, nem controles) até a IA criar a primeira seção. */
  const created =
    site.header.length > 0 ||
    site.footer.length > 0 ||
    site.pages.some(page => page.slug === "" && page.blocks.length > 0);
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
      className={`relative flex-1 rounded-md py-1.5 text-[13px] ${view === value ? "bg-[#2c2c30] text-[#ededed]" : "text-[#8a8a90]"}`}
      onClick={() => {
        setView(value);
        if (value === "preview") setPreviewUpdated(false);
      }}
      type="button"
    >
      {label}
      {value === "preview" && previewUpdated && view !== "preview" && (
        <span className="absolute top-1.5 ml-1 size-2 rounded-full bg-[#d6f34a]" />
      )}
    </button>
  );

  return (
    <main className="flex h-[calc(100dvh-4rem)] flex-col bg-[#18181a] text-[#ededed]">
      <header className="flex h-11 shrink-0 items-center gap-2 border-[#222225] border-b bg-[#141416] px-3.5 sm:gap-3">
        <Link
          aria-label="Voltar para a galeria de templates"
          className="flex size-7 shrink-0 items-center justify-center rounded-md text-[#a1a1a7] hover:bg-[#222225]"
          href="/criador-de-sites/novo"
        >
          <ArrowLeft className="size-4" />
        </Link>
        <button
          aria-label={
            chatsOpen ? "Recolher as conversas" : "Mostrar as conversas"
          }
          aria-pressed={chatsOpen}
          className="hidden size-7 shrink-0 items-center justify-center rounded-md text-[#a1a1a7] hover:bg-[#222225] lg:flex"
          onClick={() => setChatsOpen(open => !open)}
          type="button"
        >
          <PanelLeft className="size-4" />
        </button>
        <span className="truncate font-medium text-[13.5px]">{site.name}</span>
        <div className="flex-1" />
        <span className="hidden whitespace-nowrap text-[#8a8a90] text-xs sm:inline">
          {creditsLabel(creditBalance)}
        </span>
        <DropdownMenu>
          <DropdownMenuTrigger
            className="text-[#a1a1a7] text-xs underline underline-offset-[3px] outline-none hover:text-[#ededed] disabled:opacity-50"
            disabled={busy}
          >
            Recarregar
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="min-w-52">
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
        <span className="hidden h-4 w-px bg-[#2c2c30] lg:block" />
        <button
          aria-pressed={!chatOpen}
          className="hidden h-7 items-center gap-1.5 rounded-[7px] border border-[#2c2c30] px-3 text-[12.5px] hover:bg-[#222225] lg:flex"
          onClick={() => setChatOpen(open => !open)}
          type="button"
        >
          <Eye className="size-[13px]" />
          {chatOpen ? "Pré-visualizar" : "Mostrar chat"}
        </button>
        {created && <AiCodeDialog site={site} siteId={siteId} />}
        <EditorLink
          className="hidden h-7 items-center gap-1.5 rounded-[7px] px-2.5 text-[#a1a1a7] text-[12.5px] hover:bg-[#222225] hover:text-[#ededed] md:flex"
          href={`/criador-de-sites/${siteId}`}
          icon={null}
          spinnerClassName="size-[13px]"
        >
          Abrir no editor
        </EditorLink>
        <Link
          className="flex h-7 items-center rounded-[7px] bg-[#ededed] px-3 font-medium text-[#141416] text-[12.5px] hover:bg-white"
          href={`/criador-de-sites/${siteId}/publicar`}
        >
          Publicar
        </Link>
      </header>

      <nav className="flex shrink-0 gap-0.5 border-[#222225] border-b bg-[#141416] p-1.5 lg:hidden">
        {tab("chats", "Conversas")}
        {tab("chat", "Chat")}
        {tab("preview", "Prévia")}
      </nav>

      <div className="relative flex min-h-0 flex-1">
        <div className="pointer-events-none absolute inset-0" style={DOTS} />
        <aside
          className={`${view === "chats" ? "flex" : "hidden"} ${chatsOpen ? "lg:flex" : "lg:hidden"} relative z-[1] min-w-0 flex-1 flex-col border-[#222225] bg-[#141416] lg:w-[232px] lg:flex-none lg:border-r`}
        >
          <AiChatList activeId={siteId} chats={chats} disabled={busy} />
        </aside>

        {chatOpen ? (
          <aside
            className={`${view === "chat" ? "flex" : "hidden"} relative z-[1] m-2.5 min-w-0 flex-1 flex-col overflow-hidden rounded-xl border border-[#2a2a2e] bg-[#1e1e21] lg:flex lg:w-[340px] lg:flex-none`}
            onDragLeave={e => {
              if (!e.currentTarget.contains(e.relatedTarget as Node | null))
                setDropping(false);
            }}
            onDragOver={e => {
              if (!e.dataTransfer.types.includes("Files")) return;
              e.preventDefault();
              setDropping(!busy);
            }}
            onDrop={e => {
              if (!e.dataTransfer.types.includes("Files")) return;
              e.preventDefault();
              setDropping(false);
              attach([...e.dataTransfer.files]);
            }}
          >
            {dropping && (
              <div className="pointer-events-none absolute inset-1.5 z-[2] flex items-center justify-center rounded-lg border border-[#d6f34a] border-dashed bg-[#1e1e21]/90 text-[#ededed] text-[13px]">
                Solte a imagem aqui
              </div>
            )}
            <div className="flex items-center justify-between px-3 py-2.5">
              <span className="flex items-center gap-[7px] text-[#a1a1a7] text-[12.5px]">
                <Sparkles className="size-[13px] text-[#d6f34a]" />
                Atlas IA
              </span>
              <button
                aria-label="Recolher o chat"
                className="hidden size-6 items-center justify-center rounded-md text-[#6c6c72] hover:bg-[#2a2a2e] hover:text-[#a1a1a7] lg:flex"
                onClick={() => setChatOpen(false)}
                type="button"
              >
                <Minimize2 className="size-3.5" />
              </button>
            </div>
            <div
              className="flex min-h-0 flex-1 flex-col gap-3.5 overflow-auto px-3 pt-1.5 pb-3.5"
              ref={listRef}
            >
              {messages.length === 0 && (
                <div className="flex flex-col gap-3 pt-2">
                  <p className="text-[#d4d4d8] text-[13px] leading-[1.55]">
                    Descreva a landing page que você quer. Peça seções, cores ou
                    textos: a prévia atualiza a cada alteração. Se quiser o
                    código em uma linguagem, como React ou PHP, é só pedir. Você
                    também pode anexar ou colar imagens: sua logo, fotos ou o
                    print de um site de referência.
                  </p>
                  <p className="text-[#8a8a90] text-xs leading-normal">
                    A Atlas IA cria só landing pages, sem banco de dados: nada
                    de formulário que guarda dados, login, blog ou loja.
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {SUGGESTIONS.map(([label, text]) => (
                      <button
                        className="rounded-full border border-[#2c2c30] px-2.5 py-1 text-[#a1a1a7] text-xs hover:border-[#3a3a40] hover:text-[#ededed]"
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
                    className="max-w-[88%] self-end whitespace-pre-wrap rounded-[10px] bg-[#2a2a2e] px-[11px] py-2 text-[13px] leading-normal"
                    key={`${m.role}-${i}`}
                  >
                    <UserMessage content={m.content} />
                  </div>
                ) : (
                  <div
                    className="flex flex-col gap-[7px]"
                    key={`${m.role}-${i}`}
                  >
                    {!!m.steps?.length && (
                      <ul className="flex flex-col gap-1">
                        {m.steps.map((step, j) => (
                          <li
                            className="flex items-start gap-[7px] text-[#8a8a90] text-xs"
                            key={`${i}-${j}`}
                          >
                            <Check
                              className="mt-0.5 size-[11px] shrink-0"
                              strokeWidth={3}
                            />
                            {step}
                          </li>
                        ))}
                      </ul>
                    )}
                    {m.status && (
                      <div className="flex h-7 w-fit items-center gap-2 rounded-[7px] bg-[#242428] px-2.5 text-[#d4d4d8] text-xs">
                        <span className="flex gap-[3px]">
                          <span className="size-1 animate-pulse rounded-full bg-[#a1a1a7]" />
                          <span className="size-1 animate-pulse rounded-full bg-[#6c6c72] [animation-delay:150ms]" />
                          <span className="size-1 animate-pulse rounded-full bg-[#4a4a50] [animation-delay:300ms]" />
                        </span>
                        {m.status}
                      </div>
                    )}
                    {m.content && (
                      <p className="whitespace-pre-wrap text-[#d4d4d8] text-[13px] leading-[1.55]">
                        {m.content}
                      </p>
                    )}
                  </div>
                )
              )}
            </div>
            <div className="p-2.5">
              <div className="flex flex-col gap-1.5 rounded-[10px] border border-[#2c2c30] bg-[#242428] px-2.5 pt-2.5 pb-2 focus-within:border-[#3a3a40]">
                {attachments.length > 0 && (
                  <ul className="flex flex-wrap gap-2 pb-1">
                    {attachments.map(a => (
                      <li
                        className="relative size-14 rounded-lg border border-[#3a3a40] bg-[#1e1e21]"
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
                          className="absolute -top-1.5 -right-1.5 flex size-5 items-center justify-center rounded-full border border-[#3a3a40] bg-[#141416] text-[#d4d4d8] hover:text-white"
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
                  className="resize-none bg-transparent text-[13px] leading-normal outline-none placeholder:text-white/45"
                  disabled={busy}
                  onChange={e => setDraft(e.target.value)}
                  onKeyDown={e => {
                    if (e.key === "Enter" && !e.shiftKey) {
                      e.preventDefault();
                      void send();
                    }
                  }}
                  onPaste={e => {
                    const files = [...e.clipboardData.files].filter(isImage);
                    // Planilhas e editores copiam o texto junto com uma imagem dele: aí vale o texto.
                    if (
                      !files.length ||
                      e.clipboardData.getData("text/plain").trim()
                    )
                      return;
                    e.preventDefault();
                    attach(files);
                  }}
                  placeholder="O que você quer mudar ou criar?"
                  rows={2}
                  value={draft}
                />
                <div className="flex items-center justify-between gap-2">
                  <button
                    aria-label="Anexar imagem"
                    className="flex size-7 shrink-0 items-center justify-center rounded-[7px] text-[#a1a1a7] hover:bg-[#2e2e33] hover:text-[#ededed] disabled:opacity-40"
                    disabled={busy || attachments.length >= MAX_ATTACHMENTS}
                    onClick={() => fileRef.current?.click()}
                    title="Anexar imagem (ou cole com Ctrl + V)"
                    type="button"
                  >
                    <ImagePlus className="size-4" />
                  </button>
                  <span className="flex-1 text-[#6c6c72] text-[10.5px]">
                    Enter envia · Shift + Enter quebra linha
                  </span>
                  <button
                    aria-label="Enviar"
                    className="flex size-7 shrink-0 items-center justify-center rounded-[7px] bg-[#d6f34a] text-[#141416] disabled:opacity-40"
                    disabled={
                      busy || uploading || !(draft.trim() || attachments.length)
                    }
                    onClick={() => void send()}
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
            </div>
          </aside>
        ) : (
          <button
            className="absolute bottom-3.5 left-3.5 z-[2] hidden h-9 items-center gap-2 rounded-full border border-[#2a2a2e] bg-[#1e1e21] px-3.5 text-[#d4d4d8] text-[12.5px] shadow-lg hover:border-[#3a3a40] lg:flex"
            onClick={() => setChatOpen(true)}
            type="button"
          >
            <Sparkles className="size-[13px] text-[#d6f34a]" />
            Atlas IA
            {busy && <Loader className="size-3 animate-spin" />}
          </button>
        )}

        <section
          className={`${view === "preview" ? "flex" : "hidden"} relative min-w-0 flex-1 flex-col lg:flex`}
        >
          <div
            className={`${created ? "" : "invisible"} relative z-[1] flex shrink-0 justify-center pt-3.5 pb-2`}
          >
            <div className="flex gap-0.5 rounded-lg border border-[#2a2a2e] bg-[#1e1e21] p-[3px]">
              {DEVICES.map(d => (
                <button
                  aria-pressed={device === d.id}
                  className={`h-[26px] rounded-md px-3 text-xs ${device === d.id ? "bg-[#2c2c30] text-[#ededed]" : "text-[#8a8a90] hover:text-[#d4d4d8]"}`}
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
            <p
              className={`${created ? "" : "invisible"} mx-auto mb-2 truncate text-[#8a8a90] text-xs`}
              style={{ width: Math.min(devW * zoom, availW || devW) }}
            >
              {site.name} — Página inicial
            </p>
            <div className="relative mx-auto" style={{ width: devW * zoom }}>
              <div
                className={`${created ? "opacity-100" : "invisible opacity-0"} overflow-clip rounded-lg border border-[#2a2a2e] transition-opacity duration-500 motion-reduce:transition-none`}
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
                <SiteRenderer frameQueries path="/" site={site} skipFxRuntime />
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
            className={`${created ? "flex" : "hidden"} absolute right-3.5 bottom-3.5 z-[1] h-7 items-center gap-0.5 rounded-[7px] border border-[#2a2a2e] bg-[#1e1e21] px-1 text-[#a1a1a7] text-[11.5px]`}
          >
            <button
              aria-label="Diminuir zoom"
              className="px-1.5 hover:text-[#ededed]"
              onClick={() => stepZoom(-0.1)}
              type="button"
            >
              −
            </button>
            <button
              className="min-w-10 px-1 text-[#ededed]"
              onClick={() => setUserZoom(null)}
              title="Ajustar à largura"
              type="button"
            >
              {Math.round(zoom * 100)}%
            </button>
            <button
              aria-label="Aumentar zoom"
              className="px-1.5 hover:text-[#ededed]"
              onClick={() => stepZoom(0.1)}
              type="button"
            >
              +
            </button>
          </div>
        </section>
      </div>
    </main>
  );
}
