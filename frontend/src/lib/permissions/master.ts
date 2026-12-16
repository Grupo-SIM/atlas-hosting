import type { User } from "@/lib/db/schema";

/** Admin master (Lucas): único que libera a edição de templates para outras pessoas. */
export const MASTER_ADMIN_EMAIL = "contatosimintermediacoes@gmail.com";

/** Precisa ser admin **e** ter este e-mail: perder um dos dois tira os poderes de master. */
export function isMasterAdmin(user: Pick<User, "email" | "isAdmin">): boolean {
  return (
    user.isAdmin === true &&
    user.email.trim().toLowerCase() === MASTER_ADMIN_EMAIL
  );
}

/**
 * Pessoas que, nos **templates**, valem como o admin master (lista do Lucas, 16/12/2026): entram no Criador de Sites e no
 * modo Dev com os dois lados — templates dos clientes e templates do WordPress (cópias `wp-…`). Não ganham os outros
 * poderes do master (conceder permissões, créditos de IA, cursores ao vivo, sites de clientes). Para incluir alguém,
 * acrescente o e-mail aqui.
 */
export const TEMPLATE_MASTER_EMAILS: readonly string[] = [
  "contatoflmidia@gmail.com",
  "brenohslima2@gmail.com",
  "hyoretsu@gmail.com",
  "nerdsolucoes.ac@gmail.com",
];

/** Admin master dos templates: o master (`isMasterAdmin`) ou um e-mail de `TEMPLATE_MASTER_EMAILS`. */
export function isTemplateMaster(
  user: Pick<User, "email" | "isAdmin">
): boolean {
  return (
    isMasterAdmin(user) ||
    TEMPLATE_MASTER_EMAILS.includes(user.email?.trim().toLowerCase() ?? "")
  );
}
