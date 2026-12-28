"use server";

import {
  type Category,
  canEditSite,
  IMAGE_FORMATS,
  imageFormatError,
  isAdminTemplate,
  isWordpressTemplate,
  mediaKindOf,
  mergePosts,
  type Post,
  type PostsSync,
  restrictSite,
  UPLOAD_LIMIT_MB,
  uploadLimitBytes,
} from "@repo/site-builder";
import { and, eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { pgBuilderPublication, pgBuilderSite } from "@/lib/db/schema";
import {
  canUseWordpressTemplates,
  FORBIDDEN_MESSAGE,
  getBuilderUser,
} from "@/lib/site-builder/access";
import { adPlacingFor, withAllowedAds } from "@/lib/site-builder/ad-placing";
import {
  getAdminMode,
  resolveSiteActor,
  saveProposal,
} from "@/lib/site-builder/delegation";
import { imageFileKind, storedImageExt } from "@/lib/site-builder/image-format";
import { libraryKey } from "@/lib/site-builder/media-library";
import {
  type LibraryItem,
  libraryItem,
  libraryOwner,
} from "@/lib/site-builder/media-owner";
import { isSubaccount } from "@/lib/site-builder/members";
import {
  diffPostEvents,
  recordPostEvents,
} from "@/lib/site-builder/post-events";
import { checkSiteContent } from "@/lib/site-builder/site-content";
import { takeDown } from "@/lib/site-builder/takedown";
import { getEffectiveTemplate } from "@/lib/site-builder/templates";
import { resolveYoutubeChannel as lookupYoutubeChannel } from "@/lib/site-builder/youtube";
import {
  getStorjUrl,
  uploadSiteBuilderFont,
  uploadSiteBuilderImage,
  uploadSiteBuilderVideo,
} from "@/lib/storj";
import {
  BLOCKED_SITE_MESSAGE,
  templateUseError,
} from "@/lib/template-exclusivity/status";

const MAX_IMAGE_BYTES = uploadLimitBytes("image");
const MAX_FONT_BYTES = uploadLimitBytes("font");
const MAX_VIDEO_BYTES = uploadLimitBytes("video");

type ActionResult = { ok: true } | { error: string; ok: false };

const SUBACCOUNT_MESSAGE =
  "Subcontas fazem posts nos sites liberados pela conta principal; criar sites é com ela.";
export type SaveSiteResult =
  | {
      aviso?: string;
      /** Posts de outras pessoas (novos ou editados) que o servidor manteve: o editor junta ao estado local. */
      mesclar?: { categories: Category[]; posts: Post[]; removidos?: string[] };
      ok: true;
    }
  | { error: string; ok: false };

/** Cria o site do usuário a partir de um template. A tela de configuração publica e abre o editor depois. */
export async function createSite(input: {
  name: string;
  templateId: string;
}): Promise<{ ok: true; siteId: string } | { error: string; ok: false }> {
  const user = await getBuilderUser();
  if (!user) return { error: FORBIDDEN_MESSAGE, ok: false };
  if (await isSubaccount(user.id))
    return { error: SUBACCOUNT_MESSAGE, ok: false };

  const template = await getEffectiveTemplate(input.templateId);
  if (!template || (isAdminTemplate(template.id) && !user.isAdmin)) {
    return { error: "Template não encontrado.", ok: false };
  }
  // Cópias para sites importados do WordPress: só o admin master e quem ele liberou.
  if (
    isWordpressTemplate(template.id) &&
    !(await canUseWordpressTemplates(user))
  ) {
    return { error: "Template não encontrado.", ok: false };
  }

  // Template exclusivo de outra pessoa: ninguém mais cria site com ele.
  const blocked = await templateUseError(template.id, user.id);
  if (blocked) return { error: blocked, ok: false };

  const name = input.name.trim();
  if (name.length === 0 || name.length > 120) {
    return { error: "Informe um nome de até 120 caracteres.", ok: false };
  }

  const [site] = await db
    .insert(pgBuilderSite)
    .values({
      content: { ...template.site, name },
      name,
      templateId: template.id,
      userId: user.id,
    })
    .returning({ id: pgBuilderSite.id });

  revalidatePath("/criador-de-sites");
  return { ok: true, siteId: site.id };
}

export async function deleteSite(formData: FormData): Promise<ActionResult> {
  const user = await getBuilderUser();
  if (!user) return { error: FORBIDDEN_MESSAGE, ok: false };
  const siteId = String(formData.get("siteId") ?? "");

  // Excluir o site não pode deixá-lo no ar sem dono: tira do servidor e do DNS antes.
  const [owned] = await db
    .select({ id: pgBuilderSite.id })
    .from(pgBuilderSite)
    .where(and(eq(pgBuilderSite.id, siteId), eq(pgBuilderSite.userId, user.id)))
    .limit(1);
  const publication = owned
    ? await db.query.pgBuilderPublication.findFirst({
        where: eq(pgBuilderPublication.siteId, owned.id),
      })
    : undefined;
  if (publication) {
    const result = await takeDown(user.id, publication, undefined, {
      detachOnSshFailure: true,
    });
    if (!result.ok) return result;
  }

  await db
    .delete(pgBuilderSite)
    .where(
      and(
        eq(pgBuilderSite.id, String(formData.get("siteId") ?? "")),
        eq(pgBuilderSite.userId, user.id)
      )
    );
  revalidatePath("/criador-de-sites");
  return { ok: true };
}

/**
 * Renomeia o site (o nome do cartão em "Meus sites", que também é o nome do site no editor e no título das páginas
 * publicadas). Os dois ficam iguais: o editor grava `content.name` na coluna `name` a cada salvamento.
 */
export async function renameSite(
  siteId: string,
  rawName: string
): Promise<ActionResult> {
  const user = await getBuilderUser();
  if (!user) return { error: FORBIDDEN_MESSAGE, ok: false };
  const name = String(rawName ?? "").trim();
  if (name.length === 0 || name.length > 120) {
    return { error: "Informe um nome de até 120 caracteres.", ok: false };
  }

  // O dono ou um admin liberado pelo master; quem é da equipe de outra conta não renomeia.
  const actor = await resolveSiteActor(user, siteId);
  if (!actor) return { error: "Site não encontrado.", ok: false };
  if (actor.member) {
    return { error: "Só o dono do site pode renomeá-lo.", ok: false };
  }
  // Admin no modo que pede validação: a mudança iria como proposta, então renomear fica com o dono.
  if (actor.delegated && (await getAdminMode(user.id)) !== "auto") {
    return { error: "Só o dono do site pode renomeá-lo.", ok: false };
  }

  const done = await db.transaction(async tx => {
    const [row] = await tx
      .select({ content: pgBuilderSite.content })
      .from(pgBuilderSite)
      .where(
        and(
          eq(pgBuilderSite.id, siteId),
          eq(pgBuilderSite.userId, actor.owner.id)
        )
      )
      .for("update");
    if (!row) return false;
    await tx
      .update(pgBuilderSite)
      .set({
        content: { ...row.content, name },
        name,
        updatedAt: new Date(),
      })
      .where(eq(pgBuilderSite.id, siteId));
    return true;
  });
  if (!done) return { error: "Site não encontrado.", ok: false };

  revalidatePath("/criador-de-sites");
  revalidatePath(`/criador-de-sites/${siteId}`);
  return { ok: true };
}

/** Grava o site editado. O editor roda no navegador, então o conteúdo é revalidado aqui. */
export async function saveSite(
  siteId: string,
  content: unknown,
  /** Posts que o editor conhecia e alterou desde a última sincronização (ver `mergePosts`). */
  sync?: PostsSync
): Promise<SaveSiteResult> {
  const user = await getBuilderUser();
  if (!user) return { error: FORBIDDEN_MESSAGE, ok: false };

  // O dono, ou um admin liberado pelo master (que edita como o dono, menos excluir).
  const actor = await resolveSiteActor(user, siteId);
  if (!actor) return { error: "Site não encontrado.", ok: false };
  if (actor.site.exclusivityBlockedAt) {
    return { error: BLOCKED_SITE_MESSAGE, ok: false };
  }

  // Usuário da equipe só de visualização (ou só com Publicar/IA): não grava nada.
  if (actor.member && !canEditSite(actor.member.permissions)) {
    return {
      error: "Seu acesso é só de visualização: você vê o site, mas não altera.",
      ok: false,
    };
  }

  // Conserta o que seria recusado (um estilo inválido, uma página sem título) em vez de perder o site inteiro.
  const parsed = checkSiteContent(content);
  if (!parsed.ok) return { error: parsed.error, ok: false };
  // Espaço de anúncio novo só entra pelo admin master.
  const placing = await adPlacingFor(siteId);

  // Admin editando site de cliente: validação automática (padrão) salva direto; as outras guardam uma proposta que o
  // dono ou o Lucas valida, e o site real só muda se for aprovada.
  if (actor.delegated) {
    const mode = await getAdminMode(user.id);
    if (mode !== "auto") {
      const saved = await saveProposal(
        siteId,
        user.id,
        await withAllowedAds(
          placing,
          actor.site.content,
          parsed.site,
          actor.site.templateId
        ),
        mode
      );
      return saved.ok ? { aviso: parsed.aviso, ok: true } : saved;
    }
  }

  // Lê o site de novo travando a linha: dois editores salvando juntos não se atropelam.
  const result = await db.transaction(async tx => {
    const [row] = await tx
      .select({ content: pgBuilderSite.content })
      .from(pgBuilderSite)
      .where(
        and(
          eq(pgBuilderSite.id, siteId),
          eq(pgBuilderSite.userId, actor.owner.id)
        )
      )
      .for("update");
    if (!row) return null;
    const stored = row.content;
    // Usuário da equipe: o que vale é o site gravado, com as partes que as funções dele liberam por cima (ex.: só
    // os posts, só as cores, só os textos). O resto que vier do navegador é ignorado.
    const site = await withAllowedAds(
      placing,
      stored,
      actor.member
        ? restrictSite(stored, parsed.site, actor.member.permissions)
        : parsed.site,
      actor.site.templateId
    );
    const merge = mergePosts(stored.posts, site.posts, sync);
    const cats = new Set(site.categories.map(c => c.id));
    const usadas = new Set(merge.deles.map(p => p.categoryId));
    const categories =
      actor.member && !actor.member.permissions.includes("categories")
        ? []
        : stored.categories.filter(c => usadas.has(c.id) && !cats.has(c.id));
    await tx
      .update(pgBuilderSite)
      .set({
        content: {
          ...site,
          categories: [...site.categories, ...categories],
          posts: merge.posts,
        },
        name: site.name,
        updatedAt: new Date(),
      })
      .where(eq(pgBuilderSite.id, siteId));
    return {
      categories,
      events: diffPostEvents(stored.posts, merge.posts, merge, site.posts),
      merge,
    };
  });

  if (!result) return { error: "Site não encontrado.", ok: false };
  const { categories, events, merge } = result;
  await recordPostEvents(siteId, user.id, events, {
    admin: actor.delegated || undefined,
    // Editor sem `sync` é de antes da mesclagem por post (aberto antes do deploy, sem recarregar).
    editor: sync ? "novo" : "antigo",
    subconta: actor.member ? true : undefined,
  });
  const mudou = merge.deles.length > 0 || merge.removidos.length > 0;
  return {
    aviso: parsed.aviso,
    mesclar: mudou
      ? { categories, posts: merge.deles, removidos: merge.removidos }
      : undefined,
    ok: true,
  };
}

/**
 * Envia uma imagem do editor e devolve a URL pública. Fica guardada na biblioteca da conta (do dono do site, quando
 * o formulário traz `site`), e volta também como item da biblioteca.
 */
export async function uploadSiteImage(
  formData: FormData
): Promise<
  { item?: LibraryItem; ok: true; url: string } | { error: string; ok: false }
> {
  const user = await getBuilderUser();
  if (!user) {
    return { error: FORBIDDEN_MESSAGE, ok: false };
  }
  const owner = await libraryOwner(user, formData.get("site"));
  if (!owner.ok) return owner;

  const file = formData.get("file");
  if (!(file instanceof File) || mediaKindOf(file) !== "image") {
    return { error: "Envie um arquivo de imagem.", ok: false };
  }
  const badFormat = imageFormatError(file);
  if (badFormat) return { error: badFormat, ok: false };
  if (file.size > MAX_IMAGE_BYTES) {
    return {
      error: `A imagem deve ter no máximo ${UPLOAD_LIMIT_MB.image} MB.`,
      ok: false,
    };
  }

  try {
    const buffer = await file.arrayBuffer();
    const key = await uploadSiteBuilderImage(
      buffer,
      libraryKey(
        owner.ownerId,
        file.name,
        // GIF continua GIF (com a animação); o resto (HEIC do iPhone inclusive) vira WebP.
        storedImageExt(imageFileKind(new Uint8Array(buffer))),
        Date.now(),
        crypto.randomUUID()
      )
    );
    const url = getStorjUrl(key);
    if (!url) return { error: "Não foi possível enviar a imagem.", ok: false };
    // O tamanho guardado é o do arquivo gravado (WebP gerado); até a próxima lista, mostra o do arquivo enviado.
    return { item: libraryItem(key, file.size) ?? undefined, ok: true, url };
  } catch (error) {
    console.error("Erro no upload de imagem do Criador de Sites:", error);
    const detail = error instanceof Error ? error.message : "";
    if (detail.includes("Storj incompletas")) {
      return {
        error: "Armazenamento de imagens não configurado no servidor.",
        ok: false,
      };
    }
    if (/HEIF incompleto/.test(detail)) {
      return {
        error:
          "Esta foto HEIC está incompleta ou corrompida. Envie de novo (ou, no iPhone, exporte a foto como JPG).",
        ok: false,
      };
    }
    if (
      /unsupported image format|Input (buffer|file)|heif|compression format/i.test(
        detail
      )
    ) {
      return {
        error: `Não foi possível ler esta imagem. Use ${IMAGE_FORMATS}.`,
        ok: false,
      };
    }
    return {
      error: "Não foi possível enviar a imagem (falha no armazenamento).",
      ok: false,
    };
  }
}

/** Tipo da fonte pelos primeiros bytes (não confia na extensão nem no MIME do navegador). */
function fontExtension(
  bytes: Uint8Array
): "otf" | "ttf" | "woff" | "woff2" | null {
  const tag = String.fromCharCode(...bytes.slice(0, 4));
  if (tag === "wOF2") return "woff2";
  if (tag === "wOFF") return "woff";
  if (tag === "OTTO") return "otf";
  if (tag === "true" || tag === "   ") return "ttf";
  return null;
}

/** Fonte própria (.woff2, .woff, .ttf, .otf) para o editor do Criador de Sites. */
export async function uploadSiteFont(
  formData: FormData
): Promise<
  { name: string; ok: true; url: string } | { error: string; ok: false }
> {
  if (!(await getBuilderUser())) {
    return { error: FORBIDDEN_MESSAGE, ok: false };
  }

  const file = formData.get("file");
  if (!(file instanceof File)) {
    return { error: "Envie um arquivo de fonte.", ok: false };
  }
  if (file.size > MAX_FONT_BYTES) {
    return {
      error: `A fonte deve ter no máximo ${UPLOAD_LIMIT_MB.font} MB.`,
      ok: false,
    };
  }

  const buffer = await file.arrayBuffer();
  const ext = fontExtension(new Uint8Array(buffer));
  if (!ext) {
    return { error: "Use um arquivo .woff2, .woff, .ttf ou .otf.", ok: false };
  }

  try {
    const url = getStorjUrl(await uploadSiteBuilderFont(buffer, ext));
    if (!url) return { error: "Não foi possível enviar a fonte.", ok: false };
    const name = file.name
      .replace(/\.[^.]+$/, "")
      .replace(/[^A-Za-z0-9 _-]+/g, " ")
      .trim()
      .slice(0, 40);
    return { name: name || "Minha fonte", ok: true, url };
  } catch (error) {
    console.error("Erro no upload de fonte do Criador de Sites:", error);
    return { error: "Não foi possível enviar a fonte.", ok: false };
  }
}

/** Tipo do vídeo pelos primeiros bytes: MP4 (`ftyp` no byte 4) ou WebM (EBML). */
function videoExtension(bytes: Uint8Array): "mp4" | "webm" | null {
  const tag = String.fromCharCode(...bytes.slice(4, 8));
  if (tag === "ftyp") return "mp4";
  if (
    bytes[0] === 0x1a &&
    bytes[1] === 0x45 &&
    bytes[2] === 0xdf &&
    bytes[3] === 0xa3
  ) {
    return "webm";
  }
  return null;
}

/** Vídeo (MP4 ou WebM, limite em `UPLOAD_LIMIT_MB.video`) do editor; fica na biblioteca da conta, como a imagem. */
export async function uploadSiteVideo(
  formData: FormData
): Promise<
  { item?: LibraryItem; ok: true; url: string } | { error: string; ok: false }
> {
  const user = await getBuilderUser();
  if (!user) {
    return { error: FORBIDDEN_MESSAGE, ok: false };
  }
  const owner = await libraryOwner(user, formData.get("site"));
  if (!owner.ok) return owner;

  const file = formData.get("file");
  if (!(file instanceof File)) {
    return { error: "Envie um arquivo de vídeo.", ok: false };
  }
  if (file.size > MAX_VIDEO_BYTES) {
    return {
      error: `O vídeo deve ter no máximo ${UPLOAD_LIMIT_MB.video} MB.`,
      ok: false,
    };
  }

  const buffer = await file.arrayBuffer();
  const ext = videoExtension(new Uint8Array(buffer));
  if (!ext) {
    return { error: "Use um vídeo MP4 ou WebM.", ok: false };
  }

  try {
    const key = await uploadSiteBuilderVideo(
      buffer,
      ext,
      libraryKey(owner.ownerId, file.name, ext, Date.now(), crypto.randomUUID())
    );
    const url = getStorjUrl(key);
    if (!url) return { error: "Não foi possível enviar o vídeo.", ok: false };
    return { item: libraryItem(key, file.size) ?? undefined, ok: true, url };
  } catch (error) {
    console.error("Erro no upload de vídeo do Criador de Sites:", error);
    const detail = error instanceof Error ? error.message : "";
    return {
      error: detail.includes("Storj incompletas")
        ? "Armazenamento não configurado no servidor."
        : "Não foi possível enviar o vídeo.",
      ok: false,
    };
  }
}

/** Confere um canal do YouTube (link, @usuario ou ID) para o campo "Canal" do editor. */
export async function resolveYoutubeChannel(
  input: string
): Promise<
  { id: string; name: string; ok: true } | { error: string; ok: false }
> {
  if (!(await getBuilderUser())) {
    return { error: FORBIDDEN_MESSAGE, ok: false };
  }
  if (typeof input !== "string" || input.length > 300) {
    return {
      error: "Cole o link do canal, o @usuario ou o ID (UC…).",
      ok: false,
    };
  }
  try {
    return { ...(await lookupYoutubeChannel(input)), ok: true };
  } catch (error) {
    return {
      error: error instanceof Error ? error.message : "Não achei esse canal.",
      ok: false,
    };
  }
}
