import { hasAdSlot } from "../blocks/ads.js";
import { createBlock, newBlockId } from "../blocks/registry.js";
import type { Block, Page, Post, Site } from "../model/index.js";
import { isSlugTaken, slugify } from "../renderer/routes.js";
import { relinkSite } from "./links.js";
import { insertBlock, updateBlockProps, withNewIds } from "./tree.js";

const clone = (site: Site): Site => structuredClone(site);

/** `meu-slug`, `meu-slug-2`… até achar um livre (páginas, posts e `category` dividem as URLs). */
export function uniqueSlug(
  site: Site,
  base: string,
  ignoreId?: string
): string {
  const root = slugify(base) || "nova-pagina";
  let slug = root;
  for (let n = 2; isSlugTaken(site, slug, ignoreId); n++) slug = `${root}-${n}`;
  return slug;
}

/**
 * Página nova, logo publicada: entra no site na próxima publicação. Antes nascia rascunho, e o site publicado (que só
 * leva o que está publicado) ficava sem ela — "criei a página e ela sumiu". Rascunho continua na Situação da página.
 */
export function addPage(site: Site, title: string): { page: Page; site: Site } {
  const next = clone(site);
  const heading = createBlock("heading");
  heading.props = { ...heading.props, level: "h1", text: title };
  const page: Page = {
    blocks: [heading, createBlock("text")],
    id: `page-${newBlockId()}`,
    slug: uniqueSlug(next, title),
    status: "published",
    title,
  };
  next.pages.push(page);
  return { page, site: next };
}

/**
 * Página nova só com um bloco (o elemento "Página de links"): publicada, sem cabeçalho e rodapé do site (`bare`),
 * no endereço livre a partir de `spec.slug` (`links`, `links-2`…). O bloco entra como cópia, com ids novos.
 */
export function addBlockPage(
  site: Site,
  block: Block,
  spec: { slug: string; title: string }
): { blockId: string; page: Page; site: Site } {
  const next = clone(site);
  const copy = withNewIds(block);
  const page: Page = {
    bare: true,
    blocks: [copy],
    id: `page-${newBlockId()}`,
    slug: uniqueSlug(next, spec.slug),
    status: "published",
    title: spec.title,
  };
  next.pages.push(page);
  return { blockId: copy.id, page, site: next };
}

export function updatePage(site: Site, id: string, patch: Partial<Page>): Site {
  const next = clone(site);
  const page = next.pages.find(p => p.id === id);
  if (!page) return site;
  // A home (slug vazio) não muda de endereço aqui: para trocar a página inicial, `setHomePage`.
  const wasHome = page.slug === "";
  Object.assign(page, patch);
  if (patch.slug !== undefined) {
    page.slug = wasHome ? "" : uniqueSlug(next, patch.slug || page.title, id);
  }
  return next;
}

/**
 * Faz da página `id` a página inicial (endereço `/`). Ela é publicada (o site não fica sem home);
 * a home de antes ganha um endereço pelo título (ex.: `/inicio/`); e os links para o endereço antigo
 * da nova home (menu e blocos) passam a apontar para `/`.
 */
export function setHomePage(site: Site, id: string): Site {
  const page = site.pages.find(p => p.id === id);
  if (!page || page.slug === "" || page.slug === "404") return site;
  const next = relinkSite(site, page.slug, "/");
  const oldHome = next.pages.find(p => p.slug === "");
  const home = next.pages.find(p => p.id === id);
  if (!home) return site;
  home.slug = "";
  home.status = "published";
  if (oldHome)
    oldHome.slug = uniqueSlug(next, oldHome.title || "inicio", oldHome.id);
  return next;
}

/** Cópia de um bloco com ids novos que mantém as âncoras (numa página nova elas não se repetem, e os `#links` valem). */
const copyKeepingAnchors = (block: Block): Block => {
  const copy = withNewIds(block);
  const keep = (from: Block, to: Block): Block => ({
    ...to,
    ...(from.anchor ? { anchor: from.anchor } : {}),
    children: to.children?.map((c, i) => {
      const src = from.children?.[i];
      return src ? keep(src, c) : c;
    }),
  });
  return keep(block, copy);
};

