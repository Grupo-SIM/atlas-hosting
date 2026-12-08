import { randomUUID } from "node:crypto";
import { blockSchema } from "@repo/site-builder";
import { hasSession } from "@/lib/auth";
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
  ownsElementKey,
} from "@/lib/site-builder/element-library";
import { libraryOwner } from "@/lib/site-builder/media-owner";
import { getText, listFiles, putText, removeFile } from "@/lib/storj";

export const dynamic = "force-dynamic";

/** Quem pede e de quem são os elementos (do dono do site em `site`, ou da própria conta). */
async function owner(siteId: unknown) {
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
  return { ownerId: found.ownerId };
}

interface Stored {
  at: string;
  block: unknown;
  /** Categoria do painel Elementos; sem ela, "Meus elementos". */
  category?: string;
  name: string;
}

/** Meus elementos da conta, do mais novo para o mais antigo (cada um com o bloco salvo). */
export async function GET(request: Request) {
  const who = await owner(new URL(request.url).searchParams.get("site"));
  if ("response" in who) return who.response;
  try {
    const files = (await listFiles(elementsPrefix(who.ownerId), 300))
      .filter(f => ownsElementKey(who.ownerId, f.key))
      .sort((a, b) => b.key.localeCompare(a.key));
    const items = (
      await Promise.all(
        files.map(async f => {
          try {
            const data = JSON.parse(await getText(f.key)) as Stored;
            const block = blockSchema.safeParse(data.block);
            if (!block.success) return null;
            return {
              at: String(data.at ?? ""),
              block: block.data,
              category: cleanElementCategory(data.category),
              key: f.key,
              name: cleanElementName(data.name) || "Elemento",
            };
          } catch {
            return null;
          }
        })
      )
    ).filter(i => i !== null);
    return Response.json({ items, ok: true });
  } catch (error) {
    console.error("Erro ao listar Meus elementos:", error);
    return Response.json(
      { error: "Não foi possível abrir seus elementos agora.", ok: false },
      { status: 502 }
    );
  }
}

/** Salva um elemento (o bloco, validado aqui: o editor roda no navegador). */
export async function POST(request: Request) {
  if (!isSameOrigin(request.headers)) return forbiddenOrigin();
  let body: {
    block?: unknown;
    category?: unknown;
    name?: unknown;
    site?: unknown;
  };
  try {
    body = await request.json();
  } catch {
    return badRequest("Pedido inválido.");
  }
  const who = await owner(body.site);
  if ("response" in who) return who.response;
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
  const key = elementKey(who.ownerId, name, at.getTime(), randomUUID());
  try {
    await putText(key, json);
    return Response.json({
      item: { at: stored.at, block: block.data, category, key, name },
      ok: true,
    });
  } catch (error) {
    console.error("Erro ao salvar em Meus elementos:", error);
    return Response.json(
      { error: "Não foi possível salvar agora. Tente de novo.", ok: false },
      { status: 502 }
    );
  }
}

/** Exclui um elemento salvo (só da pasta da própria conta). */
export async function DELETE(request: Request) {
  if (!isSameOrigin(request.headers)) return forbiddenOrigin();
  let body: { key?: unknown; site?: unknown };
  try {
    body = await request.json();
  } catch {
    return badRequest("Pedido inválido.");
  }
  const who = await owner(body.site);
  if ("response" in who) return who.response;
  if (!(typeof body.key === "string" && ownsElementKey(who.ownerId, body.key)))
    return badRequest("Elemento não encontrado.");
  try {
    await removeFile(body.key);
    return Response.json({ ok: true });
  } catch (error) {
    console.error("Erro ao excluir de Meus elementos:", error);
    return Response.json(
      { error: "Não foi possível excluir agora. Tente de novo.", ok: false },
      { status: 502 }
    );
  }
}

/**
 * Renomeia um elemento salvo (só da pasta da própria conta) e, com `category` (texto; vazio = "Meus elementos"),
 * muda a categoria. O bloco fica igual.
 */
export async function PATCH(request: Request) {
  if (!isSameOrigin(request.headers)) return forbiddenOrigin();
  let body: {
    category?: unknown;
    key?: unknown;
    name?: unknown;
    site?: unknown;
  };
  try {
    body = await request.json();
  } catch {
    return badRequest("Pedido inválido.");
  }
  const who = await owner(body.site);
  if ("response" in who) return who.response;
  const name = cleanElementName(body.name);
  if (!name) return badRequest("Dê um nome ao elemento.");
  if (!(typeof body.key === "string" && ownsElementKey(who.ownerId, body.key)))
    return badRequest("Elemento não encontrado.");
  try {
    const data = JSON.parse(await getText(body.key)) as Stored;
    const block = blockSchema.safeParse(data.block);
    if (!block.success) return badRequest("Elemento não encontrado.");
    const category =
      typeof body.category === "string"
        ? cleanElementCategory(body.category)
        : cleanElementCategory(data.category);
    const stored: Stored = {
      at: String(data.at ?? ""),
      block: block.data,
      category,
      name,
    };
    await putText(body.key, JSON.stringify(stored));
    return Response.json({
      item: { at: stored.at, block: block.data, category, key: body.key, name },
      ok: true,
    });
  } catch (error) {
    console.error("Erro ao renomear em Meus elementos:", error);
    return Response.json(
      { error: "Não foi possível renomear agora. Tente de novo.", ok: false },
      { status: 502 }
    );
  }
}
