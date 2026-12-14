import { expect, test } from "bun:test";
import { linkFromUser } from "./open-link";
import { publicAddress, startSafeProxy } from "./safe-proxy";

test("só abre site que o usuário escreveu na conversa", () => {
  const text = "quero igual a notion.com/pt, e a https://www.Exemplo.com.br.";
  expect(linkFromUser("https://www.notion.com/pt", text)?.href).toBe(
    "https://www.notion.com/pt"
  );
  expect(linkFromUser("exemplo.com.br", text)?.href).toBe(
    "https://exemplo.com.br/"
  );
  expect(linkFromUser("https://otion.com", text)).toBeNull();
  expect(linkFromUser("https://notion.com.mal.test", text)).toBeNull();
  expect(linkFromUser("file:///etc/passwd", "file:///etc/passwd")).toBeNull();
  expect(linkFromUser("http://localhost/", "http://localhost/")).toBeNull();
});

test("rede interna e portas fora da web são recusadas", async () => {
  for (const host of ["127.0.0.1", "10.0.0.5", "169.254.169.254", "localhost"])
    expect(publicAddress(host, 80)).rejects.toThrow();
  expect(publicAddress("8.8.8.8", 22)).rejects.toThrow("porta");
  expect(await publicAddress("8.8.8.8", 443)).toBe("8.8.8.8");
});

test("o proxy do navegador recusa endereço interno", async () => {
  const proxy = await startSafeProxy();
  const response = await fetch("http://127.0.0.1:1/", {
    proxy: `http://127.0.0.1:${proxy.port}`,
  } as RequestInit);
  expect(response.status).toBe(403);
  proxy.close();
});
