import { randomUUID } from "node:crypto";
import { blockSchema } from "@repo/site-builder";
import { getRealUser, hasSession } from "@/lib/auth";
import { isMasterAdmin } from "@/lib/permissions/master";
import { getBuilderUser } from "@/lib/site-builder/access";
import {
  badRequest,
  forbiddenOrigin,
  isSameOrigin,
  sessionExpired,
} from "@/lib/site-builder/editor-route";
import {
  cleanElementCategory,
  cleanElementName,
  ELEMENT_MAX_BYTES,
  elementKey,
  elementsPrefix,
  GLOBAL_ELEMENTS_ROOT,
  globalElementKey,
  isGlobalElementKey,
  ownsElementKey,
} from "@/lib/site-builder/element-library";
import { libraryOwner } from "@/lib/site-builder/media-owner";
import { getText, listFiles, putText, removeFile } from "@/lib/storj";

export const dynamic = "force-dynamic";

/**
 * Quem pede e de quem são os elementos (do dono do site em `site`, ou da própria conta). `master`: o admin master de
 * verdade (ignora "Acessar como cliente"), o único que grava, edita e exclui os elementos padrão (de todos) e que tem
 * a lixeira ("Excluídos").
 */
async function owner(
  siteId: unknown
): Promise<{ response: Response } | { master: boolean; ownerId: string }> {
  if (!(await hasSession())) return { response: sessionExpired() };
  const user = await getBuilderUser();
  if (!user)
    return {
      response: Response.json(
        { error: "Sem acesso ao Criador de Sites.", ok: false },
        { status: 403 }
      ),
    };
  const found = await libraryOwner(user, siteId);
  if (!found.ok) return { response: Response.json(found, { status: 404 }) };
  const master = isMasterAdmin(await getRealUser());
  return { master, ownerId: found.ownerId };
}

interface Stored {
  at: string;
  block: unknown;
  /** Categoria do painel Elementos; sem ela, "Meus elementos" (ou "Elementos padrão", se for de todos). */
  category?: string;
  /** Na lixeira do master desde quando (ISO). Só a exclusão dentro de "Excluídos" apaga o arquivo. */
  deletedAt?: string;
  name: string;
}

type Scope = "global" | "mine";

interface Item {
  at: string;
  block: unknown;
  category?: string;
  deletedAt?: string;
  key: string;
  name: string;
  scope: Scope;
}

const notFound = () => badRequest("Elemento não encontrado.");
const masterOnly = () =>
  Response.json(
    {
      error: "Só o admin master mexe nos elementos padrão.",
      ok: false,
    },
    { status: 403 }
  );

function toItem(key: string, data: Stored, scope: Scope): Item | null {
  const block = blockSchema.safeParse(data.block);
  if (!block.success) return null;
  return {
    at: String(data.at ?? ""),
    block: block.data,
    category: cleanElementCategory(data.category),
    deletedAt: typeof data.deletedAt === "string" ? data.deletedAt : undefined,
    key,
    name: cleanElementName(data.name) || "Elemento",
    scope,
  };
}

/**
 * Os elementos padrão são lidos por todo mundo a cada vez que o painel abre: guardados aqui pelo tamanho e pela data
 * do arquivo, só o que mudou volta a ser baixado.
 */
const globalCache = new Map<string, { item: Item | null; stamp: string }>();

async function readFolder(
  prefix: string,
  owns: (key: string) => boolean,
  scope: Scope
): Promise<Item[]> {
  const files = (await listFiles(prefix, 300))
    .filter(f => owns(f.key))
    .sort((a, b) => b.key.localeCompare(a.key));
  if (scope === "global")
    for (const key of globalCache.keys())
      if (!files.some(f => f.key === key)) globalCache.delete(key);
  const items = await Promise.all(
    files.map(async f => {
      const stamp = `${f.size}:${f.lastModified?.getTime() ?? ""}`;
      const hit = scope === "global" ? globalCache.get(f.key) : undefined;
      if (hit && hit.stamp === stamp) return hit.item;
      try {
        const item = toItem(
          f.key,
          JSON.parse(await getText(f.key)) as Stored,
          scope
        );
        if (scope === "global") globalCache.set(f.key, { item, stamp });
        return item;
      } catch {
        return null;
      }
    })
  );
  return items.filter(i => i !== null);
}

