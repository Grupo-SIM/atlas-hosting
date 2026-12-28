import { createElement } from "react";
import { prerender } from "react-dom/static";
import { type CoverFocus, coverFocusOf } from "../blocks/post-cover.js";
import { postShareImage, postSummary } from "../blocks/post-share.js";
import {
  altCss,
  altOptionsOf,
  colorModeHead,
  colorModeOf,
} from "../model/color-mode.js";
import type { Post, Site } from "../model/index.js";
import { FX_RUNTIME } from "../renderer/fx-runtime.js";
import { IDS_RUNTIME } from "../renderer/ids-runtime.js";
import { KIT_RUNTIME } from "../renderer/kit-runtime.js";
import { LINKS_RUNTIME } from "../renderer/links-runtime.js";
import { MAGMA_ASSETS } from "../renderer/magma.js";
import { MAGMA_RUNTIME_FILE } from "../renderer/magma-runtime.js";
import { MARGEM_RUNTIME } from "../renderer/margem-runtime.js";
import type { MetricsLive, SiteMetrics } from "../renderer/metrics.js";
import { metricsScript } from "../renderer/metrics-runtime.js";
import { NAV_RUNTIME } from "../renderer/nav-runtime.js";
import { cssKey, SiteRenderer, siteBaseCss } from "../renderer/SiteRenderer.js";
import { SEAT_RUNTIME } from "../renderer/seat-runtime.js";
import { themeVars } from "../renderer/styles.js";
import { UNIVERSO_RUNTIME } from "../renderer/universo-runtime.js";
import { widgetsScript } from "../renderer/widgets-runtime.js";

export interface StaticFile {
  content: string;
  /** Caminho relativo à raiz do site (`index.html`, `blogs/index.html`…). */
  path: string;
}

const escapeHtml = (value: string) =>
  value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");

/**
 * O site estático não tem servidor, então a busca/filtro (`?q=` e `?category=`) roda no
 * navegador: esconde os cards que não batem e preenche os campos do formulário.
 */
const filterScript = `(function(){var p=new URLSearchParams(location.search);var q=(p.get("q")||"").toLowerCase();var c=p.get("category")||"";document.querySelectorAll("[data-hf-q]").forEach(function(e){e.textContent=p.get("q")||""});if(!q&&!c)return;document.querySelectorAll(".sb-filter input[name=q],.sb-mag input[name=q],.sg-search input[name=q],.sg-side input[name=q]").forEach(function(i){i.value=p.get("q")||""});document.querySelectorAll(".sb-filter select[name=category],.sb-mag select[name=category],.sb-sidebar select[name=category],.sg-search select[name=category],.sg-side select[name=category]").forEach(function(s){s.value=c});document.querySelectorAll(".sb-post-card").forEach(function(el){var t=(el.getAttribute("data-search")||"").toLowerCase();var k=el.getAttribute("data-category")||"";if((q&&t.indexOf(q)<0)||(c&&k!==c))el.style.display="none"})})();`;

/**
 * `react-dom/static` em vez de `react-dom/server`: o Next recusa importar o segundo em código
 * do app router, e aqui só precisamos do HTML final.
 */
/** Métricas na publicação: o ranking do momento (o HTML já sai ordenado) e a rota do Atlas para contar e atualizar. */
/** O site tem "Economia, agenda e horóscopo" ou "Faixa de jogos" em algum lugar? (uma vez por site exportado) */
const widgetsCache = new WeakMap<Site, boolean>();
function hasWidgets(site: Site): boolean {
  let has = widgetsCache.get(site);
  if (has === undefined) {
    const json = JSON.stringify(site);
    has =
      json.includes('"type":"hubWidgets"') ||
      json.includes('"type":"scoreStrip"');
    widgetsCache.set(site, has);
  }
  return has;
}

export interface ExportOptions {
  live?: MetricsLive;
  metrics?: SiteMetrics;
  /**
   * Imagem da prévia do link (WhatsApp, Facebook, Telegram…) na versão para redes — no Atlas, uma rota que entrega
   * JPEG 1200×630 com o ponto do recorte (as capas ficam em WebP, que nem todo app mostra na prévia). `null` = a
   * imagem como está. `icon`: o favicon, na falta de imagem própria — inteiro, sem recorte.
   */
  shareImage?: (
    src: string,
    focus: CoverFocus | null,
    kind?: "icon"
  ) => { height: number; url: string; width: number } | null;
  /** `https://dominio` do site publicado: o endereço de cada página na prévia do link (`og:url`). */
  siteUrl?: string;
  /**
   * CSS base do site e script dos efeitos em arquivos à parte (`_sb/…`, com o hash do conteúdo no nome), ligados em
   * cada página — em vez de ~200 KB iguais dentro de cada uma. A publicação usa: grava bem menos (mais rápido) e as
   * páginas abrem mais leves (o navegador guarda o CSS e o script de uma página para a outra).
   */
  sharedAssets?: boolean;
}

