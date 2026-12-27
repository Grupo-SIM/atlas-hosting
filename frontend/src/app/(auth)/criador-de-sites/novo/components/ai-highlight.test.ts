import { expect, test } from "bun:test";
import { CODE_LANGUAGES, landingSite, siteCode } from "@repo/site-builder";
import { highlight } from "./ai-highlight";

const kinds = (path: string, content: string) =>
  highlight(path, content)
    .filter(token => token.kind)
    .map(token => [token.kind, token.text]);

test("nenhuma linguagem perde ou troca texto do arquivo", () => {
  for (const { id } of CODE_LANGUAGES)
    for (const file of siteCode(landingSite("Cantina d'Ávila"), id).files)
      expect(
        highlight(file.path, file.content)
          .map(token => token.text)
          .join("")
      ).toBe(file.content);
});

test("HTML: tag, atributo e valor; apóstrofo no texto fica sem cor", () => {
  expect(kinds("index.html", `<a class="b">copo d'água</a>`)).toEqual([
    ["tag", "<a"],
    ["attr", "class"],
    ["string", '"b"'],
    ["tag", ">"],
    ["tag", "</a"],
    ["tag", ">"],
  ]);
});

test("CSS: seletor, propriedade e número", () => {
  expect(kinds("styles.css", ".c a:hover{color:#fff;margin:4px}")).toEqual([
    ["tag", ".c a:hover"],
    ["attr", "color"],
    ["number", "#fff"],
    ["attr", "margin"],
    ["number", "4px"],
  ]);
});

test("JS: endereço dentro de string não vira comentário", () => {
  expect(kinds("a.js", 'const u = "https://x.test"; // fim')).toEqual([
    ["keyword", "const"],
    ["string", '"https://x.test"'],
    ["comment", "// fim"],
  ]);
});
