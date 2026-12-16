import { isWordpressTemplate } from "@repo/site-builder";
import type { User } from "@/lib/db/schema";
import { isMasterAdmin } from "@/lib/permissions/master";

/**
 * Modo Dev tem dois lados: os templates dos clientes (quem tem "Editar templates") e os templates do WordPress (cópias
 * `wp-…`, para sites importados), que só o admin master edita. Vale para abrir o editor, salvar, buscar a versão nova,
 * publicar, descartar, sincronizar fotos e entrar na sala dos cursores.
 */
export function mayEditTemplate(
  user: Pick<User, "email" | "isAdmin">,
  templateId: string
): boolean {
  return !isWordpressTemplate(templateId) || isMasterAdmin(user);
}
