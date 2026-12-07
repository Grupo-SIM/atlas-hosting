import { describe, expect, test } from "bun:test";
import { execFileSync } from "node:child_process";
import {
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import {
  assertValidDomain,
  buildDeployScript,
  buildRemoveScript,
  buildSiteBlock,
  CADDYFILE_BASE,
  releaseDir,
  WEB_ROOT,
} from "./caddy";

const base = {
  archive: "/tmp/atlas-site-1700000000.tgz",
  domain: "a.com",
  includeWww: true,
  releaseId: "1700000000",
};

const toWslPath = (windowsPath: string) =>
  windowsPath
    .replace(
      /^([a-z]):[\\/]/i,
      (_match, drive: string) => `/mnt/${drive.toLowerCase()}/`
    )
    .replaceAll("\\", "/");

const runBashScript = (dir: string, name: string, script: string) => {
  const scriptPath = path.join(dir, name);
  writeFileSync(scriptPath, script);
  execFileSync("bash", [toWslPath(scriptPath)], { stdio: "pipe" });
};

describe("site-builder caddy", () => {
  test("aceita hostnames válidos e normaliza", () => {
    expect(assertValidDomain(" Meu-Site.COM.br ")).toBe("meu-site.com.br");
    expect(assertValidDomain("blog.sites.atlas.com.br")).toBe(
      "blog.sites.atlas.com.br"
    );
  });

  test("rejeita domínios que poderiam virar injeção de comando", () => {
    for (const bad of [
      "a.com; rm -rf /",
      "a.com$(id)",
      "../etc",
      "a b.com",
      "a.com\nb.com",
      "semponto",
      "-a.com",
      "'a.com",
    ]) {
      expect(() => assertValidDomain(bad)).toThrow();
    }
  });

  test("bloco do site: www só no domínio próprio, raiz em /srv/www/<dominio>", () => {
    const own = buildSiteBlock("a.com", true);
    expect(own).toContain("a.com, www.a.com {");
    expect(own).toContain(`root * ${WEB_ROOT}/a.com`);
    expect(own).toContain("# BEGIN atlas-site a.com");
    expect(own).toContain("# END atlas-site a.com");
    expect(buildSiteBlock("x.sites.com", false)).toContain("x.sites.com {");
    expect(buildSiteBlock("x.sites.com", false)).not.toContain("www.");
    // Páginas e a 404 revalidam sempre: link aberto antes da publicação não fica preso no 404 guardado.
    expect(own).toContain("@pages path */ *.html");
    expect(own).toContain('header @pages Cache-Control "no-cache"');
    expect(own).toMatch(
      /handle_errors \{\n\t\theader Cache-Control "no-cache"/
    );
  });

  test("script só mexe em /srv/www/<dominio> e no Caddyfile.base, com lock e backup", () => {
    const script = buildDeployScript(base);
    expect(script).toContain(`"${WEB_ROOT}/a.com"`);
    expect(script).toContain(CADDYFILE_BASE);
    expect(script).toContain("flock 9");
    expect(script).toContain(`${CADDYFILE_BASE}.atlas-bak`);
    // A checagem de conflito acontece antes de trocar qualquer arquivo.
    expect(script.indexOf("já está configurado")).toBeLessThan(
      script.indexOf("tar -xzf")
    );
  });

  test("script recusa entradas perigosas", () => {
    expect(() => buildDeployScript({ ...base, releaseId: "1; id" })).toThrow();
    expect(() =>
      buildDeployScript({ ...base, archive: "/tmp/x; id" })
    ).toThrow();
    expect(() => buildDeployScript({ ...base, domain: "a.com;id" })).toThrow();
  });

  // Executa o trecho de Caddyfile do script de verdade (awk/grep) contra um arquivo temporário.
  test("redeploy substitui o bloco do site sem duplicar nem tocar no resto", () => {
    const dir = mkdtempSync(path.join(tmpdir(), "caddy-test-"));
    const caddyfile = path.join(dir, "Caddyfile.base");
    writeFileSync(
      caddyfile,
      '{\n\temail ops@x.com\n}\n\nother.com {\n\trespond "ok"\n}\n'
    );

    const run = (includeWww: boolean) => {
      const script = buildDeployScript({ ...base, includeWww });
      // Só a parte do Caddyfile: sem tar/mv em /srv e com caminhos redirecionados ao diretório de teste.
      const caddyOnly = script
        .split("\n")
        .filter(
          l =>
            !(
              l.startsWith("mkdir -p") ||
              l.startsWith("rm -rf") ||
              l.startsWith("tar ") ||
              l.startsWith('rm -f "/tmp') ||
              l.startsWith("chmod") ||
              l.startsWith("[ ! -d") ||
              l.startsWith("mv ") ||
              l.startsWith("exec 9") ||
              l.startsWith("flock")
            )
        )
        .join("\n")
        .replaceAll(CADDYFILE_BASE, toWslPath(caddyfile));
      runBashScript(dir, "deploy.sh", caddyOnly);
    };

    run(true);
    run(false);
    const result = readFileSync(caddyfile, "utf8");

    expect(result.match(/# BEGIN atlas-site a\.com/g)?.length).toBe(1);
    expect(result).toContain("other.com {");
    expect(result).toContain("email ops@x.com");
    expect(result).toContain("a.com {");
    expect(result).not.toContain("www.a.com");
    expect(readFileSync(`${caddyfile}.atlas-bak`, "utf8")).toContain(
      "www.a.com"
    );
  });

  test("recusa domínio já configurado fora do Atlas", () => {
    const dir = mkdtempSync(path.join(tmpdir(), "caddy-test-"));
    const caddyfile = path.join(dir, "Caddyfile.base");
    writeFileSync(caddyfile, 'a.com {\n\trespond "manual"\n}\n');
    const script = buildDeployScript(base)
      .split("\n")
      .filter(
        l => !/^(mkdir -p|rm -rf|tar |chmod|\[ ! -d|mv |exec 9|flock)/.test(l)
      )
      .join("\n")
      .replaceAll(CADDYFILE_BASE, toWslPath(caddyfile));
    expect(() => runBashScript(dir, "conflict.sh", script)).toThrow();
    expect(readFileSync(caddyfile, "utf8")).toBe(
      'a.com {\n\trespond "manual"\n}\n'
    );
  });
});

describe("deploy local: arquivos já gravados na release (sem tar)", () => {
  const prepare = () => {
    const dir = mkdtempSync(path.join(tmpdir(), "caddy-local-"));
    const webRoot = path.join(dir, "www");
    const caddyfile = path.join(dir, "Caddyfile.base");
    writeFileSync(caddyfile, 'other.com {\n\trespond "ok"\n}\n');
    mkdirSync(path.join(webRoot, "a.com"), { recursive: true });
    writeFileSync(path.join(webRoot, "a.com", "velho.html"), "velho");
    const script = buildDeployScript({ ...base, archive: null, webRoot })
      .split("\n")
      // flock não existe em todo sistema de teste; o resto roda de verdade.
      .filter(l => !/^(exec 9|flock)/.test(l))
      .join("\n")
      .replaceAll(CADDYFILE_BASE, toWslPath(caddyfile));
    return { caddyfile, dir, script, webRoot };
  };

  test("a release fica ao lado da pasta no ar e o script não empacota nem extrai", () => {
    expect(releaseDir("a.com", "1700000000")).toBe(
      `${WEB_ROOT}/a.com.new-1700000000`
    );
    expect(() => releaseDir("a.com", "1; id")).toThrow();
    expect(() => releaseDir("a.com;id", "1")).toThrow();
    const script = buildDeployScript({ ...base, archive: null });
    expect(script).not.toContain("tar ");
    expect(script).not.toContain("/tmp/atlas-site");
    expect(script).toContain(`"${WEB_ROOT}/a.com.new-1700000000"`);
  });

  test("troca a pasta no ar pela release e grava o bloco do Caddy", () => {
    const { caddyfile, dir, script, webRoot } = prepare();
    const release = releaseDir("a.com", base.releaseId, webRoot);
    mkdirSync(release, { recursive: true });
    writeFileSync(path.join(release, "index.html"), "novo");
    runBashScript(dir, "local.sh", script);
    expect(readdirSync(path.join(webRoot, "a.com"))).toEqual(["index.html"]);
    expect(readdirSync(webRoot)).toEqual(["a.com"]);
    expect(readFileSync(caddyfile, "utf8")).toContain(
      "# BEGIN atlas-site a.com"
    );
  });

  test("sem a release, falha e o site no ar fica como estava", () => {
    const { dir, script, webRoot } = prepare();
    expect(() => runBashScript(dir, "missing.sh", script)).toThrow();
    expect(readdirSync(path.join(webRoot, "a.com"))).toEqual(["velho.html"]);
  });
});

describe("buildRemoveScript", () => {
  test("remove só o bloco e a pasta do próprio domínio", () => {
    const script = buildRemoveScript({ domain: "a.sites.com" });
    expect(script).toContain('b="# BEGIN atlas-site a.sites.com"');
    expect(script).toContain('e="# END atlas-site a.sites.com"');
    expect(script).toContain('rm -rf "/srv/www/a.sites.com"');
    expect(script).toContain("flock 9");
  });

  test("respeita a pasta configurada e rejeita entradas perigosas", () => {
    expect(
      buildRemoveScript({ domain: "a.com", webRoot: "/opt/caddy/sites" })
    ).toContain('rm -rf "/opt/caddy/sites/a.com"');
    expect(() => buildRemoveScript({ domain: "a.com;rm -rf /" })).toThrow();
    expect(() =>
      buildRemoveScript({ domain: "a.com", webRoot: "/opt/../etc" })
    ).toThrow();
  });

  test("executa: tira só o bloco do domínio e mantém o resto do Caddyfile", () => {
    const dir = mkdtempSync(path.join(tmpdir(), "caddy-rm-"));
    const caddyfile = path.join(dir, "Caddyfile.base");
    const nodeWebRoot = path.join(dir, "sites");
    const webRoot = toWslPath(nodeWebRoot);
    writeFileSync(
      caddyfile,
      `(cloudflare) {\n\ttls {\n\t\tdns cloudflare x\n\t}\n}\n${buildSiteBlock("a.sites.com", false)}${buildSiteBlock("b.sites.com", false)}`
    );
    mkdirSync(path.join(nodeWebRoot, "a.sites.com"), { recursive: true });
    mkdirSync(path.join(nodeWebRoot, "b.sites.com"), { recursive: true });

    const script = buildRemoveScript({ domain: "a.sites.com" })
      .replaceAll(WEB_ROOT, webRoot)
      .split("\n")
      .filter(l => !/^\s*(exec 9|flock)/.test(l))
      .join("\n")
      .replaceAll(CADDYFILE_BASE, toWslPath(caddyfile));
    runBashScript(dir, "remove.sh", script);
    runBashScript(dir, "remove.sh", script);

    const result = readFileSync(caddyfile, "utf8");
    expect(result).not.toContain("a.sites.com");
    expect(result).toContain("b.sites.com {");
    expect(result).toContain("(cloudflare)");
    expect(readdirSync(nodeWebRoot)).toEqual(["b.sites.com"]);
  });
});
