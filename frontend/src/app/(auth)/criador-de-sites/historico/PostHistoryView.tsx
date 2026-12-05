"use client";

import {
  CircleCheck,
  FilePlus,
  History,
  Link2,
  Link as LinkIcon,
  type LucideIcon,
  Search,
  SearchX,
  Trash2,
  Type,
  UploadCloud,
} from "lucide-react";
import { usePathname, useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import {
  HISTORY_PERIODS,
  type HistoryEvent,
  type HistoryPeriod,
  type PostHistory,
} from "@/lib/site-builder/post-history-shared";

const ACT: Record<string, { c: string; icon: LucideIcon; label: string }> = {
  criado: { c: "#22c55e", icon: FilePlus, label: "Criado" },
  endereco: { c: "#f97316", icon: Link2, label: "Endereço" },
  excluido: { c: "#ef4444", icon: Trash2, label: "Excluído" },
  publicado: { c: "#3b82f6", icon: UploadCloud, label: "Publicado" },
  titulo: { c: "#a1a1aa", icon: Type, label: "Título" },
};
const actOf = (a: string) =>
  ACT[a] ?? { c: "#a1a1aa", icon: History, label: a };

const TIPS: Record<string, string> = {
  criado: "Post novo gravado no site ao salvar o editor.",
  endereco:
    "O endereço (slug) do post mudou. Links para o endereço antigo passam a dar 404.",
  excluido:
    "Post que existia no banco e saiu do site ao salvar. Com editor novo, foi exclusão feita na tela; com editor antigo, pode ter sido sobrescrita.",
  publicado:
    'Site publicado de novo no mesmo endereço ("Publicar"). Guarda quantos posts foram ao ar e os 15 mais novos.',
  titulo: "O título do post mudou. O registro guarda o título anterior.",
  todos: "Todos os registros do período, de todas as ações.",
};

const rgba = (hex: string, a: number) => {
  const n = Number.parseInt(hex.slice(1), 16);
  return `rgba(${n >> 16},${(n >> 8) & 255},${n & 255},${a})`;
};
const pill = (action: string) => {
  const c = actOf(action).c;
  return { background: rgba(c, 0.12), color: c };
};
const str = (v: unknown) => (typeof v === "string" ? v : "");
const recentesOf = (e: HistoryEvent): string[] =>
  Array.isArray(e.detail.recentes) ? (e.detail.recentes as string[]) : [];
const editorOf = (e: HistoryEvent) => str(e.detail.editor);

/** Último pedaço do link colado: `https://site.com/meu-post/?x=1` → `meu-post`. */
function slugFromLink(raw: string): string {
  return (
    raw
      .trim()
      .replace(/[?#].*$/, "")
      .replace(/\/+$/, "")
      .split("/")
      .pop()
      ?.toLowerCase() ?? ""
  );
}

function noteFor(e: HistoryEvent, all: HistoryEvent[]): string {
  const d = e.detail;
  if (e.action === "publicado") return `${d.posts ?? "?"} posts no ar`;
  if (e.action === "excluido")
    return editorOf(e) === "antigo"
      ? "Editor desatualizado: possível sobrescrita"
      : "Excluído na tela";
  if (e.action === "endereco") return `antes: /${str(d.de)}`;
  if (e.action === "titulo") return `antes: ${str(d.de)}`;
  const at = Date.parse(e.at);
  const dup = all.some(
    o =>
      o.action === "criado" &&
      o.id !== e.id &&
      o.title === e.title &&
      Math.abs(Date.parse(o.at) - at) < 5 * 60_000
  );
  return dup ? "Mesmo título criado duas vezes" : "";
}

function explainFor(e: HistoryEvent): string {
  const who = e.user.name;
  const editor = editorOf(e);
  if (e.action === "criado")
    return `${who} criou este post salvando o site com o editor ${editor || "—"}.`;
  if (e.action === "publicado")
    return `${who} publicou o site de novo no mesmo endereço. Foram ao ar ${e.detail.posts ?? "?"} posts. A lista abaixo é o que estava mais novo nesse momento; um post que some aparece como ausente entre duas publicações.`;
  if (e.action === "excluido")
    return editor === "antigo"
      ? "O post saiu do site num salvamento feito com um editor antigo (aberto antes da correção, sem recarregar). Pode ter sido sobrescrita, não exclusão intencional."
      : `${who} excluiu o post na tela do editor (editor novo). Foi uma exclusão intencional, não um editor desatualizado sobrescrevendo o site.`;
  if (e.action === "endereco")
    return `O endereço do post mudou de /${str(e.detail.de)} para /${e.slug}. Links para o endereço antigo passam a dar 404.`;
  return `O título do post mudou. Antes: “${str(e.detail.de)}”.`;
}

interface LinkResult {
  body: string;
  color: string;
  icon: LucideIcon;
  slug: string;
  steps: HistoryEvent[];
  title: string;
}

function resolveLink(
  raw: string,
  events: HistoryEvent[],
  current: PostHistory["current"],
  hasSite: boolean
): LinkResult | null {
  const slug = slugFromLink(raw);
  if (!slug) return null;
  const asc = (list: HistoryEvent[]) =>
    [...list].sort((a, b) => a.at.localeCompare(b.at));
  const lastPub = events.find(e => e.action === "publicado");
  const pubNote = lastPub
    ? ` Última publicação às ${lastPub.time} de ${lastPub.day.slice(0, 5)} (${lastPub.detail.posts ?? "?"} posts).`
    : "";
  const byPost = asc(events.filter(e => e.slug === slug));
  const renamed = asc(
    events.filter(e => e.action === "endereco" && str(e.detail.de) === slug)
  ).pop();
  const live = current.find(p => p.slug === slug);

  if (renamed && !live) {
    const steps = asc(events.filter(e => e.postId === renamed.postId));
    return {
      body: `${renamed.user.name} (${renamed.user.email}) trocou o endereço às ${renamed.time} de ${renamed.day.slice(0, 5)}. O link antigo dá 404; o post continua no ar em /${renamed.slug}.`,
      color: ACT.endereco?.c ?? "#f97316",
      icon: Link2,
      slug,
      steps,
      title: `Endereço trocado para /${renamed.slug}`,
    };
  }
  const last = byPost[byPost.length - 1];
  if (last?.action === "excluido" && !live) {
    const twin = events.find(
      e =>
        e.action === "criado" &&
        e.title === last.title &&
        e.postId !== last.postId &&
        current.some(p => p.slug === e.slug)
    );
    return {
      body:
        `${last.user.email}, editor ${editorOf(last) || "—"}.` +
        (twin
          ? ` Existe outro post com o mesmo título (/${twin.slug}) que continua no ar.`
          : ""),
      color: ACT.excluido?.c ?? "#ef4444",
      icon: Trash2,
      slug,
      steps: byPost,
      title: `Excluído às ${last.time} de ${last.day.slice(0, 5)} por ${last.user.name}`,
    };
  }
  if (live) {
    const inPub = lastPub ? recentesOf(lastPub).includes(slug) : false;
    return {
      body:
        `“${live.title}” existe no site.` +
        pubNote +
        (inPub
          ? " Ela incluía este endereço."
          : " Se o link dá 404, publique o site de novo."),
      color: ACT.criado?.c ?? "#22c55e",
      icon: CircleCheck,
      slug,
      steps: byPost,
      title: "Post está no site",
    };
  }
  if (byPost.length > 0)
    return {
      body: `Há registros deste endereço no período, mas ele não está no site agora.${pubNote}`,
      color: "#a1a1aa",
      icon: History,
      slug,
      steps: byPost,
      title: "Post não está no site",
    };
  return {
    body: hasSite
      ? "O post não está no site e não há registro dele no período. Ele pode ser anterior ao histórico, ter tido o endereço trocado antes, ou o link pode estar digitado diferente. Tente um período maior."
      : "Nenhum registro no período. Escolha o site no filtro acima para cruzar também com os posts que existem hoje.",
    color: "#a1a1aa",
    icon: SearchX,
    slug,
    steps: [],
    title: "Nenhum registro para esse endereço",
  };
}

const selectClass =
  "h-10 rounded-md border border-input bg-background px-3 text-sm";

export function PostHistoryView({
  history,
  period,
  siteId,
}: {
  history: PostHistory;
  period: HistoryPeriod;
  siteId: string | null;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const { current, events, sites, truncated } = history;
  const [action, setAction] = useState("todos");
  const [account, setAccount] = useState("todas");
  const [query, setQuery] = useState("");
  const [selId, setSelId] = useState<string | null>(null);
  const [linkQuery, setLinkQuery] = useState("");
  const [linkRaw, setLinkRaw] = useState("");

  const go = (next: { periodo?: string; site?: string }) => {
    const params = new URLSearchParams({
      periodo: period,
      site: siteId ?? "todos",
      ...next,
    });
    router.push(`${pathname}?${params}`);
  };

  const count = (a: string) =>
    a === "todos" ? events.length : events.filter(e => e.action === a).length;
  const oldest = events[events.length - 1];
  const lastPub = events.find(e => e.action === "publicado");
  const stats = [
    {
      a: "todos",
      hint: oldest
        ? `desde ${oldest.time.slice(0, 5)} de ${oldest.day.slice(0, 5)}`
        : "nenhum no período",
      icon: History,
      label: "Registros",
    },
    { a: "criado", hint: "posts novos", icon: FilePlus, label: "Criados" },
    {
      a: "publicado",
      hint: lastPub
        ? `${lastPub.detail.posts ?? "?"} posts no ar na última`
        : "nenhuma no período",
      icon: UploadCloud,
      label: "Publicações",
    },
    {
      a: "excluido",
      hint: `${events.filter(e => e.action === "excluido" && editorOf(e) === "antigo").length} por editor antigo`,
      icon: Trash2,
      label: "Exclusões",
    },
  ];
  const tabs = [
    "todos",
    "criado",
    "publicado",
    "excluido",
    "titulo",
    "endereco",
  ].filter(
    a =>
      a === "todos" ||
      ["criado", "publicado", "excluido"].includes(a) ||
      count(a) > 0
  );

  const accounts = useMemo(() => {
    const seen = new Map<string, HistoryEvent["user"]>();
    for (const e of events)
      if (!seen.has(e.user.key)) seen.set(e.user.key, e.user);
    return [...seen.entries()].sort((a, b) =>
      a[1].name.localeCompare(b[1].name, "pt-BR")
    );
  }, [events]);

  const q = query.trim().toLowerCase();
  const list = events.filter(
    e =>
      (action === "todos" || e.action === action) &&
      (account === "todas" || e.user.key === account) &&
      (!q ||
        (e.title ?? "").toLowerCase().includes(q) ||
        (e.slug ?? "").includes(q))
  );

  const sel = events.find(e => e.id === selId);
  const timeline = sel?.postId
    ? events
        .filter(e => e.postId === sel.postId)
        .sort((a, b) => a.at.localeCompare(b.at))
    : [];
  const prevPub =
    sel?.action === "publicado"
      ? events.find(e => e.action === "publicado" && e.at < sel.at)
      : undefined;
  const linkResult = linkRaw
    ? resolveLink(linkRaw, events, current, Boolean(siteId))
    : null;
  const periodLabel =
    HISTORY_PERIODS.find(p => p.value === period)?.label ?? "";

  let lastDay = "";
  return (
    <TooltipProvider delayDuration={150}>
      <div className="space-y-6 p-6 pb-16">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="font-bold text-3xl tracking-tight">
              Histórico dos posts
            </h1>
            <p className="mt-1 text-muted-foreground">
              Quem criou, excluiu, renomeou ou publicou cada post do Criador de
              Sites.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <select
              aria-label="Site"
              className={`${selectClass} min-w-[220px]`}
              onChange={e => go({ site: e.target.value })}
              value={siteId ?? "todos"}
            >
              {sites.map(s => (
                <option key={s.id} value={s.id}>
                  {s.label}
                </option>
              ))}
              <option value="todos">Todos os sites</option>
            </select>
            <select
              aria-label="Período"
              className={selectClass}
              onChange={e => go({ periodo: e.target.value })}
              value={period}
            >
              {HISTORY_PERIODS.map(p => (
                <option key={p.value} value={p.value}>
                  {p.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="grid grid-cols-[repeat(auto-fit,minmax(180px,1fr))] gap-4">
          {stats.map(s => {
            const color = s.a === "todos" ? undefined : actOf(s.a).c;
            const on = action === s.a && s.a !== "todos";
            return (
              <button
                className="rounded-lg border bg-card p-0 text-left shadow-sm transition-colors hover:border-zinc-500"
                key={s.a}
                onClick={() => setAction(on || s.a === "todos" ? "todos" : s.a)}
                style={on && color ? { borderColor: color } : undefined}
                type="button"
              >
                <div className="flex items-center justify-between px-6 pt-6 pb-2">
                  <span className="font-medium text-sm">{s.label}</span>
                  <s.icon
                    className="h-4 w-4 text-muted-foreground"
                    style={color ? { color } : undefined}
                  />
                </div>
                <div className="px-6 pb-5">
                  <div className="font-bold text-2xl">{count(s.a)}</div>
                  <div className="mt-0.5 text-muted-foreground text-xs">
                    {s.hint}
                  </div>
                </div>
              </button>
            );
          })}
        </div>

        <div className="rounded-lg border bg-card shadow-sm">
          <div className="space-y-1.5 p-6">
            <h3 className="flex items-center gap-2 font-semibold text-xl tracking-tight">
              <LinkIcon className="h-[18px] w-[18px]" />
              Investigar um post que sumiu
            </h3>
            <p className="text-muted-foreground text-sm">
              Cole o link do post. O histórico mostra se ele foi excluído,
              trocou de endereço ou se a última publicação o incluía.
            </p>
          </div>
          <div className="space-y-4 px-6 pb-6">
            <form
              className="flex flex-wrap gap-2"
              onSubmit={e => {
                e.preventDefault();
                setLinkRaw(linkQuery);
              }}
            >
              <Input
                className="min-w-[240px] flex-1"
                onChange={e => setLinkQuery(e.target.value)}
                placeholder="https://oalertacapital.com/nome-do-post/"
                value={linkQuery}
              />
              <Button type="submit">Cruzar com o histórico</Button>
            </form>
            {linkResult ? (
              <div
                className="flex flex-col gap-3 rounded-lg border bg-background p-4"
                style={{ borderColor: rgba(linkResult.color, 0.4) }}
              >
                <div className="flex items-start gap-3">
                  <linkResult.icon
                    className="mt-px h-5 w-5 shrink-0"
                    style={{ color: linkResult.color }}
                  />
                  <div className="flex min-w-0 flex-col gap-1">
                    <span className="font-semibold text-[15px]">
                      {linkResult.title}
                    </span>
                    <span className="text-muted-foreground text-sm">
                      {linkResult.body}
                    </span>
                    <span className="font-mono text-muted-foreground text-xs">
                      /{linkResult.slug}
                    </span>
                  </div>
                </div>
                {linkResult.steps.length > 0 ? (
                  <div className="flex flex-col gap-2.5 border-t pt-3">
                    {linkResult.steps.map(st => (
                      <button
                        className="grid grid-cols-[96px_96px_minmax(0,1fr)] items-center gap-3 text-left text-[13px]"
                        key={st.id}
                        onClick={() => setSelId(st.id)}
                        type="button"
                      >
                        <span className="font-mono text-muted-foreground">
                          {st.day.slice(0, 5)} {st.time.slice(0, 5)}
                        </span>
                        <span
                          className="justify-self-start rounded-full px-2.5 py-0.5 font-semibold text-xs"
                          style={pill(st.action)}
                        >
                          {actOf(st.action).label}
                        </span>
                        <span className="truncate">
                          {st.user.name} · editor {editorOf(st) || "—"}
                        </span>
                      </button>
                    ))}
                  </div>
                ) : null}
              </div>
            ) : null}
          </div>
        </div>

        <div className="rounded-lg border bg-card shadow-sm">
          <div className="flex flex-wrap items-end justify-between gap-4 p-6">
            <div className="space-y-1.5">
              <h3 className="font-semibold text-2xl leading-none tracking-tight">
                Registros
              </h3>
              <p className="text-muted-foreground text-sm">
                {list.length} de {events.length} registros · {periodLabel}
                {truncated ? " (só os mais novos)" : ""} · clique num registro
                para ver o detalhe
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <div className="relative">
                <Search className="absolute top-3 left-3 h-4 w-4 text-muted-foreground" />
                <Input
                  className="w-[240px] pl-9"
                  onChange={e => setQuery(e.target.value)}
                  placeholder="Buscar post ou endereço"
                  value={query}
                />
              </div>
              <select
                aria-label="Conta"
                className={selectClass}
                onChange={e => setAccount(e.target.value)}
                value={account}
              >
                <option value="todas">Todas as contas</option>
                {accounts.map(([key, u]) => (
                  <option key={key} value={key}>
                    {u.name} ({u.role.toLowerCase()})
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="flex flex-wrap gap-2 px-6 pb-4">
            {tabs.map(a => {
              const on = action === a;
              return (
                <Tooltip key={a}>
                  <TooltipTrigger asChild>
                    <button
                      className={`flex h-8 items-center gap-1.5 rounded-md border px-3 font-medium text-[13px] transition-colors hover:bg-muted hover:text-foreground ${
                        on
                          ? "border-zinc-500 bg-muted text-foreground"
                          : "text-muted-foreground"
                      }`}
                      onClick={() => setAction(a)}
                      type="button"
                    >
                      <span
                        className="h-2 w-2 rounded-full"
                        style={{
                          background: a === "todos" ? "#a1a1aa" : actOf(a).c,
                        }}
                      />
                      {a === "todos" ? "Todos" : actOf(a).label}
                      <span className="font-normal text-muted-foreground">
                        {count(a)}
                      </span>
                    </button>
                  </TooltipTrigger>
                  <TooltipContent className="max-w-[260px]" side="bottom">
                    {TIPS[a]}
                  </TooltipContent>
                </Tooltip>
              );
            })}
          </div>

          <div className="overflow-x-auto px-6 pb-6">
            <div className="min-w-[860px] text-sm">
              <div className="grid h-12 grid-cols-[112px_120px_minmax(220px,2.2fr)_minmax(200px,1.4fr)_minmax(220px,1.6fr)] items-center border-b font-medium text-muted-foreground">
                <div className="px-4">Horário</div>
                <div className="px-4">Ação</div>
                <div className="px-4">Post</div>
                <div className="px-4">Conta</div>
                <div className="px-4">Detalhe</div>
              </div>
              {list.map(e => {
                const dayStart = e.day !== lastDay;
                lastDay = e.day;
                const editor = editorOf(e);
                const risky = e.action === "excluido" && editor === "antigo";
                return (
                  <div key={e.id}>
                    {dayStart ? (
                      <div className="border-b px-4 pt-4 pb-2 font-medium text-muted-foreground text-xs uppercase tracking-wider">
                        {e.day} · {e.weekday}
                      </div>
                    ) : null}
                    <button
                      className="grid w-full cursor-pointer grid-cols-[112px_120px_minmax(220px,2.2fr)_minmax(200px,1.4fr)_minmax(220px,1.6fr)] items-center border-b text-left hover:bg-muted/50"
                      onClick={() => setSelId(e.id)}
                      style={
                        risky
                          ? { background: rgba(actOf(e.action).c, 0.05) }
                          : undefined
                      }
                      type="button"
                    >
                      <div className="px-4 py-3.5 font-mono text-[13px]">
                        {e.time}
                      </div>
                      <div className="px-4 py-3.5">
                        <span
                          className="inline-flex items-center rounded-full px-2.5 py-0.5 font-semibold text-xs"
                          style={pill(e.action)}
                        >
                          {actOf(e.action).label}
                        </span>
                      </div>
                      <div className="flex min-w-0 flex-col px-4 py-3.5">
                        <span className="truncate font-medium">
                          {e.action === "publicado"
                            ? "Site publicado"
                            : (e.title ?? "—")}
                        </span>
                        <span className="truncate font-mono text-muted-foreground text-xs">
                          {e.action === "publicado"
                            ? `${recentesOf(e).length} endereços mais novos registrados`
                            : `/${e.slug ?? ""}`}
                        </span>
                      </div>
                      <div className="flex min-w-0 flex-col px-4 py-3.5">
                        <span className="flex min-w-0 items-center gap-1.5 font-medium">
                          <span className="truncate">{e.user.name}</span>
                          <span className="shrink-0 rounded bg-muted px-1.5 font-medium text-[11px] text-muted-foreground">
                            {e.user.role}
                          </span>
                        </span>
                        <span className="truncate text-muted-foreground text-xs">
                          {e.user.email}
                        </span>
                      </div>
                      <div className="flex min-w-0 items-center gap-2 px-4 py-3.5">
                        {editor ? (
                          <span
                            className={`shrink-0 rounded border px-1.5 py-px font-medium text-[11px] ${
                              editor === "antigo"
                                ? "border-yellow-500/50 text-yellow-500"
                                : "text-muted-foreground"
                            }`}
                          >
                            editor {editor}
                          </span>
                        ) : null}
                        <span className="truncate text-[13px] text-muted-foreground">
                          {noteFor(e, events)}
                        </span>
                      </div>
                    </button>
                  </div>
                );
              })}
              {list.length === 0 ? (
                <div className="px-4 py-10 text-center text-muted-foreground">
                  Nenhum registro com esses filtros
                </div>
              ) : null}
            </div>
          </div>
        </div>
      </div>

      <Sheet onOpenChange={open => !open && setSelId(null)} open={!!sel}>
        <SheetContent className="w-full overflow-y-auto sm:max-w-[480px]">
          {sel ? (
            <>
              <SheetHeader className="space-y-2 text-left">
                <span
                  className="self-start rounded-full px-2.5 py-0.5 font-semibold text-xs"
                  style={pill(sel.action)}
                >
                  {actOf(sel.action).label}
                </span>
                <SheetTitle className="text-lg leading-snug">
                  {sel.action === "publicado"
                    ? "Site publicado"
                    : (sel.title ?? "—")}
                </SheetTitle>
                <SheetDescription>
                  {sel.day} às {sel.time} · {sel.user.name}
                </SheetDescription>
              </SheetHeader>
              <div className="mt-6 flex flex-col gap-6">
                <p className="text-sm leading-relaxed">{explainFor(sel)}</p>
                <div className="grid grid-cols-[110px_minmax(0,1fr)] gap-x-4 gap-y-2.5 text-sm">
                  <span className="text-muted-foreground">Quando</span>
                  <span>
                    {sel.day} às {sel.time}
                  </span>
                  <span className="text-muted-foreground">Conta</span>
                  <span className="break-words">
                    {sel.user.name} · {sel.user.email}
                  </span>
                  <span className="text-muted-foreground">Tipo de conta</span>
                  <span>{sel.user.role}</span>
                  <span className="text-muted-foreground">Editor</span>
                  <span>
                    {editorOf(sel)
                      ? `${editorOf(sel)}${editorOf(sel) === "antigo" ? " (aberto antes da correção, sem recarregar)" : ""}`
                      : "—"}
                  </span>
                  {sel.slug ? (
                    <>
                      <span className="text-muted-foreground">Endereço</span>
                      <span className="break-all font-mono">/{sel.slug}</span>
                      <span className="text-muted-foreground">post_id</span>
                      <span className="break-all font-mono">{sel.postId}</span>
                    </>
                  ) : null}
                  {sel.action === "publicado" ? (
                    <>
                      <span className="text-muted-foreground">Posts no ar</span>
                      <span>
                        {String(sel.detail.posts ?? "?")}
                        {prevPub
                          ? ` (antes: ${prevPub.detail.posts ?? "?"})`
                          : ""}
                      </span>
                    </>
                  ) : null}
                </div>

                {sel.action === "publicado" ? (
                  <div className="flex flex-col gap-2">
                    <span className="font-medium text-muted-foreground text-xs uppercase tracking-wider">
                      Posts mais novos nesta publicação
                    </span>
                    <div className="flex flex-col rounded-md border">
                      {recentesOf(sel).map(sl => {
                        const novo =
                          prevPub && !recentesOf(prevPub).includes(sl);
                        return (
                          <span
                            className="truncate border-b px-2.5 py-1.5 font-mono text-xs last:border-b-0"
                            key={sl}
                            style={{
                              color: novo ? "#22c55e" : undefined,
                            }}
                          >
                            /{sl}
                          </span>
                        );
                      })}
                    </div>
                  </div>
                ) : null}

                {timeline.length > 1 ? (
                  <div className="flex flex-col gap-2.5">
                    <span className="font-medium text-muted-foreground text-xs uppercase tracking-wider">
                      Histórico deste post
                    </span>
                    {timeline.map(t => (
                      <button
                        className={`grid grid-cols-[96px_92px_minmax(0,1fr)] items-center gap-2.5 rounded-md border px-2.5 py-2 text-left text-[13px] ${
                          t.id === sel.id ? "bg-muted" : ""
                        }`}
                        key={t.id}
                        onClick={() => setSelId(t.id)}
                        type="button"
                      >
                        <span className="font-mono text-muted-foreground">
                          {t.day.slice(0, 5)} {t.time.slice(0, 5)}
                        </span>
                        <span
                          className="justify-self-start rounded-full px-2 py-0.5 font-semibold text-[11px]"
                          style={pill(t.action)}
                        >
                          {actOf(t.action).label}
                        </span>
                        <span className="truncate">
                          {t.user.name} · editor {editorOf(t) || "—"}
                        </span>
                      </button>
                    ))}
                  </div>
                ) : null}

                <div className="flex flex-col gap-2">
                  <span className="font-medium text-muted-foreground text-xs uppercase tracking-wider">
                    Registro bruto (detail)
                  </span>
                  <pre className="whitespace-pre-wrap break-all rounded-md border bg-background p-3 font-mono text-muted-foreground text-xs leading-normal">
                    {JSON.stringify(
                      {
                        action: sel.action,
                        created_at: sel.at,
                        detail: sel.detail,
                        post_id: sel.postId,
                        slug: sel.slug,
                        title: sel.title,
                        user_id: sel.user.key,
                      },
                      null,
                      2
                    )}
                  </pre>
                </div>
              </div>
            </>
          ) : null}
        </SheetContent>
      </Sheet>
    </TooltipProvider>
  );
}
