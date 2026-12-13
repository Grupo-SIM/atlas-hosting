"use client";

import { Loader, Search, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { creditsLabel } from "@/lib/site-builder/ai/pricing";
import { addUserCredits, type CreditUser, searchCreditUsers } from "./actions";
import { ADMIN_GRANT_MAX } from "./limits";

/** Escolhe a conta, digita a quantidade e adiciona. */
export default function AddCreditsForm() {
  const [query, setQuery] = useState("");
  const [found, setFound] = useState<CreditUser[] | null>(null);
  const [searching, setSearching] = useState(false);
  const [user, setUser] = useState<CreditUser | null>(null);
  const [amount, setAmount] = useState("");
  const [saving, setSaving] = useState(false);
  const ticket = useRef(0);
  /** Um por pedido: se a resposta se perder, tentar de novo não credita duas vezes. */
  const requestId = useRef("");

  useEffect(() => {
    const mine = ++ticket.current;
    if (query.trim().length < 2) {
      setFound(null);
      setSearching(false);
      return;
    }
    setSearching(true);
    const timer = setTimeout(async () => {
      const result = await searchCreditUsers(query).catch(() => ({
        error: "Não foi possível buscar os usuários.",
        ok: false as const,
      }));
      if (mine !== ticket.current) return;
      setSearching(false);
      if (result.ok) setFound(result.rows);
      else toast.error(result.error);
    }, 250);
    return () => clearTimeout(timer);
  }, [query]);

  const change = (patch: { amount?: string; user?: CreditUser | null }) => {
    requestId.current = "";
    if (patch.amount !== undefined) setAmount(patch.amount);
    if (patch.user !== undefined) setUser(patch.user);
  };

  const credits = Number(amount);
  const valid = credits >= 1 && credits <= ADMIN_GRANT_MAX;

  const submit = async () => {
    if (!(user && valid) || saving) return;
    setSaving(true);
    requestId.current ||= crypto.randomUUID();
    const result = await addUserCredits({
      credits,
      requestId: requestId.current,
      userId: user.id,
    }).catch(() => ({
      error: "A conexão falhou. Tente de novo.",
      ok: false as const,
    }));
    setSaving(false);
    if (!result.ok) {
      toast.error(result.error);
      return;
    }
    toast.success(
      `${creditsLabel(credits)} na conta de ${user.name}. Saldo: ${creditsLabel(result.balance)}.`
    );
    change({ amount: "", user: { ...user, balance: result.balance } });
  };

  return (
    <form
      className="grid gap-4 md:grid-cols-[1fr_200px_auto] md:items-end"
      onSubmit={e => {
        e.preventDefault();
        void submit();
      }}
    >
      <div className="min-w-0 space-y-2">
        <Label htmlFor="credit-user">Usuário</Label>
        {user ? (
          <div className="flex h-10 items-center gap-3 rounded-md border px-3 text-sm">
            <span className="min-w-0 flex-1 truncate">
              {user.name}{" "}
              <span className="text-muted-foreground">{user.email}</span>
            </span>
            <span className="shrink-0 text-muted-foreground text-xs">
              {creditsLabel(user.balance)}
            </span>
            <button
              aria-label="Trocar de usuário"
              className="shrink-0 text-muted-foreground hover:text-foreground"
              disabled={saving}
              onClick={() => change({ user: null })}
              type="button"
            >
              <X className="size-4" />
            </button>
          </div>
        ) : (
          <div className="relative">
            <Search className="pointer-events-none absolute top-3 left-3 size-4 text-muted-foreground" />
            <Input
              autoComplete="off"
              className="pl-9"
              id="credit-user"
              onChange={e => setQuery(e.target.value)}
              placeholder="Nome ou e-mail"
              value={query}
            />
            {searching && (
              <Loader className="absolute top-3 right-3 size-4 animate-spin text-muted-foreground" />
            )}
            {found && (
              <ul className="absolute top-full left-0 z-20 mt-1 max-h-72 w-full overflow-auto rounded-md border bg-popover p-1 text-popover-foreground shadow-md">
                {found.length === 0 && (
                  <li className="px-3 py-2 text-muted-foreground text-sm">
                    Nenhum usuário encontrado.
                  </li>
                )}
                {found.map(u => (
                  <li key={u.id}>
                    <button
                      className="flex w-full items-center gap-3 rounded px-3 py-2 text-left text-sm hover:bg-accent"
                      onClick={() => {
                        change({ user: u });
                        setQuery("");
                      }}
                      type="button"
                    >
                      <span className="min-w-0 flex-1">
                        <span className="block truncate">{u.name}</span>
                        <span className="block truncate text-muted-foreground text-xs">
                          {u.email}
                        </span>
                      </span>
                      <span className="shrink-0 text-muted-foreground text-xs">
                        {creditsLabel(u.balance)}
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}
      </div>
      <div className="space-y-2">
        <Label htmlFor="credit-amount">Créditos</Label>
        <Input
          id="credit-amount"
          inputMode="numeric"
          maxLength={5}
          onChange={e => change({ amount: e.target.value.replace(/\D/g, "") })}
          placeholder="Ex.: 50"
          value={amount}
        />
      </div>
      <Button disabled={!(user && valid) || saving} type="submit">
        {saving && <Loader className="mr-2 size-4 animate-spin" />}
        Adicionar créditos
      </Button>
    </form>
  );
}
