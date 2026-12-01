import { describe, expect, test } from "bun:test";
import { execFileSync } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import {
  buildMaintenanceScript,
  buildRestoreSiteScript,
  buildSiteBlock,
  CADDYFILE_BASE,
  MAINTENANCE_DIR_NAME,
  WEB_ROOT,
} from "./caddy";

/** Igual aos outros testes do Caddy: tira o `flock` (não existe no bash do WSL) e troca as pastas pelas temporárias. */
const toWslPath = (windowsPath: string) =>
  windowsPath
    .replace(
      /^([a-z]):[\\/]/i,
      (_match, drive: string) => `/mnt/${drive.toLowerCase()}/`
    )
    .replaceAll("\\", "/");

const runnable = (script: string, caddyfile: string, webRoot: string) =>
  script
    .replaceAll(WEB_ROOT, webRoot)
    .split("\n")
    .filter(line => !/^\s*(exec 9|flock)/.test(line))
    .join("\n")
    .replaceAll(CADDYFILE_BASE, toWslPath(caddyfile));

const run = (dir: string, name: string, script: string) => {
  const file = path.join(dir, name);
  writeFileSync(file, script);
  execFileSync("bash", [toWslPath(file)], { stdio: "pipe" });
};

function setup() {
  const dir = mkdtempSync(path.join(tmpdir(), "caddy-maint-"));
  const caddyfile = path.join(dir, "Caddyfile.base");
  const nodeWebRoot = path.join(dir, "sites");
  const webRoot = toWslPath(nodeWebRoot);
  writeFileSync(
    caddyfile,
    `(cloudflare) {\n\ttls {\n\t\tdns cloudflare x\n\t}\n}\n${buildSiteBlock(
      "a.sites.com",
      false
    )}${buildSiteBlock("b.sites.com", false)}`
  );
  execFileSync("bash", [
    "-c",
    `mkdir -p "${webRoot}/a.sites.com" && echo meusite > "${webRoot}/a.sites.com/index.html"`,
  ]);
  return { caddyfile, dir, nodeWebRoot, webRoot };
}

const PAGE = `<!doctype html><h1>Em breve 'aspas' "duplas" $(rm -rf /) \`x\` ATLAS_SITE_BLOCK</h1>`;

describe("buildMaintenanceScript", () => {
  test("liga: grava a página e troca só o bloco do domínio, sem apagar o site", () => {
    const script = buildMaintenanceScript({
      domain: "a.sites.com",
      html: PAGE,
      includeWww: false,
    });
    expect(script).toContain(`/srv/www/${MAINTENANCE_DIR_NAME}/a.sites.com`);
    expect(script).toContain("flock 9");
    // O texto do usuário nunca chega ao shell como texto.
    expect(script).not.toContain("rm -rf /)");
    expect(script).not.toContain('rm -rf "/srv/www/a.sites.com"');
  });

  test("rejeita entradas perigosas", () => {
    expect(() =>
      buildMaintenanceScript({
        domain: "a.com;rm -rf /",
        html: PAGE,
        includeWww: false,
      })
    ).toThrow();
    expect(() =>
      buildRestoreSiteScript({ domain: "../etc", includeWww: false })
    ).toThrow();
  });

  test("executa: liga (2x, atualizando a mensagem) e desliga; vizinho e arquivos do site intactos", () => {
    const { caddyfile, dir, nodeWebRoot, webRoot } = setup();
    const on = (html: string) =>
      run(
        dir,
        "on.sh",
        runnable(
          buildMaintenanceScript({
            domain: "a.sites.com",
            html,
            includeWww: false,
          }),
          caddyfile,
          webRoot
        )
      );
    on("<p>primeira</p>");
    on(PAGE);

    const page = path.join(
      nodeWebRoot,
      MAINTENANCE_DIR_NAME,
      "a.sites.com",
      "index.html"
    );
    // A página é exatamente a enviada (aspas, `$(...)` e o delimitador do heredoc passam sem efeito).
    expect(readFileSync(page, "utf8")).toBe(PAGE);
    let result = readFileSync(caddyfile, "utf8");
    expect(result.match(/# BEGIN atlas-site a\.sites\.com/g)?.length).toBe(1);
    expect(result).toContain(
      `root * ${webRoot}/${MAINTENANCE_DIR_NAME}/a.sites.com`
    );
    expect(result).toContain(`root * ${WEB_ROOT}/b.sites.com`);
    expect(result).toContain("(cloudflare)");
    expect(
      readFileSync(path.join(nodeWebRoot, "a.sites.com", "index.html"), "utf8")
    ).toBe("meusite\n");

    run(
      dir,
      "off.sh",
      runnable(
        buildRestoreSiteScript({ domain: "a.sites.com", includeWww: false }),
        caddyfile,
        webRoot
      )
    );
    result = readFileSync(caddyfile, "utf8");
    expect(result.match(/# BEGIN atlas-site a\.sites\.com/g)?.length).toBe(1);
    expect(result).toContain(`root * ${webRoot}/a.sites.com`);
    expect(result).not.toContain(MAINTENANCE_DIR_NAME);
    expect(existsSync(page)).toBe(false);
  });

  test("desligar sem os arquivos do site no servidor para com erro e não mexe no Caddyfile", () => {
    const { caddyfile, dir, webRoot } = setup();
    const before = readFileSync(caddyfile, "utf8");
    expect(() =>
      run(
        dir,
        "off.sh",
        runnable(
          buildRestoreSiteScript({ domain: "c.sites.com", includeWww: false }),
          caddyfile,
          webRoot
        )
      )
    ).toThrow();
    expect(readFileSync(caddyfile, "utf8")).toBe(before);
  });
});
