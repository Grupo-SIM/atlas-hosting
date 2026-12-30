import type {
  ChannelVideoKind,
  ChannelVideoPage,
  WidgetsData,
} from "@repo/site-builder";
import type {
  StockLibrary,
  StockPhoto,
  StockSource,
} from "@repo/site-builder/editor";
import { SESSION_EXPIRED_MESSAGE } from "./editor-route";
import { FREE_PHOTOS, searchFreePhotos } from "./free-photos";

/**
 * Chamadas do editor às rotas `/api/site-builder/...` (salvar e enviar arquivos). Toda falha vira `{ ok: false,
 * error }` com uma mensagem que a pessoa entende — nunca uma exceção que derrube o editor nem um redirecionamento
 * que tire a pessoa da página (lá estão as alterações que ainda não foram salvas).
 */
export interface Failure {
  error: string;
  ok: false;
}

const OFFLINE =
  "Sem conexão com o servidor. Suas alterações continuam nesta página; clique em “Tentar de novo”.";

/** Resposta da rota → o JSON dela, ou uma falha com mensagem (sessão, arquivo grande, servidor fora). */
export async function readEditorResponse<T extends { ok: boolean }>(
  res: Response
): Promise<T | Failure> {
  // Sessão expirada em algum ponto do caminho virou redirecionamento para o login.
  if (res.redirected && /\/login/.test(res.url))
    return { error: SESSION_EXPIRED_MESSAGE, ok: false };
  let body: unknown = null;
  try {
    body = await res.json();
  } catch {
    body = null;
  }
  if (body && typeof body === "object" && "ok" in body) return body as T;
  if (res.status === 401) return { error: SESSION_EXPIRED_MESSAGE, ok: false };
  if (res.status === 413)
    return {
      error:
        "O arquivo é grande demais para enviar. Reduza o tamanho e tente de novo.",
      ok: false,
    };
  return {
    error: `O servidor não respondeu agora (erro ${res.status}). Suas alterações continuam nesta página; tente de novo em instantes.`,
    ok: false,
  };
}

export async function postEditorJson<T extends { ok: boolean }>(
  url: string,
  body: unknown
): Promise<T | Failure> {
  let res: Response;
  try {
    res = await fetch(url, {
      body: JSON.stringify(body),
      credentials: "same-origin",
      headers: { "content-type": "application/json" },
      method: "POST",
    });
  } catch {
    return { error: OFFLINE, ok: false };
  }
  return readEditorResponse<T>(res);
}

export type UploadKind = "font" | "image" | "video";

/** Respostas do proxy quando o servidor não respondeu (reiniciando, sobrecarregado): o envio não chegou a acontecer. */
const GATEWAY = [502, 503, 504];
const RETRY_MS = 1500;
const wait = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));

/** Envia o arquivo pela rota de upload do editor. */
export async function uploadEditorFile<T extends { ok: boolean }>(
  kind: UploadKind,
  file: File,
  /** Site aberto no editor: o arquivo vai para a biblioteca do dono dele. */
  siteId?: string
): Promise<T | Failure> {
  const data = new FormData();
  data.append("kind", kind);
  data.append("file", file);
  if (siteId) data.append("site", siteId);
  const send = () =>
    fetch("/api/site-builder/upload", {
      body: data,
      credentials: "same-origin",
      method: "POST",
    });
  let res: Response;
  try {
    res = await send();
  } catch {
    // Rede oscilou no meio do envio: tenta de novo uma vez antes de mostrar o erro.
    await wait(RETRY_MS);
    try {
      res = await send();
    } catch {
      return { error: OFFLINE, ok: false };
    }
  }
  // Servidor reiniciando (deploy) ou proxy sem resposta: mais uma tentativa.
  if (GATEWAY.includes(res.status)) {
    await wait(RETRY_MS);
    try {
      res = await send();
    } catch {
      return { error: OFFLINE, ok: false };
    }
  }
  return readEditorResponse<T>(res);
}

/**
 * Prévia convertida (sem gravar) de uma foto que o navegador não abre (HEIC), para o "Ajustar imagem" do Novo post.
 * Lança `Error` com a mensagem para a pessoa.
 */
export async function previewEditorImage(file: File): Promise<Blob> {
  const data = new FormData();
  data.append("file", file);
  let res: Response;
  try {
    res = await fetch("/api/site-builder/preview-image", {
      body: data,
      credentials: "same-origin",
      method: "POST",
    });
  } catch {
    throw new Error(OFFLINE);
  }
  if (res.ok && res.headers.get("content-type")?.startsWith("image/"))
    return res.blob();
  const failed = await readEditorResponse<{ ok: true }>(res);
  throw new Error(
    failed.ok ? "Não foi possível abrir a imagem." : failed.error
  );
}

