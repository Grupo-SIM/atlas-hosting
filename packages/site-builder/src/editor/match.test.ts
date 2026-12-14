import { describe, expect, test } from "bun:test";
import { getBlockDefinition } from "../blocks/registry.js";
import { matchItem } from "./Inspector.js";

describe("matchItem — campos relacionados", () => {
  const def = getBlockDefinition("mkHero");
  if (!def) throw new Error("mkHero não registrado");
  const keys = (props: Record<string, unknown>, value: string) =>
    matchItem(def.fields, props, def.defaults, { n: 1, value }).map(
      m => m.field.key
    );

  test("clicar na foto do hero abre também a foto do hover (mesmo vazia)", () => {
    expect(keys({ image: "/a.jpg", imageHover: "" }, "/a.jpg")).toEqual([
      "image",
      "imageHover",
    ]);
  });

  test("clicar na foto do hover abre as duas, na ordem do painel", () => {
    expect(keys({ image: "/a.jpg", imageHover: "/b.jpg" }, "/b.jpg")).toEqual([
      "image",
      "imageHover",
    ]);
  });

  test("clicar no título não puxa as fotos", () => {
    expect(keys({ image: "/a.jpg", title: "Olá mundo" }, "Olá mundo")).toEqual([
      "title",
    ]);
  });
});

describe("matchItem — texto com marcação e listas dentro de itens", () => {
  const fields = [
    { key: "text", kind: "textarea", label: "Texto" },
    {
      itemFields: [
        { key: "name", kind: "text", label: "Nome" },
        {
          itemFields: [{ key: "label", kind: "text", label: "Opção" }],
          key: "options",
          kind: "list",
          label: "Opções",
        },
      ],
      key: "cards",
      kind: "list",
      label: "Cartões",
    },
  ] as never;

  test("acha o campo mesmo com **negrito** e [link](url) no valor", () => {
    const m = matchItem(
      fields,
      { text: "Veja o **guia** e o [manual](https://x.com) agora" },
      {},
      { n: 1, value: "Veja o guia e o manual agora" }
    );
    expect(m.map(x => x.field.key)).toEqual(["text"]);
  });

  test("texto de uma opção dentro de um cartão abre o cartão", () => {
    const m = matchItem(
      fields,
      {
        cards: [
          { name: "A", options: [] },
          { name: "B", options: [{ label: "PAGO" }] },
        ],
      },
      {},
      { n: 1, value: "PAGO" }
    );
    expect(m).toHaveLength(1);
    expect(m[0]).toMatchObject({ index: 1, kind: "item" });
  });
});

describe("matchItem — campo declarado pelo bloco (data-sb-field)", () => {
  const fields = [
    { key: "logo", kind: "image", label: "Logo" },
    { key: "logoUrl", kind: "url", label: "Link do logo" },
    {
      itemFields: [{ key: "image", kind: "image", label: "Foto" }],
      key: "wall",
      kind: "list",
      label: "Paredes",
    },
  ] as const;
  const props = { logo: "", wall: [{ image: "/a.jpg" }, { image: "/a.jpg" }] };
  const run = (field: string) =>
    matchItem([...fields], props, {}, { field, n: 1, value: "" }).map(m =>
      m.kind === "item" ? `${m.field.key}#${m.index}` : m.field.key
    );

  test("logo desenhado (sem texto nem src) abre o campo do logo e o link", () => {
    expect(run("logo logoUrl")).toEqual(["logo", "logoUrl"]);
  });

  test("mesma foto em dois itens: vale o índice, não o src", () => {
    expect(run("wall.1")).toEqual(["wall#1"]);
  });

  test("campo ou índice que não existe é ignorado", () => {
    expect(run("nada wall.9")).toEqual([]);
  });
});

describe("matchItem — item certo quando o texto se repete nos itens", () => {
  const def = getBlockDefinition("afCtaCards");
  if (!def) throw new Error("afCtaCards não registrado");
  const items = [
    ["Organização Inteligente", "Tenha seus cursos organizados."],
    ["Experiência do Aluno", "Uma jornada envolvente."],
    ["Upload Rápido", "Publique vídeos e PDFs."],
  ].map(([title, text], i) => ({
    buttonLabel: "Assinar",
    buttonUrl: "#planos",
    image: `/c${i}.jpg`,
    text,
    title,
  }));
  const card = (i: number) =>
    `${items[i]?.title}${items[i]?.text}${items[i]?.buttonLabel}`;
  const indexes = (value: string, context?: string[]) =>
    matchItem(def.fields, { items }, def.defaults, { context, n: 1, value })
      .filter(m => m.kind === "item" && !m.other)
      .map(m => (m.kind === "item" ? m.index : -1));

  test("a caixa do 2º cartão abre o 2º item, não o 1º (todos têm o botão Assinar)", () => {
    expect(indexes(card(1), [card(1)])).toEqual([1]);
  });

  test("o botão Assinar do 3º cartão abre o 3º item pelo cartão em volta", () => {
    expect(
      indexes("Assinar", [card(2), items.map((_, i) => card(i)).join("")])
    ).toEqual([2]);
  });

  test("sem texto próprio (o ícone), vale o cartão em volta", () => {
    expect(
      indexes("", [card(1), items.map((_, i) => card(i)).join("")])
    ).toEqual([1]);
  });

  test("a caixa com todos os cartões continua mostrando todos", () => {
    const all = items.map((_, i) => card(i)).join("");
    expect(indexes(all, [all])).toEqual([0, 1, 2]);
  });

  test("sem o texto em volta, o botão repetido mostra todos (como antes)", () => {
    expect(indexes("Assinar")).toEqual([0, 1, 2]);
  });
});

describe("matchItem — mesmo texto, imagens diferentes", () => {
  const def = getBlockDefinition("afCtaCards");
  if (!def) throw new Error("afCtaCards não registrado");
  const items = ["a", "b", "c"].map(k => ({
    buttonLabel: "Ver mais",
    buttonUrl: `https://loja.com/${k}`,
    image: `https://img.com/${k}.jpg`,
    text: "",
    title: "",
  }));
  const indexes = (value: string, inner?: string[]) =>
    matchItem(def.fields, { items }, def.defaults, { inner, n: 1, value })
      .filter(m => m.kind === "item" && !m.other)
      .map(m => (m.kind === "item" ? m.index : -1));

  test("o cartão clicado (só “Ver mais” de texto) é achado pela imagem e pelo link dele", () => {
    expect(
      indexes("Ver mais", ["https://img.com/b.jpg?w=800", "https://loja.com/b"])
    ).toEqual([1]);
  });

  test("sem imagem nem link dentro, continuam todos", () => {
    expect(indexes("Ver mais")).toEqual([0, 1, 2]);
  });
});
