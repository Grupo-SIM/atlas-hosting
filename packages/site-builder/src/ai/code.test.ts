import { expect, test } from "bun:test";
import { CODE_LANGUAGES, siteCode } from "./code.js";
import { landingSite, runLandingTool } from "./landing.js";
import { zipFiles } from "./zip.js";

const base = runLandingTool(landingSite("Café & Cia"), "definir_estilo", {
  css: ".btn{color:var(--sb-accent)}",
}).site;
const { site } = runLandingTool(base, "criar_secao", {
  ancora: "topo",
  css: ".hero{padding:10px}@media (max-width:520px){.hero{padding:4px}}",
  html: '<section class="hero"><h1>Use {{chaves}} &amp; @</h1><p style="margin-top:8px">a <b>b</b></p><svg viewBox="0 0 1 1"><path stroke-width="2" d="M0 0"/></svg><br><a class="btn" href="https://x.test">ir</a></section>',
  nome: "Destaque principal",
});
const file = (language: (typeof CODE_LANGUAGES)[number]["id"], path: string) =>
  siteCode(site, language).files.find(f => f.path === path)?.content ?? "";

test("todas as linguagens saem com o conteúdo, o estilo e as instruções", () => {
  for (const { id } of CODE_LANGUAGES) {
    const { files, missing } = siteCode(site, id);
    const all = files.map(f => f.content).join("\n");
    expect(missing).toEqual([]);
    expect(all).toContain(".secao-destaque-principal .hero {");
    expect(all).toContain("var(--accent)");
    expect(all).not.toMatch(/--sb-|\bx-hero|\{\{t:/);
    expect(files.some(f => f.path === "README.md")).toBe(true);
    expect(new Set(files.map(f => f.path)).size).toBe(files.length);
  }
});

test("a linguagem pedida no chat fica guardada no projeto", () => {
  const next = runLandingTool(site, "definir_linguagem", { linguagem: "php" });
  expect(siteCode(next.site).files[0].path).toBe("index.php");
  expect(() =>
    runLandingTool(site, "definir_linguagem", { linguagem: "cobol" })
  ).toThrow("Opções");
});

test("JSX com atributos do React e chaves como texto", () => {
  const jsx = file("react", "src/components/SecaoDestaquePrincipal.jsx");
  expect(jsx).toContain('<h1>{"Use {{chaves}} & @"}</h1>');
  expect(jsx).toContain('style={{"marginTop":"8px"}}');
  expect(jsx).toContain('strokeWidth="2"');
  expect(jsx).toContain("<br />");
  expect(jsx).toContain('target="_blank" rel="noopener noreferrer"');
});

test("nas outras sintaxes, as chaves não viram código", () => {
  for (const [language, path] of [
    ["vue", "src/components/SecaoDestaquePrincipal.vue"],
    ["python", "templates/secoes/destaque-principal.html"],
  ] as const)
    expect(file(language, path)).toContain("&#123;&#123;chaves");
  expect(
    file("angular", "src/app/secoes/destaque-principal.component.html")
  ).toContain("ngNonBindable");
});

test("o zip tem todos os arquivos", () => {
  const { files } = siteCode(site, "html");
  const zip = zipFiles(files, "cafe");
  expect([...zip.slice(0, 4)]).toEqual([0x50, 0x4b, 3, 4]);
  expect(new DataView(zip.buffer).getUint16(zip.length - 12, true)).toBe(
    files.length
  );
});
