/** Conversa da Atlas IA: para onde vai quem escreveu o pedido sem estar logado, depois de entrar ou se cadastrar. */
export const AI_CREATOR_HREF = "/criador-de-sites/novo/ia";
/** A mesma tela inicial, aberta a visitantes. */
export const AI_CREATOR_PUBLIC_HREF = "/criar-com-ia";

const KEY = "atlas:ai-pending-prompt";
/** Tempo para se cadastrar e confirmar o e-mail; depois disso o pedido é esquecido. */
const MAX_AGE = 2 * 60 * 60 * 1000;

/**
 * Pedido escrito antes do login, ou `null`. Fica no `localStorage` (e não na sessão da aba) porque o link do e-mail de
 * confirmação abre outra aba.
 */
export function readPendingPrompt(): string | null {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) ?? "null");
    if (typeof saved?.prompt !== "string" || !saved.prompt.trim()) return null;
    return Date.now() - Number(saved.at) < MAX_AGE ? saved.prompt : null;
  } catch {
    return null;
  }
}

export function savePendingPrompt(prompt: string): void {
  try {
    localStorage.setItem(KEY, JSON.stringify({ at: Date.now(), prompt }));
  } catch {
    // Sem armazenamento (modo privado), a pessoa escreve de novo depois de entrar.
  }
}

/** Lê e apaga: cada pedido cria um projeto só. */
export function takePendingPrompt(): string | null {
  const prompt = readPendingPrompt();
  try {
    localStorage.removeItem(KEY);
  } catch {
    // Sem armazenamento não há o que apagar.
  }
  return prompt;
}
