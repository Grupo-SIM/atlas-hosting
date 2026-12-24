/**
 * Empacota o runtime do template Magma (`packages/site-builder/runtime/magma/`: o código do pacote original, com o
 * Three.js 0.187 e o Lenis 1.3.30) num arquivo só, `frontend/public/magma/runtime-<hash>.js`, e grava o nome dele em
 * `packages/site-builder/src/renderer/magma-runtime.ts`. O site publicado e a prévia pedem esse arquivo.
 *
 * Uso (na raiz): bun scripts/magma-runtime.mjs
 *
 * O nome muda com o conteúdo. Não apague as versões antigas de `frontend/public/magma/`: os sites já publicados
 * continuam pedindo a versão com que foram publicados até a próxima publicação.
 */
import { createHash } from "node:crypto";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";

const root = new URL("../", import.meta.url).pathname;
const pkg = `${root}packages/site-builder/`;
// O esbuild e o Three.js são dependências de build do @repo/site-builder.
const require = createRequire(`${pkg}package.json`);
const { build } = require("esbuild");

const versions = ["three", "lenis"].map(
  name =>
    `${name} ${JSON.parse(readFileSync(require.resolve(`${name}`).replace(/(node_modules\/[^/]+\/).*$/, "$1package.json"), "utf8")).version}`
);

const result = await build({
  absWorkingDir: pkg,
  banner: {
    js: `/* Atlas Hosting · runtime do template Magma (${versions.join(", ")}). Licenças no fim do arquivo. */`,
  },
  bundle: true,
  entryPoints: ["runtime/magma/entrada.js"],
  format: "iife",
  legalComments: "eof",
  minify: true,
  target: "es2020",
  write: false,
});

const code = result.outputFiles[0].text;
const hash = createHash("sha256").update(code).digest("hex").slice(0, 10);
const file = `runtime-${hash}.js`;
const out = `${root}frontend/public/magma/${file}`;
if (!existsSync(out)) writeFileSync(out, code);

writeFileSync(
  `${pkg}src/renderer/magma-runtime.ts`,
  `/**
 * Runtime do template Magma: o arquivo que \`scripts/magma-runtime.mjs\` gera em \`frontend/public/magma/\` (o código
 * de \`packages/site-builder/runtime/magma/\` com o Three.js e o Lenis). Gerado pelo script: não edite à mão.
 */
export const MAGMA_RUNTIME_FILE = "${file}";
`
);

console.log(
  `${file}  ${(code.length / 1024).toFixed(0)} KB  (${versions.join(", ")})`
);
