import { describe, expect, test } from "bun:test";
import { failureReason } from "./sync-media";

/** Erro como o `fetch` devolve: "fetch failed" com o motivo em `cause.code`. */
const fetchFailed = (code: string) => {
  const cause = Object.assign(new Error(code), { code });
  return new TypeError("fetch failed", { cause });
};

describe("motivo de uma foto não ter baixado (Sincronizar fotos)", () => {
  test("certificado SSL vencido diz isso, em vez de 'não foi possível conectar'", () => {
    expect(failureReason(fetchFailed("CERT_HAS_EXPIRED"))).toContain(
      "certificado SSL do site venceu"
    );
  });

  test("outros problemas de certificado", () => {
    expect(failureReason(fetchFailed("DEPTH_ZERO_SELF_SIGNED_CERT"))).toBe(
      "o certificado SSL do site é inválido"
    );
    expect(failureReason(fetchFailed("ERR_TLS_CERT_ALTNAME_INVALID"))).toBe(
      "o certificado SSL do site é inválido"
    );
  });

  test("site que não responde (fora do ar ou firewall)", () => {
    expect(failureReason(fetchFailed("UND_ERR_CONNECT_TIMEOUT"))).toContain(
      "o site não respondeu"
    );
  });

  test("os motivos que já existiam continuam", () => {
    const timeout = new Error("aborted");
    timeout.name = "TimeoutError";
    expect(failureReason(timeout)).toBe("demorou demais para responder");
    expect(failureReason(new Error("getaddrinfo ENOTFOUND x.com"))).toBe(
      "o site não existe mais"
    );
    expect(failureReason(fetchFailed("ECONNRESET"))).toBe(
      "não foi possível conectar ao site"
    );
    expect(failureReason(new Error("o site respondeu 404"))).toBe(
      "o site respondeu 404"
    );
  });
});