/** Últimos Shorts do canal, pela rota do editor. Lança `Error` com a mensagem para a pessoa. */
export async function loadShorts(
  channelId: string
): Promise<{ image: string; title: string; video: string }[]> {
  let res: Response;
  try {
    res = await fetch(
      `/api/site-builder/shorts?channel=${encodeURIComponent(channelId)}`,
      { credentials: "same-origin" }
    );
  } catch {
    throw new Error(OFFLINE);
  }
  const out = await readEditorResponse<{
    items: { image: string; title: string; video: string }[];
    ok: true;
  }>(res);
  if (!out.ok) throw new Error(out.error);
  return out.items;
}

/** Uma página dos vídeos, Shorts ou lives do canal (botão "Vídeos" do editor). Lança `Error` com a mensagem. */
export async function loadChannelVideos(
  channelId: string,
  kind: ChannelVideoKind,
  page?: string
): Promise<ChannelVideoPage> {
  let res: Response;
  try {
    res = await fetch(
      `/api/site-builder/videos?channel=${encodeURIComponent(channelId)}&kind=${kind}${
        page ? `&page=${encodeURIComponent(page)}` : ""
      }`,
      { credentials: "same-origin" }
    );
  } catch {
    throw new Error(OFFLINE);
  }
  const out = await readEditorResponse<ChannelVideoPage & { ok: true }>(res);
  if (!out.ok) throw new Error(out.error);
  return { items: out.items, next: out.next, total: out.total };
}

/** Dados do dia do bloco "Economia, agenda e horóscopo" (rota com as APIs públicas). Lança `Error` sem resposta. */
export async function loadWidgetsData(query: {
  leagues: string[];
  sign: string;
}): Promise<WidgetsData> {
  let res: Response;
  try {
    res = await fetch(
      `/api/site-builder/widgets?sign=${encodeURIComponent(query.sign)}&leagues=${encodeURIComponent(query.leagues.join(","))}`
    );
  } catch {
    throw new Error(OFFLINE);
  }
  if (!res.ok) throw new Error("Não deu para buscar os dados do dia.");
  return (await res.json()) as WidgetsData;
}

/** Título, capa e descrição de um link de vídeo colado no botão "Vídeos". Lança `Error` com a mensagem. */
export async function loadVideoInfo(
  url: string
): Promise<{ description: string; image: string; title: string }> {
  let res: Response;
  try {
    res = await fetch(
      `/api/site-builder/videos?url=${encodeURIComponent(url)}`,
      {
        credentials: "same-origin",
      }
    );
  } catch {
    throw new Error(OFFLINE);
  }
  const out = await readEditorResponse<{
    info: { description: string; image: string; title: string };
    ok: true;
  }>(res);
  if (!out.ok) throw new Error(out.error);
  return out.info;
}

/** Um arquivo da biblioteca de mídias da conta. */
export interface MediaItem {
  at: string;
  key: string;
  kind: "image" | "video";
  name: string;
  size: number;
  url: string;
}

const mediaUrl = (siteId?: string) =>
  `/api/site-builder/media${siteId ? `?site=${encodeURIComponent(siteId)}` : ""}`;

/** Imagens e vídeos da biblioteca (do dono do site, se `siteId`). Lança `Error` com a mensagem para a pessoa. */
export async function listMedia(siteId?: string): Promise<MediaItem[]> {
  let res: Response;
  try {
    res = await fetch(mediaUrl(siteId), { credentials: "same-origin" });
  } catch {
    throw new Error(OFFLINE);
  }
  const out = await readEditorResponse<{ items: MediaItem[]; ok: true }>(res);
  if (!out.ok) throw new Error(out.error);
  return out.items;
}

/** Exclui o arquivo da biblioteca. Lança `Error` com a mensagem para a pessoa. */
export async function deleteMedia(key: string, siteId?: string): Promise<void> {
  let res: Response;
  try {
    res = await fetch("/api/site-builder/media", {
      body: JSON.stringify({ key, site: siteId }),
      credentials: "same-origin",
      headers: { "content-type": "application/json" },
      method: "DELETE",
    });
  } catch {
    throw new Error(OFFLINE);
  }
  const out = await readEditorResponse<{ ok: true }>(res);
  if (!out.ok) throw new Error(out.error);
}

const STOCK_URL = "/api/site-builder/stock";

