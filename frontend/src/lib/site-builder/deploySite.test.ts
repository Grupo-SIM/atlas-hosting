import { describe, expect, test } from "bun:test";
import { mkdtempSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { writeSiteFiles } from "./deploySite";

describe("writeSiteFiles", () => {
  test("grava todas as páginas, com as pastas, mesmo em centenas de arquivos", async () => {
    const root = path.join(
      mkdtempSync(path.join(tmpdir(), "site-files-")),
      "site"
    );
    const files = [
      { content: "home", path: "index.html" },
      ...Array.from({ length: 300 }, (_, i) => ({
        content: `post ${i}`,
        path: `post-${i}/index.html`,
      })),
      { content: "p2", path: "categoria/esportes/page/2/index.html" },
    ];
    await writeSiteFiles(root, files);
    for (const f of files) {
      expect(readFileSync(path.join(root, f.path), "utf8")).toBe(f.content);
    }
  });

  test("nenhum caminho escapa da pasta do site", async () => {
    const root = path.join(
      mkdtempSync(path.join(tmpdir(), "site-files-")),
      "site"
    );
    await expect(
      writeSiteFiles(root, [{ content: "x", path: "../fora.html" }])
    ).rejects.toThrow("Caminho inválido");
  });
});
