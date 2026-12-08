import { describe, expect, test } from "bun:test";
import {
  alignDelta,
  cleanGroups,
  groupAt,
  groupOfMember,
  makeGroup,
  memberAt,
  normalizeMembers,
  pathContains,
  toggleMember,
  ungroupAt,
  unionBox,
} from "./groups.js";

describe("grupos de elementos", () => {
  test("pathContains entende pai e filho, não prefixo de número", () => {
    expect(pathContains("2.1", "2.1.3")).toBe(true);
    expect(pathContains("2.1", "2.1")).toBe(true);
    expect(pathContains("2.1", "2.10")).toBe(false);
    expect(pathContains("2.1.3", "2.1")).toBe(false);
  });

  test("normalizeMembers tira repetidos, filhos de membros e caminhos inválidos", () => {
    expect(normalizeMembers(["1", "1", "1.2", "3", "x", "", "3.1.1"])).toEqual([
      "1",
      "3",
    ]);
  });

  test("makeGroup cria o grupo e tira os itens de grupos antigos", () => {
    const g1 = makeGroup(undefined, ["1", "2"]);
    expect(g1).toEqual([["1", "2"]]);
    // O 2 vai para o grupo novo; o antigo fica só com o 1 e deixa de existir.
    expect(makeGroup(g1, ["2", "3"])).toEqual([["2", "3"]]);
    // Um item só não faz grupo.
    expect(makeGroup(g1, ["4"])).toEqual([["1", "2"]]);
  });

  test("makeGroup com o pai de um membro antigo tira o membro de lá", () => {
    expect(
      makeGroup(
        [
          ["1.1", "1.2", "5"],
          ["7", "8"],
        ],
        ["1", "4"]
      )
    ).toEqual([
      ["7", "8"],
      ["1", "4"],
    ]);
  });

  test("groupAt acha o grupo pelo membro ou por algo dentro dele", () => {
    const groups = [
      ["1", "2.3"],
      ["4", "5"],
    ];
    expect(groupAt(groups, "2.3.1")).toEqual(["1", "2.3"]);
    expect(groupAt(groups, "5")).toEqual(["4", "5"]);
    expect(groupAt(groups, "2")).toBeUndefined();
    expect(groupAt(groups, "")).toBeUndefined();
    expect(memberAt(["1", "2.3"], "2.3.1")).toBe("2.3");
  });

  test("groupOfMember: só o próprio membro puxa o grupo; o que está dentro dele é independente", () => {
    const groups = [
      ["1", "2.3"],
      ["4", "5"],
    ];
    expect(groupOfMember(groups, "2.3")).toEqual(["1", "2.3"]);
    expect(groupOfMember(groups, "5")).toEqual(["4", "5"]);
    expect(groupOfMember(groups, "2.3.1")).toBeUndefined();
    expect(groupOfMember(groups, "1.2")).toBeUndefined();
    expect(groupOfMember(groups, "")).toBeUndefined();
    expect(groupOfMember(undefined, "1")).toBeUndefined();
  });

  test("ungroupAt desfaz só o grupo do item", () => {
    expect(
      ungroupAt(
        [
          ["1", "2"],
          ["4", "5"],
        ],
        "2"
      )
    ).toEqual([["4", "5"]]);
  });

  test("cleanGroups descarta lixo e item em dois grupos", () => {
    expect(
      cleanGroups([["1", "2"], ["2", "3"], "x", [1, 2], ["9", "9"], ["4", "6"]])
    ).toEqual([
      ["1", "2"],
      ["4", "6"],
    ]);
    expect(cleanGroups({})).toEqual([]);
  });

  test("toggleMember soma, tira e troca pai por filho", () => {
    expect(toggleMember(["1"], "2")).toEqual(["1", "2"]);
    expect(toggleMember(["1", "2"], "2")).toEqual(["1"]);
    expect(toggleMember(["1"], "1")).toEqual(["1"]);
    expect(toggleMember(["1", "3"], "1.2")).toEqual(["3", "1.2"]);
  });

  test("alignDelta leva o conjunto ao lado ou ao centro da área", () => {
    const area = { bottom: 500, left: 0, right: 1000, top: 100 };
    const box = unionBox([
      { bottom: 220, left: 100, right: 200, top: 200 },
      { bottom: 300, left: 150, right: 300, top: 250 },
    ]);
    if (!box) throw new Error("sem caixa");
    expect(box).toEqual({ bottom: 300, left: 100, right: 300, top: 200 });
    expect(alignDelta(box, area, "left")).toEqual({ dx: -100, dy: 0 });
    expect(alignDelta(box, area, "right")).toEqual({ dx: 700, dy: 0 });
    expect(alignDelta(box, area, "center")).toEqual({ dx: 300, dy: 0 });
    expect(alignDelta(box, area, "top")).toEqual({ dx: 0, dy: -100 });
    expect(alignDelta(box, area, "bottom")).toEqual({ dx: 0, dy: 200 });
    expect(alignDelta(box, area, "middle")).toEqual({ dx: 0, dy: 50 });
    expect(unionBox([])).toBeNull();
  });
});
