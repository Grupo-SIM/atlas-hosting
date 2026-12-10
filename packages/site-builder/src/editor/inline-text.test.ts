import { describe, expect, test } from "bun:test";
import {
  editedParts,
  editKeepingMarks,
  inlineTarget,
  inlineTextPatch,
  textLines,
} from "./inline-text.js";

const fields = [
  { key: "title", kind: "text", label: "Título" },
  { key: "body", kind: "textarea", label: "Texto" },
  { key: "image", kind: "image", label: "Imagem" },
  {
    itemFields: [
      { key: "name", kind: "text", label: "Nome" },
      { key: "role", kind: "text", label: "Cargo" },
    ],
    key: "team",
    kind: "list",
    label: "Equipe",
  },
] as never;

const patch = (
  props: Record<string, unknown>,
  oldText: string,
  newText: string,
  defaults: Record<string, unknown> = {}
) =>
  inlineTextPatch(
    fields,
    props,
    defaults,
    { n: 1, value: oldText },
    oldText,
    newText
  );

describe("inlineTextPatch", () => {
  test("grava o texto novo no campo que guarda o texto da tela", () => {
    expect(patch({ title: "Olá mundo" }, "Olá mundo", "Oi")).toEqual({
      title: "Oi",
    });
  });

  test("vale o texto padrão do bloco quando a prop ainda não foi editada", () => {
    expect(patch({}, "Padrão", "Novo", { title: "Padrão" })).toEqual({
      title: "Novo",
    });
  });

  test("troca só o campo do item da lista, sem tocar nos outros itens", () => {
    const team = [
      { name: "Ana", role: "CEO" },
      { name: "Beto", role: "CTO" },
    ];
    expect(patch({ team }, "Beto", "Bia")).toEqual({
      team: [
        { name: "Ana", role: "CEO" },
        { name: "Bia", role: "CTO" },
      ],
    });
  });

  test("texto com **negrito**: troca só o que mudou, o negrito fica", () => {
    expect(
      patch(
        { body: "Veja o **guia** agora" },
        "Veja o guia agora",
        "Veja o guia hoje"
      )
    ).toEqual({ body: "Veja o **guia** hoje" });
  });

  test("palavra em destaque guardada em outro campo muda junto", () => {
    const hl = [
      ...(fields as unknown as object[]),
      { key: "highlight", kind: "text", label: "Destaque" },
    ] as never;
    const props = {
      highlight: "Marketing Digital",
      title: "Funciona No Marketing Digital",
    };
    const run = (next: string) =>
      inlineTextPatch(
        hl,
        props,
        {},
        { n: 1, value: props.title },
        props.title,
        next,
        ["Marketing Digital"]
      );
    expect(run("Funciona No Marketing Online")).toEqual({
      highlight: "Marketing Online",
      title: "Funciona No Marketing Online",
    });
    // Fora do destaque: só o título.
    expect(run("Funciona Sempre No Marketing Digital")).toEqual({
      title: "Funciona Sempre No Marketing Digital",
    });
  });

  test("campo com várias linhas não é editado no canvas", () => {
    expect(patch({ body: "linha 1\nlinha 2" }, "linha 1 linha 2", "x")).toBe(
      null
    );
  });

  test("o mesmo texto em dois campos é ambíguo", () => {
    expect(patch({ body: "Igual", title: "Igual" }, "Igual", "x")).toBe(null);
  });

  test("texto que nenhum campo guarda não é editado", () => {
    expect(patch({ title: "Outro" }, "Sumiu", "x")).toBe(null);
  });
});

describe("inlineTarget — texto que vem do site, não do bloco", () => {
  const site = {
    categories: [{ id: "c1", name: "Economia", slug: "economia" }],
    menu: [
      { href: "/", label: "Início" },
      { children: [{ href: "/x", label: "Sub" }], href: "/a", label: "Área" },
    ],
    posts: [
      {
        excerpt: "Resumo do post",
        id: "p1",
        slug: "pacote",
        title: "Pacote de incentivos",
      },
    ],
  } as never;
  const run = (hint: Record<string, unknown>, oldText: string) =>
    inlineTarget({
      defaults: {},
      fields: [],
      hint: { n: 1, value: oldText, ...hint },
      newText: "Novo",
      oldText,
      props: {},
      site,
    });

  test("título do post vem do link do card", () => {
    expect(run({ href: "/pacote/" }, "Pacote de incentivos")).toEqual({
      id: "p1",
      kind: "post",
      patch: { title: "Novo" },
      what: "Título",
    });
  });

  test("resumo do post", () => {
    expect(run({ href: "/pacote/" }, "Resumo do post")).toMatchObject({
      patch: { excerpt: "Novo" },
    });
  });

  test("item e subitem do menu", () => {
    const a = run({}, "Início");
    expect(a?.kind === "menu" && a.menu[0]?.label).toBe("Novo");
    const b = run({}, "Sub");
    expect(b?.kind === "menu" && b.menu[1]?.children?.[0]?.label).toBe("Novo");
  });

  test("texto que o site não guarda não é editado", () => {
    expect(run({}, "Qualquer coisa")).toBe(null);
  });
});

