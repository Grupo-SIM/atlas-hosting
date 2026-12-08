import type { User } from "@/lib/db/schema";
import { isMasterAdmin } from "@/lib/permissions/master";
import { getBuilderUser } from "@/lib/site-builder/access";

/**
 * Criador com IA (Atlas Créditos) em teste: só o admin master vê e usa. Vale para a página, a rota do chat, as
 * actions de assinatura e pacotes e o botão na galeria de templates. Para liberar a todos, troque a condição.
 */
export function canUseAiBuilder(user: Pick<User, "email" | "isAdmin">) {
  return isMasterAdmin(user);
}

/** Usuário do Criador de Sites que pode usar o Criador com IA, ou `null`. */
export async function getAiBuilderUser(): Promise<User | null> {
  const user = await getBuilderUser();
  return user && canUseAiBuilder(user) ? user : null;
}
