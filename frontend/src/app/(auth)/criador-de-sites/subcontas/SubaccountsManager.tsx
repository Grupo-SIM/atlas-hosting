"use client";

import {
  ACCESS_ROLES,
  type AccessRole,
  permissionLabel,
  SITE_PERMISSIONS,
  type SitePermission,
} from "@repo/site-builder/editor";
import { Lock, Pencil, Plus, Trash2, UserRound } from "lucide-react";
import { useRouter } from "next/navigation";
import { type FormEvent, useState, useTransition } from "react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ConfirmActionButton } from "@/components/ui/ConfirmActionButton";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { Granter, SubaccountRow } from "@/lib/site-builder/members";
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

const ROLE_LABEL: Record<AccessRole, string> = {
  admin: "Administrador",
  editor: "Editor",
  viewer: "Visualizador",
};

/** O que o usuário pode fazer, numa linha. */
function accessSummary(sub: SubaccountRow): string {
  if (sub.access.role === "admin") return "Faz tudo e gerencia usuários";
  if (sub.access.role === "viewer") return "Só vê";
  if (sub.access.permissions.length === 0) return "Nenhuma função marcada";
  return sub.access.permissions.map(permissionLabel).join(", ");
}

export default function SubaccountsManager({
  granter,
  principalId,
  sites,
  subaccounts,
}: {
  /** Quem está gerenciando (conta principal ou usuário da equipe): o formulário não oferece mais do que ele tem. */
  granter: Granter;
  principalId: string;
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
      const result = await removeSubaccountAction(principalId, sub.id);
      if (!result.ok) {
        toast.error(result.error);
        return;
      }
      toast.success(`${sub.name} removido(a) da equipe.`);
      router.refresh();
    });

  return (
    <div className="flex flex-col gap-4">
      {editing === "nova" ? (
        <SubaccountForm
          granter={granter}
          onDone={() => setEditing(null)}
          principalId={principalId}
          sites={sites}
          subaccount={null}
        />
      ) : (
        <div>
          <Button onClick={() => setEditing("nova")} type="button">
            <Plus className="size-4" />
            Novo usuário
          </Button>
        </div>
      )}

      {subaccounts.length === 0 && editing !== "nova" ? (
        <p
          className={`${CARD} text-center text-[color:var(--sbx-mute)] text-sm`}
        >
          Nenhum usuário ainda. Crie um para alguém da sua equipe trabalhar nos
          seus sites com o acesso que você escolher.
        </p>
      ) : null}

      {subaccounts.map(sub =>
        editing === sub.id ? (
          <SubaccountForm
            granter={granter}
            key={sub.id}
            onDone={() => setEditing(null)}
            principalId={principalId}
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
              <div className="flex flex-wrap items-center gap-2 font-medium">
                {sub.name}
                <Badge variant="secondary">{ROLE_LABEL[sub.access.role]}</Badge>
              </div>
              <span className="text-[13px] text-[color:var(--sbx-mute)]">
                {sub.email}
                {sub.existing ? " · conta vinculada" : ""}
              </span>
              <span className="text-[13px]">{accessSummary(sub)}</span>
              <span className="text-[13px] text-[color:var(--sbx-mute)]">
                {sub.siteIds.length === 0
                  ? "Nenhum site liberado"
                  : `Sites: ${
                      sub.siteIds.map(siteName).filter(Boolean).join(", ") ||
                      "de outra parte da equipe"
                    }`}
              </span>
            </div>
            {sub.manageable ? null : (
              <span className="flex items-center gap-1.5 text-[12px] text-[color:var(--sbx-mute)]">
                <Lock className="size-3.5" />
                {sub.self ? "Você" : "Só quem tem mais acesso altera"}
              </span>
            )}
            <div className="flex gap-2" hidden={!sub.manageable}>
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
                    ? `${sub.name} perde o acesso aos sites desta conta. A conta dele(a) continua normal. O que ele(a) fez continua nos sites.`
                    : `${sub.name} deixa de entrar e perde o acesso aos sites. O que ele(a) fez continua nos sites.`
                }
                disabled={pending}
                label="Remover usuário?"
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
  granter,
  onDone,
  principalId,
  sites,
  subaccount,
}: {
  granter: Granter;
  onDone: () => void;
  principalId: string;
  sites: Site[];
  subaccount: SubaccountRow | null;
}) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [name, setName] = useState(subaccount?.name ?? "");
  const [email, setEmail] = useState(subaccount?.email ?? "");
  const [password, setPassword] = useState("");
  const [chosen, setChosen] = useState<string[]>(subaccount?.siteIds ?? []);
  const [role, setRole] = useState<AccessRole>(
    subaccount?.access.role ?? "editor"
  );
  // Usuário novo começa como antes: Editor de posts (cria, edita e publica posts).
  const [perms, setPerms] = useState<SitePermission[]>(
    subaccount?.access.role === "editor"
      ? subaccount.access.permissions
      : ["posts", "publish"]
  );
  const owner = granter.role === "owner";
  const grantable = (p: SitePermission) =>
    owner || granter.permissions.includes(p);
  const roleAllowed = (r: AccessRole) =>
    r !== "admin" || owner || granter.role === "admin";
  const togglePerm = (p: SitePermission, on: boolean) =>
    setPerms(c => (on ? [...new Set([...c, p])] : c.filter(x => x !== p)));
  const creating = subaccount === null;
  // Conta que já existia e foi vinculada: nome, e-mail e senha são dela; aqui só os sites.
  const linked = subaccount?.existing === true;

  const toggle = (id: string, on: boolean) =>
    setChosen(c => (on ? [...c, id] : c.filter(x => x !== id)));

  const submit = (e: FormEvent) => {
    e.preventDefault();
    start(async () => {
      const input = {
        email,
        name,
        password,
        permissions: role === "editor" ? perms : [],
        role,
        siteIds: chosen,
      };
      const result = creating
        ? await createSubaccountAction(principalId, input)
        : await updateSubaccountAction(principalId, subaccount.id, input);
      if (!result.ok) {
        toast.error(result.error);
        return;
      }
      toast.success(
        !creating
          ? "Usuário salvo."
          : "linked" in result && result.linked
            ? `Conta de ${email} vinculada. Ela entra com o login dela e já tem o acesso escolhido nos sites marcados.`
            : `Usuário criado. ${name} já pode entrar com ${email} e a senha definida.`
      );
      onDone();
      router.refresh();
    });
  };

  return (
    <form className={`${CARD} flex flex-col gap-4`} onSubmit={submit}>
      <h2 className="font-medium text-lg">
        {creating ? "Novo usuário" : `Editar ${subaccount.name}`}
      </h2>
      {linked ? (
        <p className="text-[color:var(--sbx-mute)] text-sm">
          Conta que já existia no Atlas, vinculada à sua equipe: o nome, o
          e-mail ({subaccount?.email}) e a senha são dela. Aqui você escolhe só
          o nível de acesso e os sites.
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
        <legend className="mb-1 font-medium text-sm">Nível de acesso</legend>
        <div className="grid gap-2 sm:grid-cols-3">
          {ACCESS_ROLES.map(r => (
            <label
              className={`flex cursor-pointer flex-col gap-1 rounded-[10px] border p-3 text-sm ${
                role === r.key
                  ? "border-[color:var(--sbx-ink,#1d1c1a)] bg-[color:var(--sbx-card)]"
                  : "border-[color:var(--sbx-line-b)]"
              } ${roleAllowed(r.key) ? "" : "cursor-not-allowed opacity-50"}`}
              key={r.key}
            >
              <span className="flex items-center gap-2 font-medium">
                <input
                  checked={role === r.key}
                  disabled={!roleAllowed(r.key)}
                  name={`role-${subaccount?.id ?? "nova"}`}
                  onChange={() => setRole(r.key)}
                  type="radio"
                />
                {r.label}
              </span>
              <span className="text-[12px] text-[color:var(--sbx-mute)]">
                {r.desc}
              </span>
            </label>
          ))}
        </div>
      </fieldset>

      {role === "editor" ? (
        <fieldset className="flex flex-col gap-2">
          <legend className="mb-1 flex w-full flex-wrap items-center gap-2 font-medium text-sm">
            O que este usuário pode fazer
            <span className="flex gap-1">
              <Button
                onClick={() =>
                  setPerms(SITE_PERMISSIONS.map(p => p.key).filter(grantable))
                }
                size="sm"
                type="button"
                variant="ghost"
              >
                Marcar tudo
              </Button>
              <Button
                onClick={() =>
                  setPerms(
                    (["posts", "publish"] as SitePermission[]).filter(grantable)
                  )
                }
                size="sm"
                type="button"
                variant="ghost"
              >
                Só posts
              </Button>
              <Button
                onClick={() => setPerms([])}
                size="sm"
                type="button"
                variant="ghost"
              >
                Limpar
              </Button>
            </span>
          </legend>
          <div className="grid gap-2 sm:grid-cols-2">
            {SITE_PERMISSIONS.map(p => (
              <div
                className={`flex items-start gap-2 text-sm ${grantable(p.key) ? "" : "opacity-50"}`}
                key={p.key}
              >
                <Checkbox
                  checked={perms.includes(p.key)}
                  disabled={!grantable(p.key)}
                  id={`perm-${subaccount?.id ?? "nova"}-${p.key}`}
                  onCheckedChange={v => togglePerm(p.key, v === true)}
                />
                <Label
                  className="flex flex-col items-start gap-0.5"
                  htmlFor={`perm-${subaccount?.id ?? "nova"}-${p.key}`}
                >
                  <span>{p.label}</span>
                  <span className="font-normal text-[12px] text-[color:var(--sbx-mute)]">
                    {grantable(p.key)
                      ? p.desc
                      : "Você não tem este acesso para dar."}
                  </span>
                </Label>
              </div>
            ))}
          </div>
        </fieldset>
      ) : null}

      <fieldset className="flex flex-col gap-2">
        <legend className="mb-1 font-medium text-sm">
          Em quais sites ele(a) entra
        </legend>
        {sites.length === 0 ? (
          <p className="text-[color:var(--sbx-mute)] text-sm">
            {owner
              ? "Você ainda não tem sites. Crie um site primeiro."
              : "Nenhum site seu para liberar."}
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
          {pending ? "Salvando…" : creating ? "Criar usuário" : "Salvar"}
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
