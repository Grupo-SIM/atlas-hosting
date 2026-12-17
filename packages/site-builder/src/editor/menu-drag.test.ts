import { describe, expect, test } from "bun:test";
import { applyMenuDrop, dropZone, type MenuSubs } from "./menu-drag.js";

interface Item {
  children?: { href: string; label: string }[];
  dynamic?: boolean;
  href: string;
  label: string;
}
const subs: MenuSubs<Item> = {
  from: l => ({ href: l.url, label: l.label }),
  get: m =>
    m.dynamic
      ? null
      : (m.children ?? []).map(c => ({ label: c.label, url: c.href })),
  set: (m, kids) => {
    const { children: _, ...rest } = m;
    return kids.length
      ? { ...rest, children: kids.map(k => ({ href: k.url, label: k.label })) }
      : rest;
  },
};
const view = (m: Item) => ({ label: m.label, url: m.href });
const menu = (): Item[] => [
  { href: "/", label: "Início" },
  { children: [{ href: "/a", label: "A" }], href: "/blog", label: "Blog" },
  { href: "/politica", label: "Política" },
  { dynamic: true, href: "", label: "Categorias" },
];
const shape = (items: Item[] | null) =>
  items?.map(m =>
    m.children
      ? `${m.label}[${m.children.map(c => c.label).join(",")}]`
      : m.label
  );

describe("arrastar no editor do menu", () => {
  test("solto no meio de outro item, vira subitem dele (no fim do submenu)", () => {
    expect(
      shape(applyMenuDrop(menu(), view, subs, { i: 2 }, { at: "inside", i: 1 }))
    ).toEqual(["Início", "Blog[A,Política]", "Categorias"]);
    expect(
      shape(applyMenuDrop(menu(), view, subs, { i: 0 }, { at: "inside", i: 2 }))
    ).toEqual(["Blog[A]", "Política[Início]", "Categorias"]);
  });

  test("entre os subitens: entra no lugar exato", () => {
    expect(
      shape(
        applyMenuDrop(
          menu(),
          view,
          subs,
          { i: 2 },
          { at: "before", i: 1, k: 0 }
        )
      )
    ).toEqual(["Início", "Blog[Política,A]", "Categorias"]);
  });

  test("subitem solto entre os itens volta a ser item principal", () => {
    expect(
      shape(
        applyMenuDrop(
          menu(),
          view,
          subs,
          { i: 1, k: 0 },
          { at: "before", i: 0 }
        )
      )
    ).toEqual(["A", "Início", "Blog", "Política", "Categorias"]);
    // E de um submenu para outro.
    expect(
      shape(
        applyMenuDrop(
          menu(),
          view,
          subs,
          { i: 1, k: 0 },
          { at: "inside", i: 2 }
        )
      )
    ).toEqual(["Início", "Blog", "Política[A]", "Categorias"]);
  });

  test("antes/depois só muda a ordem", () => {
    expect(
      shape(applyMenuDrop(menu(), view, subs, { i: 0 }, { at: "after", i: 2 }))
    ).toEqual(["Blog[A]", "Política", "Início", "Categorias"]);
    // Sem submenu (listas próprias dos blocos): só ordem; "dentro" não vale.
    expect(
      shape(
        applyMenuDrop(menu(), view, undefined, { i: 2 }, { at: "before", i: 0 })
      )
    ).toEqual(["Política", "Início", "Blog[A]", "Categorias"]);
    expect(
      applyMenuDrop(menu(), view, undefined, { i: 2 }, { at: "inside", i: 0 })
    ).toBeNull();
  });

  test("um nível só, e o automático Categorias não entra nem recebe", () => {
    // Item com subitens não vira subitem.
    expect(
      applyMenuDrop(menu(), view, subs, { i: 1 }, { at: "inside", i: 0 })
    ).toBeNull();
    expect(
      applyMenuDrop(menu(), view, subs, { i: 1 }, { at: "before", i: 2, k: 0 })
    ).toBeNull();
    expect(
      applyMenuDrop(menu(), view, subs, { i: 3 }, { at: "inside", i: 0 })
    ).toBeNull();
    expect(
      applyMenuDrop(menu(), view, subs, { i: 0 }, { at: "inside", i: 3 })
    ).toBeNull();
    // Nele mesmo, ou no mesmo lugar: nada muda.
    expect(
      applyMenuDrop(menu(), view, subs, { i: 2 }, { at: "inside", i: 2 })
    ).toBeNull();
    expect(
      applyMenuDrop(menu(), view, subs, { i: 0 }, { at: "before", i: 1 })
    ).toBeNull();
    expect(
      applyMenuDrop(menu(), view, subs, { i: 1, k: 0 }, { at: "inside", i: 1 })
    ).toBeNull();
  });

  test("faixas da caixa: em cima antes, embaixo depois, no meio vira subitem", () => {
    const r = { height: 200, top: 100 };
    expect(dropZone(r, 110, "item", true)).toBe("before");
    expect(dropZone(r, 200, "item", true)).toBe("inside");
    expect(dropZone(r, 290, "item", true)).toBe("after");
    expect(dropZone(r, 200, "item", false)).toBe("after");
    expect(dropZone({ height: 100, top: 0 }, 40, "sub", true)).toBe("before");
  });
});
