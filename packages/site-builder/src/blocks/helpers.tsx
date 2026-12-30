import type { ReactNode } from "react";
import type { Block, Category, MenuItem, Post, Site } from "../model/index.js";
import { findNetwork, type SocialNetwork } from "./social-networks.js";
import type { RenderContext } from "./types.js";
import { parseMediaSource } from "./youtube.js";

const EXTERNAL = /^(?:[a-z][a-z0-9+.-]*:|#|\/\/)/i;

/** Bloqueia esquemas executáveis (`javascript:`, `data:`…) em links digitados pelo usuário. */
export const safeUrl = (url: string): string =>
  /^\s*(?:javascript|data|vbscript):/i.test(url) ? "#" : url;

/** Link para outro site (http/https) abre em nova aba, sem dar acesso à página de origem. */
export const newTab = (url: string) =>
  /^https?:\/\//i.test(url.trim())
    ? { rel: "noopener noreferrer", target: "_blank" }
    : {};

/** URLs internas ganham o `basePath`; externas, âncoras e `mailto:` passam direto. */
export function href(ctx: RenderContext, url: string): string {
  if (!url || EXTERNAL.test(url)) return safeUrl(url) || "#";
  return `${ctx.basePath}${url.startsWith("/") ? url : `/${url}`}`;
}

/** Subitens de um item do menu do site: os `children` ou, no item automático "Categorias", as categorias. */
export function menuSubs(
  site: Site,
  item: MenuItem
): { href: string; label: string }[] {
  if (item.dynamic === "categories")
    return site.categories.map(c => ({
      href: `/category/${c.slug}/`,
      label: c.name,
    }));
  return (item.children ?? []).filter(c => c.label.trim());
}

/** Setinha do item do menu que abre um submenu (`.sb-dd`, CSS em `renderer/styles.ts`). */
export const DropCaret = () => <i aria-hidden="true" className="sb-dd-caret" />;

/**
 * Lista suspensa dos subitens de um item do menu dos cabeçalhos dos templates: o item vira `.sb-dd` (o `<li>` ou
 * um `<div>` em volta do link) com `<DropCaret />` no link e esta lista logo depois. No computador abre ao passar
 * o mouse (ou com o foco do teclado); no menu do celular cada template a mostra aberta, recuada
 * (`ddStacked` em `renderer/styles.ts`).
 */
export function DropMenu({
  ctx,
  items,
  to = url => href(ctx, url),
}: {
  ctx: RenderContext;
  items: { href: string; label: string }[];
  /** Monta o endereço (os templates de página única usam o deles, que resolve as âncoras `#secao`). */
  to?: (url: string) => string;
}) {
  return (
    <div className="sb-dd-menu">
      {items.map(s => (
        <a href={to(s.href)} key={s.href + s.label} {...newTab(s.href)}>
          {s.label}
        </a>
      ))}
    </div>
  );
}

export const postPath = (post: Post) => `/${post.slug}/`;
export const categoryPath = (category: Category) =>
  `/category/${category.slug}/`;

export function categoryOf(site: Site, post: Post): Category | undefined {
  return site.categories.find(c => c.id === post.categoryId);
}

/** No modo edição rascunhos aparecem; no site publicado, não. */
export function visiblePosts(site: Site, mode: "edit" | "view"): Post[] {
  return site.posts
    .filter(p => mode === "edit" || p.status === "published")
    .sort((a, b) => (b.publishedAt ?? "").localeCompare(a.publishedAt ?? ""));
}

/** Blocos da rota desenhada (página, layout do post ou das categorias). */
function routeBlocks(ctx: RenderContext): Block[] {
  if (ctx.current.post) return ctx.site.postLayout;
  if (ctx.current.category) return ctx.site.categoryLayout;
  const clean =
    (ctx.path ?? "/").split(/[?#]/)[0]?.replace(/^\/+|\/+$/g, "") ?? "";
  return ctx.site.pages.find(p => p.slug === clean)?.blocks ?? [];
}

function findType(blocks: Block[], type: string): Block | undefined {
  for (const b of blocks) {
    if (b.type === type) return b;
    const inner = b.children ? findType(b.children, type) : undefined;
    if (inner) return inner;
  }
  return undefined;
}

/** O que a Manchete mostra e o que sobra para as listas de baixo. */
export interface FrontPlan {
  lead?: Post;
  photos: Post[];
  /** Links embaixo do destaque: só posts da mesma categoria dele (relacionados de verdade). */
  related: Post[];
  /** Os posts que a Manchete não mostrou, na ordem (vão para o Feed). */
  rest: Post[];
  /** Posições que a Manchete ocupava nas contas antigas do Feed (`skip`): destaque, 2 fotos e os links. */
  reserved: number;
}

/**
 * A Manchete: o destaque e as duas fotos são os mais recentes de **foto completa** (post de foto pequena — `layout:
 * "small"` — nunca entra nela, vai para a lista); os links embaixo do destaque são posts **da mesma categoria** dele
 * (sem nenhum, não aparece link). Assim um post novo de foto completa sobe para o destaque (os outros descem) e um de
 * foto pequena vira o primeiro card da lista sem mexer na Manchete.
 */
export function planFront(posts: Post[], relatedCount: number): FrontPlan {
  const full = posts.filter(p => p.layout !== "small");
  const lead = full[0];
  const photos = full.slice(1, 3);
  const used = new Set([lead?.id, ...photos.map(p => p.id)]);
  const related = lead?.categoryId
    ? full
        // Post de foto pequena nunca entra na Manchete, nem como link: ele é o card da lista.
        .filter(p => !used.has(p.id) && p.categoryId === lead.categoryId)
        .slice(0, Math.max(0, relatedCount))
    : [];
  for (const p of related) used.add(p.id);
  return {
    lead,
    photos,
    related,
    reserved: 3 + Math.max(0, relatedCount),
    rest: posts.filter(p => !used.has(p.id)),
  };
}

/** Quantos links embaixo do destaque a Manchete pede. */
export const relatedCountOf = (front: Block) =>
  Math.max(0, Number(front.props.relatedCount ?? 3) || 0);

/**
 * Posts de um Feed: numa página com Manchete, só os que ela não mostrou, e o `skip` do Feed passa a contar depois dela
 * (os Feeds da home pulavam "6" = destaque, 2 fotos e 3 links). Sem Manchete na página, a lista e o `skip` de sempre.
 */
export function feedPosts(
  ctx: RenderContext,
  posts: Post[],
  skip: number
): { list: Post[]; skip: number } {
  const front = findType(routeBlocks(ctx), "newsFront");
  if (!front) return { list: posts, skip };
  const plan = planFront(posts, relatedCountOf(front));
  return { list: plan.rest, skip: Math.max(0, skip - plan.reserved) };
}

export function formatDate(iso: string | null): string {
  if (!iso) return "";
  return new Date(iso).toLocaleDateString("pt-BR", {
    day: "numeric",
    month: "long",
    timeZone: "UTC",
    year: "numeric",
  });
}

const MONTHS = [
  "janeiro",
  "fevereiro",
  "março",
  "abril",
  "maio",
  "junho",
  "julho",
  "agosto",
  "setembro",
  "outubro",
  "novembro",
  "dezembro",
];

/** Data no formato do WordPress em pt-BR ("outubro 28, 2025"). */
export function wpDate(iso: string | null): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return `${MONTHS[d.getUTCMonth()]} ${d.getUTCDate()}, ${d.getUTCFullYear()}`;
}

/**
 * Resumo cortado como no plugin de posts do WordPress: até `max` caracteres do HTML (aspas
 * e travessões tipográficos contam como a entidade, `&#8220;` = 7, e o espaço fixo como `&nbsp;`),
 * sem cortar palavra, com "...".
 */
export function excerptCut(text: string, max = 200): string {
  const clean = text.trim();
  let size = 0;
  let end = 0;
  for (const ch of clean) {
    size += "“”‘’–—…".includes(ch) ? 7 : ch === " " ? 6 : ch.length;
    if (size > max) break;
    end += ch.length;
  }
  if (end >= clean.length) return clean;
  const cut = clean.slice(0, end);
  const space = clean[end] === " " ? cut.length : cut.lastIndexOf(" ");
  return `${cut.slice(0, space > 0 ? space : cut.length).trimEnd()}...`;
}

/** Desenho do ícone de uma rede (`social-networks.ts`): marca preenchida ou genérico de traço, na cor do texto. */
export function NetworkGlyph({
  net,
  size = 16,
}: {
  net: SocialNetwork;
  size?: number;
}) {
  if (net.path)
    return (
      <svg
        aria-hidden="true"
        fill="currentColor"
        height={size}
        viewBox="0 0 24 24"
        width={size}
      >
        <path d={net.path} />
      </svg>
    );
  return (
    <svg
      aria-hidden="true"
      fill="none"
      height={size}
      stroke="currentColor"
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeWidth="2"
      viewBox="0 0 24 24"
      width={size}
    >
      {(net.stroke ?? []).map(part => {
        const { tag, ...attrs } = part;
        const key = JSON.stringify(attrs);
        return tag === "circle" ? (
          <circle key={key} {...attrs} />
        ) : tag === "rect" ? (
          <rect key={key} {...attrs} />
        ) : (
          <path key={key} {...attrs} />
        );
      })}
    </svg>
  );
}

/** Ícone da rede social pelo nome (Instagram, YouTube, X…); sem ícone conhecido, a inicial. */
export function SocialIcon({ label, url }: { label: string; url?: string }) {
  const key = label.trim().toLowerCase();
  const net = key === "video" ? undefined : findNetwork(label, url);
  if (net) return <NetworkGlyph net={net} />;
  if (key === "video")
    return (
      <svg
        aria-hidden="true"
        fill="none"
        height="16"
        stroke="currentColor"
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth="2"
        viewBox="0 0 24 24"
        width="16"
      >
        <rect height="12" rx="2" width="13" x="3" y="6" />
        <path d="m16 10 5-3v10l-5-3z" />
      </svg>
    );
  return <>{label.slice(0, 1).toUpperCase()}</>;
}

/**
 * Texto com ***negrito itálico***, **negrito**, *itálico*, __sublinhado__ e [link](url); o resto é texto puro
 * (nunca HTML). As marcas podem se combinar (ex.: `**__negrito sublinhado__**`).
 */
export const INLINE_RE =
  /\*\*\*(.+?)\*\*\*|\*\*(.+?)\*\*|__(?=\S)(.+?)(?<=\S)__|\*(.+?)\*|\[([^\]]+)\]\(([^)\s]+)\)/g;

