import { LANDING_TEMPLATE_ID, type Site } from "@repo/site-builder";
import { and, desc, eq } from "drizzle-orm";
import { db } from "@/lib/db";
import {
  pgAiBuilderMessage,
  pgBuilderPublication,
  pgBuilderSite,
} from "@/lib/db/schema";
import { checkSiteContent } from "../site-content";
import { chatGroup } from "./chat-group";

/**
 * Conversas do "Criar com Atlas IA". Cada conversa é um projeto (`builder_sites` com o `templateId` da IA) mais as
 * mensagens dele em `ai_builder_messages`.
 */
export interface AiChat {
  /** "Hoje", "Ontem"…: calculado no servidor para não divergir do navegador. */
  group: string;
  id: string;
  name: string;
  published: boolean;
}

export interface AiChatMessage {
  content: string;
  role: "assistant" | "user";
  steps?: string[];
}

const MAX_MESSAGES = 200;

/** Projetos da IA deste usuário, do mais recente para o mais antigo. */
export async function listAiChats(userId: string): Promise<AiChat[]> {
  const rows = await db
    .select({
      id: pgBuilderSite.id,
      name: pgBuilderSite.name,
      status: pgBuilderPublication.status,
      updatedAt: pgBuilderSite.updatedAt,
    })
    .from(pgBuilderSite)
    .leftJoin(
      pgBuilderPublication,
      eq(pgBuilderPublication.siteId, pgBuilderSite.id)
    )
    .where(
      and(
        eq(pgBuilderSite.userId, userId),
        eq(pgBuilderSite.templateId, LANDING_TEMPLATE_ID)
      )
    )
    .orderBy(desc(pgBuilderSite.updatedAt));
  return rows.map(({ status, updatedAt, ...row }) => ({
    ...row,
    group: chatGroup(updatedAt),
    published: status === "published",
  }));
}

/** Mensagens da conversa, na ordem. Sem a tabela (migration 0024 ainda não aplicada), a conversa abre vazia. */
export async function loadAiMessages(siteId: string): Promise<AiChatMessage[]> {
  try {
    const rows = await db
      .select({
        content: pgAiBuilderMessage.content,
        role: pgAiBuilderMessage.role,
        steps: pgAiBuilderMessage.steps,
      })
      .from(pgAiBuilderMessage)
      .where(eq(pgAiBuilderMessage.siteId, siteId))
      .orderBy(desc(pgAiBuilderMessage.createdAt))
      .limit(MAX_MESSAGES);
    return rows.reverse().map(m => ({ ...m, steps: m.steps ?? undefined }));
  } catch (error) {
    console.error("[ATLAS-IA] não foi possível ler a conversa", siteId, error);
    return [];
  }
}

/** Guarda uma mensagem. Falha aqui nunca atrapalha o pedido do usuário. */
export async function saveAiMessage(
  siteId: string,
  { content, role, steps }: AiChatMessage
): Promise<void> {
  try {
    await db
      .insert(pgAiBuilderMessage)
      .values({ content, role, siteId, steps: steps?.length ? steps : null });
  } catch (error) {
    console.error(
      "[ATLAS-IA] não foi possível guardar a mensagem",
      siteId,
      error
    );
  }
}

export async function ownsSite(
  userId: string,
  siteId: unknown
): Promise<string | null> {
  if (typeof siteId !== "string" || !/^[\da-f-]{36}$/i.test(siteId))
    return null;
  const [row] = await db
    .select({ id: pgBuilderSite.id })
    .from(pgBuilderSite)
    .where(and(eq(pgBuilderSite.id, siteId), eq(pgBuilderSite.userId, userId)))
    .limit(1);
  return row?.id ?? null;
}

/** Grava o site no fim do pedido, mesmo que a pessoa já tenha fechado a página. */
export async function saveAiSite(siteId: string, site: Site): Promise<boolean> {
  const checked = checkSiteContent(site);
  if (!checked.ok) return false;
  try {
    await db
      .update(pgBuilderSite)
      .set({ content: checked.site, updatedAt: new Date() })
      .where(eq(pgBuilderSite.id, siteId));
    return true;
  } catch (error) {
    console.error("[ATLAS-IA] não foi possível salvar o site", siteId, error);
    return false;
  }
}
