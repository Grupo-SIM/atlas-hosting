import { describe, expect, test } from "bun:test";
import type { Block, Site } from "./index.js";
import {
  changedPaths,
  madeBefore,
  mergeSites,
  sameValue,
  shareWith,
  valueAtPath,
} from "./site-merge.js";

const block = (id: string, props: Record<string, unknown> = {}): Block => ({
  id,
  props: { title: id, ...props },
  type: "heading",
});

const base: Site = {
  categories: [{ id: "c1", name: "Viagem", slug: "viagem" }],
  categoryLayout: [],
  footer: [block("rodape")],
  header: [block("topo")],
  menu: [{ href: "/", label: "Início" }],
  name: "Site",
  pages: [
    {
      blocks: [block("a"), block("b", { text: "x" }), block("c")],
      id: "home",
      slug: "",
      status: "published",
      title: "Início",
    },
    {
      blocks: [block("d")],
      id: "sobre",
      slug: "sobre",
      status: "published",
      title: "Sobre",
    },
  ],
  postLayout: [],
  posts: [],
  theme: { accent: "#f00", bg: "#fff" },
};

/** Cópia do site com `f` aplicada (como o editor: um objeto novo para o que mudou). */
const edit = (s: Site, f: (s: Site) => void): Site => {
  const c = structuredClone(s);
  f(c);
  return c;
};
const home = (s: Site) => s.pages[0]?.blocks ?? [];
const ids = (list: { id: string }[]) => list.map(x => x.id);
const props = (s: Site, id: string) =>
  [...home(s), ...(s.pages[1]?.blocks ?? [])].find(b => b.id === id)?.props;

describe("junção de quem edita ao mesmo tempo", () => {
  test("cada um mexe num bloco: as duas alterações ficam", () => {
    const mine = edit(base, s => {
      (home(s)[0] as Block).props.title = "meu";
    });
    const theirs = edit(base, s => {
      (home(s)[2] as Block).props.title = "deles";
    });
    const out = mergeSites(base, mine, theirs);
    expect(props(out, "a")?.title).toBe("meu");
    expect(props(out, "c")?.title).toBe("deles");
  });

  test("no mesmo bloco, campos diferentes juntam; o mesmo campo fica com o deste editor", () => {
    const mine = edit(base, s => {
      const b = home(s)[1] as Block;
      b.props.title = "meu título";
      b.props.text = "meu texto";
    });
    const theirs = edit(base, s => {
      const b = home(s)[1] as Block;
      b.props.text = "texto deles";
      b.style = { color: "red" };
    });
    const out = mergeSites(base, mine, theirs);
    const b = home(out)[1];
    expect(b?.props).toEqual({ text: "meu texto", title: "meu título" });
    expect(b?.style).toEqual({ color: "red" });
  });

  test("tema: chave por chave", () => {
    const mine = edit(base, s => {
      s.theme.accent = "#0f0";
    });
    const theirs = edit(base, s => {
      s.theme.bg = "#000";
      s.theme.fontBody = "Inter";
    });
    expect(mergeSites(base, mine, theirs).theme).toEqual({
      accent: "#0f0",
      bg: "#000",
      fontBody: "Inter",
    });
  });

  test("blocos novos dos dois lados entram, cada um depois do bloco que vinha antes dele", () => {
    const mine = edit(base, s => {
      home(s).splice(1, 0, block("meu"));
    });
    const theirs = edit(base, s => {
      home(s).push(block("deles"));
    });
    expect(ids(home(mergeSites(base, mine, theirs)))).toEqual([
      "a",
      "meu",
      "b",
      "c",
      "deles",
    ]);
  });

  test("excluído por um lado e intocado pelo outro: sai", () => {
    const mine = edit(base, s => {
      (home(s)[0] as Block).props.title = "meu";
    });
    const theirs = edit(base, s => {
      home(s).splice(1, 1);
    });
    expect(ids(home(mergeSites(base, mine, theirs)))).toEqual(["a", "c"]);
  });

  test("excluído por um lado e alterado pelo outro: fica (não se perde trabalho)", () => {
    const mine = edit(base, s => {
      home(s).splice(1, 1);
    });
    const theirs = edit(base, s => {
      (home(s)[1] as Block).props.title = "deles";
    });
    const out = mergeSites(base, mine, theirs);
    expect(ids(home(out))).toEqual(["a", "b", "c"]);
    expect(props(out, "b")?.title).toBe("deles");
  });

  test("movido por um lado e alterado pelo outro: fica um só, no lugar novo", () => {
    const mine = edit(base, s => {
      const [b] = home(s).splice(1, 1);
      s.pages[1]?.blocks.push(b as Block);
    });
    const theirs = edit(base, s => {
      (home(s)[1] as Block).props.title = "deles";
    });
    const out = mergeSites(base, mine, theirs);
    expect(ids(home(out))).toEqual(["a", "c"]);
    expect(ids(out.pages[1]?.blocks ?? [])).toEqual(["d", "b"]);
  });

  test("ordem nova de um lado vale, com o bloco novo do outro", () => {
    const mine = edit(base, s => {
      home(s).push(block("meu"));
    });
    const theirs = edit(base, s => {
      home(s).reverse();
    });
    expect(ids(home(mergeSites(base, mine, theirs)))).toEqual([
      "c",
      "meu",
      "b",
      "a",
    ]);
  });

  test("páginas e posts novos dos dois lados", () => {
    const post = (id: string) => ({
      blocks: [],
      categoryId: null,
      coverImage: null,
      excerpt: "",
      id,
      publishedAt: null,
      slug: id,
      status: "draft" as const,
      title: id,
    });
    const mine = edit(base, s => {
      s.posts.push(post("p-meu"));
    });
    const theirs = edit(base, s => {
      s.posts.push(post("p-deles"));
      s.pages.push({
        blocks: [],
        id: "nova",
        slug: "nova",
        status: "draft",
        title: "Nova",
      });
    });
    const out = mergeSites(base, mine, theirs);
    expect(ids(out.posts).sort()).toEqual(["p-deles", "p-meu"]);
    expect(ids(out.pages)).toEqual(["home", "sobre", "nova"]);
  });

  test("sem nada novo deste editor, fica exatamente o do servidor (sem salvar de novo)", () => {
    const theirs = shareWith(
      base,
      edit(base, s => {
        (home(s)[0] as Block).props.title = "deles";
      })
    );
    expect(mergeSites(base, base, theirs)).toBe(theirs);
    // E o que não mudou continua sendo o mesmo objeto do editor.
    expect(theirs.pages[1]).toBe(base.pages[1] as never);
    expect(theirs.header).toBe(base.header);
  });

  test("o servidor igual ao que o editor tem: nada muda", () => {
    const mine = edit(base, s => {
      s.name = "Novo nome";
    });
    const theirs = shareWith(base, structuredClone(base));
    expect(theirs).toBe(base);
    expect(mergeSites(base, mine, theirs)).toBe(mine);
  });
});

