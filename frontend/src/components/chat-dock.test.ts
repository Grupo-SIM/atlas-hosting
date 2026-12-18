import { describe, expect, test } from "bun:test";
import {
  CHAT_MARGIN,
  CHAT_PEEK,
  defaultChatDock,
  fitChatDock,
  parseChatDock,
  revealChatDock,
  settleChatDock,
} from "./chat-dock";

const phone = { height: 844, width: 390 };
const desk = { height: 900, width: 1440 };
const S = 64;

describe("posição do balão do chat", () => {
  test("padrão: canto de baixo à direita; no celular, acima das barras de baixo", () => {
    expect(defaultChatDock(desk, S)).toEqual({ edge: null, x: 1356, y: 816 });
    expect(defaultChatDock(phone, S)).toEqual({ edge: null, x: 306, y: 670 });
    // A página pode pedir outra distância do fundo (a landing não tem barra inferior).
    expect(defaultChatDock(phone, S, 18).y).toBe(phone.height - S - 18);
  });

  test("soltar no meio da tela: fica onde soltou", () => {
    expect(settleChatDock({ x: 160, y: 300 }, phone, S)).toEqual({
      edge: null,
      x: 160,
      y: 300,
    });
  });

  test("soltar perto ou além de cada borda: esconde nela, com uma tira visível", () => {
    const right = settleChatDock({ x: 340, y: 400 }, phone, S);
    expect(right).toEqual({
      edge: "right",
      x: phone.width - CHAT_PEEK,
      y: 400,
    });
    const left = settleChatDock({ x: -30, y: 200 }, phone, S);
    expect(left).toEqual({ edge: "left", x: CHAT_PEEK - S, y: 200 });
    const top = settleChatDock({ x: 150, y: 5 }, phone, S);
    expect(top).toEqual({ edge: "top", x: 150, y: CHAT_PEEK - S });
    const bottom = settleChatDock({ x: 150, y: 800 }, phone, S);
    expect(bottom).toEqual({
      edge: "bottom",
      x: 150,
      y: phone.height - CHAT_PEEK,
    });
  });

  test("canto: vai para a borda mais próxima e fica dentro da tela ao longo dela", () => {
    const corner = settleChatDock({ x: 360, y: 830 }, phone, S);
    expect(corner.edge).toBe("bottom");
    expect(corner.x).toBe(phone.width - S - CHAT_MARGIN);
  });

  test("tocar no escondido: sai inteiro da borda, no mesmo ponto", () => {
    const docked = settleChatDock({ x: 340, y: 400 }, phone, S);
    expect(revealChatDock(docked, phone, S)).toEqual({
      edge: null,
      x: phone.width - S - 16,
      y: 400,
    });
    const top = settleChatDock({ x: 150, y: 0 }, phone, S);
    expect(revealChatDock(top, phone, S)).toEqual({
      edge: null,
      x: 150,
      y: 16,
    });
  });

  test("tela menor (girou o celular): a posição volta para dentro", () => {
    expect(fitChatDock({ edge: null, x: 1300, y: 850 }, phone, S)).toEqual({
      edge: null,
      x: phone.width - S - CHAT_MARGIN,
      y: phone.height - S - CHAT_MARGIN,
    });
    expect(fitChatDock({ edge: "right", x: 1400, y: 2000 }, phone, S)).toEqual({
      edge: "right",
      x: phone.width - CHAT_PEEK,
      y: phone.height - S - CHAT_MARGIN,
    });
  });

  test("lê o guardado; lixo vira null", () => {
    expect(parseChatDock('{"edge":"left","x":1,"y":2}')).toEqual({
      edge: "left",
      x: 1,
      y: 2,
    });
    expect(parseChatDock('{"edge":"x","x":1,"y":2}')?.edge).toBeNull();
    expect(parseChatDock("{")).toBeNull();
    expect(parseChatDock(null)).toBeNull();
    expect(parseChatDock('{"x":"a","y":2}')).toBeNull();
  });
});
