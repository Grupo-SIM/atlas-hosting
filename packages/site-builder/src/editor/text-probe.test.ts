import { describe, expect, test } from "bun:test";
import type { Block, Site } from "../model/index.js";
import { getTemplate } from "../templates/index.js";
import {
  candidates,
  framed,
  probeTarget,
  rotate,
  slotValue,
  textSlots,
  withSlot,
} from "./text-probe.js";
import { findBlock } from "./tree.js";

const site = () => structuredClone(getTemplate("areaflix")?.site) as Site;
const blockOf = (s: Site, type: string) =>
  s.pages.flatMap(p => p.blocks).find(b => b.type === type) as Block;

describe("sonda do texto clicado: partes puras", () => {
  test("rotate troca letras e números pelo seguinte, mantendo o resto", () => {
    expect(rotate("Az9 é-1")).toBe("Ba0 é-2");
    expect(rotate("%")).toBe("%");
  });

  test("textSlots: campos de texto do bloco, itens das listas, posts, menu e nome do site", () => {
    const s = site();
    const cards = blockOf(s, "afCtaCards");
    const slots = textSlots(s, cards);
    expect(
      slots.filter(x => x.slot.kind === "block" && x.slot.sub === "buttonLabel")
        .length
    ).toBe((cards.props.items as unknown[]).length);
    expect(slots.some(x => x.slot.kind === "site")).toBe(true);
  });

  test("candidates: o mesmo texto em vários itens, e um trecho de uma linha do campo", () => {
    const s = site();
    const pricing = blockOf(s, "afPricing");
    const slots = textSlots(s, pricing);
    const rows = String(pricing.props.features).split("\n");
    const row = rows[1] as string;
    const hit = candidates(slots, row).find(
      c => c.slot.kind === "block" && c.slot.key === "features"
    );
    expect(hit?.value.slice(hit.at, hit.at + hit.len)).toBe(row);
  });

  test("withSlot e probeTarget: troca só o trecho, no item certo", () => {
    const s = site();
    const cards = blockOf(s, "afCtaCards");
    const slot = {
      index: 1,
      key: "items",
      kind: "block" as const,
      sub: "buttonLabel",
    };
    const value = slotValue(s, cards.id, slot) as string;
    const target = probeTarget(
      s,
      cards.id,
      { at: 0, len: value.length, slot, value },
      "Quero já"
    );
    expect(target?.kind).toBe("block");
    const items =
      target?.kind === "block"
        ? (target.patch.items as { buttonLabel: string }[])
        : [];
    expect(items[1]?.buttonLabel).toBe("Quero já");
    expect(items[0]?.buttonLabel).toBe(value);
    const drawn = withSlot(s, cards.id, slot, "X");
    expect(slotValue(drawn, cards.id, slot)).toBe("X");
    // O site de antes não muda.
    expect(slotValue(s, cards.id, slot)).toBe(value);
  });

  test("probeTarget numa linha de campo de várias linhas mantém as outras", () => {
    const s = site();
    const pricing = blockOf(s, "afPricing");
    const value = String(pricing.props.features);
    const row = value.split("\n")[1] as string;
    const at = value.indexOf(row);
    const target = probeTarget(
      s,
      pricing.id,
      { at, len: row.length, slot: { key: "features", kind: "block" }, value },
      "Linha nova"
    );
    expect(target?.kind === "block" && target.patch.features).toBe(
      `${value.slice(0, at)}Linha nova${value.slice(at + row.length)}`
    );
  });

  test("campo de número: grava número e recusa letra", () => {
    const s = site();
    const cards = blockOf(s, "afCtaCards");
    const block = findBlock(s, cards.id) as Block;
    block.props.count = 190;
    const slot = { key: "count", kind: "block" as const, num: true };
    const hit = { at: 0, len: 3, slot, value: "190" };
    const ok = probeTarget(s, cards.id, hit, "250");
    expect(ok?.kind === "block" && ok.patch.count).toBe(250);
    expect(probeTarget(s, cards.id, hit, "25x")).toBeNull();
  });

  test("texto que mudou desde a sonda: não grava", () => {
    const s = site();
    const cards = blockOf(s, "afCtaCards");
    const slot = {
      index: 0,
      key: "items",
      kind: "block" as const,
      sub: "buttonLabel",
    };
    expect(
      probeTarget(s, cards.id, { at: 0, len: 3, slot, value: "outro" }, "x")
    ).toBeNull();
  });

  test("título de post e nome do site não ficam vazios", () => {
    const s = site();
    expect(
      probeTarget(
        s,
        "",
        { at: 0, len: s.name.length, slot: { kind: "site" }, value: s.name },
        ""
      )
    ).toBeNull();
    expect(
      probeTarget(
        s,
        "",
        { at: 0, len: s.name.length, slot: { kind: "site" }, value: s.name },
        "Meu site"
      )
    ).toEqual({ kind: "site", name: "Meu site" });
  });
});

describe("candidates: palavra inteira", () => {
  const slot = { key: "t", kind: "block" as const };
  test("não acha o texto dentro de outra palavra", () => {
    expect(candidates([{ slot, value: "Sempre em frente" }], "em")).toEqual([
      { at: 7, len: 2, slot, value: "Sempre em frente" },
    ]);
  });
  test("número colado em letra vale", () => {
    expect(candidates([{ slot, value: "190K+" }], "190")).toHaveLength(1);
    expect(candidates([{ slot, value: "1900" }], "190")).toHaveLength(0);
  });
});

describe("probeTarget: sinais em volta e título de página", () => {
  test("“+10” do campo 10: o texto novo mantém o “+”", () => {
    const s = site();
    const cards = blockOf(s, "afCtaCards");
    (findBlock(s, cards.id) as Block).props.count = 10;
    const hit = {
      at: 0,
      lead: "+",
      len: 2,
      slot: { key: "count", kind: "block" as const, num: true },
      value: "10",
    };
    const ok = probeTarget(s, cards.id, hit, "+25");
    expect(ok?.kind === "block" && ok.patch.count).toBe(25);
    expect(probeTarget(s, cards.id, hit, "25")).toBeNull();
  });

  test("link do rodapé que é o título de uma página renomeia a página", () => {
    const s = site();
    const page = s.pages[0];
    if (!page) throw new Error("sem página");
    const slot = { id: page.id, kind: "page" as const };
    expect(
      probeTarget(
        s,
        "",
        { at: 0, len: page.title.length, slot, value: page.title },
        "Nova"
      )
    ).toEqual({ id: page.id, kind: "page", title: "Nova" });
  });
});

describe("framed: campo no meio de uma frase fixa", () => {
  test("acha o nome do site dentro da frase e guarda o resto em volta", () => {
    const slot = { kind: "site" as const };
    expect(
      framed(
        [{ slot, value: "Nova Pauta" }],
        "Entre para a comunidade Nova Pauta"
      )
    ).toEqual([
      {
        at: 0,
        lead: "Entre para a comunidade ",
        len: 10,
        slot,
        trail: "",
        value: "Nova Pauta",
      },
    ]);
  });
  test("pedaço de palavra ou campo curto não conta", () => {
    const slot = { kind: "site" as const };
    expect(framed([{ slot, value: "Pau" }], "Nova Pauta")).toEqual([]);
    expect(framed([{ slot, value: "Ok" }], "Ok, entendi")).toEqual([]);
  });
});
