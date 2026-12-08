"use client";

import type { Site } from "@repo/site-builder";
import { SiteRenderer } from "@repo/site-builder";
import { ArrowUp, Loader, Sparkles } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";
import type { AiTopup } from "@/lib/site-builder/ai/pricing";
import { createAiBuilderTopup, createAiSite } from "../../ai-actions";

interface ChatMessage {
  content: string;
  role: "assistant" | "user";
  /** Alterações aplicadas neste pedido, mostradas enquanto a IA trabalha. */
  steps?: string[];
  /** O que a IA está fazendo agora (só enquanto o pedido está aberto). */
  status?: string;
}

type StreamEvent =
  | { type: "ping" }
  | { text: string; type: "status" }
  | { site: Site; text: string; type: "change" }
  | {
      changes: string[];
      credits: number | null;
      failed: boolean;
      message: string;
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

export default function AiSiteCreator({
  credits = 0,
  initialSite,
  siteId,
  topups,
}: {
  credits?: number;
  initialSite?: Site;
  siteId?: string;
  topups: AiTopup[];
}) {
  const router = useRouter();
  const [site, setSite] = useState(initialSite);
  const [name, setName] = useState("");
  const [draft, setDraft] = useState("");
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [busy, setBusy] = useState(false);
  const [creditBalance, setCreditBalance] = useState(credits);
  /** No celular, chat e prévia dividem a tela em abas; no desktop ficam lado a lado. */
  const [view, setView] = useState<"chat" | "preview">("chat");
  const [previewUpdated, setPreviewUpdated] = useState(false);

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
    if (!result.ok) toast.error(result.error);
    else router.replace(`/criador-de-sites/novo/ia?siteId=${result.siteId}`);
    setBusy(false);
  };

  const save = (content: Site) =>
    fetch(`/api/site-builder/sites/${siteId}/save`, {
      body: JSON.stringify({ content }),
      headers: { "content-type": "application/json" },
      method: "POST",
    }).then(response => {
      if (!response.ok) throw new Error();
    });

  const send = async () => {
    const text = draft.trim();
    if (!text || !site || busy) return;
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
    setBusy(true);
    const steps: string[] = [];
    try {
      const response = await fetch("/api/site-builder/ai/create", {
        body: JSON.stringify({
          messages: next
            .filter(m => m.content.trim())
            .map(({ content, role }) => ({ content, role })),
          site,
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
          setSite(event.site);
          setPreviewUpdated(true);
          update({ status: "Aplicando alterações…", steps: [...steps] });
        } else if (event.type === "done") {
          finished = true;
          setSite(event.site);
          if (typeof event.credits === "number")
            setCreditBalance(event.credits);
          update({
            content: event.message,
            status: undefined,
            steps: event.changes,
          });
          if (event.changes.length)
            await save(event.site).catch(() =>
              toast.error(
                "Não foi possível salvar as alterações. Tente enviar de novo."
              )
            );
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
      setBusy(false);
    }
  };

  if (!site || !siteId) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-[#111110] p-6 text-white">
        <div className="w-full max-w-xl space-y-6">
          <div className="flex items-center gap-3 text-[#d6f34a]">
            <Sparkles />
            <span className="font-medium">Criar com Atlas IA</span>
          </div>
          <h1 className="font-semibold text-4xl tracking-tight">
            Que site você quer criar?
          </h1>
          <p className="text-white/60">
            Dê um nome ao projeto. Depois, você conversa com a IA como no GPT e
            vê o resultado ao lado.
          </p>
          <div className="flex gap-2">
            <input
              className="h-12 flex-1 rounded-xl border border-white/15 bg-white/10 px-4 outline-none placeholder:text-white/35"
              onChange={e => setName(e.target.value)}
              onKeyDown={e => {
                if (e.key === "Enter") void start();
              }}
              placeholder="Ex.: Studio Aurora"
              value={name}
            />
            <button
              className="rounded-xl bg-[#d6f34a] px-5 font-medium text-[#111110] disabled:opacity-50"
              disabled={busy || !name.trim()}
              onClick={() => void start()}
              type="button"
            >
              {busy ? <Loader className="animate-spin" /> : "Começar"}
            </button>
          </div>
        </div>
      </main>
    );
  }

  const tab = (value: "chat" | "preview", label: string) => (
    <button
      aria-pressed={view === value}
      className={`relative flex-1 rounded-full py-2 text-sm ${view === value ? "bg-white/15 text-white" : "text-white/55"}`}
      onClick={() => {
        setView(value);
        if (value === "preview") setPreviewUpdated(false);
      }}
      type="button"
    >
      {label}
      {value === "preview" && previewUpdated && view !== "preview" && (
        <span className="absolute top-2 ml-1 size-2 rounded-full bg-[#d6f34a]" />
      )}
    </button>
  );

  return (
    <main className="flex min-h-dvh flex-col bg-[#111110] text-white lg:grid lg:grid-cols-[minmax(360px,0.75fr)_minmax(520px,1.25fr)]">
      <nav className="sticky top-0 z-10 flex gap-1 border-white/10 border-b bg-[#111110] p-2 lg:hidden">
        {tab("chat", "Chat")}
        {tab("preview", "Prévia")}
      </nav>
      <section
        className={`${view === "chat" ? "flex" : "hidden"} min-h-0 flex-1 flex-col border-white/10 lg:flex lg:min-h-screen lg:border-r`}
      >
        <header className="flex flex-wrap items-center gap-3 border-white/10 border-b px-4 py-4 lg:px-6 lg:py-5">
          <Sparkles className="text-[#d6f34a]" size={18} />
          <span className="font-medium">Criar com Atlas IA</span>
          <span className="ml-auto flex flex-wrap items-center gap-3 text-white/45 text-xs">
            <span>{creditBalance.toFixed(2)} créditos</span>
            {topups.map(pack => (
              <button
                className="rounded-full border border-[#d6f34a]/50 px-2 py-1 text-[#d6f34a]"
                disabled={busy}
                key={pack.credits}
                onClick={() => void topup(pack.credits)}
                title={`${pack.credits} créditos por ${pack.price.toLocaleString("pt-BR", { currency: "BRL", style: "currency" })}`}
                type="button"
              >
                +{pack.credits}
              </button>
            ))}
            <span className="hidden sm:inline">{site.name}</span>
          </span>
        </header>
        <div className="flex-1 space-y-5 overflow-auto p-4 lg:p-6">
          {messages.length === 0 && (
            <div className="mt-12 space-y-4">
              <h1 className="font-semibold text-3xl">
                Vamos construir seu site.
              </h1>
              <p className="text-white/55">
                Peça uma página, uma seção, cores, textos ou qualquer ajuste. A
                prévia atualiza a cada alteração.
              </p>
              <div className="space-y-2 text-sm text-white/65">
                <p>“Crie uma landing page para uma clínica de estética.”</p>
                <p>“Use azul-marinho e dourado, com botão para WhatsApp.”</p>
              </div>
            </div>
          )}
          {messages.map((m, i) =>
            m.role === "user" ? (
              <div
                className="ml-8 whitespace-pre-wrap rounded-2xl bg-white/10 p-4"
                key={`${m.role}-${i}`}
              >
                {m.content}
              </div>
            ) : (
              <div
                className="mr-4 space-y-2 rounded-2xl bg-[#1d1c1a] p-4 text-white/80"
                key={`${m.role}-${i}`}
              >
                {!!m.steps?.length && (
                  <ul className="space-y-1 text-white/55 text-xs">
                    {m.steps.map((step, j) => (
                      <li key={`${i}-${j}`}>✓ {step}</li>
                    ))}
                  </ul>
                )}
                {m.status && (
                  <p className="flex items-center gap-2 text-sm text-white/60">
                    <Loader className="size-4 animate-spin" />
                    {m.status}
                  </p>
                )}
                {m.content && (
                  <p className="whitespace-pre-wrap">{m.content}</p>
                )}
              </div>
            )
          )}
        </div>
        <div className="border-white/10 border-t p-4">
          <div className="flex items-end gap-2 rounded-2xl border border-white/15 bg-white/5 p-2">
            <textarea
              className="min-h-12 flex-1 resize-none bg-transparent px-2 py-2 outline-none placeholder:text-white/35"
              disabled={busy}
              onChange={e => setDraft(e.target.value)}
              onKeyDown={e => {
                if (e.key === "Enter" && !e.shiftKey) {
                  e.preventDefault();
                  void send();
                }
              }}
              placeholder="Descreva o que você quer mudar…"
              value={draft}
            />
            <button
              className="flex size-10 items-center justify-center rounded-xl bg-[#d6f34a] text-[#111110] disabled:opacity-40"
              disabled={busy || !draft.trim()}
              onClick={() => void send()}
              type="button"
            >
              <ArrowUp size={18} />
            </button>
          </div>
          <p className="mt-2 hidden text-center text-[11px] text-white/30 lg:block">
            Enter envia · Shift + Enter quebra linha
          </p>
        </div>
      </section>
      <section
        className={`${view === "preview" ? "block" : "hidden"} flex-1 overflow-auto bg-white lg:block`}
      >
        <div className="mx-auto min-h-full max-w-[1200px] bg-white shadow-2xl">
          <SiteRenderer path="/" site={site} skipFxRuntime />
        </div>
      </section>
    </main>
  );
}