/**
 * Duplica a página: a cópia entra logo depois dela, com os mesmos blocos (ids novos, âncoras e tudo o que foi
 * customizado), o título "… (cópia)", um endereço próprio e como rascunho. A home vira uma página comum
 * (`/inicio-copia/`); a página inicial continua a de antes.
 */
export function duplicatePage(
  site: Site,
  id: string
): { page: Page; site: Site } | null {
  const src = site.pages.find(p => p.id === id);
  if (!src) return null;
  const next = clone(site);
  const base = `${src.slug || slugify(src.title) || "inicio"}-copia`;
  const page: Page = {
    ...structuredClone(src),
    blocks: src.blocks.map(copyKeepingAnchors),
    id: `page-${newBlockId()}`,
    slug: uniqueSlug(next, base),
    status: "draft",
    title: `${src.title} (cópia)`,
  };
  const at = next.pages.findIndex(p => p.id === id);
  next.pages.splice(at + 1, 0, page);
  return { page, site: next };
}

export function removePage(site: Site, id: string): Site {
  const next = clone(site);
  const page = next.pages.find(p => p.id === id);
  // A home (slug vazio) não pode ser excluída.
  if (!page || page.slug === "") return site;
  next.pages = next.pages.filter(p => p.id !== id);
  next.menu = next.menu.filter(m => m.href !== `/${page.slug}/`);
  return next;
}

export function addPost(
  site: Site,
  title: string,
  categoryId: string | null
): { post: Post; site: Site } {
  const next = clone(site);
  const post: Post = {
    blocks: [createBlock("text")],
    categoryId,
    coverImage: null,
    excerpt: "",
    id: `post-${newBlockId()}`,
    publishedAt: new Date().toISOString().slice(0, 10),
    slug: uniqueSlug(next, title, undefined),
    status: "draft",
    title,
  };
  next.posts.push(post);
  return { post, site: next };
}

/** O que o post mostra: cada combinação de título, descrição, imagem e vídeo que o modal "Novo post" oferece. */
export type PostFormat =
  | "image"
  | "text"
  | "text-image"
  | "text-video"
  | "video";

export const POST_FORMATS: {
  label: string;
  media: "image" | "video" | null;
  text: boolean;
  value: PostFormat;
}[] = [
  { label: "Título + descrição", media: null, text: true, value: "text" },
  {
    label: "Descrição + imagem",
    media: "image",
    text: true,
    value: "text-image",
  },
  {
    label: "Descrição + vídeo",
    media: "video",
    text: true,
    value: "text-video",
  },
  { label: "Somente imagem", media: "image", text: false, value: "image" },
  { label: "Somente vídeo", media: "video", text: false, value: "video" },
];

export interface PostForm {
  description: string;
  format: PostFormat;
  /** Imagem ou vídeo (arquivo ou link do YouTube, Instagram…). */
  media: string;
  /** Página (a aba) em que o post entra. */
  pageId: string;
  /** Opcional em todos os formatos. */
  title: string;
}

/**
 * O que falta para criar o post (mensagem em português), ou `null` quando está tudo certo: página escolhida;
 * descrição nos formatos com texto; imagem ou vídeo nos formatos com mídia. O título é sempre opcional.
 */
export function postFormError(form: PostForm, site: Site): string | null {
  const format = POST_FORMATS.find(f => f.value === form.format);
  if (!site.pages.some(p => p.id === form.pageId))
    return "Escolha a página do post.";
  if (format?.text && !form.description.trim())
    return "Escreva a descrição do post.";
  if (format?.media && !form.media.trim())
    return format.media === "video"
      ? "Envie o vídeo ou cole o link dele."
      : "Envie a imagem.";
  return null;
}

/**
 * Põe o post no fim da página escolhida, como um bloco "Post" (título opcional, imagem ou vídeo e descrição).
 * Depois ele sobe ou desce como qualquer bloco. Sem página válida, devolve o mesmo `site`.
 */