/** A chave pode ser mexida por quem pede? Devolve o escopo, ou a resposta de erro. */
function access(
  who: { master: boolean; ownerId: string },
  key: unknown
): { key: string; scope: Scope } | { response: Response } {
  if (typeof key !== "string") return { response: notFound() };
  if (isGlobalElementKey(key))
    return who.master ? { key, scope: "global" } : { response: masterOnly() };
  if (ownsElementKey(who.ownerId, key)) return { key, scope: "mine" };
  return { response: notFound() };
}

/** Sem o campo `deletedAt` (o que volta da lixeira). */
const withoutDeleted = ({ deletedAt: _, ...rest }: Stored): Stored => rest;

/**
 * Meus elementos da conta e os elementos padrão (de todos), do mais novo para o mais antigo, cada um com o bloco
 * salvo. O master recebe também `trash` ("Excluídos") e `master: true` (pode salvar para todos).
 */
export async function GET(request: Request) {
  const who = await owner(new URL(request.url).searchParams.get("site"));
  if ("response" in who) return who.response;
  try {
    const [mine, global] = await Promise.all([
      readFolder(
        elementsPrefix(who.ownerId),
        key => ownsElementKey(who.ownerId, key),
        "mine"
      ),
      readFolder(GLOBAL_ELEMENTS_ROOT, isGlobalElementKey, "global").catch(
        error => {
          // Sem os padrão o painel ainda abre com os da pessoa.
          console.error("Erro ao listar os elementos padrão:", error);
          return [] as Item[];
        }
      ),
    ]);
    const all = [...mine, ...global];
    const items = all.filter(i => !i.deletedAt);
    if (!who.master) return Response.json({ items, ok: true });
    const trash = all
      .filter(i => i.deletedAt)
      .sort((a, b) => (b.deletedAt ?? "").localeCompare(a.deletedAt ?? ""));
    return Response.json({ items, master: true, ok: true, trash });
  } catch (error) {
    console.error("Erro ao listar Meus elementos:", error);
    return Response.json(
      { error: "Não foi possível abrir seus elementos agora.", ok: false },
      { status: 502 }
    );
  }
}

/**
 * Salva um elemento (o bloco, validado aqui: o editor roda no navegador). Com `scope: "global"` (só o master), vai
 * para os elementos padrão, que todo mundo vê.
 */
export async function POST(request: Request) {
  if (!isSameOrigin(request.headers)) return forbiddenOrigin();
  let body: {
    block?: unknown;
    category?: unknown;
    name?: unknown;
    scope?: unknown;
    site?: unknown;
  };
  try {
    body = await request.json();
  } catch {
    return badRequest("Pedido inválido.");
  }
  const who = await owner(body.site);
  if ("response" in who) return who.response;
  const global = body.scope === "global";
  if (global && !who.master) return masterOnly();
  const name = cleanElementName(body.name);
  if (!name) return badRequest("Dê um nome ao elemento.");
  const block = blockSchema.safeParse(body.block);
  if (!block.success) return badRequest("Este elemento não pôde ser salvo.");
  const at = new Date();
  const category = cleanElementCategory(body.category);
  const stored: Stored = {
    at: at.toISOString(),
    block: block.data,
    category,
    name,
  };
  const json = JSON.stringify(stored);
  if (json.length > ELEMENT_MAX_BYTES)
    return badRequest("Este elemento é grande demais para salvar.");
  const key = global
    ? globalElementKey(name, at.getTime(), randomUUID())
    : elementKey(who.ownerId, name, at.getTime(), randomUUID());
  try {
    await putText(key, json);
    const item: Item = {
      at: stored.at,
      block: block.data,
      category,
      key,
      name,
      scope: global ? "global" : "mine",
    };
    return Response.json({ item, ok: true });
  } catch (error) {
    console.error("Erro ao salvar em Meus elementos:", error);
    return Response.json(
      { error: "Não foi possível salvar agora. Tente de novo.", ok: false },
      { status: 502 }
    );
  }
}

