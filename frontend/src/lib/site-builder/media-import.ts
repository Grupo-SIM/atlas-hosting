import { lookup } from "node:dns/promises";
import { isIP } from "node:net";
import { imageFileKind, storedImageExt } from "@/lib/site-builder/image-format";
import { libraryKey } from "@/lib/site-builder/media-library";
import { getStorjUrl, uploadSiteBuilderImage } from "@/lib/storj";
import { isPrivateAddress } from "./private-address";

/**
 * "Sincronizar fotos" do editor: baixa uma imagem que está em outro site (ex.: o WordPress de onde o site veio) e
 * guarda no Storj, na biblioteca de mídia do dono do site. Só busca endereços públicos (nada da rede interna) e só
 * aceita imagem de verdade, até `MAX_BYTES`.
 */

/** Teto da foto original baixada (fotos do WordPress costumam ser grandes; ela vira WebP ao gravar). */
export const MAX_BYTES = 20 * 1024 * 1024;
const TIMEOUT_MS = 20_000;
const MAX_REDIRECTS = 5;

/** Endereço público http(s): o nome precisa resolver só para IPs públicos. */
async function assertPublicUrl(url: URL) {
  if (url.protocol !== "http:" && url.protocol !== "https:")
    throw new Error("endereço inválido");
  const host = url.hostname.replace(/^\[|\]$/g, "");
  if (/^localhost$|\.local$|\.internal$/i.test(host))
    throw new Error("endereço interno");
  const addresses = isIP(host)
    ? [host]
    : (await lookup(host, { all: true })).map(entry => entry.address);
  if (!addresses.length || addresses.some(isPrivateAddress))
    throw new Error("endereço interno");
}

/** Baixa seguindo redirecionamentos, conferindo cada destino, e lê até `MAX_BYTES`. */
async function download(start: string): Promise<Uint8Array> {
  let url = new URL(start);
  const signal = AbortSignal.timeout(TIMEOUT_MS);
  for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
    await assertPublicUrl(url);
    const res = await fetch(url, {
      headers: {
        accept: "image/*,*/*;q=0.5",
        "user-agent": "AtlasMediaSync/1.0",
      },
      redirect: "manual",
      signal,
    });
    if (res.status >= 300 && res.status < 400) {
      const next = res.headers.get("location");
      if (!next)
        throw new Error(`redirecionamento sem destino (${res.status})`);
      url = new URL(next, url);
      continue;
    }
    if (!res.ok) throw new Error(`o site respondeu ${res.status}`);
    const type = res.headers.get("content-type") ?? "";
    if (type && !/^image\/|^application\/octet-stream/i.test(type))
      throw new Error("o endereço não é uma imagem");
    const declared = Number(res.headers.get("content-length") ?? 0);
    if (declared > MAX_BYTES) throw new Error("imagem maior que 20 MB");
    if (!res.body) throw new Error("resposta vazia");
    const chunks: Uint8Array[] = [];
    let size = 0;
    for await (const chunk of res.body as unknown as AsyncIterable<Uint8Array>) {
      size += chunk.byteLength;
      if (size > MAX_BYTES) throw new Error("imagem maior que 20 MB");
      chunks.push(chunk);
    }
    if (!size) throw new Error("imagem vazia");
    const bytes = new Uint8Array(size);
    let at = 0;
    for (const chunk of chunks) {
      bytes.set(chunk, at);
      at += chunk.byteLength;
    }
    return bytes;
  }
  throw new Error("redirecionamentos demais");
}

/** Nome do arquivo no fim do link (`.../2024/05/capa-300x200.jpg` → `capa-300x200.jpg`). */
function fileNameOf(url: string): string {
  try {
    const last = new URL(url).pathname.split("/").filter(Boolean).at(-1);
    return decodeURIComponent(last ?? "") || "foto";
  } catch {
    return "foto";
  }
}

/** Baixa a imagem de `url` e guarda no Storj (biblioteca de `ownerId`); devolve o novo link público. */
export async function importRemoteImage(
  url: string,
  ownerId: string
): Promise<string> {
  const bytes = await download(url);
  let key: string;
  try {
    key = await uploadSiteBuilderImage(
      Buffer.from(bytes),
      libraryKey(
        ownerId,
        fileNameOf(url),
        // GIF continua GIF (com a animação); o resto vira WebP, como no envio pelo editor.
        storedImageExt(imageFileKind(bytes)),
        Date.now(),
        crypto.randomUUID()
      )
    );
  } catch (error) {
    const detail = error instanceof Error ? error.message : "";
    if (detail.includes("Storj incompletas"))
      throw new Error("armazenamento não configurado no servidor");
    throw new Error("o arquivo não é uma imagem que dá para ler");
  }
  const stored = getStorjUrl(key);
  if (!stored) throw new Error("falha no armazenamento");
  return stored;
}
