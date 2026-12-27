import type { User } from "@/lib/db/schema";
import { getBuilderUser } from "@/lib/site-builder/access";

/**
 * Criador com IA (Atlas Créditos): liberado para todo usuário do Criador de Sites — quem não é o admin master entra
 * nele direto pelo menu ("Criador de Sites" → conversa da Atlas IA). Vale para a página, a rota do chat, as actions
 * de assinatura e pacotes e o botão na galeria de templates. Para voltar a restringir, troque a condição (ex.:
 * `isMasterAdmin(user)`).
 */
export function canUseAiBuilder(_user: Pick<User, "email" | "isAdmin">) {
  return true;
}

/** Usuário do Criador de Sites que pode usar o Criador com IA, ou `null`. */
export async function getAiBuilderUser(): Promise<User | null> {
  const user = await getBuilderUser();
  return user && canUseAiBuilder(user) ? user : null;
}
