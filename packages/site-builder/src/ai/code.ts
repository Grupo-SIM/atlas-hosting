import {
  AI_SECTION,
  type AiSectionProps,
  aiResetCss,
  aiSectionHtml,
  camel,
  reactAttr,
} from "../blocks/ai-section.js";
import type { Site } from "../model/index.js";
import {
  animationNames,
  safeCss,
  safeDeclarations,
} from "../model/safe-css.js";
import {
  encode,
  parseSafeHtml,
  type SafeNode,
  SVG_ATTRS,
  tagName,
  VOID,
} from "../model/safe-html.js";
import { customFonts, fontFaceCss, fontStylesheet } from "../renderer/fonts.js";
import { themeVars } from "../renderer/styles.js";

/**
 * Código do projeto do "Criar com Atlas IA" na linguagem escolhida. A fonte é uma só: o HTML e o CSS de cada seção,
 * guardados no site. Cada linguagem é uma tradução direta deles (sem IA, sem créditos), então o código baixado é sempre
 * o da página de agora, inclusive com o que a pessoa mudou no editor.
 */
export const CODE_LANGUAGES = [
  { id: "html", label: "HTML e CSS" },
  { id: "react", label: "React" },
  { id: "nextjs", label: "Next.js" },
  { id: "vue", label: "Vue" },
  { id: "svelte", label: "Svelte" },
  { id: "angular", label: "Angular" },
  { id: "astro", label: "Astro" },
  { id: "php", label: "PHP" },
  { id: "python", label: "Python (Flask)" },
  { id: "node", label: "Node.js (Express)" },
] as const;
export type CodeLanguage = (typeof CODE_LANGUAGES)[number]["id"];

export interface CodeFile {
  content: string;
  path: string;
}

export interface SiteCode {
  files: CodeFile[];
  /** Partes da página que não foram escritas pela IA (blocos do editor) e por isso ficam fora do código. */
  missing: string[];
}

/** Linguagem guardada no projeto (`theme.aiLanguage`); sem ela, HTML. */
export const codeLanguage = (site: Site) =>
  CODE_LANGUAGES.find(l => l.id === site.theme.aiLanguage) ?? CODE_LANGUAGES[0];

type Syntax = "angular" | "html" | "jsx" | "php" | "template";

const BLOCK_TAG =
  /^(article|aside|blockquote|details|div|dl|dt|dd|figure|figcaption|footer|g|h[1-6]|header|hr|img|li|nav|ol|p|pre|section|summary|svg|table|tbody|td|tfoot|th|thead|tr|ul|path|circle|rect|line|polyline|polygon|ellipse|defs|stop|linearGradient|radialGradient)$/;

/** Texto seguro na sintaxe: chaves têm significado em JSX, Vue, Svelte, Astro, Angular e Jinja. */
function escapeText(value: string, syntax: Syntax): string {
  if (syntax === "jsx")
    return /[{}<>\n]/.test(value)
      ? `{${JSON.stringify(value)}}`
      : value.replace(/&/g, "&amp;");
  return escapeBraces(encode(value), syntax);
}

function escapeBraces(value: string, syntax: Syntax): string {
  if (syntax === "html" || syntax === "php") return value;
  const out = value.replace(/\{/g, "&#123;").replace(/\}/g, "&#125;");
  return syntax === "angular" ? out.replace(/@/g, "&#64;") : out;
}

function attributesOf(
  attrs: Record<string, string>,
  tag: string,
  syntax: Syntax
): string {
  const out: string[] = [];
  const entries = Object.entries(attrs);
  if (tag === "a" && /^https?:/i.test(attrs.href ?? ""))
    entries.push(["target", "_blank"], ["rel", "noopener noreferrer"]);
  if (tag === "img") entries.push(["loading", "lazy"]);
  for (const [name, value] of entries) {
    if (name === "open") {
      out.push("open");
      continue;
    }
    if (name === "style") {
      const style = safeDeclarations(rename(value), new Set(), "");
      if (!style.length) continue;
      out.push(
        syntax === "jsx"
          ? `style={${JSON.stringify(
              Object.fromEntries(
                style.map(([k, v]) => [k.startsWith("--") ? k : camel(k), v])
              )
            )}}`
          : `style="${encode(style.map(([k, v]) => `${k}: ${v}`).join("; ")).replace(/"/g, "&quot;")}"`
      );
      continue;
    }
    const key =
      syntax === "jsx"
        ? name === "class"
          ? "className"
          : reactAttr(name)
        : (SVG_ATTRS[name] ?? name);
    out.push(
      `${key}="${escapeBraces(encode(value).replace(/"/g, "&quot;"), syntax === "jsx" ? "html" : syntax)}"`
    );
  }
  return out.length ? ` ${out.join(" ")}` : "";
}