export function Inline({ text }: { text: string }) {
  const parts: ReactNode[] = [];
  const re = new RegExp(INLINE_RE.source, "g");
  let last = 0;
  let key = 0;
  for (let m = re.exec(text); m; m = re.exec(text)) {
    if (m.index > last) parts.push(text.slice(last, m.index));
    if (m[1] !== undefined)
      parts.push(
        <strong key={key++}>
          <em>
            <Inline text={m[1]} />
          </em>
        </strong>
      );
    else if (m[2] !== undefined)
      parts.push(
        <strong key={key++}>
          <Inline text={m[2]} />
        </strong>
      );
    else if (m[3] !== undefined)
      parts.push(
        <u key={key++}>
          <Inline text={m[3]} />
        </u>
      );
    else if (m[4] !== undefined)
      parts.push(
        <em key={key++}>
          <Inline text={m[4]} />
        </em>
      );
    else
      parts.push(
        <a
          className="sb-inline-link"
          href={safeUrl(m[6] ?? "#")}
          key={key++}
          rel="noopener"
        >
          {/* O texto do link pode ter negrito/itálico; link dentro de link não casa aqui. */}
          <Inline text={m[5] ?? ""} />
        </a>
      );
    last = m.index + m[0].length;
  }
  if (last < text.length) parts.push(text.slice(last));
  return <>{parts}</>;
}