describe("sameValue", () => {
  test("ignora a ordem das chaves e as chaves com undefined, como o JSON", () => {
    expect(sameValue({ a: 1, b: undefined, c: [1] }, { a: 1, c: [1] })).toBe(
      true
    );
    expect(sameValue({ a: 1 }, { a: 2 })).toBe(false);
    expect(sameValue([1, 2], [2, 1])).toBe(false);
  });
});

describe("edição feita em cima do site de antes da junção", () => {
  // Chegou a alteração de outra pessoa (título do bloco "c" e um bloco novo) enquanto uma imagem subia.
  const theirs = edit(base, s => {
    (home(s)[2] as Block).props.title = "deles";
    home(s).push(block("novo"));
  });
  const paths = changedPaths(base, theirs);
  const after = mergeSites(base, base, shareWith(base, theirs));

  test("os caminhos mudados apontam o valor e a lista de blocos", () => {
    expect(paths.length).toBe(2);
    expect(paths.map(p => valueAtPath(theirs, p))).toContainEqual("deles");
  });

  test("a edição atrasada (feita no site de antes) é reconhecida; a feita depois, não", () => {
    const late = edit(base, s => {
      (home(s)[0] as Block).props.title = "imagem";
    });
    const fresh = edit(after, s => {
      (home(s)[0] as Block).props.title = "imagem";
    });
    expect(madeBefore(late, base, after, paths)).toBe(true);
    expect(madeBefore(fresh, base, after, paths)).toBe(false);
    // Juntando de novo, a atrasada fica com o que a outra pessoa fez.
    const fixed = mergeSites(base, late, after);
    expect(props(fixed, "a")?.title).toBe("imagem");
    expect(props(fixed, "c")?.title).toBe("deles");
    expect(ids(home(fixed))).toEqual(["a", "b", "c", "novo"]);
  });
});
