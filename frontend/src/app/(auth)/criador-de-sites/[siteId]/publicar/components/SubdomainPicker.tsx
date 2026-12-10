"use client";

import { Check, ChevronsUpDown, Plus } from "lucide-react";
import { useState } from "react";
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { Skeleton } from "@/components/ui/skeleton";
import type { AccountSubdomain } from "@/lib/site-builder/account-subdomains";

/** Parte antes do domínio (mesma regra do servidor, `LABEL_RE` em `runPublish.ts`). */
const LABEL_RE = /^[a-z0-9](?:[a-z0-9-]{0,40}[a-z0-9])?$/;

const STATUS_LABEL: Record<AccountSubdomain["status"], string> = {
  in_use: "em uso",
  other_site: "outro site",
  this_site: "este site",
};

/**
 * Campo do subdomínio do domínio da conta: lista os que já existem no DNS (com o que cada um é) e aceita um novo
 * digitado na busca. `subdomains === null` = carregando (mostra o esqueleto).
 */
export default function SubdomainPicker({
  domain,
  onChange,
  subdomains,
  value,
}: {
  domain: string;
  onChange: (label: string) => void;
  subdomains: AccountSubdomain[] | null;
  value: string;
}) {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");

  if (subdomains === null)
    return (
      <Skeleton
        aria-label={`Carregando os subdomínios de ${domain}`}
        className="h-10 w-2/5 min-w-0 rounded-md"
      />
    );

  const typed = search.trim().toLowerCase();
  const canCreate =
    LABEL_RE.test(typed) && !subdomains.some(sub => sub.label === typed);
  const pick = (label: string) => {
    onChange(label);
    setSearch("");
    setOpen(false);
  };

  return (
    <Popover onOpenChange={setOpen} open={open}>
      <PopoverTrigger asChild>
        <button
          aria-expanded={open}
          aria-label="Subdomínio (opcional)"
          className="flex h-10 w-2/5 min-w-0 items-center justify-between gap-2 rounded-md border border-input bg-background px-3 text-left text-sm"
          role="combobox"
          type="button"
        >
          <span className={`truncate ${value ? "" : "text-muted-foreground"}`}>
            {value || "subdomínio (opcional)"}
          </span>
          <ChevronsUpDown className="size-4 shrink-0 opacity-50" />
        </button>
      </PopoverTrigger>
      <PopoverContent align="start" className="w-[340px] p-0">
        <Command>
          <CommandInput
            onValueChange={setSearch}
            placeholder="Buscar ou digitar um novo…"
            value={search}
          />
          <CommandList className="max-h-72">
            <CommandEmpty>
              {typed
                ? "Use só letras minúsculas, números e hífen, sem ponto."
                : "Nenhum subdomínio encontrado."}
            </CommandEmpty>
            <CommandGroup>
              {canCreate ? (
                <CommandItem onSelect={() => pick(typed)} value={`+${typed}`}>
                  <Plus className="size-4" />
                  Criar <strong>{typed}</strong>.{domain}
                </CommandItem>
              ) : null}
              <CommandItem
                keywords={["raiz", "sem subdomínio"]}
                onSelect={() => pick("")}
                value="__raiz__"
              >
                <Check
                  className={`size-4 ${value === "" ? "opacity-100" : "opacity-0"}`}
                />
                Sem subdomínio ({domain})
              </CommandItem>
            </CommandGroup>
            {subdomains.length > 0 ? (
              <CommandGroup heading={`Já existem em ${domain}`}>
                {subdomains.map(sub => (
                  <CommandItem
                    disabled={sub.status === "other_site"}
                    key={sub.host}
                    onSelect={() => pick(sub.label)}
                    title={
                      sub.status === "other_site"
                        ? "Já está com outro site do Atlas"
                        : `Aponta para ${sub.points}`
                    }
                    value={sub.label}
                  >
                    <Check
                      className={`size-4 ${value === sub.label ? "opacity-100" : "opacity-0"}`}
                    />
                    <span className="flex-1 truncate">{sub.label}</span>
                    <span
                      className={`text-xs ${
                        sub.status === "this_site"
                          ? "text-emerald-600 dark:text-emerald-400"
                          : sub.status === "in_use"
                            ? "text-amber-600 dark:text-amber-400"
                            : "text-muted-foreground"
                      }`}
                    >
                      {STATUS_LABEL[sub.status]}
                    </span>
                  </CommandItem>
                ))}
              </CommandGroup>
            ) : null}
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  );
}