/**
 * Mídia no meio do texto: um parágrafo só com `![legenda](endereço)` (imagem, arquivo de vídeo ou link do YouTube,
 * Instagram, TikTok…). O editor de texto insere com os botões "Imagem" e "Vídeo".
 */
export const MEDIA_LINE = /^!\[([^\]\n]*)\]\((\S+)\)(?:\{([^}\n]*)\})?$/;

/** Como a mídia fica no texto: largura (% do texto, 20–100) e alinhamento. */
export interface MediaLayout {
  align: "center" | "left" | "right";
  width: number;
}

export const DEFAULT_MEDIA_LAYOUT: MediaLayout = {
  align: "center",
  width: 100,
};

/** Os ajustes do fim da linha (`{w=60 a=left}`); o que faltar fica no padrão (largura toda, no centro). */
export function parseMediaLayout(raw: string | undefined): MediaLayout {
  const w = /(?:^|\s)w=(\d{1,3})(?:\s|$)/.exec(raw ?? "")?.[1];
  const a = /(?:^|\s)a=(left|center|right)(?:\s|$)/.exec(raw ?? "")?.[1];
  const width = Math.min(100, Math.max(20, Number(w) || 100));
  return {
    align: (a as MediaLayout["align"] | undefined) ?? "center",
    width,
  };
}

