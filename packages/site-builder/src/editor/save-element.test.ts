import { describe, expect, test } from "bun:test";
import type { Block } from "../model/index.js";
import { cropBlock, cropPaths } from "./save-element.js";

describe("recorte para Meus elementos", () => {
  // Bloco: 1 (cabeçalho: 1.1 título, 1.2 texto), 2 (lista: 2.1, 2.2, 2.3), 3 (rodapé)
  const all = ["1", "1.1", "1.2", "2", "2.1", "2.2", "2.3", "3"];

  test("oculta o maior pedaço sem relação com o que foi escolhido", () => {
    expect(cropPaths(all, ["1.1", "2.2"]).sort()).toEqual([
      "1.2",
      "2.1",
      "2.3",
      "3",
    ]);
  });

  test("escolher um pai mantém tudo de dentro dele", () => {
    expect(cropPaths(all, ["2"]).sort()).toEqual(["1", "3"]);
  });

  test("caminho inválido nunca entra", () => {
    expect(cropPaths(["1", "x", "2"], ["1"])).toEqual(["2"]);
  });

  test("cropBlock oculta sem perder o que já foi customizado e não leva a âncora", () => {
    const block: Block = {
      anchor: "precos",
      elStyles: { "1.1": { color: "red" }, "3": { padding: 4 } },
      id: "b1",
      props: { title: "Oi" },
      type: "kitPricing",
    };
    const out = cropBlock(block, ["3", "2.1"]);
    expect(out.elStyles).toEqual({
      "1.1": { color: "red" },
      "2.1": { display: "none" },
      "3": { display: "none", padding: 4 },
    });
    expect(out.anchor).toBeUndefined();
    expect(out.props).toEqual({ title: "Oi" });
    expect(out.props).not.toBe(block.props);
    expect(block.elStyles?.["3"]).toEqual({ padding: 4 });
  });
});