describe("texto de vários parágrafos (o texto do post)", () => {
  const body =
    "Primeiro parágrafo do post.\n\nSegundo com **negrito**.\n\nTerceiro parágrafo.";

  test("troca só o parágrafo clicado", () => {
    expect(patch({ body }, "Terceiro parágrafo.", "Terceiro editado.")).toEqual(
      {
        body: "Primeiro parágrafo do post.\n\nSegundo com **negrito**.\n\nTerceiro editado.",
      }
    );
  });

  test("parágrafo com formatação: troca o trecho e mantém o negrito", () => {
    expect(
      patch({ body }, "Segundo com negrito.", "Segundo com mais negrito.")
    ).toEqual({
      body: "Primeiro parágrafo do post.\n\nSegundo com mais **negrito**.\n\nTerceiro parágrafo.",
    });
  });

  test("parágrafo repetido no campo: na dúvida, não mexe", () => {
    expect(patch({ body: "Igual.\n\nIgual." }, "Igual.", "Novo")).toBeNull();
  });
});

describe("texto colado em parágrafos (quebras de linha)", () => {
  test("textLines: mantém as quebras, junta espaços e limita as linhas em branco", () => {
    expect(textLines("  A  linha\r\n\r\n\r\n\r\nB  b  \n C ")).toBe(
      "A linha\n\nB b\nC"
    );
  });

  test("campo de várias linhas guarda os parágrafos como foram colados", () => {
    expect(
      patch({ body: "Texto velho" }, "Texto velho", "Primeiro.\n\nSegundo.")
    ).toEqual({ body: "Primeiro.\n\nSegundo." });
  });

  test("campo de uma linha junta as linhas", () => {
    expect(patch({ title: "Velho" }, "Velho", "A\n\nB")).toEqual({
      title: "A B",
    });
  });

  test("texto com parágrafos que a tela mostra pode ser editado de novo no canvas", () => {
    expect(patch({ body: "A\n\nB" }, "A\n\nB", "A\n\nB\n\nC")).toEqual({
      body: "A\n\nB\n\nC",
    });
  });

  test("se a tela não mostra as quebras, não troca o texto inteiro (as quebras se perderiam)", () => {
    expect(patch({ body: "A\nB" }, "A B", "Novo")).toBeNull();
  });
});

describe("editKeepingMarks — texto com marcação editado na tela", () => {
  test("dentro do negrito", () => {
    expect(editKeepingMarks("ab **cd** ef", "ab cd ef", "ab cX ef")).toBe(
      "ab **cX** ef"
    );
  });

  test("apagando por cima da borda do negrito, as marcas fecham certo", () => {
    expect(editKeepingMarks("ab **cd** ef", "ab cd ef", "ad ef")).toBe(
      "a**d** ef"
    );
  });

  test("apagando o negrito inteiro, as marcas vazias saem", () => {
    expect(editKeepingMarks("ab **cd** ef", "ab cd ef", "ab ef")).toBe("ab ef");
  });

  test("link: troca o texto, o endereço fica", () => {
    expect(
      editKeepingMarks(
        "Leia [o guia](https://x.com/a) já",
        "Leia o guia já",
        "Leia o manual já"
      )
    ).toBe("Leia [o manual](https://x.com/a) já");
  });

  test("letra igual a uma do endereço logo depois do link não confunde", () => {
    expect(editKeepingMarks("[a](https://b.com)b", "ab", "abc")).toBe(
      "[a](https://b.com)bc"
    );
  });

  test("destaques {{ }} e [[ ]]", () => {
    expect(
      editKeepingMarks("Ganhe {{50%}} hoje", "Ganhe 50% hoje", "Ganhe 60% hoje")
    ).toBe("Ganhe {{60%}} hoje");
  });

  test("texto que não é o da tela: não mexe", () => {
    expect(editKeepingMarks("**outro**", "nada", "x")).toBeNull();
  });
});

describe("editedParts: título e destaque em campos diferentes, lado a lado", () => {
  const before = ["Marketing Digital Para Quem", " ", "Toca o Negócio"];

  test("pelos nós: só o título mudou", () => {
    expect(
      editedParts(before, "Marketing Online Para Quem Toca o Negócio", [
        "Marketing Online Para Quem",
        " ",
        "Toca o Negócio",
      ])
    ).toEqual([{ index: 0, text: "Marketing Online Para Quem" }]);
  });

  test("sem os nós: acha a parte pelo que ficou igual em volta", () => {
    expect(
      editedParts(before, "Marketing Digital Para Quem Toca o Próprio Negócio")
    ).toEqual([{ index: 2, text: "Toca o Próprio Negócio" }]);
    expect(
      editedParts(before, "Vendas Digital Para Quem Toca o Negócio")
    ).toEqual([{ index: 0, text: "Vendas Digital Para Quem" }]);
  });

  test("destaque apagado inteiro: a parte fica vazia", () => {
    expect(editedParts(before, "Marketing Digital Para Quem")).toEqual([
      { index: 2, text: "" },
    ]);
  });

  test("edição que pega as duas partes: nenhuma serve", () => {
    expect(editedParts(before, "Tudo novo")).toEqual([]);
  });

  test("letra colada na divisa: as duas servem pelo texto, o nó decide", () => {
    expect(
      editedParts(before, "Marketing Digital Para QuemX Toca o Negócio")
    ).toHaveLength(2);
    expect(
      editedParts(before, "Marketing Digital Para QuemX Toca o Negócio", [
        "Marketing Digital Para QuemX",
        " ",
        "Toca o Negócio",
      ])
    ).toEqual([{ index: 0, text: "Marketing Digital Para QuemX" }]);
  });
});