/** Os ajustes como texto (`{w=60 a=left}`), ou vazio quando é o padrão. */
export function mediaLayoutText(layout: MediaLayout): string {
  const parts = [
    layout.width < 100 ? `w=${Math.round(layout.width)}` : "",
    layout.align !== "center" ? `a=${layout.align}` : "",
  ].filter(Boolean);
  return parts.length ? `{${parts.join(" ")}}` : "";
}

/**
 * Legenda da capa do post (crédito, descrição da foto), logo embaixo dela na página do post. Só aparece quando o post
 * tem legenda: post sem legenda continua com os mesmos elementos de antes.
 */
export function CoverCaption({ post }: { post: Pick<Post, "coverCaption"> }) {
  const text = post.coverCaption?.trim();
  return text ? <p className="sb-cover-caption">{text}</p> : null;
}

/**
 * Subtítulo do post (`Post.subtitle`), logo embaixo do título na página do post. Só aparece quando o post tem
 * subtítulo: post sem ele continua com os mesmos elementos de antes.
 */
export function PostSubtitle({ post }: { post: Pick<Post, "subtitle"> }) {
  const text = post.subtitle?.trim();
  return text ? <p className="sb-post-sub">{text}</p> : null;
}

/** A mídia de uma linha `![legenda](endereço)`, com o vídeo com controles (no meio do texto ninguém quer loop mudo). */
export function TextMedia({
  caption,
  layout = DEFAULT_MEDIA_LAYOUT,
  src,
}: {
  caption: string;
  layout?: MediaLayout;
  src: string;
}) {
  const media = parseMediaSource(src);
  const tall =
    media?.kind === "embed" &&
    (media.ratio === "9/16" || media.ratio === "4/5");
  return (
    <figure
      className={["sb-text-media", tall ? "is-tall" : "", `is-${layout.align}`]
        .filter(Boolean)
        .join(" ")}
      style={layout.width < 100 ? { width: `${layout.width}%` } : undefined}
    >
      {media?.kind === "file" ? (
        <video controls playsInline preload="metadata" src={media.src} />
      ) : media?.kind === "embed" ? (
        <iframe
          allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
          allowFullScreen
          className="sb-media-embed"
          loading="lazy"
          referrerPolicy="strict-origin-when-cross-origin"
          src={media.src}
          style={{ aspectRatio: media.ratio }}
          title={caption || media.title}
        />
      ) : (
        <img alt={caption} loading="lazy" src={safeUrl(src)} />
      )}
      {caption ? <figcaption>{caption}</figcaption> : null}
    </figure>
  );
}

export function Img({
  alt = "",
  className,
  px,
  src,
}: {
  alt?: string;
  className?: string;
  /** Foto que aparece bem pequena: o lado dela na tela. A publicação gera versões nítidas nesse tamanho. */
  px?: number;
  src: string | null | undefined;
}) {
  if (!src) return <div className={`sb-img-empty ${className ?? ""}`} />;
  const media = parseMediaSource(src);
  if (media?.kind === "file")
    return (
      <video
        autoPlay
        className={className}
        loop
        muted
        playsInline
        preload="metadata"
        src={media.src}
      />
    );
  if (media?.kind === "embed")
    return (
      <iframe
        allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
        allowFullScreen
        className={`sb-media-embed ${className ?? ""}`}
        loading="lazy"
        referrerPolicy="strict-origin-when-cross-origin"
        src={media.src}
        style={{ aspectRatio: media.ratio }}
        title={alt || media.title}
      />
    );
  return (
    <img
      alt={alt}
      className={className}
      data-sb-px={px}
      loading="lazy"
      src={src}
    />
  );
}

export function LinkButton({
  ctx,
  label,
  url,
  size,
  variant = "primary",
}: {
  ctx: RenderContext;
  label: string;
  size?: "lg";
  url: string;
  variant?: "light" | "primary" | "wide";
}) {
  if (!label) return null;
  return (
    <a
      className={["sb-btn", `sb-btn-${variant}`, size ? `sb-btn-${size}` : ""]
        .filter(Boolean)
        .join(" ")}
      href={href(ctx, url)}
    >
      {label}
    </a>
  );
}

/** Texto pesquisável do post: título, resumo e o texto do corpo. */
function searchText(post: Post): string {
  const body = post.blocks
    .map(b => (typeof b.props.text === "string" ? b.props.text : ""))
    .join(" ");
  return `${post.title} ${post.excerpt} ${body}`
    .replace(/[*[\]()]/g, " ")
    .slice(0, 20000);
}

