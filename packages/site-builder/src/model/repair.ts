import { cleanGroups } from "../editor/groups.js";
import { cleanFx } from "./fx.js";
import { BLOCK_ANCHOR, type PostSource } from "./index.js";
import { cleanLinks } from "./links.js";
import { cleanPlace } from "./place.js";
import { cleanSeats } from "./seat.js";
import { ELEMENT_PATH, isStyleEntry, STYLE_PATH } from "./style.js";

/**
 * Conserta o que o editor mandou antes de validar o site. Um valor inválido num canto (um estilo com `;`, um número
 * que virou `NaN`, uma página sem título) fazia o servidor recusar o site inteiro, e a pessoa perdia tudo o que
 * tinha feito depois. Aqui o que não serve é descartado ou trocado por um valor seguro, e o resto é salvo.
 *
 * Só mexe no que a validação (`siteSchema`) recusaria; conteúdo válido passa igual. Devolve também a lista do que
 * foi consertado, em português, para o editor avisar.
 */
export function repairSite(input: unknown): {
  content: unknown;
  fixes: string[];
} {
  // Só conserta detalhes de um site que já tem a forma de site. Conteúdo sem as listas principais é recusado
  // como veio: inventar um site vazio no lugar sobrescreveria o site de verdade com nada.
  if (!(isObj(input) && SITE_LISTS.every(k => Array.isArray(input[k]))))
    return { content: input, fixes: [] };
  const site = structuredClone(input) as Record<string, unknown>;
  const fixes = new Map<string, number>();
  const note = (what: string) => fixes.set(what, (fixes.get(what) ?? 0) + 1);

  if (typeof site.name !== "string" || !site.name.trim()) {
    site.name = "Meu site";
    note("nome do site vazio");
  } else if (site.name.length > 120) {
    site.name = site.name.slice(0, 120);
    note("nome do site longo demais (cortado)");
  }

  if (isObj(site.theme)) {
    for (const [k, v] of Object.entries(site.theme)) {
      if (typeof v === "string") continue;
      if (typeof v === "number" && Number.isFinite(v))
        site.theme[k] = String(v);
      else delete site.theme[k];
      note("ajuste do tema inválido");
    }
  } else {
    site.theme = {};
  }

  for (const key of ["header", "footer", "postLayout", "categoryLayout"]) {
    site[key] = repairBlocks(site[key], note);
  }

  site.pages = list(site.pages).map(raw => {
    const page = isObj(raw) ? raw : {};
    if (typeof page.title !== "string" || !page.title.trim()) {
      page.title = "Sem título";
      note("página sem título");
    }
    page.slug = fixSlug(page.slug, false, note);
    page.status = fixStatus(page.status);
    page.blocks = repairBlocks(page.blocks, note);
    if (page.colors !== undefined) {
      const c = isObj(page.colors) ? page.colors : {};
      const clean: Record<string, string> = {};
      for (const k of ["bg", "text"] as const) {
        const v = c[k];
        if (
          typeof v === "string" &&
          v.trim() &&
          v.length <= 600 &&
          !/[;{}<>]/.test(v)
        )
          clean[k] = v.trim();
      }
      if (Object.keys(clean).length) page.colors = clean;
      else delete page.colors;
    }
    return page;
  });

  site.posts = list(site.posts).map(raw => {
    const post = isObj(raw) ? raw : {};
    if (typeof post.title !== "string" || !post.title.trim()) {
      post.title = "Sem título";
      note("post sem título");
    }
    post.slug = fixSlug(post.slug, true, note) || `post-${String(post.id)}`;
    post.status = fixStatus(post.status);
    if (typeof post.excerpt !== "string") post.excerpt = "";
    for (const k of ["categoryId", "coverImage", "publishedAt"])
      if (typeof post[k] !== "string") post[k] = null;
    post.blocks = repairBlocks(post.blocks, note);
    return post;
  });

  site.categories = list(site.categories).map(raw => {
    const cat = isObj(raw) ? raw : {};
    if (typeof cat.name !== "string" || !cat.name.trim()) {
      cat.name = "Sem nome";
      note("categoria sem nome");
    }
    cat.slug =
      fixSlug(cat.slug, true, note) ||
      `categoria-${String(cat.id).slice(0, 8)}`;
    return cat;
  });

  site.menu = list(site.menu).map(raw => {
    const item = isObj(raw) ? raw : {};
    item.href = typeof item.href === "string" ? item.href : "";
    item.label = typeof item.label === "string" ? item.label : "";
    if (item.children !== undefined)
      item.children = list(item.children).map(c => {
        const child = isObj(c) ? c : {};
        return {
          href: typeof child.href === "string" ? child.href : "",
          label: typeof child.label === "string" ? child.label : "",
        };
      });
    return item;
  });

  return {
    content: site,
    fixes: [...fixes].map(([what, n]) => (n > 1 ? `${what} (${n})` : what)),
  };
}