async function getStock<T extends { ok: true }>(query = ""): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`${STOCK_URL}${query}`, { credentials: "same-origin" });
  } catch {
    throw new Error(OFFLINE);
  }
  const out = await readEditorResponse<T>(res);
  if (!out.ok) throw new Error(out.error);
  return out;
}

/** Bancos de fotos da aba Mídia: as fotos grátis, sempre; Pexels e Unsplash, se o servidor tiver a chave deles. */
export const stockLibrary: StockLibrary = {
  search: (source, q, page) =>
    source === FREE_PHOTOS.id
      ? searchFreePhotos(q, page)
      : getStock<{ items: StockPhoto[]; more: boolean; ok: true }>(
          `?${new URLSearchParams({ page: String(page), q, source })}`
        ),
  sources: async () => [
    FREE_PHOTOS,
    ...(await getStock<{ ok: true; sources: StockSource[] }>().then(
      r => r.sources,
      () => []
    )),
  ],
  used: (_source, photo) => {
    if (!photo.track) return;
    fetch(STOCK_URL, {
      body: JSON.stringify({ track: photo.track }),
      credentials: "same-origin",
      headers: { "content-type": "application/json" },
      keepalive: true,
      method: "POST",
    }).catch(() => undefined);
  },
};

/** Um elemento salvo em "Meus elementos" (o bloco com o que a pessoa customizou). */
export interface SavedElementItem {
  at: string;
  block: unknown;
  category?: string;
  /** Em "Excluídos" desde quando (ISO); só o admin master os recebe. */
  deletedAt?: string;
  key: string;
  name: string;
  /** `global`: elemento padrão, que o admin master salvou para todos. */
  scope?: "global" | "mine";
}

const elementsUrl = (siteId?: string) =>
  `/api/site-builder/elements${siteId ? `?site=${encodeURIComponent(siteId)}` : ""}`;

async function elementsCall<T extends { ok: boolean }>(
  method: "DELETE" | "GET" | "PATCH" | "POST",
  siteId?: string,
  body?: unknown
): Promise<T> {
  let res: Response;
  try {
    res = await fetch(
      method === "GET" ? elementsUrl(siteId) : "/api/site-builder/elements",
      {
        body: body === undefined ? undefined : JSON.stringify(body),
        credentials: "same-origin",
        headers:
          body === undefined
            ? undefined
            : { "content-type": "application/json" },
        method,
      }
    );
  } catch {
    throw new Error(OFFLINE);
  }
  const out = await readEditorResponse<T>(res);
  if (!out.ok) throw new Error((out as Failure).error);
  return out as T;
}

/**
 * Meus elementos (do dono do site, se `siteId`) e os elementos padrão. Para o admin master, `master: true` e os da
 * lixeira em `trash`. Lança `Error` com a mensagem para a pessoa.
 */
export const listElements = async (siteId?: string) => {
  const out = await elementsCall<{
    items: SavedElementItem[];
    master?: boolean;
    ok: true;
    trash?: SavedElementItem[];
  }>("GET", siteId);
  return {
    items: out.items,
    master: out.master === true,
    trash: out.trash ?? [],
  };
};

/** Grava; `scope: "global"` (só o admin master) salva para todos, como elemento padrão. */
export const saveElement = async (
  name: string,
  block: unknown,
  siteId?: string,
  category?: string,
  scope?: "global" | "mine"
) =>
  (
    await elementsCall<{ item: SavedElementItem; ok: true }>("POST", siteId, {
      block,
      category,
      name,
      scope,
      site: siteId,
    })
  ).item;

/**
 * Exclui. Do admin master vai para "Excluídos"; com `permanent` (um que já está lá), apaga de vez.
 */
export const deleteElement = async (
  key: string,
  siteId?: string,
  permanent?: boolean
) => {
  await elementsCall<{ ok: true }>("DELETE", siteId, {
    key,
    permanent: permanent === true ? true : undefined,
    site: siteId,
  });
};

/** Tira de "Excluídos" (só o admin master). */
export const restoreElement = async (key: string, siteId?: string) =>
  (
    await elementsCall<{ item: SavedElementItem; ok: true }>("PATCH", siteId, {
      key,
      restore: true,
      site: siteId,
    })
  ).item;

/** Troca o nome e, com `category` (`""` = "Meus elementos"), a categoria do elemento salvo. */
export const renameElement = async (
  key: string,
  name: string,
  siteId?: string,
  category?: string
) =>
  (
    await elementsCall<{ item: SavedElementItem; ok: true }>("PATCH", siteId, {
      category,
      key,
      name,
      site: siteId,
    })
  ).item;