/** Árvore → código com recuo. Só quebra linha onde o espaço não muda o desenho da página. */
function format(
  nodes: SafeNode[],
  syntax: Syntax,
  depth: number,
  keep = false
): string {
  const pad = "  ".repeat(depth);
  const one = (n: SafeNode, inline: boolean): string => {
    if (typeof n === "string") return escapeText(n, syntax);
    const tag = tagName(n.tag);
    const open = `<${tag}${attributesOf(n.attrs, n.tag, syntax)}`;
    if (VOID.has(n.tag)) return syntax === "jsx" ? `${open} />` : `${open}>`;
    const whole = keep || inline || n.tag === "pre";
    const children = whole
      ? format(n.children, syntax, 0, true)
      : format(n.children, syntax, depth + 1);
    return children.startsWith("\n")
      ? `${open}>${children}\n${pad}</${tag}>`
      : `${open}>${children}</${tag}>`;
  };
  const isBlock = (n: SafeNode | undefined) =>
    typeof n === "object" && BLOCK_TAG.test(tagName(n.tag));
  const blank = (n: SafeNode) => typeof n === "string" && !n.trim();
  const broken =
    !keep &&
    nodes.some(isBlock) &&
    nodes.every(n => typeof n !== "string" || blank(n));
  if (!broken) return nodes.map(n => one(n, true)).join("");
  const lines: string[] = [];
  let space = false;
  let previous: SafeNode | undefined;
  for (const n of nodes) {
    if (blank(n)) {
      space = true;
      continue;
    }
    const code = one(n, false);
    if (!previous || space || isBlock(previous) || isBlock(n)) {
      // O JSX descarta a quebra de linha: entre dois elementos de texto, o espaço precisa ser escrito.
      if (
        syntax === "jsx" &&
        space &&
        previous &&
        !isBlock(previous) &&
        !isBlock(n)
      )
        lines[lines.length - 1] += '{" "}';
      lines.push(code);
    } else lines[lines.length - 1] += code;
    previous = n;
    space = false;
  }
  return lines.map(l => `\n${pad}${l}`).join("");
}

/** As variáveis do tema saem sem o prefixo interno (`--sb-accent` → `--accent`). */
const rename = (css: string) => css.replace(/--sb-/g, "--");

/** CSS numa linha por regra, com recuo dentro de @media. */
function prettyCss(css: string): string {
  let depth = 0;
  let out = "";
  let quote = "";
  let parens = 0;
  for (const c of rename(css)) {
    if (quote) {
      if (c === quote) quote = "";
      out += c;
    } else if (c === '"' || c === "'") {
      quote = c;
      out += c;
    } else if (c === "(" || c === ")") {
      parens += c === "(" ? 1 : -1;
      out += c;
    } else if (parens || c === "\n") out += parens ? c : "";
    else if (c === "{") {
      depth++;
      out += ` {\n${"  ".repeat(depth)}`;
    } else if (c === "}") {
      depth--;
      out = `${out.trimEnd()}${/[{};]$/.test(out.trimEnd()) ? "" : ";"}\n${"  ".repeat(depth)}}\n${"  ".repeat(depth)}`;
    } else if (c === ";") out += `;\n${"  ".repeat(depth)}`;
    else out += c;
  }
  return out
    .split("\n")
    .map(l => l.trimEnd())
    .join("\n")
    .trim();
}

interface Part {
  anchor?: string;
  className: string;
  component: string;
  html: SafeNode[];
  name: string;
  slug: string;
}

const slugOf = (name: string) =>
  name
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .replace(/^(\d)/, "s-$1") || "secao";

const pascal = (slug: string) =>
  slug
    .split("-")
    .map(w => w.charAt(0).toUpperCase() + w.slice(1))
    .join("");