/** Endereços dos arquivos compartilhados (`sharedAssets`). */
interface SharedAssets {
  css: string;
  fx: string;
}

/**
 * Prévia do link (Open Graph + Twitter): sem isto, o WhatsApp e as redes pegam a primeira imagem da página (o logo).
 * Post: título, resumo e capa do post (ou a miniatura do vídeo). Páginas e categorias: o nome, a descrição do site e
 * a "Imagem ao compartilhar o link" do tema — na falta dela, o favicon.
 */
function shareTags(
  site: Site,
  path: string,
  title: string,
  description: string,
  options: ExportOptions,
  post?: Post
): string {
  const base = options.siteUrl?.trim().replace(/\/+$/, "") ?? "";
  const absolute = (src: string) =>
    /^https?:\/\//i.test(src)
      ? src
      : src.startsWith("/") && base
        ? base + src
        : "";
  const own =
    (post && postShareImage(post)) || site.theme.shareImage?.trim() || "";
  // Sem imagem própria, o favicon: senão o WhatsApp pega a primeira imagem da página (o logo) e corta.
  const icon = !own;
  const raw = own || site.theme.favicon?.trim() || "";
  const src = absolute(raw.replace(/#.*$/, ""));
  const focus = post?.coverImage?.trim() ? coverFocusOf(post.coverImage) : null;
  const image = src
    ? (options.shareImage?.(src, focus, icon ? "icon" : undefined) ?? {
        url: src,
      })
    : null;
  const meta = (
    key: string,
    content: string | number | undefined,
    attr = "property"
  ) =>
    content === undefined || content === ""
      ? ""
      : `<meta ${attr}="${key}" content="${escapeHtml(String(content))}">`;
  return [
    meta("og:locale", "pt_BR"),
    meta("og:site_name", site.name),
    meta("og:type", post ? "article" : "website"),
    meta("og:title", title || site.name),
    meta("og:description", description),
    // A página de "não encontrado" não tem endereço próprio.
    base && !path.startsWith("/__")
      ? meta("og:url", `${base}${path.replace(/\/{2,}/g, "/")}`)
      : "",
    image ? meta("og:image", image.url) : "",
    image && "width" in image ? meta("og:image:width", image.width) : "",
    image && "height" in image ? meta("og:image:height", image.height) : "",
    image ? meta("og:image:alt", title || site.name) : "",
    post?.publishedAt ? meta("article:published_time", post.publishedAt) : "",
    meta(
      "twitter:card",
      image && !icon ? "summary_large_image" : "summary",
      "name"
    ),
  ].join("");
}

async function render(
  path: string,
  site: Site,
  metrics?: SiteMetrics,
  externalCss = false
): Promise<string> {
  const { prelude } = await prerender(
    createElement(SiteRenderer, {
      externalCss,
      metrics,
      path,
      site,
      skipFxRuntime: true,
    })
  );
  return new Response(prelude).text();
}

async function document(
  site: Site,
  path: string,
  title: string,
  description: string,
  options: ExportOptions & { assets?: SharedAssets } = {},
  /** Página de um post: o script conta a visita dele e a prévia do link mostra a capa. */
  post?: Post
): Promise<string> {
  const postId = post?.id;
  const { assets } = options;
  const body = await render(path, site, options.metrics, Boolean(assets));
  // Métricas ao vivo: nas páginas de post (conta a visita) e nas que têm uma lista automática ("Mais lidos").
  const live =
    options.live && (postId || body.includes(" data-sb-metric="))
      ? `<script>${metricsScript({ ...options.live, post: postId })}</script>`
      : "";
  const bg = themeVars(site.theme)["--sb-bg"];
  // Favicon do usuário (guardado no tema); só URL http(s), caminho do site ou imagem embutida.
  const favicon = site.theme.favicon?.trim() ?? "";
  const faviconTag = /^(https?:\/\/|\/|data:image\/)/.test(favicon)
    ? `<link rel="icon" href="${escapeHtml(favicon)}">`
    : "";
  // Descrição do site (tema `seoDescription`) vale para as páginas; posts usam o resumo.
  const desc = description || (site.theme.seoDescription ?? "").trim();
  const pageTitle =
    title && title !== site.name ? `${title} — ${site.name}` : site.name;
  return [
    "<!doctype html>",
    '<html lang="pt-BR">',
    "<head>",
    '<meta charset="utf-8">',
    '<meta name="viewport" content="width=device-width, initial-scale=1">',
    `<title>${escapeHtml(pageTitle)}</title>`,
    faviconTag,
    desc ? `<meta name="description" content="${escapeHtml(desc)}">` : "",
    // Na prévia do link: o título do post; nas páginas, "Página — Site" (o Início, só o nome do site).
    shareTags(
      site,
      path,
      post ? post.title : path === "/" || path === "//" ? site.name : pageTitle,
      desc,
      options,
      post
    ),
    `<style>${(() => {
      const css = `body{margin:0;background:${bg}}`;
      // Modo claro/escuro: o fundo da página no outro modo, e o modo certo antes de pintar.
      return colorModeOf(site.theme)
        ? css + altCss(css, { ...altOptionsOf(site.theme), keep: false })
        : css;
    })()}</style>`,
    colorModeOf(site.theme)
      ? `<script>${colorModeHead(site.theme)}</script>`
      : "",
    // Depois do estilo do body, como o `<style>` que ficava no começo do corpo (a ordem das regras é a mesma).
    assets ? `<link rel="stylesheet" href="${assets.css}" data-sb-css>` : "",
    "</head>",
    "<body>",
    body,
    `<script>${filterScript}</script>`,
    assets
      ? `<script src="${assets.fx}"></script><script>window.sbFx()</script>`
      : `<script>${FX_RUNTIME};window.sbFx()</script>`,
    `<script>${NAV_RUNTIME}</script>`,
    // "Economia, agenda e horóscopo" automático: atualiza os dados ao abrir (rota do Atlas, ao lado das métricas).
    // Em todas as páginas do site que tem o bloco: chegar por outra página e navegar sem recarregar até ele também liga.
    options.live && (body.includes(" data-sb-widgets=") || hasWidgets(site))
      ? `<script>${widgetsScript(options.live.endpoint.replace(/metrics$/, "widgets"))}</script>`
      : "",
    // Links próprios de itens (texto, ícone, imagem): só nas páginas que têm algum.
    body.includes(" data-sb-links=") ? `<script>${LINKS_RUNTIME}</script>` : "",
    // Itens soltos com lugar próprio no tablet e no celular: só nas páginas que têm algum.
    body.includes(" data-sb-seat=") ? `<script>${SEAT_RUNTIME}</script>` : "",
    // IDs dos itens ("ID do botão"): só nas páginas que têm algum.
    body.includes(" data-sb-ids=") ? `<script>${IDS_RUNTIME}</script>` : "",
    live,
    // Movimento dos blocos do template Margem: só nas páginas que têm um deles.
    body.includes(" data-mg=")
      ? `<script>${MARGEM_RUNTIME};window.sbMargem()</script>`
      : "",
    // Cena 3D do template Magma (Three.js + Lenis, ~180 KB com gzip): arquivo versionado servido pelo Atlas, só nas
    // páginas com o bloco do poço. Sobe sozinho ao carregar.
    body.includes(' data-mm="portfolio"')
      ? `<script src="${MAGMA_ASSETS}${MAGMA_RUNTIME_FILE}" defer></script>`
      : "",
    // Brilho que segue o mouse dos cards do bento (elementos prontos): só nas páginas que têm um.
    body.includes(" data-kit-glow=") ? `<script>${KIT_RUNTIME}</script>` : "",
    // Cartas e contagem do template Universo: só nas páginas que têm um bloco dele.
    body.includes(" data-uv=")
      ? `<script>${UNIVERSO_RUNTIME};window.sbUniverso()</script>`
      : "",
    "</body>",
    "</html>",
  ].join("");
}

/**
 * Gera o site publicado: uma pasta por rota com `index.html` (URLs com barra final, como no
 * WordPress), mais `404.html`. Só entra o que está publicado — rascunhos ficam de fora. Com `sharedAssets`, também
 * `_sb/site-<hash>.css` e `_sb/fx-<hash>.js`.
 */
export async function exportSiteToStatic(
  site: Site,
  exportOptions: ExportOptions = {}
): Promise<StaticFile[]> {
  const files: StaticFile[] = [];
  let options: ExportOptions & { assets?: SharedAssets } = exportOptions;
  if (exportOptions.sharedAssets) {
    const css = siteBaseCss(site);
    const assets = {
      css: `_sb/site-${cssKey(css)}.css`,
      fx: `_sb/fx-${cssKey(FX_RUNTIME)}.js`,
    };
    files.push(
      { content: css, path: assets.css },
      { content: FX_RUNTIME, path: assets.fx }
    );
    options = {
      ...exportOptions,
      assets: { css: `/${assets.css}`, fx: `/${assets.fx}` },
    };
  }

  for (const page of site.pages) {
    if (page.status !== "published") continue;
    files.push({
      content: await document(site, `/${page.slug}/`, page.title, "", options),
      path: page.slug ? `${page.slug}/index.html` : "index.html",
    });
  }
  for (const post of site.posts) {
    if (post.status !== "published") continue;
    files.push({
      content: await document(
        site,
        `/${post.slug}/`,
        post.title,
        postSummary(post),
        options,
        post
      ),
      path: `${post.slug}/index.html`,
    });
  }
  for (const category of site.categories) {
    files.push({
      content: await document(
        site,
        `/category/${category.slug}/`,
        category.name,
        "",
        options
      ),
      path: `category/${category.slug}/index.html`,
    });
  }
  files.push({
    content: await document(
      site,
      "/__nao-encontrado__/",
      "Página não encontrada",
      "",
      options
    ),
    path: "404.html",
  });

  return files;
}
