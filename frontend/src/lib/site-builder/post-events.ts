import type { Post, PostsMerge } from "@repo/site-builder";
import { db } from "@/lib/db";
import { pgBuilderPostEvent } from "@/lib/db/schema";

/**
 * Histórico dos posts (`builder_post_events`): para um post que "sumiu do ar", mostra quem o excluiu, quem trocou o
 * endereço (link antigo vira 404) e quando o servidor o salvou de um editor que não o conhecia.
 */
export type PostEventAction =
  | "criado"
  | "excluido"
  | "titulo"
  | "endereco"
  /** Estava no banco e o editor que salvou não o mandou: o servidor manteve (era apagado antes da correção). */
  | "mantido"
  | "publicado";

export interface PostEvent {
  action: PostEventAction;
  detail?: Record<string, unknown>;
  postId?: string;
  slug?: string;
  title?: string;
}

/** O que mudou nos posts entre o banco e o que foi gravado. */
export function diffPostEvents(
  stored: Post[],
  saved: Post[],
  merge: Pick<PostsMerge, "deles">,
  incoming: Post[]
): PostEvent[] {
  const antes = new Map(stored.map(p => [p.id, p]));
  const depois = new Map(saved.map(p => [p.id, p]));
  const enviados = new Set(incoming.map(p => p.id));
  const events: PostEvent[] = [];
  const of = (p: Post) => ({ postId: p.id, slug: p.slug, title: p.title });
  for (const p of saved) {
    const b = antes.get(p.id);
    if (!b) {
      events.push({ action: "criado", ...of(p) });
      continue;
    }
    if (b.slug !== p.slug)
      events.push({ action: "endereco", detail: { de: b.slug }, ...of(p) });
    if (b.title !== p.title)
      events.push({ action: "titulo", detail: { de: b.title }, ...of(p) });
  }
  for (const p of stored)
    if (!depois.has(p.id)) events.push({ action: "excluido", ...of(p) });
  for (const p of merge.deles)
    if (!enviados.has(p.id)) events.push({ action: "mantido", ...of(p) });
  return events;
}

/** Grava os eventos e manda para o log do container. Nunca lança: o salvamento já aconteceu. */
export async function recordPostEvents(
  siteId: string,
  userId: string | null,
  events: PostEvent[],
  common: Record<string, unknown> = {}
): Promise<void> {
  if (events.length === 0) return;
  for (const e of events)
    console.info(
      "[site-builder:posts]",
      JSON.stringify({
        siteId,
        userId,
        ...e,
        detail: { ...common, ...e.detail },
      })
    );
  try {
    await db.insert(pgBuilderPostEvent).values(
      events.map(e => ({
        action: e.action,
        detail: { ...common, ...e.detail },
        postId: e.postId ?? null,
        siteId,
        slug: e.slug ?? null,
        title: e.title ?? null,
        userId,
      }))
    );
  } catch (error) {
    console.warn(
      "[site-builder:posts] histórico não gravado (migration 0020 aplicada?)",
      error instanceof Error ? error.message : error
    );
  }
}