const json = (value: unknown) => `${JSON.stringify(value, null, 2)}\n`;

export function siteCode(
  site: Site,
  language: CodeLanguage = codeLanguage(site).id
): SiteCode {
  const home = site.pages.find(p => p.slug === "");
  const missing: string[] = [];
  const parts: Part[] = [];
  const shared = site.theme.aiCss ?? "";
  let css = `:root{${Object.entries(themeVars(site.theme))
    .map(([k, v]) => `${k}:${v}`)
    .join(";")}}
*,*::before,*::after{box-sizing:border-box}
html{scroll-behavior:smooth}
body{margin:0;background:var(--sb-bg);color:var(--sb-fg);font-family:var(--sb-font-body)}
${aiResetCss(".secao")}${safeCss(shared, ".secao", [], "")}`;

  for (const block of [
    ...site.header,
    ...(home?.blocks ?? []),
    ...site.footer,
  ]) {
    if (block.hidden) continue;
    if (block.type !== AI_SECTION) {
      missing.push(block.type);
      continue;
    }
    const props = block.props as unknown as AiSectionProps;
    const base = slugOf(props.name);
    let slug = base;
    for (let n = 2; parts.some(p => p.slug === slug); n++)
      slug = `${base}-${n}`;
    // Mesma especificidade do CSS comum, e depois dele: ganha, como na página publicada.
    css += safeCss(props.css, `.secao-${slug}`, animationNames(shared), "");
    parts.push({
      anchor: block.anchor,
      className: `secao secao-${slug}`,
      component: `Secao${pascal(slug)}`,
      html: parseSafeHtml(aiSectionHtml(props)),
      name: props.name,
      slug,
    });
  }

  const faces = fontFaceCss(customFonts(site.theme));
  const styles = `${faces ? `${faces}\n` : ""}${prettyCss(css)}\n`;
  return {
    files: PROJECT[language]({
      description: site.theme.seoDescription ?? "",
      fonts: fontStylesheet(site) ?? "",
      name: site.name,
      parts,
      slug: slugOf(site.name),
      styles,
    }).map(f => ({ ...f, content: `${f.content.trimEnd()}\n` })),
    missing,
  };
}

interface Project {
  description: string;
  fonts: string;
  name: string;
  parts: Part[];
  slug: string;
  styles: string;
}

/** A seção com o `<div>` que prende o CSS dela. */
const wrapped = (part: Part, syntax: Syntax, depth: number) => {
  const pad = "  ".repeat(depth);
  const body = format(part.html, syntax, depth + 1);
  const lines = body.startsWith("\n") ? body : `\n${pad}  ${body}`;
  // O Angular interpreta "{{" até escrito como entidade: a seção é só texto, então a interpolação fica desligada.
  const raw = syntax === "angular" ? " ngNonBindable" : "";
  return `${pad}<div ${syntax === "jsx" ? "className" : "class"}="${part.className}"${part.anchor ? ` id="${part.anchor}"` : ""}${raw}>${lines}\n${pad}</div>`;
};

