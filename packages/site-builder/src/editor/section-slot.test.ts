import { describe, expect, test } from "bun:test";
import { type SlotBox, sectionSlots, slotNear } from "./section-slot.js";

// Quatro seções empilhadas; a "c" é a arrastada.
const boxes: SlotBox[] = [
  { bottom: 100, id: "a", top: 0 },
  { bottom: 300, id: "b", top: 100 },
  { bottom: 500, id: "c", top: 300 },
  { bottom: 700, id: "d", top: 500 },
];

describe("sectionSlots", () => {
  test("lista as divisas sem a posição que a seção já ocupa", () => {
    const slots = sectionSlots(boxes, "c");
    expect(slots.map(s => s.index)).toEqual([0, 1, 3]);
    expect(slots.map(s => s.target)).toEqual([
      { id: "a", place: "before" },
      { id: "b", place: "before" },
      { id: "d", place: "after" },
    ]);
    expect(slots.map(s => s.y)).toEqual([0, 100, 700]);
  });

  test("com o espaço aberto, a divisa fica no meio dele", () => {
    // Espaço de 200 px aberto antes da "b": ela desceu para 300.
    const open = [
      { bottom: 100, id: "a", top: 0 },
      { bottom: 500, id: "b", top: 300 },
      { bottom: 700, id: "c", top: 500 },
      { bottom: 900, id: "d", top: 700 },
    ];
    const slot = sectionSlots(open, "c", { gap: 200, index: 1 }).find(
      s => s.index === 1
    );
    expect(slot?.y).toBe(200);
  });

  test("seção que não está na lista: nenhuma divisa", () => {
    expect(sectionSlots(boxes, "x")).toEqual([]);
  });

  test("seções escondidas (altura zero) não contam", () => {
    const withHidden = [
      ...boxes.slice(0, 2),
      { bottom: 300, id: "h", top: 300 },
      ...boxes.slice(2),
    ];
    expect(sectionSlots(withHidden, "c").map(s => s.target.id)).toEqual([
      "a",
      "b",
      "d",
    ]);
  });
});

describe("slotNear", () => {
  const slots = sectionSlots(boxes, "c");

  test("acha a divisa perto do ponteiro", () => {
    expect(slotNear(slots, 110, 30)?.index).toBe(1);
    expect(slotNear(slots, 160, 30)).toBeNull();
  });

  test("a divisa aberta vale no espaço inteiro", () => {
    const open = { gap: 200, index: 1 };
    const opened = sectionSlots(
      [
        { bottom: 100, id: "a", top: 0 },
        { bottom: 500, id: "b", top: 300 },
        { bottom: 700, id: "c", top: 500 },
        { bottom: 900, id: "d", top: 700 },
      ],
      "c",
      open
    );
    expect(slotNear(opened, 120, 30, open)?.index).toBe(1);
    expect(slotNear(opened, 290, 30, open)?.index).toBe(1);
  });
});
