import { describe, expect, test } from "bun:test";
import {
  getTemplate,
  listAdminTemplates,
  listTemplates,
} from "../templates/index.js";
import {
  ALL_PERMISSIONS,
  clampGrant,
  deniedPermissions,
  isPostsOnly,
  permissionsOf,
  restrictSite,
} from "./access.js";
import type { Block, Site } from "./index.js";

const base = (): Site => {
  const site = getTemplate("marketing-raiz")?.site;
  if (!site) throw new Error("template");
  return structuredClone(site);
};

/** Primeiro bloco de uma página com um texto em `props`. */
function textBlock(site: Site): Block {
  for (const p of site.pages)
    for (const b of p.blocks)
      if (
        Object.values(b.props).some(v => typeof v === "string" && v.length > 3)
      )
        return b;
  throw new Error("sem bloco de texto");
}

const textKey = (b: Block) =>
  Object.keys(b.props).find(k => typeof b.props[k] === "string") as string;

describe("níveis de acesso", () => {
  test("Administrador = tudo; Visualizador = nada; Editor = as marcadas", () => {
    expect(permissionsOf("admin")).toEqual([...ALL_PERMISSIONS]);
    expect(permissionsOf("viewer", ["posts"])).toEqual([]);
    expect(permissionsOf("editor", ["colors", "x", "posts"])).toEqual([
      "posts",
      "colors",
    ]);
    expect(isPostsOnly(["posts", "publish"])).toBe(true);
    expect(isPostsOnly(["posts", "colors"])).toBe(false);
  });

  test("ninguém dá mais do que tem", () => {
    const editor = {
      permissions: permissionsOf("editor", ["posts", "team"]),
      role: "editor" as const,
    };
    expect(clampGrant(editor, "admin", [])).toEqual({
      error: "Só um Administrador pode criar outro Administrador.",
    });
    expect("error" in clampGrant(editor, "editor", ["colors"])).toBe(true);
    expect(clampGrant(editor, "editor", ["posts"])).toEqual({
      permissions: ["posts"],
      role: "editor",
    });
    expect(clampGrant({ permissions: [], role: "owner" }, "admin", [])).toEqual(
      {
        permissions: [],
        role: "admin",
      }
    );
  });
});

describe("restrictSite (vale para qualquer template)", () => {
  test("tudo liberado: o que veio passa inteiro (mesma referência)", () => {
    const stored = base();
    const next = structuredClone(stored);
    next.name = "Outro nome";
    next.theme = { ...next.theme, accent: "#ff0000" };
    expect(restrictSite(stored, next, ALL_PERMISSIONS)).toBe(next);
  });

  test("só Cores: troca a cor do texto de um item, não o texto", () => {
    const stored = base();
    const b = textBlock(stored);
    const k = textKey(b);
    const next = structuredClone(stored);
    const nb = textBlock(next);
    nb.style = {
      ...nb.style,
      color: "linear-gradient(90deg, #f00 0%, #00f 100%)",
    };
    nb.elStyles = { ...nb.elStyles, "1.1": { color: "#00ff00", fontSize: 40 } };
    nb.props = { ...nb.props, [k]: "TEXTO HACKEADO" };
    const out = restrictSite(stored, next, ["colors"]);
    const ob = textBlock(out);
    expect(ob.style?.color).toContain("gradient");
    expect(ob.elStyles?.["1.1"]).toEqual({ color: "#00ff00" });
    expect(ob.props[k]).toBe(b.props[k]);
    expect(deniedPermissions(stored, next, ["colors"]).sort()).toEqual([
      "content",
      "style",
    ]);
    // a cor sozinha passa inteira
    const onlyColor = structuredClone(stored);
    const cb = textBlock(onlyColor);
    cb.style = { ...cb.style, color: "#123456" };
    expect(deniedPermissions(stored, onlyColor, ["colors"])).toEqual([]);
  });

  test("só Textos: muda o texto, não remove nem move bloco", () => {
    const stored = base();
    const k = textKey(textBlock(stored));
    const next = structuredClone(stored);
    textBlock(next).props[k] = "Novo texto";
    expect(deniedPermissions(stored, next, ["content"])).toEqual([]);
    const removed = structuredClone(stored);
    removed.pages[0]?.blocks.pop();
    expect(deniedPermissions(stored, removed, ["content"])).toEqual(["layout"]);
    expect(
      restrictSite(stored, removed, ["content"]).pages[0]?.blocks.length
    ).toBe(stored.pages[0]?.blocks.length);
  });

  test("Blocos: bloco que mudou de lugar continua com o conteúdo conferido", () => {
    const stored = base();
    const next = structuredClone(stored);
    const page = next.pages[0];
    if (!page) throw new Error("página");
    const moved = page.blocks.shift() as Block;
    const k = textKey(moved) ?? "x";
    moved.props = { ...moved.props, [k]: "mudou junto" };
    page.blocks.push(moved);
    const out = restrictSite(stored, next, ["layout"]);
    const ob = out.pages[0]?.blocks.at(-1) as Block;
    expect(ob.id).toBe(moved.id);
    expect(ob.props[k]).toBe(stored.pages[0]?.blocks[0]?.props[k]);
  });

  test("Posts sem Anúncios: post novo entra, regra de anúncio do post não", () => {
    const stored = base();
    const next = structuredClone(stored);
    next.posts = [
      {
        ads: { count: 3, every: 2, side: true },
        blocks: [],
        categoryId: "nao-existe",
        coverImage: null,
        excerpt: "",
        id: "p-novo",
        publishedAt: null,
        slug: "novo",
        status: "draft",
        title: "Novo",
      },
      ...next.posts,
    ];
    next.theme = { ...next.theme, ads: "on" };
    const out = restrictSite(stored, next, ["posts"]);
    expect(out.posts[0]?.id).toBe("p-novo");
    expect(out.posts[0]?.ads).toBeUndefined();
    expect(out.posts[0]?.categoryId).toBeNull();
    expect(out.theme.ads).toBe(stored.theme.ads);
  });

  test("tema: cor vai por Cores, fonte por Tema, anúncio por Anúncios, manutenção nunca", () => {
    const stored = base();
    const next = structuredClone(stored);
    next.theme = {
      ...next.theme,
      accent: "#abcdef",
      adsConfig: "{}",
      fontBody: "'Inter', sans-serif",
      maintenance: "on",
    };
    const out = restrictSite(stored, next, ["colors"]);
    expect(out.theme.accent).toBe("#abcdef");
    expect(out.theme.fontBody).toBe(stored.theme.fontBody);
    expect(out.theme.adsConfig).toBe(stored.theme.adsConfig);
    expect(out.theme.maintenance).toBe(stored.theme.maintenance);
    const all = restrictSite(stored, next, ALL_PERMISSIONS);
    expect(all.theme.maintenance).toBe(stored.theme.maintenance);
    expect(all.theme.adsConfig).toBe("{}");
  });

  test("Visualizador: nada muda", () => {
    const stored = base();
    const next = structuredClone(stored);
    next.name = "x";
    next.menu = [];
    textBlock(next).style = { color: "#000" };
    expect(restrictSite(stored, next, [])).toEqual(stored);
  });

  test("Menu, Categorias e Páginas separados", () => {
    const stored = base();
    const next = structuredClone(stored);
    next.menu = [{ href: "/", label: "Só um" }];
    next.categories = [];
    next.pages = next.pages.slice(0, 1);
    expect(deniedPermissions(stored, next, ["menu"]).sort()).toEqual(
      ["categories", "pages"].sort()
    );
    const out = restrictSite(stored, next, ["menu", "pages"]);
    expect(out.menu).toEqual(next.menu);
    expect(out.pages.length).toBe(1);
    expect(out.categories).toEqual(stored.categories);
  });
});

