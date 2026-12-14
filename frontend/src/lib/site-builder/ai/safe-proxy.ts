import { lookup } from "node:dns/promises";
import { createServer, request as httpRequest } from "node:http";
import { type AddressInfo, connect } from "node:net";
import type { Duplex } from "node:stream";
import { isPrivateAddress } from "../private-address";

/** Endereço IPv4 público do host, ou erro. Só portas da web: o navegador não serve para varrer serviços. */
export async function publicAddress(
  host: string,
  port: number
): Promise<string> {
  if (port !== 80 && port !== 443) throw new Error("porta não permitida");
  const found = await lookup(host, { all: true, family: 4 });
  const [first] = found;
  if (!first || found.some(entry => isPrivateAddress(entry.address)))
    throw new Error("endereço interno");
  return first.address;
}

/**
 * Proxy por onde passa TUDO que o navegador da IA busca. A conexão é feita no mesmo IP que foi conferido: um site não
 * consegue levar o navegador à rede interna, nem por redirecionamento, recurso da página ou DNS que muda no meio.
 */
export async function startSafeProxy(): Promise<{
  close(): void;
  port: number;
}> {
  const sockets = new Set<Duplex>();
  const server = createServer(async (req, res) => {
    try {
      const url = new URL(req.url ?? "");
      if (url.protocol !== "http:") throw new Error("protocolo não permitido");
      const port = Number(url.port || 80);
      const upstream = httpRequest(
        {
          headers: { ...req.headers, host: url.host },
          host: await publicAddress(url.hostname, port),
          method: req.method,
          path: url.pathname + url.search,
          port,
        },
        reply => {
          res.writeHead(reply.statusCode ?? 502, reply.headers);
          reply.pipe(res);
        }
      );
      upstream.on("error", () => res.destroy());
      res.on("close", () => upstream.destroy());
      req.pipe(upstream);
    } catch {
      res.writeHead(403).end();
    }
  });
  server.on("connection", socket => {
    sockets.add(socket);
    socket.on("close", () => sockets.delete(socket));
  });
  server.on("connect", async (req, client: Duplex, head: Buffer) => {
    client.on("error", () => client.destroy());
    try {
      const { hostname, port: rawPort } = new URL(`http://${req.url}`);
      // `new URL` apaga a porta 80, que é a padrão do http.
      const port = Number(rawPort || 80);
      const upstream = connect(port, await publicAddress(hostname, port));
      upstream.on("connect", () => {
        client.write("HTTP/1.1 200 Connection Established\r\n\r\n");
        if (head.length) upstream.write(head);
        upstream.pipe(client);
        client.pipe(upstream);
      });
      upstream.on("error", () => client.destroy());
      upstream.on("close", () => client.destroy());
      client.on("close", () => upstream.destroy());
    } catch {
      client.end("HTTP/1.1 403 Forbidden\r\n\r\n");
    }
  });
  await new Promise<void>((resolve, reject) => {
    server.once("error", reject);
    server.listen(0, "127.0.0.1", resolve);
  });
  return {
    close() {
      for (const socket of sockets) socket.destroy();
      server.close();
    },
    port: (server.address() as AddressInfo).port,
  };
}
