import { describe, expect, test } from "bun:test";
import type { FieldDef } from "../blocks/types.js";
import { socialItemAt, swapNetworkUrl } from "./template-social.js";

const listField: FieldDef = {
  itemFields: [
    { key: "label", kind: "text", label: "Rede" },
    { key: "url", kind: "url", label: "Link" },
  ],
  key: "socials",
  kind: "list",
  label: "Redes sociais",
};
const textField: FieldDef = {
  key: "lines",
  kind: "textarea",
  label: "Redes — nome | link | cor",
};

const socials = [
  { label: "Instagram", url: "#" },
  { label: "YouTube", url: "https://youtube.com/@canal" },
  { label: "Facebook", url: "https://facebook.com" },
];

describe("ícone de rede social do template (lista)", () => {
  const at = (position: number, name?: string) =>
    socialItemAt({
      count: 3,
      fields: [listField],
      name,
      position,
      stored: k => (k === "socials" ? socials : undefined),
    });

  test("acha a rede pela posição do link entre os irmãos", () => {
    expect(at(1)?.network).toBe("youtube");
    expect(at(1)?.key).toBe("socials");
  });

  test("trocar a rede muda o nome (de onde sai o ícone); o link do perfil fica", () => {
    expect(at(1)?.setNetwork("tiktok")).toEqual([
      socials[0],
      { label: "TikTok", url: "https://youtube.com/@canal" },
      socials[2],
    ]);
  });

  test("link de exemplo da rede antiga vira o da nova", () => {
    const next = at(2)?.setNetwork("instagram") as typeof socials;
    expect(next[2]).toEqual({
      label: "Instagram",
      url: "https://instagram.com/",
    });
  });

  test("duplicar e excluir só aquele ícone", () => {
    const first = at(0);
    const second = at(1);
    if (!(first && second)) throw new Error("não achou");
    expect((first.duplicate() as typeof socials).map(s => s.label)).toEqual([
      "Instagram",
      "Instagram",
      "YouTube",
      "Facebook",
    ]);
    expect((second.remove() as typeof socials).map(s => s.label)).toEqual([
      "Instagram",
      "Facebook",
    ]);
  });

  test("não é ícone: outro tamanho de lista, nome do link diferente ou rede desconhecida", () => {
    expect(
      socialItemAt({
        count: 4,
        fields: [listField],
        position: 1,
        stored: () => socials,
      })
    ).toBeUndefined();
    expect(at(1, "Facebook")).toBeUndefined();
    expect(
      socialItemAt({
        count: 1,
        fields: [listField],
        position: 0,
        stored: () => [{ label: "Sobre nós", url: "/sobre" }],
      })
    ).toBeUndefined();
  });
});

describe("ícone de rede social do template (texto, uma por linha)", () => {
  const text =
    "Instagram | https://instagram.com/x | #ff0000\nYoutube | https://youtube.com/@y\n\nX | https://x.com/z";
  const at = (position: number) =>
    socialItemAt({
      count: 3,
      fields: [textField],
      position,
      stored: k => (k === "lines" ? text : undefined),
    });

  test("acha a linha (as vazias não contam) e troca só o nome, mantendo link e cor", () => {
    expect(at(1)?.network).toBe("youtube");
    expect(at(0)?.setNetwork("tiktok")).toBe(
      "TikTok | https://instagram.com/x | #ff0000\nYoutube | https://youtube.com/@y\nX | https://x.com/z"
    );
  });

  test("duplicar e excluir a linha", () => {
    expect(at(2)?.duplicate()).toBe(
      "Instagram | https://instagram.com/x | #ff0000\nYoutube | https://youtube.com/@y\nX | https://x.com/z\nX | https://x.com/z"
    );
    expect(at(1)?.remove()).toBe(
      "Instagram | https://instagram.com/x | #ff0000\nX | https://x.com/z"
    );
  });

  test("texto comum (sem barra) não é lista de redes", () => {
    expect(
      socialItemAt({
        count: 2,
        fields: [textField],
        position: 0,
        stored: () => "Instagram\nYouTube",
      })
    ).toBeUndefined();
  });
});

describe("link ao trocar a rede", () => {
  test("vazio ou de exemplo vira o da nova; perfil e # ficam", () => {
    expect(swapNetworkUrl("", "youtube", "tiktok")).toBe("https://tiktok.com/");
    expect(swapNetworkUrl("https://youtube.com/", "youtube", "tiktok")).toBe(
      "https://tiktok.com/"
    );
    expect(swapNetworkUrl("#", "youtube", "tiktok")).toBe("#");
    expect(swapNetworkUrl("https://youtube.com/@c", "youtube", "tiktok")).toBe(
      "https://youtube.com/@c"
    );
  });
});
