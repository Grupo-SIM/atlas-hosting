import { describe, expect, test } from "bun:test";
import { createElement } from "react";
import { prerender } from "react-dom/static";
import { createBlock } from "../blocks/registry.js";
import type { Block, MenuItem, Site } from "../model/index.js";
import { SiteRenderer } from "../renderer/SiteRenderer.js";
import { getTemplate } from "../templates/index.js";
import { isHoverLift, overlaps, shifted } from "./copy-room.js";
import {
  cutoutBlock,
  DUP_OFFSET,
  duplicateMenuItem,
  loosePlace,
  shiftPlace,
} from "./duplicate.js";
import { addFreeBlock, releaseReserve, reserveFreeSpace } from "./tree.js";

// Bloco: 1 (seção: 1.1 cabeçalho [1.1.1 título, 1.1.2 texto], 1.2 grade [1.2.1, 1.2.2]), 2 (rodapé)
const all = ["1", "1.1", "1.1.1", "1.1.2", "1.2", "1.2.1", "1.2.2", "2"];

const block = (): Block => ({
  anchor: "precos",
  children: [
    { id: "solto", place: { w: 20, x: 5, y: 5 }, props: {}, type: "image" },
    { id: "dentro", props: {}, type: "text" },
  ],
  elStyles: {
    "1": { padding: 40 },
    "1.1.1": { color: "red", translate: "30px 10px" },
  },
  groups: [["1.1.1", "1.1.2"]],
  id: "b1",
  place: undefined,
  props: { title: "Oi" },
  style: {
    background: "#000",
    color: "#fff",
    fontFamily: "Inter",
    padding: 60,
  },
  type: "hero",
});

describe("cópia solta de uma parte do bloco", () => {
  test("só a parte aparece: as outras ocultas e as caixas em volta dela somem da tela", () => {
    const copy = cutoutBlock(block(), "1.1.1", all);
    const s = copy.elStyles ?? {};
    expect(s["1.1.2"]?.display).toBe("none");
    expect(s["1.2"]?.display).toBe("none");
    expect(s["2"]?.display).toBe("none");
    expect(s["1"]).toEqual({ display: "contents", padding: 40 });
    expect(s["1.1"]).toEqual({ display: "contents" });
  });

  test("a parte fica com o que foi customizado, sem o deslocamento e sem margem; recebe o que foi medido", () => {
    const copy = cutoutBlock(block(), "1.1.1", all, { minHeight: 80 });
    expect(copy.elStyles?.["1.1.1"]).toEqual({
      color: "red",
      margin: 0,
      minHeight: 80,
    });
  });

  test("da seção só ficam letra e cor; sem âncora, grupos, itens soltos do original nem posição", () => {
    const copy = cutoutBlock(block(), "1.1.1", all);
    expect(copy.style).toEqual({
      color: "#fff",
      fontFamily: "Inter",
      padding: 0,
    });
    expect(copy.anchor).toBeUndefined();
    expect(copy.groups).toBeUndefined();
    expect(copy.place).toBeUndefined();
    expect(copy.children?.map(c => c.id)).toEqual(["dentro"]);
    expect(copy.props).toEqual({ title: "Oi" });
  });

  test("não mexe no bloco original", () => {
    const b = block();
    cutoutBlock(b, "1.1.1", all);
    expect(b).toEqual(block());
  });

  test("foto ao lado de texto solto: o texto em volta some com a letra em zero", () => {
    const s = cutoutBlock(block(), "1.1.1", all, {}, true).elStyles ?? {};
    expect(s["1.1"]).toEqual({
      display: "contents",
      fontSize: "0px",
      lineHeight: "0",
    });
  });

  test("parte de primeiro nível: nada vira contents", () => {
    const copy = cutoutBlock(block(), "2", all);
    expect(copy.elStyles?.["1"]).toEqual({ display: "none", padding: 40 });
    expect(copy.elStyles?.["2"]).toEqual({ margin: 0 });
  });
});

