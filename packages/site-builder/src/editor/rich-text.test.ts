import { describe, expect, test } from "bun:test";
import { htmlToMarkdown, markdownToHtml, normalizeLink } from "./rich-text.js";

/** Árvore mínima de nós (como o DOM do editor) a partir de HTML simples, para testar sem navegador. */
interface FakeNode {
  childNodes: FakeNode[];
  getAttribute?: (name: string) => string | null;
  nodeType: number;
  style?: Record<string, string>;
  tagName?: string;
  textContent: string | null;
}

const unescape = (t: string) =>
  t
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&amp;/g, "&");

function parse(html: string): FakeNode {
  const root: FakeNode = {
    childNodes: [],
    nodeType: 1,
    tagName: "DIV",
    textContent: null,
  };
  const stack = [root];
  const re = /<(\/?)([a-z0-9]+)([^>]*)>|([^<]+)/gi;
  for (let m = re.exec(html); m; m = re.exec(html)) {
    const top = stack[stack.length - 1] as FakeNode;
    if (m[4] !== undefined) {
      top.childNodes.push({
        childNodes: [],
        nodeType: 3,
        textContent: unescape(m[4]),
      });
      continue;
    }
    if (m[1]) {
      stack.pop();
      continue;
    }
    const attrs = m[3] ?? "";
    const all = Object.fromEntries(
      [...attrs.matchAll(/([\w-]+)="([^"]*)"/g)].map(m => [m[1], m[2]])
    );
    const style: Record<string, string> = {};
    for (const decl of (/style="([^"]*)"/.exec(attrs)?.[1] ?? "").split(";")) {
      const [k, v] = decl.split(":").map(x => x.trim());
      if (k === "font-weight" && v) style.fontWeight = v;
    }
    const el: FakeNode = {
      childNodes: [],
      getAttribute: n => (all[n] !== undefined ? unescape(all[n] ?? "") : null),
      nodeType: 1,
      style,
      tagName: (m[2] ?? "").toUpperCase(),
      textContent: null,
    };
    top.childNodes.push(el);
    if (el.tagName !== "BR") stack.push(el);
  }
  return root;
}

const md = (html: string) => htmlToMarkdown(parse(html));

describe("editor de texto formatado ↔ texto guardado", () => {
  test.each([
    "Primeiro parágrafo.\n\nSegundo.",
    "## Título grande\n\n### Subtítulo\n\nTexto com **negrito**, *itálico* e __sublinhado__.",
    "Veja [o site](https://exemplo.com/a?b=1&c=2) agora.",
    "**__negrito sublinhado__** e ***negrito itálico***",
    "• um\n• dois **forte**\n• três",
    "Linha um\nLinha dois",
    'Preço < 10 & "aspas"',
  ])("ida e volta sem perder nada: %p", text => {
    expect(md(markdownToHtml(text))).toBe(text);
  });

  test("HTML do navegador (div e br) vira parágrafos", () => {
    expect(
      md("Oi<div>linha <b>nova</b></div><div><br></div><div>fim</div>")
    ).toBe("Oi\n\nlinha **nova**\n\nfim");
  });

  test("espaços ficam fora da marca e negrito com estilo vira **", () => {
    expect(md("<p>um<b> dois </b>três</p>")).toBe("um **dois** três");
    expect(md('<p><span style="font-weight: 700">x</span></p>')).toBe("**x**");
  });

  test("negrito que atravessa uma quebra de linha marca cada linha", () => {
    expect(md("<p><b>a<br>b</b></p>")).toBe("**a**\n**b**");
  });

  test("parágrafo vazio some e link vira [texto](endereço)", () => {
    expect(md("<p><br></p><h3>T</h3>")).toBe("## T");
    expect(md('<p><a href="https://x.com">x.com</a></p>')).toBe(
      "[x.com](https://x.com)"
    );
  });

  test("texto vira HTML escapado (nunca HTML de quem digitou)", () => {
    expect(markdownToHtml("<script>")).toBe("<p>&lt;script&gt;</p>");
    expect(markdownToHtml('[a](https://x.com/"x)')).toBe(
      '<p><a href="https://x.com/&quot;x">a</a></p>'
    );
  });

  test("colado do Google Docs: o <b> de fora não é negrito e os links ficam", () => {
    expect(
      md(
        '<b style="font-weight:normal;" id="docs-guid"><p dir="ltr"><span>Leia </span><a href="https://g1.com/x"><span>a matéria</span></a><span style="font-weight:700"> hoje</span></p><p><span>Outro</span></p></b>'
      )
    ).toBe("Leia [a matéria](https://g1.com/x) **hoje**\n\nOutro");
  });

  test("colado de outro site: sem estilo, sem link de script, tabela vira parágrafos", () => {
    expect(md("<style>p{color:red}</style><p>Oi</p>")).toBe("Oi");
    expect(md('<p><a href="javascript:alert(1)">clique</a></p>')).toBe(
      "clique"
    );
    expect(md("<table><tbody><tr><td>A</td><td>B</td></tr></tbody></table>")).toBe(
      "A\n\nB"
    );
    expect(md("<h1>Manchete</h1><p>corpo com <strong>forte</strong></p>")).toBe(
      "## Manchete\n\ncorpo com **forte**"
    );
  });

  test("mídia no meio do texto: vira bloco no editor e volta a ser a linha", () => {
    const md0 = "Antes\n\n![Legenda](https://x.com/v.mp4)\n\nDepois";
    const html = markdownToHtml(md0);
    expect(html).toContain('data-media="https://x.com/v.mp4"');
    expect(html).toContain('contenteditable="false"');
    expect(md(html)).toBe(md0);
  });

  test("vídeo e parágrafos dentro de uma lista saem dela (a mídia não some)", () => {
    expect(
      md(
        '<ul><li>a<figure data-media="https://x.com/v.mp4" data-caption="c"><video></video><figcaption>c</figcaption></figure><p>depois</p></li><li>b</li></ul>'
      )
    ).toBe("• a\n\n![c](https://x.com/v.mp4)\n\ndepois\n\n• b");
  });

  test("tamanho e posição da mídia vão e voltam (largura toda no centro não escreve nada)", () => {
    const md0 = "![c](https://x.com/v.mp4){w=60 a=left}\n\n![d](https://x.com/a.jpg)";
    const html = markdownToHtml(md0);
    expect(html).toContain('data-width="60"');
    expect(html).toContain('data-align="left"');
    expect(html).toContain("width:60%");
    expect(md(html)).toBe(md0);
  });

  test("endereço sem protocolo ganha https://", () => {
    expect(normalizeLink("site.com.br")).toBe("https://site.com.br");
    expect(normalizeLink("/contato/")).toBe("/contato/");
    expect(normalizeLink("mailto:a@b.com")).toBe("mailto:a@b.com");
  });
});
