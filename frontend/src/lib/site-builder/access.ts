import { notFound } from "next/navigation";
import { getRealUser, getUser } from "@/lib/auth";
import type { User } from "@/lib/db/schema";

export const FORBIDDEN_MESSAGE =
  "Recurso disponível apenas para usuários autorizados.";

const SITE_BUILDER_ALLOWED_EMAIL = "brenohslima@gmail.com";

import { hasAreaAccess, loadTeamAccess } from "@/lib/permissions/access";
import { isMasterAdmin, isTemplateMaster } from "@/lib/permissions/master";

export { isMasterAdmin };

export function canAccessSiteBuilder(
  user: Pick<User, "email" | "isAdmin">
): boolean {
  return (
    user.isAdmin ||
    user.email.trim().toLowerCase() === SITE_BUILDER_ALLOWED_EMAIL
  );
}

/**
 * Hospedagem na VM do Atlas é gratuita só com `SITE_BUILDER_HOSTING_FREE=true`
 * (variável de ambiente, configurável no Komodo). Vale para todos, inclusive
 * admins e a conta autorizada — liga/desliga sem precisar de deploy.
 */
export function hasComplimentaryAtlasHosting(): boolean {
  return process.env.SITE_BUILDER_HOSTING_FREE?.trim().toLowerCase() === "true";
}

/**
 * Esta conta usa o Criador de Sites: todo cliente comum usa (a home leva ao Criador com IA); conta com acesso de equipe
 * só com permissão (templates, ou a área "Criador de Sites").
 */
export async function mayUseBuilder(user: User): Promise<boolean> {
  if (canAccessSiteBuilder(user)) return true;
  // Admins master dos templates (lista em `TEMPLATE_MASTER_EMAILS`) entram para usar o modo Dev.
  if (isTemplateMaster(user)) return true;
  if (!(await loadTeamAccess(user.id))) return true;
  // Quem o admin master liberou para editar templates entra no Criador de Sites (galeria e editor do template), e
  // quem recebeu a área "Criador de Sites" usa o Criador com a própria conta.
  if (await hasAreaAccess(user, "admin_templates", "view")) return true;
  return await hasAreaAccess(user, "client_site_builder", "view");
}

/**
 * O menu "Criador de Sites" para esta conta:
 * - `aiBuilderHome`: o item abre a conversa da Atlas IA (padrão do cliente comum).
 * - `aiBuilderItem`: o item abre o criador em blocos (lista de sites / galeria) e ganha um item próprio "Criador com
 *   IA" ao lado. Vale para o admin master, para a subconta "só posts" (que só abre os sites liberados) e para a conta
 *   de equipe que recebeu a área "Criador de Sites" ou "Editar templates" — a permissão marcada em Usuários.
 */
export function builderNavigation(input: {
  builder: boolean;
  grantedArea: boolean;
  master: boolean;
  subaccount: boolean;
}): { aiBuilderHome: boolean; aiBuilderItem: boolean } {
  if (!input.builder || input.subaccount) {
    return { aiBuilderHome: false, aiBuilderItem: false };
  }
  if (input.master || input.grantedArea) {
    return { aiBuilderHome: false, aiBuilderItem: true };
  }
  return { aiBuilderHome: true, aiBuilderItem: false };
}

/**
 * Quem usa o Criador de Sites neste pedido. Normalmente é o usuário da sessão; quando um admin está dentro da conta
 * de um cliente ("Acessar como cliente"), é o cliente: "Meus sites" mostra os sites dele (e não os do admin), e só abre
 * se a conta dele tem acesso, como no que ele mesmo veria. Devolve `null` quando a conta não pode usar o Criador.
 */
export async function pickBuilderUser(
  real: User,
  effective: User,
  allowed: (user: User) => Promise<boolean>
): Promise<User | null> {
  const acting = effective.id === real.id ? real : effective;
  return (await allowed(acting)) ? acting : null;
}

/**
 * Este é o único ponto que decide o acesso ao Criador de Sites.
 * A regra está em `mayUseBuilder`, que o layout do painel também usa para mostrar o item no menu.
 * Dentro da conta de um cliente (impersonação), vale a conta do cliente, não a do admin.
 */
export async function getBuilderUser(): Promise<User | null> {
  const real = await getRealUser();
  // Só admin impersona; para os demais a sessão já é a conta que vale.
  const effective = real.isAdmin ? await getUser() : real;
  return pickBuilderUser(real, effective, mayUseBuilder);
}

/** Para páginas: quem não é admin vê 404, como se a rota não existisse. */
export async function requireBuilderUser(): Promise<User> {
  const user = await getBuilderUser();
  if (!user) notFound();
  return user;
}

/**
 * Quem pode editar os templates de demonstração (modo Dev): o admin master e quem ele liberou (permissão "Editar
 * templates"). Usuário real, ignora impersonação; `null` para os demais.
 */
export async function getTemplateEditor(): Promise<User | null> {
  const user = await getRealUser();
  if (isTemplateMaster(user)) return user;
  return (await hasAreaAccess(user, "admin_templates", "edit")) ? user : null;
}

/** Para a página do editor de templates: quem não pode editar vê 404. */
export async function requireTemplateEditor(): Promise<User> {
  const user = await getTemplateEditor();
  if (!user) notFound();
  return user;
}

/**
 * Templates do WordPress (cópias para sites importados, ids `wp-…`): só os admins master dos templates (o Lucas e a lista
 * `TEMPLATE_MASTER_EMAILS`) os veem, usam e editam. Quem só tem "Editar templates" fica com os templates dos clientes;
 * os demais admins e clientes não os veem.
 */
export async function canUseWordpressTemplates(user: User): Promise<boolean> {
  return isTemplateMaster(user);
}
