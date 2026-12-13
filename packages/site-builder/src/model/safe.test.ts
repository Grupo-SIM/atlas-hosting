import { expect, test } from "bun:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { aiSectionContent } from "../blocks/ai-section.js";
import { landingSite, SiteRenderer } from "../index.js";
import { safeLink } from "./links.js";
import { safeCss } from "./safe-css.js";

/** A seção como sai na página, com o HTML e o CSS direto nas props (como um site adulterado chegaria). */
function render(props: Record<string, unknown>, aiCss = "") {
  const site = landingSite("Teste");
  site.theme.aiCss = aiCss;
  site.pages[0].blocks = [{ id: "s", props, type: "aiSection" }];
  const html = renderToStaticMarkup(
    createElement(SiteRenderer, { externalCss: true, path: "/", site })
  );
  return html.slice(html.indexOf('class="ais '));
}

test("HTML perigoso não chega à página, nem com o site adulterado", () => {
  for (const html of [
    "<script>alert(1)</script>",
    "<scr<script>ipt>alert(1)</script>",
    '<img src=x onerror="alert(1)">',
    '<svg onload="alert(1)"><script>alert(1)</script><foreignObject><iframe src="//x"></iframe></foreignObject></svg>',
    '<a href="javascript:alert(1)">x</a>',
    '<a href="java\tscript:alert(1)">x</a>',
    '<a href="&#106;avascript:alert(1)">x</a>',
    '<form action="/x" method="post"><input name="email"></form>',
    '<div style="background:url(javascript:alert(1));position:fixed">x</div>',
    '<p title="<script>alert(1)</script>">x</p>',
    "<style>body{display:none}</style><p>x</p>",
    '<use href="https://evil.test/x.svg#a"></use><animate attributeName="href" to="javascript:alert(1)"/>',
  ]) {
    const raw = { css: "", html, images: [], links: [], texts: [] };
    for (const props of [raw, { css: "", ...aiSectionContent(html) }])
      expect(render(props)).not.toMatch(
        /<(script|iframe|form|input|foreignObject|use|animate|style)|\son\w+=|javascript:|position:\s*fixed/i
      );
  }
});

test("os valores editados no painel também passam pelo filtro", () => {
  const html = render({
    css: "",
    html: '<a href="{{l:0}}">{{t:0}}</a><img src="{{i:0}}">',
    images: [{ alt: "", url: "javascript:alert(1)" }],
    links: [{ url: "java\nscript:alert(1)" }],
    texts: [{ value: "<img src=x onerror=alert(1)>" }],
  });
  expect(html).not.toContain("<img");
  expect(html).not.toMatch(/href="java/);
  expect(html).toContain("&lt;img");
  expect(safeLink("\u0001javascript:alert(1)")).toBe("");
});

test("CSS fica preso à seção e sem recursos inseguros", () => {
  const css = safeCss(
    `@import url(https://evil.test/a.css);
     :root{--x:1px} body .a, h1 > b{color:red}
     .a{position:fixed;background:url(http://x.test/a.png);width:1px}
     .b{background:url("https://x.test/a.png")} .c{background:url('javascript:1')}
     .d{color:red}</style><script>alert(1)</script> .z{color:red}
     @media (max-width: 520px){.a,.b:hover{color:blue}}
     @keyframes gira{from{opacity:0}to{opacity:1}} .e{animation:gira 1s ease}
     @font-face{font-family:x;src:url(https://x)} > .f{color:red} .g{color:red`,
    ".s"
  );
  expect(css).toContain(".s{--x:1px}");
  expect(css).toContain(".s .x-a,.s h1 > b{color:red}");
  expect(css).toContain(".s .x-a{width:1px}");
  expect(css).toContain('.s .x-b{background:url("https://x.test/a.png")}');
  expect(css).toContain("@media (max-width: 520px){.s .x-a,.s .x-b:hover");
  expect(css).toContain("@keyframes x-gira{from{opacity:0}to{opacity:1}}");
  expect(css).toContain(".s .x-e{animation:x-gira 1s ease}");
  expect(css).not.toMatch(/fixed|script|import|font-face|x-f|x-g\b|http:|</);
});
