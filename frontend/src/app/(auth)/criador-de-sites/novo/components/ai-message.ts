/** Resposta da Atlas IA em partes: parágrafos e tabelas em Markdown (a estrutura proposta antes de montar a página). */
export type MessagePart =
  | { text: string; type: "text" }
  | { head: string[]; rows: string[][]; type: "table" };

const isRow = (line = "") => /^\s*\|.*\|\s*$/.test(line);
const isDivider = (line = "") =>
  isRow(line) && /^[\s|:-]+$/.test(line) && line.includes("-");
const cells = (line: string) =>
  line
    .trim()
    .slice(1, -1)
    .split("|")
    .map(cell => cell.trim());

export function messageParts(content: string): MessagePart[] {
  const lines = content.split("\n");
  const parts: MessagePart[] = [];
  let text: string[] = [];
  const flush = () => {
    const joined = text.join("\n").trim();
    if (joined) parts.push({ text: joined, type: "text" });
    text = [];
  };
  for (let i = 0; i < lines.length; i++) {
    if (!(isRow(lines[i]) && isDivider(lines[i + 1]))) {
      text.push(lines[i] ?? "");
      continue;
    }
    flush();
    const head = cells(lines[i] ?? "");
    const rows: string[][] = [];
    i += 2;
    for (; isRow(lines[i]); i++) {
      const row = cells(lines[i] ?? "");
      rows.push(head.map((_, column) => row[column] ?? ""));
    }
    i -= 1;
    parts.push({ head, rows, type: "table" });
  }
  flush();
  return parts;
}

/** A resposta traz a estrutura da página, à espera do "pode montar". */
export const hasPlan = (content: string) =>
  messageParts(content).some(part => part.type === "table");

const MAX_NAME = 40;

/** Nome do projeto, tirado do assunto do pedido ("landing page para a Cantina da Vila, com…" → "Cantina da Vila"). */
export function projectName(prompt: string): string {
  const subject = prompt
    .trim()
    .replace(
      /^.*?\b(?:landing\s*page|página|site)\s+(?:(?:para|de|do|da|dos|das|sobre)\s+)?(?:vender\s+)?(?:(?:um|uma|o|a|os|as|meu|minha)\s+)?/i,
      ""
    )
    .split(/[\n,.;:!?]|\s(?:com|que|e)\s/i)[0]
    ?.trim();
  if (!subject) return "Nova landing page";
  const short =
    subject.length > MAX_NAME
      ? subject.slice(0, MAX_NAME + 1).replace(/\s+\S*$/, "")
      : subject;
  return (short || subject)
    .slice(0, MAX_NAME)
    .replace(/^./, c => c.toUpperCase());
}