/** Nome e descrição no `<head>`: serve a todas as sintaxes, por isso as chaves também saem escapadas. */
const attr = (value: string) =>
  escapeBraces(encode(value).replace(/"/g, "&quot;"), "template");

const headTags = (p: Project, css: string, pad = "    ") =>
  [
    '<meta charset="utf-8">',
    '<meta name="viewport" content="width=device-width, initial-scale=1">',
    `<title>${attr(p.name)}</title>`,
    p.description &&
      `<meta name="description" content="${attr(p.description)}">`,
    p.fonts && `<link rel="stylesheet" href="${attr(p.fonts)}">`,
    css && `<link rel="stylesheet" href="${css}">`,
  ]
    .filter(Boolean)
    .map(l => pad + l)
    .join("\n");

const htmlPage = (p: Project, css: string, body: string) => `<!doctype html>
<html lang="pt-BR">
  <head>
${headTags(p, css)}
  </head>
  <body>
${body}
  </body>
</html>`;

const allParts = (p: Project, syntax: Syntax, depth: number) =>
  p.parts
    .map(
      x =>
        `${"  ".repeat(depth)}<!-- ${x.name.replace(/[-<>{}%?#@]+/g, " ")} -->\n${wrapped(x, syntax, depth)}`
    )
    .join("\n\n");

const readme = (p: Project, how: string): CodeFile => ({
  content: `# ${p.name}\n\nLanding page criada no Atlas Hosting.\n\n## Como rodar\n\n${how}\n`,
  path: "README.md",
});

const npm = (url: string) =>
  `\`\`\`bash\nnpm install\nnpm run dev\n\`\`\`\n\nAbra ${url} no navegador. \`npm run build\` gera a versão final.`;

const jsxPart = (
  part: Part
): string => `export default function ${part.component}() {
  return (
${wrapped(part, "jsx", 2)}
  );
}`;

const jsxPage = (p: Project, name: string, from: string, css: string) =>
  `${css}${p.parts.map(x => `import ${x.component} from "${from}/${x.component}.jsx";`).join("\n")}

export default function ${name}() {
  return (
    <main>
${p.parts.map(x => `      <${x.component} />`).join("\n")}
    </main>
  );
}`;

const viteFiles = (
  p: Project,
  entry: string,
  deps: Record<string, string>,
  plugin: [string, string, string]
): CodeFile[] => [
  {
    content: json({
      dependencies: deps,
      devDependencies: { [plugin[1]]: plugin[2], vite: "^6.0.0" },
      name: p.slug,
      private: true,
      scripts: { build: "vite build", dev: "vite", preview: "vite preview" },
      type: "module",
      version: "1.0.0",
    }),
    path: "package.json",
  },
  {
    content: `import { defineConfig } from "vite";\nimport ${plugin[0]} from "${plugin[1]}";\n\nexport default defineConfig({ plugins: [${plugin[0].replace(/[{} ]/g, "")}()] });`,
    path: "vite.config.js",
  },
  {
    content: htmlPage(
      p,
      "",
      `    <div id="app"></div>\n    <script type="module" src="/src/${entry}"></script>`
    ),
    path: "index.html",
  },
  { content: p.styles, path: "src/styles.css" },
];

const PROJECT: Record<CodeLanguage, (p: Project) => CodeFile[]> = {
  angular: p => [
    {
      content: json({
        dependencies: {
          "@angular/common": "^19.0.0",
          "@angular/compiler": "^19.0.0",
          "@angular/core": "^19.0.0",
          "@angular/platform-browser": "^19.0.0",
          rxjs: "^7.8.0",
          tslib: "^2.8.0",
          "zone.js": "^0.15.0",
        },
        devDependencies: {
          "@angular/build": "^19.0.0",
          "@angular/cli": "^19.0.0",
          "@angular/compiler-cli": "^19.0.0",
          typescript: "~5.7.0",
        },
        name: p.slug,
        private: true,
        scripts: { build: "ng build", dev: "ng serve" },
        version: "1.0.0",
      }),
      path: "package.json",
    },
    {
      content: json({
        projects: {
          site: {
            architect: {
              build: {
                builder: "@angular/build:application",
                options: {
                  browser: "src/main.ts",
                  index: "src/index.html",
                  outputPath: "dist",
                  polyfills: ["zone.js"],
                  styles: ["src/styles.css"],
                  tsConfig: "tsconfig.json",
                },
              },
              serve: {
                builder: "@angular/build:dev-server",
                options: { buildTarget: "site:build" },
              },
            },
            projectType: "application",
            root: "",
            sourceRoot: "src",
          },
        },
        version: 1,
      }),
      path: "angular.json",
    },
    {
      content: json({
        angularCompilerOptions: { strictTemplates: true },
        compilerOptions: {
          experimentalDecorators: true,
          importHelpers: true,
          lib: ["ES2022", "dom"],
          module: "ES2022",
          moduleResolution: "bundler",
          skipLibCheck: true,
          strict: true,
          target: "ES2022",
        },
        files: ["src/main.ts"],
      }),
      path: "tsconfig.json",
    },
    {
      content: htmlPage(p, "", "    <app-root></app-root>"),
      path: "src/index.html",
    },
    { content: p.styles, path: "src/styles.css" },
    {
      content:
        'import { bootstrapApplication } from "@angular/platform-browser";\nimport { AppComponent } from "./app/app.component";\n\nbootstrapApplication(AppComponent).catch(console.error);',
      path: "src/main.ts",
    },
    {
      content: `import { Component } from "@angular/core";
${p.parts.map(x => `import { ${x.component} } from "./secoes/${x.slug}.component";`).join("\n")}

@Component({
  imports: [${p.parts.map(x => x.component).join(", ")}],
  selector: "app-root",
  template: \`
    <main>
${p.parts.map(x => `      <app-${x.slug} />`).join("\n")}
    </main>
  \`,
})
export class AppComponent {}`,
      path: "src/app/app.component.ts",
    },
    ...p.parts.flatMap(x => [
      {
        content: `import { Component } from "@angular/core";\n\n@Component({\n  selector: "app-${x.slug}",\n  templateUrl: "./${x.slug}.component.html",\n})\nexport class ${x.component} {}`,
        path: `src/app/secoes/${x.slug}.component.ts`,
      },
      {
        content: wrapped(x, "angular", 0),
        path: `src/app/secoes/${x.slug}.component.html`,
      },
    ]),
    readme(p, npm("http://localhost:4200")),
  ],
  astro: p => [
    {
      content: json({
        dependencies: { astro: "^5.0.0" },
        name: p.slug,
        private: true,
        scripts: { build: "astro build", dev: "astro dev" },
        type: "module",
        version: "1.0.0",
      }),
      path: "package.json",
    },
    {
      content: `---\nimport "../styles.css";\n${p.parts.map(x => `import ${x.component} from "../components/${x.component}.astro";`).join("\n")}\n---\n\n${htmlPage(p, "", p.parts.map(x => `    <${x.component} />`).join("\n"))}`,
      path: "src/pages/index.astro",
    },
    { content: p.styles, path: "src/styles.css" },
    ...p.parts.map(x => ({
      content: wrapped(x, "template", 0),
      path: `src/components/${x.component}.astro`,
    })),
    readme(p, npm("http://localhost:4321")),
  ],
  html: p => [
    {
      content: htmlPage(p, "styles.css", allParts(p, "html", 2)),
      path: "index.html",
    },
    { content: p.styles, path: "styles.css" },
    readme(
      p,
      "Abra o arquivo `index.html` no navegador. Para publicar, envie os arquivos para a pasta pública da hospedagem."
    ),
  ],
  nextjs: p => [
    {
      content: json({
        dependencies: {
          next: "^15.0.0",
          react: "^19.0.0",
          "react-dom": "^19.0.0",
        },
        name: p.slug,
        private: true,
        scripts: { build: "next build", dev: "next dev", start: "next start" },
        version: "1.0.0",
      }),
      path: "package.json",
    },
    {
      content: `import "./globals.css";

export const metadata = {
  title: ${JSON.stringify(p.name)},${p.description ? `\n  description: ${JSON.stringify(p.description)},` : ""}
};

export default function RootLayout({ children }) {
  return (
    <html lang="pt-BR">${p.fonts ? `\n      <head>\n        <link rel="stylesheet" href="${attr(p.fonts)}" />\n      </head>` : ""}
      <body>{children}</body>
    </html>
  );
}`,
      path: "app/layout.jsx",
    },
    { content: jsxPage(p, "Page", "../components", ""), path: "app/page.jsx" },
    { content: p.styles, path: "app/globals.css" },
    ...p.parts.map(x => ({
      content: jsxPart(x),
      path: `components/${x.component}.jsx`,
    })),
    readme(p, npm("http://localhost:3000")),
  ],
  node: p => [
    {
      content: json({
        dependencies: { express: "^5.0.0" },
        name: p.slug,
        private: true,
        scripts: { dev: "node --watch server.js", start: "node server.js" },
        type: "module",
        version: "1.0.0",
      }),
      path: "package.json",
    },
    {
      content: `import express from "express";

const app = express();
const port = process.env.PORT || 3000;

app.use(express.static("public"));

app.listen(port, () => console.log(\`http://localhost:\${port}\`));`,
      path: "server.js",
    },
    {
      content: htmlPage(p, "/styles.css", allParts(p, "html", 2)),
      path: "public/index.html",
    },
    { content: p.styles, path: "public/styles.css" },
    readme(
      p,
      "```bash\nnpm install\nnpm start\n```\n\nAbra http://localhost:3000 no navegador."
    ),
  ],
  php: p => [
    {
      content: htmlPage(
        p,
        "styles.css",
        p.parts
          .map(x => `    <?php include __DIR__ . "/secoes/${x.slug}.php"; ?>`)
          .join("\n")
      ),
      path: "index.php",
    },
    { content: p.styles, path: "styles.css" },
    ...p.parts.map(x => ({
      content: wrapped(x, "php", 0),
      path: `secoes/${x.slug}.php`,
    })),
    readme(
      p,
      "```bash\nphp -S localhost:8000\n```\n\nAbra http://localhost:8000 no navegador. Para publicar, envie os arquivos para a pasta pública da hospedagem."
    ),
  ],
  python: p => [
    { content: "flask>=3.0", path: "requirements.txt" },
    {
      content: `from flask import Flask, render_template

app = Flask(__name__)


@app.get("/")
def home():
    return render_template("index.html")


if __name__ == "__main__":
    app.run(debug=True)`,
      path: "app.py",
    },
    {
      content: htmlPage(
        p,
        "/static/styles.css",
        p.parts.map(x => `    {% include "secoes/${x.slug}.html" %}`).join("\n")
      ),
      path: "templates/index.html",
    },
    { content: p.styles, path: "static/styles.css" },
    ...p.parts.map(x => ({
      content: wrapped(x, "template", 0),
      path: `templates/secoes/${x.slug}.html`,
    })),
    readme(
      p,
      "```bash\npip install -r requirements.txt\npython app.py\n```\n\nAbra http://localhost:5000 no navegador."
    ),
  ],
  react: p => [
    ...viteFiles(p, "main.jsx", { react: "^19.0.0", "react-dom": "^19.0.0" }, [
      "react",
      "@vitejs/plugin-react",
      "^4.3.0",
    ]),
    {
      content:
        'import { createRoot } from "react-dom/client";\nimport App from "./App.jsx";\nimport "./styles.css";\n\ncreateRoot(document.getElementById("app")).render(<App />);',
      path: "src/main.jsx",
    },
    { content: jsxPage(p, "App", "./components", ""), path: "src/App.jsx" },
    ...p.parts.map(x => ({
      content: jsxPart(x),
      path: `src/components/${x.component}.jsx`,
    })),
    readme(p, npm("http://localhost:5173")),
  ],
  svelte: p => [
    ...viteFiles(p, "main.js", { svelte: "^5.0.0" }, [
      "{ svelte }",
      "@sveltejs/vite-plugin-svelte",
      "^5.0.0",
    ]),
    {
      content:
        'import { mount } from "svelte";\nimport App from "./App.svelte";\nimport "./styles.css";\n\nmount(App, { target: document.getElementById("app") });',
      path: "src/main.js",
    },
    {
      content: `<script>\n${p.parts.map(x => `  import ${x.component} from "./components/${x.component}.svelte";`).join("\n")}\n</script>\n\n<main>\n${p.parts.map(x => `  <${x.component} />`).join("\n")}\n</main>`,
      path: "src/App.svelte",
    },
    ...p.parts.map(x => ({
      content: wrapped(x, "template", 0),
      path: `src/components/${x.component}.svelte`,
    })),
    readme(p, npm("http://localhost:5173")),
  ],
  vue: p => [
    ...viteFiles(p, "main.js", { vue: "^3.5.0" }, [
      "vue",
      "@vitejs/plugin-vue",
      "^5.2.0",
    ]),
    {
      content:
        'import { createApp } from "vue";\nimport App from "./App.vue";\nimport "./styles.css";\n\ncreateApp(App).mount("#app");',
      path: "src/main.js",
    },
    {
      content: `<script setup>\n${p.parts.map(x => `import ${x.component} from "./components/${x.component}.vue";`).join("\n")}\n</script>\n\n<template>\n  <main>\n${p.parts.map(x => `    <${x.component} />`).join("\n")}\n  </main>\n</template>`,
      path: "src/App.vue",
    },
    ...p.parts.map(x => ({
      content: `<template>\n${wrapped(x, "template", 1)}\n</template>`,
      path: `src/components/${x.component}.vue`,
    })),
    readme(p, npm("http://localhost:5173")),
  ],
};