describe("onde a cópia solta entra", () => {
  const host = { height: 400, left: 100, top: 50, width: 1000 };

  test("na caixa do original, deslocada um pouco para a direita e para baixo", () => {
    const place = loosePlace(
      { height: 40, left: 300, top: 150, width: 250 },
      host
    );
    expect(place).toEqual({
      w: 25,
      x: Math.round(((200 + DUP_OFFSET) / 1000) * 1000) / 10,
      y: Math.round(((100 + DUP_OFFSET) / 400) * 1000) / 10,
    });
  });

  test("bloco sem tamanho: não dá para posicionar", () => {
    expect(
      loosePlace(
        { height: 1, left: 0, top: 0, width: 1 },
        { ...host, height: 0 }
      )
    ).toBeUndefined();
  });

  test("cópia de item solto: um pouco deslocada, mesma largura", () => {
    expect(
      shiftPlace({ w: 30, x: 10, y: 20 }, { height: 400, width: 1000 })
    ).toEqual({ w: 30, x: 11.6, y: 24 });
  });
});

describe("duplicar link do menu", () => {
  const menu: MenuItem[] = [
    { href: "/", label: "Início" },
    {
      children: [
        { href: "/a", label: "Sub A" },
        { href: "/b", label: "Sub B" },
      ],
      href: "/sobre",
      label: "Sobre",
    },
    { href: "/x", label: "Contato" },
    { href: "/y", label: "Contato" },
  ];

  test("item do menu: a cópia entra logo depois", () => {
    expect(duplicateMenuItem(menu, "  sobre ")?.map(m => m.label)).toEqual([
      "Início",
      "Sobre",
      "Sobre",
      "Contato",
      "Contato",
    ]);
  });

  test("nomes repetidos: o endereço desempata", () => {
    const next = duplicateMenuItem(menu, "Contato", "/y");
    expect(next?.slice(3).map(m => m.href)).toEqual(["/y", "/y"]);
  });

  test("subitem: a cópia entra no dropdown, logo depois dele", () => {
    const next = duplicateMenuItem(menu, "Sub A");
    expect(next?.[1]?.children?.map(c => c.label)).toEqual([
      "Sub A",
      "Sub A",
      "Sub B",
    ]);
    expect(menu[1]?.children).toHaveLength(2);
  });

  test("nome que não é do menu: nada", () => {
    expect(duplicateMenuItem(menu, "Política")).toBeNull();
  });
});

describe("cópia solta no site", () => {
  test("aparece dentro do bloco, com a parte à mostra e as caixas em volta como contents", async () => {
    const site = structuredClone(getTemplate("portal-noticias")?.site);
    if (!site) throw new Error("sem modelo");
    const page = site.pages.find(p => p.slug === "");
    const host = createBlock("heading");
    page?.blocks.unshift(host);
    const res = addFreeBlock(
      site,
      host.id,
      cutoutBlock(host, "1.1", ["1", "1.1"]),
      { w: 40, x: 10, y: 10 }
    );
    expect(res.id).toBeDefined();
    const { prelude } = await prerender(
      createElement(SiteRenderer, {
        path: "/",
        site: res.site,
        skipFxRuntime: true,
      })
    );
    const html = await new Response(prelude).text();
    expect(html).toContain('class="sb-free sb-free-top"');
    expect(html).toContain(
      `[data-block-id="${res.id}"]>:nth-child(1){display:contents!important}`
    );
    // A sombra ou a faixa das caixas em volta não cai em cima da cópia.
    expect(html).toContain(
      `[data-block-id="${res.id}"]>:nth-child(1)::after{display:none!important}`
    );
  });
});