export function addPostToPage(
  site: Site,
  form: PostForm
): { id: string; site: Site } {
  const format = POST_FORMATS.find(f => f.value === form.format);
  const res = insertBlock(site, `page:${form.pageId}`, "postItem");
  if (res.site === site) return { id: res.id, site };
  const props = {
    description: format?.text ? form.description.trim() : "",
    media: format?.media ? form.media.trim() : "",
    title: form.title.trim(),
  };
  return { id: res.id, site: updateBlockProps(res.site, res.id, props) };
}

export function updatePost(site: Site, id: string, patch: Partial<Post>): Site {
  const next = clone(site);
  const post = next.posts.find(p => p.id === id);
  if (!post) return site;
  Object.assign(post, patch);
  if (patch.slug !== undefined) {
    post.slug = uniqueSlug(next, patch.slug || post.title, id);
  }
  return next;
}

/**
 * Cópia do post logo depois do original: mesma data e status, então nas listas (ordenadas por data,
 * ordenação estável) ela aparece logo abaixo dele. Slug e ids dos blocos novos.
 */
export function duplicatePost(
  site: Site,
  id: string
): { post: Post; site: Site } | undefined {
  const index = site.posts.findIndex(p => p.id === id);
  const source = site.posts[index];
  if (!source) return undefined;
  const next = clone(site);
  // A cópia é do editor, não do PDC: sem `origem`, o salvamento trata como post comum.
  const { origem: _origem, ...copia } = structuredClone(source);
  const post: Post = {
    ...copia,
    blocks: source.blocks.map(withNewIds),
    id: `post-${newBlockId()}`,
    slug: uniqueSlug(next, source.slug || source.title),
  };
  next.posts.splice(index + 1, 0, post);
  return { post, site: next };
}

export function removePost(site: Site, id: string): Site {
  const next = clone(site);
  next.posts = next.posts.filter(p => p.id !== id);
  return next;
}

export function addCategory(site: Site, name: string): Site {
  const next = clone(site);
  let slug = slugify(name) || "categoria";
  for (let n = 2; next.categories.some(c => c.slug === slug); n++) {
    slug = `${slugify(name) || "categoria"}-${n}`;
  }
  next.categories.push({ id: `cat-${newBlockId()}`, name, slug });
  return next;
}

export function renameCategory(site: Site, id: string, name: string): Site {
  const next = clone(site);
  const category = next.categories.find(c => c.id === id);
  if (category) category.name = name;
  return next;
}

export function removeCategory(site: Site, id: string): Site {
  const next = clone(site);
  next.categories = next.categories.filter(c => c.id !== id);
  for (const post of next.posts) {
    if (post.categoryId === id) post.categoryId = null;
  }
  return next;
}

export function setMenu(site: Site, menu: Site["menu"]): Site {
  return { ...clone(site), menu };
}

export function setTheme(site: Site, patch: Record<string, string>): Site {
  const next = clone(site);
  next.theme = { ...next.theme, ...patch };
  return next;
}

/**
 * Garante um bloco "Anúncio" (faixa larga) no topo de cada página, nos posts e nas categorias,
 * para que ele apareça nas camadas e possa ser arrastado. Já existindo algum, não mexe.
 * Sem mudança, devolve o mesmo `site`.
 */
export function withAdBlocks(site: Site): Site {
  const next = clone(site);
  let changed = false;
  const lists = [
    next.postLayout,
    next.categoryLayout,
    ...next.pages.filter(p => p.slug !== "404" && !p.bare).map(p => p.blocks),
  ];
  for (const list of lists) {
    if (hasAdSlot(list)) continue;
    // Faixa colorida de seção (skinBar) tem que continuar sendo a primeira.
    const at = list[0]?.type === "skinBar" ? 1 : 0;
    list.splice(at, 0, createBlock("adSlot"));
    changed = true;
  }
  return changed ? next : site;
}