type Obj = Record<string, unknown>;

const SITE_LISTS = [
  "categories",
  "categoryLayout",
  "footer",
  "header",
  "menu",
  "pages",
  "postLayout",
  "posts",
] as const;
const isObj = (v: unknown): v is Obj =>
  typeof v === "object" && v !== null && !Array.isArray(v);
const list = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);

const SLUG = /^([a-z0-9-]+(\/[a-z0-9-]+)*)?$/;

function fixSlug(
  value: unknown,
  required: boolean,
  note: (what: string) => void
): string {
  const v = typeof value === "string" ? value : "";
  if (SLUG.test(v) && (v || !required)) return v;
  const fixed = v
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9/]+/g, "-")
    .replace(/\/+/g, "/")
    .split("/")
    .map(part => part.replace(/^-+|-+$/g, ""))
    .filter(Boolean)
    .join("/");
  note("endereço (slug) com caracteres inválidos");
  return fixed;
}

const fixStatus = (v: unknown) => (v === "published" ? "published" : "draft");

function cleanStyleMap(
  raw: unknown,
  note: (what: string) => void
): Obj | undefined {
  if (!isObj(raw)) return undefined;
  const out: Obj = {};
  for (const [k, v] of Object.entries(raw)) {
    if (isStyleEntry(k, v)) out[k] = v;
    else note("estilo inválido ignorado");
  }
  return Object.keys(out).length ? out : undefined;
}