/**
 * Exclui um elemento salvo. Do master, vai para "Excluídos" (o arquivo fica, marcado); só `permanent: true` num que
 * já está lá apaga de vez. Dos demais, sai na hora (só da pasta da própria conta).
 */
export async function DELETE(request: Request) {
  if (!isSameOrigin(request.headers)) return forbiddenOrigin();
  let body: { key?: unknown; permanent?: unknown; site?: unknown };
  try {
    body = await request.json();
  } catch {
    return badRequest("Pedido inválido.");
  }
  const who = await owner(body.site);
  if ("response" in who) return who.response;
  const target = access(who, body.key);
  if ("response" in target) return target.response;
  try {
    if (!who.master) {
      await removeFile(target.key);
      return Response.json({ ok: true });
    }
    const data = JSON.parse(await getText(target.key)) as Stored;
    if (data.deletedAt) {
      if (body.permanent !== true)
        return badRequest("Este elemento já está em Excluídos.");
      await removeFile(target.key);
      globalCache.delete(target.key);
      return Response.json({ ok: true, permanent: true });
    }
    if (body.permanent === true)
      return badRequest("Mande para Excluídos antes de excluir de vez.");
    await putText(
      target.key,
      JSON.stringify({ ...data, deletedAt: new Date().toISOString() })
    );
    return Response.json({ ok: true, trashed: true });
  } catch (error) {
    console.error("Erro ao excluir de Meus elementos:", error);
    return Response.json(
      { error: "Não foi possível excluir agora. Tente de novo.", ok: false },
      { status: 502 }
    );
  }
}

/**
 * Renomeia um elemento salvo e, com `category` (texto; vazio = sem categoria), muda a categoria. O bloco fica igual.
 * Com `restore: true` (só o master), tira de "Excluídos" e o elemento volta para onde estava.
 */
export async function PATCH(request: Request) {
  if (!isSameOrigin(request.headers)) return forbiddenOrigin();
  let body: {
    category?: unknown;
    key?: unknown;
    name?: unknown;
    restore?: unknown;
    site?: unknown;
  };
  try {
    body = await request.json();
  } catch {
    return badRequest("Pedido inválido.");
  }
  const who = await owner(body.site);
  if ("response" in who) return who.response;
  const restore = body.restore === true;
  if (restore && !who.master) return notFound();
  const target = access(who, body.key);
  if ("response" in target) return target.response;
  try {
    const data = JSON.parse(await getText(target.key)) as Stored;
    if (!blockSchema.safeParse(data.block).success) return notFound();
    let stored: Stored;
    if (restore) {
      stored = withoutDeleted(data);
    } else {
      // Na lixeira não se edita: primeiro restaura.
      if (data.deletedAt) return notFound();
      const name = cleanElementName(body.name);
      if (!name) return badRequest("Dê um nome ao elemento.");
      stored = {
        ...data,
        category:
          typeof body.category === "string"
            ? cleanElementCategory(body.category)
            : cleanElementCategory(data.category),
        name,
      };
    }
    await putText(target.key, JSON.stringify(stored));
    const item = toItem(target.key, stored, target.scope);
    return Response.json({ item, ok: true });
  } catch (error) {
    console.error("Erro ao renomear em Meus elementos:", error);
    return Response.json(
      {
        error: restore
          ? "Não foi possível restaurar agora. Tente de novo."
          : "Não foi possível renomear agora. Tente de novo.",
        ok: false,
      },
      { status: 502 }
    );
  }
}
