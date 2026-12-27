"use client";

import { Info, Loader, MousePointer2, Search, X } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { QuickActionCard } from "@/components/dashboard/QuickActions";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import type { LiveCursorsMode } from "@/lib/site-builder/live-cursors";
import {
  getLiveCursors,
  type LiveCursorUser,
  saveLiveCursors,
  searchLiveCursorUsers,
} from "../live-cursors-actions";

const MODES: { label: string; value: LiveCursorsMode }[] = [
  { label: "Desligado", value: "off" },
  { label: "Todos", value: "all" },
  { label: "Só alguns", value: "some" },
];

const HELP = [
  "Quem edita o mesmo site ou template ao mesmo tempo vê o cursor dos outros, como no Figma.",
  "Cada pessoa tem uma cor sorteada. Admins do Atlas aparecem como “Anônimo”; clientes e equipe, com o nome.",
  "Quando dois cursores se encostam, aparece uma palma.",
  "Liga e desliga na hora para quem já está com o editor aberto.",
  "Em “Só alguns”, você participa sempre.",
];

const row =
  "flex w-full items-center justify-between gap-3 rounded-[10px] border border-[color:var(--sbx-line)] bg-[color:var(--sbx-card)] px-3.5 py-2 text-left text-sm";

/** Card do painel /admin, só para o admin master: liga os cursores ao vivo do editor para todos, só para algumas pessoas, ou desliga. */
export default function LiveCursorsModal() {
  const [open, setOpen] = useState(false);
  const [mode, setMode] = useState<LiveCursorsMode>("off");
  const [users, setUsers] = useState<LiveCursorUser[]>([]);
  const [saved, setSaved] = useState<{ ids: string; mode: LiveCursorsMode }>({
    ids: "",
    mode: "off",
  });
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [query, setQuery] = useState("");
  const [found, setFound] = useState<LiveCursorUser[]>([]);
  const [searching, setSearching] = useState(false);
  const [error, setError] = useState("");
  const ticket = useRef(0);

  const idsKey = (list: LiveCursorUser[]) =>
    list
      .map(u => u.id)
      .sort()
      .join(",");

  useEffect(() => {
    if (!open) return;
    setLoading(true);
    setError("");
    void getLiveCursors().then(result => {
      setLoading(false);
      if (!result.ok) return setError(result.error);
      setMode(result.mode);
      setUsers(result.users);
      setSaved({ ids: idsKey(result.users), mode: result.mode });
    });
  }, [open]);

  const search = useCallback(async (term: string) => {
    const mine = ++ticket.current;
    if (term.trim().length < 2) {
      setFound([]);
      setSearching(false);
      return;
    }
    setSearching(true);
    const result = await searchLiveCursorUsers(term);
    if (mine !== ticket.current) return;
    setSearching(false);
    if (result.ok) setFound(result.rows);
    else setError(result.error);
  }, []);

  useEffect(() => {
    const t = setTimeout(() => void search(query), 250);
    return () => clearTimeout(t);
  }, [query, search]);

  const changed = mode !== saved.mode || idsKey(users) !== saved.ids;

  async function save() {
    setSaving(true);
    setError("");
    const result = await saveLiveCursors(
      mode,
      users.map(u => u.id)
    );
    setSaving(false);
    if (!result.ok) return setError(result.error);
    setSaved({ ids: idsKey(users), mode });
    toast.success(
      mode === "off"
        ? "Cursores ao vivo desligados."
        : mode === "all"
          ? "Cursores ao vivo ligados para todos."
          : "Cursores ao vivo ligados para as pessoas escolhidas."
    );
  }

  return (
    <>
      <QuickActionCard
        gradient="from-zinc-500 to-zinc-700"
        Icon={MousePointer2}
        onClick={() => setOpen(true)}
        pattern="grid"
        subtitle="Escolha quem vê o cursor dos outros ao editar junto"
        title="Cursores ao vivo"
      />
      <Dialog onOpenChange={setOpen} open={open}>
        <DialogContent className="w-[calc(100vw-32px)] max-w-[480px] gap-4 rounded-2xl bg-[color:var(--sbx-bg)] p-6 text-[color:var(--sbx-ink)] [&>*]:min-w-0">
          <DialogHeader className="flex-row items-center gap-2 space-y-0 text-left">
            <DialogTitle className="font-medium text-xl tracking-[-0.02em]">
              Cursores ao vivo
            </DialogTitle>
            <Popover>
              <PopoverTrigger
                aria-label="Como funciona"
                className="text-[color:var(--sbx-mute)] hover:text-[color:var(--sbx-ink)]"
              >
                <Info className="size-4" />
              </PopoverTrigger>
              <PopoverContent className="w-80 text-[13px]">
                <ul className="flex list-disc flex-col gap-1.5 pl-4">
                  {HELP.map(line => (
                    <li key={line}>{line}</li>
                  ))}
                </ul>
              </PopoverContent>
            </Popover>
          </DialogHeader>

          {loading ? (
            <Loader className="mx-auto my-6 size-5 animate-spin" />
          ) : (
            <>
              <div className="grid grid-cols-3 gap-1 rounded-full border border-[color:var(--sbx-line)] bg-[color:var(--sbx-card)] p-1">
                {MODES.map(m => (
                  <button
                    aria-pressed={mode === m.value}
                    className={`rounded-full px-3 py-1.5 text-[13px] ${
                      mode === m.value
                        ? "bg-[#d6f34a] font-medium text-[#1d1c1a]"
                        : "text-[color:var(--sbx-mute)]"
                    }`}
                    key={m.value}
                    onClick={() => setMode(m.value)}
                    type="button"
                  >
                    {m.label}
                  </button>
                ))}
              </div>

              {mode === "some" ? (
                <div className="flex flex-col gap-2.5">
                  <label className="flex h-10 items-center gap-2 rounded-full border border-[color:var(--sbx-line)] bg-[color:var(--sbx-card)] px-3.5">
                    <Search className="size-[15px] text-[color:var(--sbx-faint)]" />
                    <input
                      className="flex-1 border-0 bg-transparent text-sm outline-none placeholder:text-[color:var(--sbx-faint)]"
                      onChange={e => setQuery(e.target.value)}
                      placeholder="Adicionar pessoa (nome ou e-mail)..."
                      value={query}
                    />
                    {searching ? (
                      <Loader className="size-4 animate-spin" />
                    ) : null}
                  </label>
                  {found.length > 0 ? (
                    <div className="flex max-h-[28vh] flex-col gap-1.5 overflow-auto">
                      {found.map(u => {
                        const picked = users.some(x => x.id === u.id);
                        return (
                          <button
                            className={row}
                            disabled={picked}
                            key={u.id}
                            onClick={() => {
                              setUsers(list => [...list, u]);
                              setQuery("");
                              setFound([]);
                            }}
                            type="button"
                          >
                            <Person user={u} />
                            <span className="shrink-0 text-[color:var(--sbx-mute)] text-xs">
                              {picked ? "Adicionado" : "Adicionar"}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  ) : null}
                  <div className="flex max-h-[30vh] flex-col gap-1.5 overflow-auto">
                    {users.map(u => (
                      <div className={row} key={u.id}>
                        <Person user={u} />
                        <button
                          aria-label={`Tirar ${u.name}`}
                          className="shrink-0 rounded-full p-1 text-[color:var(--sbx-mute)] hover:text-[color:var(--sbx-ink)]"
                          onClick={() =>
                            setUsers(list => list.filter(x => x.id !== u.id))
                          }
                          type="button"
                        >
                          <X className="size-[14px]" />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              ) : null}
            </>
          )}

          {error ? (
            <p className="text-[13px] text-destructive">{error}</p>
          ) : null}

          <div className="flex justify-end">
            <button
              className="flex items-center gap-1.5 rounded-full bg-[#d6f34a] px-[18px] py-2.5 font-medium text-[#1d1c1a] text-sm disabled:opacity-50"
              disabled={loading || saving || !changed}
              onClick={() => void save()}
              type="button"
            >
              {saving ? <Loader className="size-4 animate-spin" /> : null}
              Salvar
            </button>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}

function Person({ user }: { user: LiveCursorUser }) {
  return (
    <div className="flex min-w-0 flex-col gap-0.5">
      <span className="truncate font-medium">
        {user.name}
        {user.isAdmin ? (
          <span className="ml-1.5 font-normal text-[color:var(--sbx-mute)] text-xs">
            · aparece como Anônimo
          </span>
        ) : null}
      </span>
      <span className="truncate text-[color:var(--sbx-mute)] text-xs">
        {user.email}
      </span>
    </div>
  );
}
