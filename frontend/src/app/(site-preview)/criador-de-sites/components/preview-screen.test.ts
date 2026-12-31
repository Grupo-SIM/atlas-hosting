import { describe, expect, test } from "bun:test";
import {
  frameSrc,
  isEmbedded,
  previewScreen,
  previewVersion,
  siteQuery,
} from "./preview-screen";

describe("telas da prévia", () => {
  test("a tela vem do endereço; o que não existe abre no computador", () => {
    expect(previewScreen({ largura: "412", tela: "celular" })).toEqual({
      screen: "celular",
      width: 412,
    });
    expect(previewScreen({ largura: "9999", tela: "tablet" })).toEqual({
      screen: "tablet",
    });
    expect(previewScreen({ tela: "relogio" })).toEqual({
      screen: "computador",
    });
  });

  test("o site não recebe os parâmetros da prévia, e o iframe guarda versão e página", () => {
    const raw = { q: "casa", tela: "celular", v: "publicada" };
    expect(siteQuery(raw)).toEqual({ q: "casa" });
    expect(frameSrc("/criador-de-sites/preview/x", ["blog", "olá"], raw)).toBe(
      "/criador-de-sites/preview/x/blog/ol%C3%A1?q=casa&embed=1&v=publicada"
    );
  });

  test("link clicado dentro do iframe continua sem a barra e na mesma versão", () => {
    const inside = new Headers({
      referer: "https://a.test/criador-de-sites/preview/x?embed=1&v=publicada",
      "sec-fetch-dest": "iframe",
    });
    expect(isEmbedded({}, inside)).toBe(true);
    expect(previewVersion({}, inside)).toBe("publicada");
    expect(isEmbedded({}, new Headers())).toBe(false);
    expect(previewVersion({}, new Headers())).toBeUndefined();
  });
});