describe("cópia que entra embaixo do original", () => {
  const withCopy = () => {
    const site = structuredClone(getTemplate("portal-noticias")?.site);
    if (!site) throw new Error("sem modelo");
    const page = site.pages.find(p => p.slug === "");
    const host = createBlock("heading");
    host.children = [
      { id: "outro", place: { w: 20, x: 5, y: 50 }, props: {}, type: "image" },
    ];
    page?.blocks.unshift(host);
    const res = addFreeBlock(
      site,
      host.id,
      cutoutBlock(host, "1.1", ["1", "1.1"]),
      { w: 40, x: 10, y: 60 }
    );
    if (!res.id) throw new Error("sem cópia");
    return { hostId: host.id, id: res.id, site: res.site };
  };
  const placeOf = (site: Site, id: string) => {
    for (const p of site.pages)
      for (const b of p.blocks)
        for (const c of b.children ?? []) if (c.id === id) return c;
    return undefined;
  };

  test("abre o espaço embaixo do original só em tela larga e os outros itens soltos ficam no lugar", async () => {
    const { hostId, id, site } = withCopy();
    // Bloco de 200 px que passa a ter 300: o item solto que já estava (50%) fica nos mesmos 100 px (33,3%).
    const next = reserveFreeSpace(
      site,
      id,
      { add: 100, path: "1.1", px: 124 },
      200
    );
    expect(placeOf(next, id)?.reserve).toEqual({
      add: 100,
      path: "1.1",
      px: 124,
    });
    expect(placeOf(next, id)?.place?.y).toBe(60);
    expect(placeOf(next, "outro")?.place?.y).toBeCloseTo(33.3, 0);
    const { prelude } = await prerender(
      createElement(SiteRenderer, {
        path: "/",
        site: next,
        skipFxRuntime: true,
      })
    );
    const html = await new Response(prelude).text();
    expect(html).toContain(
      `@media (min-width:861px){[data-block-id="${hostId}"]>:nth-child(1)>:nth-child(1){margin-bottom:124px!important}}`
    );
  });

  test("arrastar a cópia fecha o espaço e o que estava embaixo sobe", () => {
    const { id, site } = withCopy();
    const open = reserveFreeSpace(
      site,
      id,
      { add: 100, path: "1.1", px: 124 },
      200
    );
    const closed = releaseReserve(open, id, 300);
    expect(placeOf(closed, id)?.reserve).toBeUndefined();
    // De volta a 200 px: os itens ficam nos mesmos px (o outro volta aos 50%).
    expect(placeOf(closed, "outro")?.place?.y).toBeCloseTo(50, 0);
    expect(placeOf(closed, id)?.place?.y).toBeCloseTo(90, 0);
    // Sem espaço aberto, nada muda.
    expect(releaseReserve(closed, id, 200)).toBe(closed);
  });

  test("outra cópia segura um espaço maior do mesmo original: o bloco não muda de altura", () => {
    const { hostId, id: a, site } = withCopy();
    const second = addFreeBlock(
      site,
      hostId,
      { id: "y", props: {}, type: "text" },
      { w: 20, x: 5, y: 80 }
    );
    const b = second.id ?? "";
    let s = reserveFreeSpace(
      second.site,
      a,
      { add: 50, path: "1", px: 50 },
      200
    );
    s = reserveFreeSpace(s, b, { add: 50, path: "1", px: 100 }, 250);
    const before = placeOf(s, b)?.place;
    expect(placeOf(releaseReserve(s, a, 300), b)?.place).toEqual(before);
  });
});

describe("lugar da cópia", () => {
  const box = { bottom: 100, left: 0, right: 100, top: 0 };

  test("encostar não é cobrir: até 2 px de arredondamento", () => {
    expect(overlaps(box, shifted(box, 0, 98))).toBe(false);
    expect(overlaps(box, shifted(box, 0, 90))).toBe(true);
    expect(overlaps(box, shifted(box, 110, 0))).toBe(false);
  });

  test("efeito de passar o mouse não conta na medida; giro e deslocamento do modelo contam", () => {
    expect(isHoverLift("matrix(1.05, 0, 0, 1.05, 0, 0)")).toBe(true);
    expect(isHoverLift("matrix(1, 0, 0, 1, 0, -6)")).toBe(true);
    expect(isHoverLift("matrix(0.98, -0.17, 0.17, 0.98, 0, 0)")).toBe(false);
    expect(isHoverLift("matrix(1, 0, 0, 1, -200, -50)")).toBe(false);
    expect(isHoverLift("none")).toBe(false);
  });
});
