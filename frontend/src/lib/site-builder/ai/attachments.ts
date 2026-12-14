/**
 * Imagens anexadas no chat do "Criar com Atlas IA". Cada uma fica na biblioteca da conta, e o endereço vai no fim do
 * texto da mensagem, uma por linha. Assim o histórico guarda os anexos sem coluna própria, e a IA recebe o endereço
 * que pode usar em `<img>` (só entra na página imagem que o usuário mandou na conversa).
 */
export const MAX_ATTACHMENTS = 4;

const LINE = /\[Imagem anexada: (https:\/\/[^\s\]]+)\]/g;
const TAIL = /(?:\s*\[Imagem anexada: https:\/\/[^\s\]]+\])+\s*$/;

export function withAttachments(text: string, urls: string[]): string {
  return [text.trim(), ...urls.map(url => `[Imagem anexada: ${url}]`)]
    .filter(Boolean)
    .join("\n");
}

/** Separa o que a pessoa escreveu das imagens que ela anexou. */
export function splitAttachments(content: string): {
  images: string[];
  text: string;
} {
  const tail = TAIL.exec(content);
  if (!tail) return { images: [], text: content };
  return {
    images: [...tail[0].matchAll(LINE)]
      .map(match => match[1] ?? "")
      .slice(0, MAX_ATTACHMENTS),
    text: content.slice(0, tail.index),
  };
}
