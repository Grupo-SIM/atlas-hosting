"use client";

import { Pencil, Plus, Trash2, UserRound } from "lucide-react";
import { useRouter } from "next/navigation";
import { type FormEvent, useState, useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { ConfirmActionButton } from "@/components/ui/ConfirmActionButton";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { SubaccountRow } from "@/lib/site-builder/members";
import {
  createSubaccountAction,
  removeSubaccountAction,
  updateSubaccountAction,
} from "./actions";

interface Site {
  id: string;
  name: string;
}

const CARD =
  "rounded-[14px] border border-[color:var(--sbx-line-b)] bg-[color:var(--sbx-card)] p-5";

export default function SubaccountsManager({
  sites,
  subaccounts,
}: {
  sites: Site[];
  subaccounts: SubaccountRow[];
}) {
  // `null` = formulário fechado; "nova" = criando; id = editando aquela subconta.
  const [editing, setEditing] = useState<string | null>(null);
  const router = useRouter();
  const [pending, start] = useTransition();
  const siteName = (id: string) => sites.find(s => s.id === id)?.name;

  const remove = (sub: SubaccountRow) =>
    start(async () => {
      const result = await removeSubaccountAction(sub.id);
      if (!result.ok) {
        toast.error(result.error);
        return;
      }
      toast.success(`Subconta de ${sub.name} removida.`);
      router.refresh();
    });

  return (
    <div className="flex flex-col gap-4">
      {editing === "nova" ? (
        <SubaccountForm
          onDone={() => setEditing(null)}
          sites={sites}
          subaccount={null}
        />
      ) : (
        <div>
          <Button onClick={() => setEditing("nova")} type="button">
            <Plus className="size-4" />
            Nova subconta
          </Button>
        </div>
      )}

      {subaccounts.length === 0 && editing !== "nova" ? (
        <p
          className={`${CARD} text-center text-[color:var(--sbx-mute)] text-sm`}
        >
          Nenhuma subconta ainda. Crie uma para alguém da sua equipe escrever
          posts nos seus sites.
        </p>
      ) : null}

      {subaccounts.map(sub =>
        editing === sub.id ? (
          <SubaccountForm
            key={sub.id}
            onDone={() => setEditing(null)}
            sites={sites}
            subaccount={sub}
          />
        ) : (
          <div
            className={`${CARD} flex flex-wrap items-start gap-4`}
            key={sub.id}
          >
            <UserRound className="mt-0.5 size-5 shrink-0 text-[color:var(--sbx-mute)]" />
            <div className="flex min-w-0 flex-1 flex-col gap-1">
              <span className="font-medium">{sub.name}</span>
              <span className="text-[13px] text-[color:var(--sbx-mute)]">
                {sub.email}
                {sub.existing ? " · conta vinculada" : ""}
              </span>
              <span className="text-[13px]">
                {sub.siteIds.length === 0
                  ? "Nenhum site liberado"
                  : `Posta em: ${sub.siteIds
                      .map(siteName)
                      .filter(Boolean)
                      .join(", ")}`}
              </span>
            </div>
            <div className="flex gap-2">
              <Button
                disabled={pending}
                onClick={() => setEditing(sub.id)}
                size="sm"
                type="button"
                variant="outline"
              >
                <Pencil className="size-3.5" />
                Editar
              </Button>
              <ConfirmActionButton
                confirmation={
                  sub.existing
                    ? `${sub.name} deixa de postar nos seus sites. A conta dela continua normal. Os posts que ela fez continuam nos sites.`
                    : `A subconta de ${sub.name} deixa de entrar e perde o acesso aos sites. Os posts que ela fez continuam nos sites.`
                }
                disabled={pending}
                label="Remover subconta?"
                onConfirm={() => remove(sub)}
                size="sm"
                variant="outline"
              >
                <Trash2 className="size-3.5" />
                Remover
              </ConfirmActionButton>
            </div>
          </div>
        )
      )}
    </div>
  );
}

function SubaccountForm({
  onDone,
  sites,
  subaccount,
}: {
  onDone: () => void;
  sites: Site[];
  subaccount: SubaccountRow | null;
}) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [name, setName] = useState(subaccount?.name ?? "");
  const [email, setEmail] = useState(subaccount?.email ?? "");
  const [password, setPassword] = useState("");
  const [chosen, setChosen] = useState<string[]>(subaccount?.siteIds ?? []);
  const creating = subaccount === null;
  // Conta que já existia e foi vinculada: nome, e-mail e senha são dela; aqui só os sites.
  const linked = subaccount?.existing === true;

  const toggle = (id: string, on: boolean) =>
    setChosen(c => (on ? [...c, id] : c.filter(x => x !== id)));

  const submit = (e: FormEvent) => {
    e.preventDefault();
    start(async () => {
      const input = { email, name, password, siteIds: chosen };
      const result = creating
        ? await createSubaccountAction(input)
        : await updateSubaccountAction(subaccount.id, input);
      if (!result.ok) {
        toast.error(result.error);
        return;
      }
      toast.success(
        !creating
          ? "Subconta salva."
          : "linked" in result && result.linked
            ? `Conta de ${email} vinculada. Ela entra com o login dela e já pode postar nos sites marcados.`
            : `Subconta criada. ${name} já pode entrar com ${email} e a senha definida.`
      );
      onDone();
      router.refresh();
    });
  };

  return (
    <form className={`${CARD} flex flex-col gap-4`} onSubmit={submit}>
      <h2 className="font-medium text-lg">
        {creating ? "Nova subconta" : `Editar ${subaccount.name}`}
      </h2>
      {linked ? (
        <p className="text-[color:var(--sbx-mute)] text-sm">
          Conta que já existia no Atlas, vinculada como subconta: o nome, o
          e-mail ({subaccount?.email}) e a senha são dela. Aqui você escolhe só
          em quais sites ela pode postar.
        </p>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="sub-name">Nome</Label>
            <Input
              autoComplete="off"
              id="sub-name"
              maxLength={120}
              onChange={e => setName(e.target.value)}
              value={name}
            />
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="sub-email">E-mail (é o login)</Label>
            <Input
              autoComplete="off"
              id="sub-email"
              maxLength={200}
              onChange={e => setEmail(e.target.value)}
              required
              type="email"
              value={email}
            />
          </div>
          <div className="flex flex-col gap-1.5 sm:col-span-2">
            <Label htmlFor="sub-password">
              {creating ? "Senha" : "Nova senha (deixe vazio para manter)"}
            </Label>
            <Input
              autoComplete="new-password"
              id="sub-password"
              maxLength={128}
              onChange={e => setPassword(e.target.value)}
              type="password"
              value={password}
            />
            <small className="text-[color:var(--sbx-mute)] text-xs">
              {creating
                ? "Mínimo de 8 caracteres; a pessoa entra direto, sem confirmar o e-mail. Se o e-mail já tem conta no Atlas, a conta dela é vinculada (nome e senha não mudam, e a senha daqui é ignorada)."
                : "Mínimo de 8 caracteres. Trocar a senha desconecta a pessoa."}
            </small>
          </div>
        </div>
      )}

      <fieldset className="flex flex-col gap-2">
        <legend className="mb-1 font-medium text-sm">
          Em quais sites ela pode postar
        </legend>
        {sites.length === 0 ? (
          <p className="text-[color:var(--sbx-mute)] text-sm">
            Você ainda não tem sites. Crie um site primeiro.
          </p>
        ) : (
          sites.map(site => (
            <div className="flex items-center gap-2 text-sm" key={site.id}>
              <Checkbox
                checked={chosen.includes(site.id)}
                id={`sub-site-${site.id}`}
                onCheckedChange={v => toggle(site.id, v === true)}
              />
              <Label htmlFor={`sub-site-${site.id}`}>{site.name}</Label>
            </div>
          ))
        )}
      </fieldset>

      <div className="flex gap-2">
        <Button disabled={pending} type="submit">
          {pending ? "Salvando…" : creating ? "Criar subconta" : "Salvar"}
        </Button>
        <Button
          disabled={pending}
          onClick={onDone}
          type="button"
          variant="outline"
        >
          Cancelar
        </Button>
      </div>
    </form>
  );
}
