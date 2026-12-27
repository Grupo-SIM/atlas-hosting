"use client";

import { Check, Copy } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { messageParts } from "./ai-message";

/** Botão que copia um texto e confirma no próprio ícone. */
export function CopyButton({ label, text }: { label: string; text: string }) {
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      toast.error("Não foi possível copiar.");
    }
  };
  return (
    <button
      className="flex h-8 w-fit items-center gap-1.5 rounded-md text-[13px] text-muted-foreground hover:text-foreground"
      onClick={() => void copy()}
      type="button"
    >
      {copied ? <Check className="size-3.5" /> : <Copy className="size-3.5" />}
      {copied ? "Copiado" : label}
    </button>
  );
}

/** Texto com **negrito**, o único destaque que a Atlas IA usa no chat. */
function Rich({ text }: { text: string }) {
  return text.split(/\*\*(.+?)\*\*/g).map((piece, i) =>
    i % 2 ? (
      <strong className="font-semibold text-foreground" key={`${i}-${piece}`}>
        {piece}
      </strong>
    ) : (
      piece
    )
  );
}

/** Resposta da Atlas IA: parágrafos e tabelas. */
export default function AiMessageText({ content }: { content: string }) {
  return messageParts(content).map((part, i) =>
    part.type === "text" ? (
      <p
        className="whitespace-pre-wrap text-foreground/85 leading-[1.6]"
        key={`${i}-text`}
      >
        <Rich text={part.text} />
      </p>
    ) : (
      <div className="flex flex-col" key={`${i}-table`}>
        <div className="self-end">
          <CopyButton
            label="Copiar tabela"
            text={[part.head, ...part.rows]
              .map(row => row.join("\t"))
              .join("\n")}
          />
        </div>
        <div className="overflow-x-auto rounded-xl border border-border bg-card">
          <table className="w-full text-left text-[0.93em] leading-snug">
            <thead>
              <tr>
                {part.head.map((cell, column) => (
                  <th
                    className="px-3.5 py-2.5 font-normal text-muted-foreground"
                    key={`${column}-${cell}`}
                    scope="col"
                  >
                    <Rich text={cell} />
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {part.rows.map((row, r) => (
                <tr className="border-border border-t" key={`${r}-${row[0]}`}>
                  {row.map((cell, column) => (
                    <td
                      className={`px-3.5 py-2.5 ${column ? "text-foreground/85" : "font-medium"}`}
                      key={`${column}-${cell}`}
                    >
                      <Rich text={cell} />
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    )
  );
}