const FOLDER_ICON = (
  <svg aria-hidden="true" fill="currentColor" viewBox="0 0 24 24">
    <path d="M3 5a2 2 0 0 1 2-2h4.2a2 2 0 0 1 1.5.7L12 5h7a2 2 0 0 1 2 2v1H3zm0 5h18.5l-1.7 8.2A2 2 0 0 1 17.9 20H5a2 2 0 0 1-2-2z" />
  </svg>
);

export function PostCard({
  compact,
  ctx,
  moreLabel = "",
  post,
  readMore = "",
  variant,
}: {
  compact?: boolean;
  ctx: RenderContext;
  /** Texto do link "ler mais" dos cards com resumo (vazio = o padrão de cada estilo). */
  readMore?: string;
  /** Só `product`: texto do link abaixo do título (vazio = sem link). */
  moreLabel?: string;
  post: Post;
  /** `grid` e `archive` são os cards do tema Central, `product` o do Marketplace; sem `variant` vale `compact`. */
  variant?: "archive" | "grid" | "product";
}) {
  const category = categoryOf(ctx.site, post);
  if (variant === "product") {
    const url = href(ctx, postPath(post));
    return (
      <article
        className="sb-card sb-post-card product"
        data-category={category?.slug ?? ""}
        data-search={searchText(post)}
      >
        <a className="sb-post-thumb" href={url}>
          <Img alt={post.title} src={post.coverImage} />
        </a>
        <h3>
          <a href={url}>{post.title}</a>
        </h3>
        {moreLabel ? (
          <a className="sb-link" href={url}>
            {moreLabel}
          </a>
        ) : null}
      </article>
    );
  }
  if (variant) {
    const url = href(ctx, postPath(post));
    return (
      <article
        className={`sb-card sb-post-card ${variant}`}
        data-category={category?.slug ?? ""}
        data-search={searchText(post)}
      >
        <a className="sb-post-thumb" href={url}>
          <Img alt={post.title} src={post.coverImage} />
          {variant === "archive" && category ? (
            <span className="sb-tag">{category.name}</span>
          ) : null}
        </a>
        <div className="sb-card-body">
          <h3>
            <a href={url}>{post.title}</a>
          </h3>
          {variant === "grid" && category ? (
            <p className="sb-ct-cat">
              {FOLDER_ICON}
              <a href={href(ctx, categoryPath(category))}>{category.name}</a>
            </p>
          ) : null}
          <p className="ex">{excerptCut(post.excerpt, 200)}</p>
          {variant === "archive" ? (
            <a className="sb-link" href={url}>
              {readMore || "Leia mais »"}
            </a>
          ) : null}
        </div>
      </article>
    );
  }
  return (
    <article
      className={
        compact ? "sb-card sb-post-card compact" : "sb-card sb-post-card"
      }
      data-category={category?.slug ?? ""}
      data-search={searchText(post)}
    >
      <a className="sb-post-thumb" href={href(ctx, postPath(post))}>
        <Img alt={post.title} src={post.coverImage} />
        {compact && category ? (
          <span className="sb-tag">{category.name}</span>
        ) : null}
      </a>
      <div className="sb-card-body">
        {!compact && category ? (
          <span className="sb-tag">{category.name}</span>
        ) : null}
        <h3>
          <a href={href(ctx, postPath(post))}>{post.title}</a>
        </h3>
        {compact ? null : <p>{post.excerpt}</p>}
        <a className="sb-link" href={href(ctx, postPath(post))}>
          {readMore || (compact ? "LER MAIS »" : "Ler mais »")}
        </a>
      </div>
    </article>
  );
}

/** Card de "posts relacionados": imagem, título, começo do resumo e botão. */
export function ExcerptCard({
  buttonLabel,
  ctx,
  post,
}: {
  buttonLabel: string;
  ctx: RenderContext;
  post: Post;
}) {
  const category = categoryOf(ctx.site, post);
  const url = href(ctx, postPath(post));
  return (
    <article
      className="sb-post-card sb-excerpt-card"
      data-category={category?.slug ?? ""}
      data-search={searchText(post)}
    >
      <a className="sb-post-thumb" href={url}>
        <Img alt={post.title} src={post.coverImage} />
      </a>
      <h3>
        <a href={url}>{post.title}</a>
      </h3>
      <p>{excerptCut(post.excerpt)}</p>
      {buttonLabel ? (
        <a className="sb-excerpt-btn" href={url}>
          {buttonLabel}
        </a>
      ) : null}
    </article>
  );
}
