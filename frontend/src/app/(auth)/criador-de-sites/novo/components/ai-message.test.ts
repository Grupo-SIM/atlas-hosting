import { expect, test } from "bun:test";
import { hasPlan, messageParts, projectName } from "./ai-message";

test("separa a tabela do texto em volta e completa as células que faltam", () => {
  expect(
    messageParts(
      "Sugiro:\n\n| Seção | Botão |\n|---|:---:|\n| Abertura | Reservar |\n| Mapa |\n\nPosso montar?"
    )
  ).toEqual([
    { text: "Sugiro:", type: "text" },
    {
      head: ["Seção", "Botão"],
      rows: [
        ["Abertura", "Reservar"],
        ["Mapa", ""],
      ],
      type: "table",
    },
    { text: "Posso montar?", type: "text" },
  ]);
});

test("barra solta no texto não vira tabela", () => {
  expect(hasPlan("Use | para separar\n| isto não é tabela |")).toBe(false);
  expect(messageParts("linha 1\nlinha 2")).toEqual([
    { text: "linha 1\nlinha 2", type: "text" },
  ]);
});

test("nome do projeto sai do pedido", () => {
  expect(
    projectName("Quero uma landing page para a Cantina da Vila, com cardápio")
  ).toBe("Cantina da Vila");
  expect(
    projectName("Landing page para um restaurante com destaques do cardápio")
  ).toBe("Restaurante");
  expect(projectName("Landing page para vender um e-book com bônus")).toBe(
    "E-book"
  );
  expect(projectName("")).toBe("Nova landing page");
  expect(projectName("palavra ".repeat(30)).length).toBeLessThanOrEqual(40);
});
