import { describe, expect, test } from "bun:test";
import type { FieldDef } from "../blocks/types.js";
import { fieldPreview, fileName } from "./fold.js";

const field = (kind: FieldDef["kind"], extra: Partial<FieldDef> = {}) =>
  ({ key: "x", kind, label: "X", ...extra }) as FieldDef;

describe("resumo da linha recolhida", () => {
  test("texto sai em uma linha só", () => {
    expect(fieldPreview(field("textarea"), "  A virada\n de chave ")).toBe(
      "A virada de chave"
    );
    expect(fieldPreview(field("text"), undefined)).toBe("");
  });
  test("lista diz quantos itens tem", () => {
    expect(fieldPreview(field("list"), [])).toBe("vazio");
    expect(fieldPreview(field("list"), [{}])).toBe("1 item");
    expect(fieldPreview(field("list"), [{}, {}])).toBe("2 itens");
  });
  test("escolha mostra o nome da opção, não o valor", () => {
    const f = field("select", {
      options: [{ label: "Automática", value: "" }],
    });
    expect(fieldPreview(f, "")).toBe("Automática");
  });
  test("checklist ignora o que deixou de ser opção", () => {
    const f = field("checklist", { options: [{ label: "A", value: "a" }] });
    expect(fieldPreview(f, ["sumiu"])).toBe("Todas");
    expect(fieldPreview(f, ["a", "sumiu"])).toBe("1 escolhida");
  });
  test("imagem mostra o nome do arquivo", () => {
    expect(fileName("https://x.com/a/foto.webp?w=300")).toBe("foto.webp");
    expect(fileName("data:image/png;base64,AAAA")).toBe("imagem");
    expect(fileName("")).toBe("sem imagem");
  });
});