function repairBlocks(raw: unknown, note: (what: string) => void): Obj[] {
  return list(raw)
    .filter(isObj)
    .map(block => {
      if (typeof block.id !== "string" || typeof block.type !== "string") {
        note("bloco inválido removido");
        return null;
      }
      if (!isObj(block.props)) block.props = {};
      if (
        block.anchor !== undefined &&
        !(typeof block.anchor === "string" && BLOCK_ANCHOR.test(block.anchor))
      ) {
        delete block.anchor;
        note("âncora inválida ignorada");
      }
      if (block.hidden !== undefined && typeof block.hidden !== "boolean")
        delete block.hidden;
      if (block.links !== undefined) {
        const links = cleanLinks(block.links);
        if (links) block.links = links;
        else delete block.links;
      }
      if (block.posts !== undefined) {
        const src = isObj(block.posts) ? block.posts : {};
        const clean: Record<string, unknown> = {};
        if (typeof src.category === "string" && src.category.length <= 200)
          clean.category = src.category;
        const skip = Number(src.skip);
        if (Number.isFinite(skip) && skip > 0)
          clean.skip = Math.min(500, Math.floor(skip));
        if (Object.keys(clean).length) block.posts = clean;
        else delete block.posts;
      }
      if (block.postsByCategory !== undefined) {
        // Por categoria (Layout das categorias): o endereço da categoria → a origem dela, com o mesmo cuidado.
        const own: Record<string, PostSource> = {};
        const src = isObj(block.postsByCategory) ? block.postsByCategory : {};
        for (const [slug, raw] of Object.entries(src).slice(0, 200)) {
          if (!(slug && slug.length <= 200 && isObj(raw))) continue;
          const clean: PostSource = {};
          if (typeof raw.category === "string" && raw.category.length <= 200)
            clean.category = raw.category;
          const skip = Number(raw.skip);
          if (Number.isFinite(skip) && skip > 0)
            clean.skip = Math.min(500, Math.floor(skip));
          const per = Number(raw.per);
          if (
            (raw.paging === "more" || raw.paging === "pages") &&
            Number.isFinite(per) &&
            per >= 1
          ) {
            clean.paging = raw.paging;
            clean.per = Math.min(60, Math.floor(per));
          }
          if (Object.keys(clean).length) own[slug] = clean;
        }
        if (Object.keys(own).length) block.postsByCategory = own;
        else delete block.postsByCategory;
      }

      const style = cleanStyleMap(block.style, note);
      if (style) block.style = style;
      else delete block.style;

      if (isObj(block.elStyles)) {
        const all: Obj = {};
        for (const [path, value] of Object.entries(block.elStyles)) {
          if (!STYLE_PATH.test(path)) {
            note("estilo inválido ignorado");
            continue;
          }
          const clean = cleanStyleMap(value, note);
          if (clean) all[path] = clean;
        }
        if (Object.keys(all).length) block.elStyles = all;
        else delete block.elStyles;
      } else delete block.elStyles;

      // Ajustes por aparelho: as mesmas regras do estilo geral, em cada aparelho.
      if (isObj(block.byDevice)) {
        const out: Obj = {};
        for (const device of ["desktop", "tablet", "mobile"]) {
          const layer = block.byDevice[device];
          if (!isObj(layer)) continue;
          const clean: Obj = {};
          const st = cleanStyleMap(layer.style, note);
          if (st) clean.style = st;
          if (isObj(layer.elStyles)) {
            const all: Obj = {};
            for (const [path, value] of Object.entries(layer.elStyles)) {
              if (!STYLE_PATH.test(path)) {
                note("estilo inválido ignorado");
                continue;
              }
              const c = cleanStyleMap(value, note);
              if (c) all[path] = c;
            }
            if (Object.keys(all).length) clean.elStyles = all;
          }
          if (Object.keys(clean).length) out[device] = clean;
        }
        if (Object.keys(out).length) block.byDevice = out;
        else delete block.byDevice;
      } else delete block.byDevice;

      if (isObj(block.fx)) {
        const all: Obj = {};
        for (const [path, value] of Object.entries(block.fx)) {
          const fx =
            path === "" || ELEMENT_PATH.test(path)
              ? cleanFx(value as never)
              : undefined;
          if (fx) all[path] = fx;
          else if (isObj(value) && Object.keys(value).length)
            note("efeito inválido ignorado");
        }
        if (Object.keys(all).length) block.fx = all;
        else delete block.fx;
      } else delete block.fx;

      if (block.groups !== undefined) {
        const groups = cleanGroups(block.groups);
        if (JSON.stringify(groups) !== JSON.stringify(block.groups))
          note("grupo inválido ajustado");
        if (groups.length) block.groups = groups;
        else delete block.groups;
      }

      if (
        block.origin !== undefined &&
        !(
          typeof block.origin === "string" &&
          /^[a-z0-9-]{1,40}$/.test(block.origin)
        )
      )
        delete block.origin;

      if (block.place !== undefined) {
        const place = cleanPlace(block.place);
        if (JSON.stringify(place) !== JSON.stringify(block.place))
          note("posição de item solto ajustada");
        if (place) block.place = place;
        else delete block.place;
      }

      if (block.seats !== undefined) {
        const seats = cleanSeats(block.seats);
        if (JSON.stringify(seats) !== JSON.stringify(block.seats))
          note("posição no tablet ou no celular ajustada");
        if (seats) block.seats = seats;
        else delete block.seats;
      }

      if (block.children !== undefined)
        block.children = repairBlocks(block.children, note);
      return block;
    })
    .filter((b): b is Obj => b !== null);
}

/** Onde a validação recusou o site, em português (ex.: "página 3 → bloco 2 → estilo"). */
export function describeSiteIssue(path: (string | number)[]): string {
  const names: Record<string, string> = {
    blocks: "bloco",
    byDevice: "ajuste por aparelho",
    categories: "categoria",
    categoryLayout: "modelo das categorias",
    children: "bloco interno",
    elStyles: "estilo",
    footer: "rodapé",
    fx: "efeito",
    header: "cabeçalho",
    menu: "menu",
    name: "nome do site",
    pages: "página",
    postLayout: "modelo dos posts",
    posts: "post",
    props: "conteúdo",
    slug: "endereço",
    style: "estilo",
    theme: "tema",
    title: "título",
  };
  const parts: string[] = [];
  for (let i = 0; i < path.length; i++) {
    const seg = path[i];
    if (typeof seg === "number") continue;
    const name = names[seg];
    if (!name) continue;
    const next = path[i + 1];
    parts.push(typeof next === "number" ? `${name} ${next + 1}` : name);
  }
  return parts.join(" → ") || "conteúdo";
}