describe("todos os templates", () => {
  const ids = [
    ...new Set([...listTemplates(), ...listAdminTemplates()].map(t => t.id)),
  ];

  test("sem mudança nada é recusado; cor de cada bloco passa só com Cores; texto não", () => {
    for (const id of ids) {
      const stored = getTemplate(id)?.site;
      if (!stored) continue;
      const same = structuredClone(stored);
      expect(restrictSite(stored, same, [])).toBe(same);
      for (const page of stored.pages)
        for (let i = 0; i < Math.min(page.blocks.length, 4); i++) {
          const next = structuredClone(stored);
          const b = next.pages.find(p => p.id === page.id)?.blocks[i] as Block;
          b.style = {
            ...b.style,
            color: "linear-gradient(90deg, #f00 0%, #00f 100%)",
          };
          b.elStyles = {
            ...b.elStyles,
            "1": { ...b.elStyles?.["1"], background: "#123456" },
          };
          expect([id, deniedPermissions(stored, next, ["colors"])]).toEqual([
            id,
            [],
          ]);
          expect([
            id,
            deniedPermissions(stored, next, ["content", "style"]),
          ]).toEqual([id, ["colors"]]);
        }
    }
  }, 60_000);

  test("rápido o bastante para conferir a cada edição do editor", () => {
    // O maior template: uma edição comum (um item muda) é conferida em poucos milissegundos.
    const big = ids
      .map(id => getTemplate(id)?.site as Site)
      .sort(
        (a, b) => JSON.stringify(b).length - JSON.stringify(a).length
      )[0] as Site;
    const page = big.pages.find(p => p.blocks.length) as Site["pages"][number];
    const block = page.blocks[0] as Block;
    const next: Site = {
      ...big,
      pages: big.pages.map(p =>
        p === page
          ? {
              ...p,
              blocks: [
                { ...block, style: { ...block.style, color: "#010203" } },
                ...p.blocks.slice(1),
              ],
            }
          : p
      ),
    };
    const t0 = performance.now();
    for (let i = 0; i < 20; i++) deniedPermissions(big, next, ["colors"]);
    expect((performance.now() - t0) / 20).toBeLessThan(15);
  });
});

test("excluir (esconder) ou reordenar um item é de Blocos e elementos", () => {
  const stored = base();
  const next = structuredClone(stored);
  textBlock(next).elStyles = {
    "1.1": { display: "none" },
    "1.2": { order: 2 },
  };
  expect(deniedPermissions(stored, next, ["style"])).toEqual(["layout"]);
  expect(deniedPermissions(stored, next, ["layout"])).toEqual([]);
});
