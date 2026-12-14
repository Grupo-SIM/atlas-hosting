import { describe, expect, test } from "bun:test";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

/**
 * Classe condicional colada na anterior: `mr-thumb-btn${on ? "on" : ""}` vira "mr-thumb-btnon" e o CSS de `.on` nunca
 * casa (a 1ª miniatura do Marketing Raiz saía sem estilo; a paginação dele, o voltar ao topo e o divisor do Zyrion
 * sumiam ou ignoravam as opções). Monte com `[...].filter(Boolean).join(" ")` ou com o texto inteiro em cada ramo.
 */
const GLUED =
  /className=\{`[^`]*(?:[\w-]|\})\$\{[^}`]*\?\s*(?:"[A-Za-z]|"[^"]*"\s*:\s*"[A-Za-z])/;

describe("classes dos blocos", () => {
  test("nenhuma classe condicional sai colada na anterior", () => {
    const bad: string[] = [];
    for (const file of readdirSync(import.meta.dir)) {
      if (!file.endsWith(".tsx")) continue;
      const lines = readFileSync(join(import.meta.dir, file), "utf8").split(
        "\n"
      );
      lines.forEach((line, i) => {
        if (GLUED.test(line)) bad.push(`${file}:${i + 1}`);
      });
    }
    expect(bad).toEqual([]);
  });
});
