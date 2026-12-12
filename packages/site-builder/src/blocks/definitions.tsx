import { type CSSProperties, Fragment } from "react";
import { z } from "zod";
import type { Block } from "../model/index.js";
import { cssUrl } from "../renderer/central.js";
import {
  AdBox,
  adBlocks,
  adItemFields,
  adItemsSchema,
  adsEnabled,
  BANNER_ACCEPTS,
  COLUMN_ACCEPTS,
  columnOffset,
  FEED_AD_EVERY,
  FREE_BANNER_SPOT,
  freeAdShows,
  freeSpot,
  freeTextSpot,
  postAdHasMedia,
  postAdsRule,
  SIDE_FIT_MAX,
  sideAdCount,
  sideAdKeys,
  sideFreeAttrs,
  squareAccepts,
  TEXT_ACCEPTS,
  underSideFlow,
} from "./ads.js";
import { areaflixBlocks } from "./areaflix.js";
import { atlasBlocks } from "./atlas.js";
import { shapeBlocks } from "./basic-shapes.js";
import { centralBlocks, Eyebrow } from "./central.js";
import { chartBlocks } from "./charts.js";
import { columnistBlocks } from "./columnist.js";
import { consultoriaBlocks } from "./consultoria.js";
import { corteBlocks } from "./corte.js";
import { defineBlock } from "./define.js";
import { diarioBlocks } from "./diario.js";
import { diarioPageBlocks } from "./diario-pages.js";
import { ebookBlocks } from "./ebook.js";
import { frameProps } from "./frame.js";
import { frameBlocks } from "./frames.js";
import { fundacaoBlocks } from "./fundacao.js";
import { fundacaoPageBlocks } from "./fundacao-pages.js";
import { gatilhosBlocks } from "./gatilhos.js";
import { granaBlocks } from "./grana.js";
import { graphicsBlocks } from "./graphics.js";
import { habilidadesBlocks } from "./habilidades.js";
import {
  CoverCaption,
  categoryOf,
  categoryPath,
  ExcerptCard,
  feedPosts,
  formatDate,
  href,
  Img,
  Inline,
  LinkButton,
  MEDIA_LINE,
  newTab,
  PostCard,
  parseMediaLayout,
  planFront,
  postPath,
  SocialIcon,
  safeUrl,
  TextMedia,
  visiblePosts,
  wpDate,
} from "./helpers.js";
import { holofoteBlocks } from "./holofote.js";
import { holofotePageBlocks } from "./holofote-pages.js";
import { igrejaBlocks } from "./igreja.js";
import { igrejaPageBlocks } from "./igreja-pages.js";
import { instafanBlocks } from "./instafan.js";
import { kitBlocks } from "./kit.js";
import { margemBlocks } from "./margem.js";
import { marketplaceBlocks } from "./marketplace.js";
import {
  METRIC_OPTIONS,
  MetricList,
  metricAttrs,
  metricBlocks,
  metricSchema,
  PERIOD_OPTIONS,
  periodSchema,
  rankedPosts,
} from "./metric-list.js";
import { motoristaBlocks } from "./motorista.js";
import { outroladoBlocks } from "./outrolado.js";
import { pagatgBlocks } from "./pagatg.js";
import { patrimonialBlocks } from "./patrimonial.js";
import { portalHubBlocks } from "./portal-hub.js";
import { contentShowsCover, showPostCover } from "./post-cover.js";
import { postLead } from "./post-lead.js";
import { pousadaBlocks } from "./pousada.js";
import { presetsBlocks } from "./presets.js";
import { raizBlocks } from "./raiz.js";
import { resolvitBlocks } from "./resolvit.js";
import { sautBlocks } from "./saut.js";
import { scrollTopBlocks } from "./scroll-top.js";
import { seguidoresBlocks } from "./seguidores.js";
import { seopackBlocks } from "./seopack.js";
import {
  CONNECT_SOURCES,
  SHORT_SOURCE_HELP,
  SHORT_SOURCE_LABELS,
  SHORT_SOURCES,
  type ShortSource,
} from "./short-sources.js";
import { simBlocks } from "./sim.js";
import { simPageBlocks } from "./sim-pages.js";
import { kitSocialIcons } from "./social-icons.js";
import { sorveteriaBlocks } from "./sorveteria.js";
import type { BlockDefinition, FieldDef, RenderContext } from "./types.js";
import { universoBlocks } from "./universo.js";
import { viralpackBlocks } from "./viralpack.js";
import { vslmilionarioBlocks } from "./vslmilionario.js";
import { kitWhatsapp } from "./whatsapp-float.js";
import {
  isGifFile,
  isVideoFile,
  isYouTubeChannelId,
  latestVideoEmbed,
  parseMediaSource,
  playerRatio,
  popupVideoEmbed,
  videoEmbed,
} from "./youtube.js";
import { zyrionBlocks } from "./zyrion.js";
import { zyrionHomeBlocks } from "./zyrion-home.js";
import { zyrionPageBlocks } from "./zyrion-pages.js";

const str = (d = "") => z.string().default(d);

const SHOW_OPTIONS = [
  { label: "Sim", value: "yes" },
  { label: "Não", value: "no" },
];

const linkFields = (label = "Botão"): FieldDef[] => [
  { key: "buttonLabel", kind: "text", label: `${label} — texto` },
  { key: "buttonUrl", kind: "url", label: `${label} — link` },
];

/** Link interno do menu aponta para a rota atual? (`/blogs` = `/blogs/`; links externos e `#` nunca.) */
const samePath = (link: string, path: string | undefined) => {
  if (!path || !link.startsWith("/") || link.startsWith("//")) return false;
  const norm = (s: string) =>
    `/${s.split(/[?#]/)[0].replace(/^\/+|\/+$/g, "")}`;
  return norm(link) === norm(path);
};

const header = defineBlock(
  z.object({
    buttonLabel: str("Marketplace"),
    buttonUrl: str("#"),
    featuredLabel: str(),
    featuredUrl: str("#"),
    /** Altura da barra em px (estilo Portal); logo, busca e botão escalam junto. 77 = padrão. */
    height: z.coerce.number().min(36).max(140).default(77).catch(77),
    /** Posição da imagem da logo quando solta do nome (`logoLayout: "split"`), em % da largura. */
    imgX: z.coerce.number().min(0).max(100).default(40).catch(40),
    logo: str(),
    /** `split` = imagem e nome são dois itens, cada um com a sua posição (estilo Portal). */
    logoLayout: z
      .enum(["together", "split"])
      .default("together")
      .catch("together"),
    logoText: str("Meu Site"),
    /** Posição horizontal da logo na barra, em % da largura (estilo Portal). Arrastar no editor. */
    logoX: z.coerce.number().min(0).max(100).default(50).catch(50),
    /** Fundo do menu lateral do celular (tema 007SpyHacker). Só `#rrggbb`: vai direto para o CSS. */
    menuBg: z
      .string()
      .regex(/^#[0-9a-fA-F]{6}$/)
      .default("#00060b")
      .catch("#00060b"),
    searchLabel: str("BUSCAR"),
    /**
     * De onde vêm os links da faixa do topo (estilo Portal). `auto`: o menu do site, se o template usa a faixa
     * (tem `topLinks`); `menu`: sempre o menu do site; `own`: a lista `topLinks`; `off`: sem faixa.
     */
    topBar: z
      .enum(["auto", "menu", "own", "off"])
      .default("auto")
      .catch("auto"),
    topLinks: z.array(z.object({ label: str(), url: str("#") })).default([]),
  }),
  {
    fields: [
      { key: "logo", kind: "image", label: "Logo" },
      { key: "logoText", kind: "text", label: "Nome ao lado do logo" },
      {
        key: "logoLayout",
        kind: "select",
        label: "Logo e nome (estilo Portal)",
        options: [
          { label: "Juntos (arrastam juntos)", value: "together" },
          { label: "Separados (arraste cada um)", value: "split" },
        ],
      },
      {
        key: "logoX",
        kind: "number",
        label:
          "Posição do nome/logo em % (0 = esquerda, 50 = centro; ou arraste no canvas)",
      },
      {
        key: "imgX",
        kind: "number",
        label: "Posição da imagem da logo em % (só com logo e nome separados)",
      },
      { key: "searchLabel", kind: "text", label: "Texto da busca" },
      {
        key: "height",
        kind: "number",
        label:
          "Altura da barra em px (36–140; padrão 77) — letras escalam junto",
      },
      {
        key: "menuBg",
        kind: "color",
        label: "Fundo do menu lateral no celular (tema 007SpyHacker)",
      },
      ...linkFields(),
      {
        key: "topBar",
        kind: "select",
        label: "Faixa de links no topo (estilo Portal)",
        options: [
          {
            label: "Automático: o menu do site, se o template usa a faixa",
            value: "auto",
          },
          { label: "Menu do site (aba Páginas → Menu)", value: "menu" },
          { label: "Lista própria", value: "own" },
          { label: "Sem faixa", value: "off" },
        ],
      },
      {
        itemFields: [
          { key: "label", kind: "text", label: "Texto" },
          { key: "url", kind: "url", label: "Link" },
        ],
        key: "topLinks",
        kind: "list",
        label: "Faixa de links no topo: lista própria (estilo Portal)",
        showWhen: { equals: "own", key: "topBar" },
      },
      {
        key: "featuredLabel",
        kind: "text",
        label: "Assunto em destaque abaixo da barra (estilo Portal)",
      },
      { key: "featuredUrl", kind: "url", label: "Assunto em destaque — link" },
    ],
    group: "layout",
    label: "Cabeçalho",
    render: (p, ctx) => (
      <>
        {(() => {
          // Faixa do topo: o menu do site (o mesmo do menu do celular e do rodapé) ou a lista própria.
          const mode =
            p.topBar === "auto"
              ? p.topLinks.length
                ? "menu"
                : "off"
              : p.topBar;
          const links =
            mode === "menu"
              ? ctx.site.menu.map(m => ({ label: m.label, url: m.href }))
              : mode === "own"
                ? p.topLinks
                : [];
          return links.length ? (
            <div className="sb-topbar">
              <div className="sb-container">
                {links.map(l => (
                  <a
                    aria-current={
                      samePath(l.url, ctx.path) ? "page" : undefined
                    }
                    href={href(ctx, l.url)}
                    key={l.label + l.url}
                  >
                    {l.label}
                  </a>
                ))}
              </div>
            </div>
          ) : null;
        })()}
        <header
          className={
            ctx.current.category
              ? "sb-header sb-container sb-header-section"
              : "sb-header sb-container"
          }
          style={
            {
              "--sb-hh": `${p.height}px`,
              "--sb-hs": p.height / 77,
              "--sb-ix": p.imgX / 100,
              "--sb-lx": p.logoX / 100,
              // Logo também como imagem de fundo (a gaveta do menu do tema Marketplace repete a logo no topo).
              ...(p.logo ? { "--sb-logo": cssUrl(p.logo) } : {}),
              "--sb-menu-bg": p.menuBg,
            } as CSSProperties
          }
        >
          {/* biome-ignore lint/correctness/useUniqueElementIds: o menu do celular usa o label for=id; há um só cabeçalho por página */}
          <input
            aria-label="Abrir menu"
            className="sb-burger-input"
            id="sb-burger"
            type="checkbox"
          />
          <label className="sb-burger" htmlFor="sb-burger">
            <i />
            <i />
            <i />
          </label>
          {p.logoLayout === "split" && p.logo ? (
            <a className="sb-logo-img" href={href(ctx, "/")}>
              <Img alt={p.logoText || ctx.site.name} src={p.logo} />
            </a>
          ) : null}
          <a className="sb-logo" href={href(ctx, "/")}>
            {p.logo && p.logoLayout !== "split" ? (
              <Img alt={p.logoText || ctx.site.name} src={p.logo} />
            ) : null}
            {p.logoText ? <strong>{p.logoText}</strong> : null}
          </a>
          <nav className="sb-nav">
            {ctx.site.menu.map(item => {
              const subs =
                item.dynamic === "categories"
                  ? ctx.site.categories.map(c => ({
                      href: categoryPath(c),
                      label: c.name,
                    }))
                  : (item.children ?? []);
              return (
                <div
                  className={
                    subs.length ? "sb-nav-item has-sub" : "sb-nav-item"
                  }
                  key={item.href + item.label}
                >
                  <a
                    aria-current={
                      samePath(item.href, ctx.path) ? "page" : undefined
                    }
                    href={href(ctx, item.href)}
                  >
                    {item.label}
                    {subs.length ? <i aria-hidden="true" /> : null}
                  </a>
                  {subs.length ? (
                    <div className="sb-nav-sub">
                      {subs.map(s => (
                        <a href={href(ctx, s.href)} key={s.href + s.label}>
                          {s.label}
                        </a>
                      ))}
                    </div>
                  ) : null}
                </div>
              );
            })}
          </nav>
          {/* biome-ignore lint/a11y/noLabelWithoutControl: fundo escuro do menu lateral; clicar fora fecha o menu via label do checkbox */}
          <label
            aria-hidden="true"
            className="sb-burger-backdrop"
            htmlFor="sb-burger"
          />
          <form
            action={href(ctx, "/pesquisa/")}
            className="sb-header-search"
            method="get"
          >
            <input
              aria-label={p.searchLabel || "Buscar"}
              name="q"
              placeholder={p.searchLabel}
              type="search"
            />
          </form>
          <LinkButton ctx={ctx} label={p.buttonLabel} url={p.buttonUrl} />
          {ctx.current.category ? (
            <span className="sb-header-title">{ctx.current.category.name}</span>
          ) : null}
        </header>
        {p.featuredLabel ? (
          <div className="sb-subbar">
            <div className="sb-container">
              <a
                data-sb-field="featuredLabel featuredUrl"
                href={href(ctx, p.featuredUrl)}
                {...newTab(p.featuredUrl)}
              >
                {p.featuredLabel}
              </a>
            </div>
          </div>
        ) : null}
      </>
    ),
    type: "header",
  }
);

const footer = defineBlock(
  z.object({
    contactTitle: str("Fale conosco"),
    copyright: str("Copyright © Meu Site"),
    email: str(),
    extraLinks: z.array(z.object({ label: str(), url: str("#") })).default([]),
    helpText: str(),
    /** Links de baixo (ao lado do copyright). Vazio = Termos de Uso e Política de Privacidade do site. */
    legalLinks: z.array(z.object({ label: str(), url: str("#") })).default([]),
    logo: str(),
    logoText: str("Meu Site"),
    /** Links da coluna do menu só neste rodapé. Vazio = o mesmo menu do cabeçalho (`site.menu`). */
    menuLinks: z.array(z.object({ label: str(), url: str("#") })).default([]),
    menuTitle: str("Menu"),
    socials: z.array(z.object({ label: str(), url: str("#") })).default([]),
    socialsTitle: str("Redes Sociais"),
  }),
  {
    fields: [
      { key: "logo", kind: "image", label: "Logo" },
      { key: "logoText", kind: "text", label: "Nome" },
      { key: "menuTitle", kind: "text", label: "Título da coluna de menu" },
      { key: "contactTitle", kind: "text", label: "Título de contato" },
      { key: "socialsTitle", kind: "text", label: "Título das redes sociais" },
      { key: "email", kind: "text", label: "E-mail de contato" },
      { key: "helpText", kind: "text", label: "Texto de apoio" },
      {
        itemFields: [
          { key: "label", kind: "text", label: "Rede" },
          { key: "url", kind: "url", label: "Link" },
        ],
        key: "socials",
        kind: "list",
        label: "Redes sociais",
      },
      {
        itemFields: [
          { key: "label", kind: "text", label: "Texto" },
          { key: "url", kind: "url", label: "Link" },
        ],
        key: "extraLinks",
        kind: "list",
        label: "Links extras no menu do rodapé",
      },
      {
        itemFields: [
          { key: "label", kind: "text", label: "Texto" },
          { key: "url", kind: "url", label: "Link" },
        ],
        key: "menuLinks",
        kind: "list",
        label: "Links do menu só do rodapé (vazio = o mesmo menu do cabeçalho)",
      },
      {
        itemFields: [
          { key: "label", kind: "text", label: "Texto" },
          { key: "url", kind: "url", label: "Link" },
        ],
        key: "legalLinks",
        kind: "list",
        label:
          "Links de baixo (vazio = Termos de Uso e Política de Privacidade)",
      },
      { key: "copyright", kind: "text", label: "Copyright" },
    ],
    group: "layout",
    label: "Rodapé",
    render: (p, ctx) => (
      <footer className="sb-footer">
        <div className="sb-container sb-footer-grid">
          <div className="sb-footer-brand">
            {p.logo ? (
              <Img alt={p.logoText || ctx.site.name} src={p.logo} />
            ) : null}
            {p.logoText ? <strong>{p.logoText}</strong> : null}
          </div>
          <div>
            {p.menuTitle ? <h4>{p.menuTitle}</h4> : null}
            {(p.menuLinks.length
              ? p.menuLinks.map(l => ({
                  href: l.url,
                  label: l.label,
                  tab: newTab(l.url),
                }))
              : ctx.site.menu.flatMap(m => [
                  { ...m, tab: {} },
                  // Os submenus do cabeçalho também aparecem (as categorias, num item "Categorias" automático).
                  ...(m.dynamic === "categories"
                    ? ctx.site.categories.map(c => ({
                        href: categoryPath(c),
                        label: c.name,
                      }))
                    : (m.children ?? [])
                  ).map(c => ({ ...c, sub: true, tab: {} })),
                ])
            ).map(item => (
              <a
                className={
                  "sub" in item && item.sub ? "sb-footer-sub" : undefined
                }
                href={href(ctx, item.href)}
                key={item.href + item.label}
                {...item.tab}
              >
                {item.label}
              </a>
            ))}
            {p.extraLinks.map(l => (
              <a href={safeUrl(l.url)} key={l.url + l.label}>
                {l.label}
              </a>
            ))}
          </div>
          <div>
            {p.contactTitle ? <h4>{p.contactTitle}</h4> : null}
            {p.email ? (
              <a className="sb-footer-mail" href={`mailto:${p.email}`}>
                <svg
                  aria-hidden="true"
                  fill="currentColor"
                  viewBox="0 0 512 512"
                >
                  <path d="M502.3 190.8c3.9-3.1 9.7-.2 9.7 4.7V400c0 26.5-21.5 48-48 48H48c-26.5 0-48-21.5-48-48V195.6c0-5 5.7-7.8 9.7-4.7 22.4 17.4 52.1 39.5 154.1 113.6 21.1 15.4 56.7 47.8 92.2 47.6 35.7.3 72-32.8 92.3-47.6 102-74.1 131.6-96.3 154-113.7zM256 320c23.2.4 56.6-29.2 73.4-41.4 132.7-96.3 142.8-104.7 173.4-128.7 5.8-4.5 9.2-11.5 9.2-18.9v-19c0-26.5-21.5-48-48-48H48C21.5 64 0 85.5 0 112v19c0 7.4 3.4 14.3 9.2 18.9 30.6 23.9 40.7 32.4 173.4 128.7 16.8 12.2 50.2 41.8 73.4 41.4z" />
                </svg>
                {p.email}
              </a>
            ) : null}
            {p.helpText ? <span>{p.helpText}</span> : null}
            {p.socialsTitle ? <h4>{p.socialsTitle}</h4> : null}
            <div className="sb-socials">
              {p.socials.map(s => (
                <a
                  aria-label={s.label}
                  href={safeUrl(s.url)}
                  key={s.label + s.url}
                  title={s.label}
                >
                  <SocialIcon label={s.label} url={s.url} />
                </a>
              ))}
            </div>
          </div>
        </div>
        <div className="sb-container sb-footer-bottom">
          <span>{p.copyright}</span>
          <span>
            {p.legalLinks.length
              ? p.legalLinks.map(l => (
                  <a
                    href={href(ctx, l.url)}
                    key={l.url + l.label}
                    {...newTab(l.url)}
                  >
                    {l.label}
                  </a>
                ))
              : ctx.site.pages
                  .filter(pg =>
                    ["termos-de-uso", "politica-de-privacidade"].includes(
                      pg.slug
                    )
                  )
                  .map(pg => (
                    <a href={href(ctx, `/${pg.slug}/`)} key={pg.id}>
                      {pg.title}
                    </a>
                  ))}
          </span>
        </div>
      </footer>
    ),
    type: "footer",
  }
);

const WHATSAPP_PATH =
  "M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 0 1-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 0 1-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 0 1 2.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0 0 12.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 0 0 5.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 0 0-3.48-8.413Z";

const HEX6 = /^#[0-9a-fA-F]{6}$/;
const hexOrEmpty = z
  .string()
  .default("")
  .catch("")
  .transform(v => (HEX6.test(v) ? v : ""));

const whatsappFloat = defineBlock(
  z.object({
    color: hexOrEmpty,
    hoverColor: hexOrEmpty,
    label: str("Entre nas nossas comunidades"),
    layout: z.enum(["classic", "pill"]).default("classic").catch("classic"),
    mobileLabel: str(),
    url: str("#"),
  }),
  {
    fields: [
      { key: "label", kind: "text", label: "Texto" },
      { key: "url", kind: "url", label: "Link" },
      {
        key: "layout",
        kind: "select",
        label: "Aparência",
        options: [
          { label: "Padrão", value: "classic" },
          {
            label: "Pílula com ícone (círculo no celular)",
            value: "pill",
          },
        ],
      },
      { key: "color", kind: "color", label: "Cor do botão (pílula)" },
      { key: "hoverColor", kind: "color", label: "Cor ao passar o mouse" },
      {
        key: "mobileLabel",
        kind: "text",
        label: "Texto acima do círculo no celular (vazio = o texto do botão)",
      },
    ],
    group: "layout",
    label: "Botão flutuante WhatsApp",
    render: p =>
      p.layout === "pill" ? (
        <a
          className="sb-float sb-float-pill"
          href={safeUrl(p.url)}
          style={
            {
              ...(p.color ? { "--fl-bg": p.color } : {}),
              ...(p.hoverColor ? { "--fl-hover": p.hoverColor } : {}),
            } as CSSProperties
          }
          {...newTab(p.url)}
        >
          <svg aria-hidden="true" fill="currentColor" viewBox="0 0 24 24">
            <path d={WHATSAPP_PATH} />
          </svg>
          <span className="sb-float-text">{p.label}</span>
          <span className="sb-float-note">{p.mobileLabel || p.label}</span>
        </a>
      ) : (
        <a className="sb-float" href={safeUrl(p.url)}>
          <svg aria-hidden="true" fill="currentColor" viewBox="0 0 24 24">
            <path d={WHATSAPP_PATH} />
          </svg>
          <span>{p.label}</span>
        </a>
      ),
    type: "whatsappFloat",
  }
);

const hero = defineBlock(
  z.object({
    backgroundImage: str(),
    buttonLabel: str("Explorar Conteúdos →"),
    buttonUrl: str("#conteudos"),
    text: str("Título principal do seu site"),
  }),
  {
    fields: [
      { key: "backgroundImage", kind: "image", label: "Imagem de fundo" },
      { key: "text", kind: "textarea", label: "Texto" },
      ...linkFields(),
    ],
    group: "content",
    label: "Hero",
    render: (p, ctx) => (
      <section
        className="sb-hero"
        style={
          p.backgroundImage
            ? { backgroundImage: `url(${JSON.stringify(p.backgroundImage)})` }
            : undefined
        }
      >
        <div className="sb-container">
          <h1>{p.text}</h1>
          <LinkButton
            ctx={ctx}
            label={p.buttonLabel}
            size="lg"
            url={p.buttonUrl}
          />
        </div>
      </section>
    ),
    type: "hero",
  }
);

const heading = defineBlock(
  z.object({
    align: z.enum(["left", "center"]).default("left"),
    eyebrow: str(),
    level: z.enum(["h1", "h2", "h3", "h4"]).default("h2"),
    subtitle: str(),
    text: str("Título"),
    watermark: str(),
  }),
  {
    fields: [
      { key: "text", kind: "text", label: "Título" },
      { key: "subtitle", kind: "text", label: "Subtítulo" },
      {
        key: "eyebrow",
        kind: "text",
        label: "Rótulo pequeno acima do título (tema Central)",
      },
      { key: "watermark", kind: "text", label: "Texto grande ao fundo" },
      {
        key: "level",
        kind: "select",
        label: "Nível",
        options: [
          { label: "H1", value: "h1" },
          { label: "H2", value: "h2" },
          { label: "H3", value: "h3" },
          { label: "H4", value: "h4" },
        ],
      },
      {
        key: "align",
        kind: "select",
        label: "Alinhamento",
        options: [
          { label: "Esquerda", value: "left" },
          { label: "Centro", value: "center" },
        ],
      },
    ],
    group: "content",
    label: "Título",
    render: p => {
      const Tag = p.level;
      return (
        <div className={`sb-container sb-heading sb-align-${p.align}`}>
          {p.watermark ? (
            <span aria-hidden="true" className="sb-watermark">
              {p.watermark}
            </span>
          ) : null}
          <Eyebrow text={p.eyebrow} />
          <Tag>{p.text}</Tag>
          {p.subtitle ? <p className="sb-sub">{p.subtitle}</p> : null}
        </div>
      );
    },
    type: "heading",
  }
);

/**
 * Parágrafos seguidos que começam com "• " viram uma lista (sem o marcador no texto). Dentro de um
 * parágrafo, cada linha com "• " é um item; linha sem marcador continua o item anterior.
 */
/**
 * Classe da busca da categoria. Fica fora do JSX porque a regra `useSortedClasses` do Biome, no
 * `--write`, tira o espaço de `" l-compact"` dentro do `className` e cola as duas classes.
 */
const catSearchClass = (layout: string) =>
  ["sb-container sb-mag sb-cat-search", layout === "compact" && "l-compact"]
    .filter(Boolean)
    .join(" ");

function groupBullets(paras: string[]): (string | string[])[] {
  const out: (string | string[])[] = [];
  for (const para of paras) {
    if (para.startsWith("• ")) {
      const last = out.at(-1);
      const items: string[] = Array.isArray(last) ? last : [];
      if (items !== last) out.push(items);
      for (const line of para.split("\n").map(l => l.trimEnd())) {
        if (line.startsWith("• ")) items.push(line.slice(2));
        else if (items.length) items[items.length - 1] += ` ${line.trim()}`;
      }
    } else out.push(para);
  }
  return out;
}

/** Linhas de um parágrafo; com `breaks`, cada quebra de linha simples vira `<br>` (senão o navegador junta as linhas). */
function Lines({ breaks, text }: { breaks?: boolean; text: string }) {
  if (!breaks || !text.includes("\n")) return <Inline text={text} />;
  return (
    <>
      {text.split("\n").map((line, i) => (
        // biome-ignore lint/suspicious/noArrayIndexKey: linhas fixas de um texto só de leitura
        <Fragment key={i}>
          {i > 0 ? <br /> : null}
          <Inline text={line} />
        </Fragment>
      ))}
    </>
  );
}

/**
 * Parágrafos e listas de um texto: linha em branco separa parágrafos; "• " vira item de lista; parágrafo que começa
 * com "## " é um título e com "### " um subtítulo (menores que o título do bloco, maiores que o texto). `hideLead`:
 * o subtítulo do começo está em cima da foto (ver `blocks/post-lead.ts`) e aqui fica escondido, no mesmo lugar.
 */
function Paragraphs({
  breaks,
  hideLead,
  text,
}: {
  breaks?: boolean;
  hideLead?: boolean;
  text: string;
}) {
  return (
    <>
      {groupBullets(text.split(/\n{2,}/)).map((part, i) =>
        Array.isArray(part) ? (
          <ul className="sb-list" key={part.join("\n")}>
            {part.map(item => (
              <li key={item}>
                <Inline text={item} />
              </li>
            ))}
          </ul>
        ) : MEDIA_LINE.test(part.trim()) ? (
          <TextMedia
            caption={MEDIA_LINE.exec(part.trim())?.[1] ?? ""}
            key={part}
            layout={parseMediaLayout(MEDIA_LINE.exec(part.trim())?.[3])}
            src={MEDIA_LINE.exec(part.trim())?.[2] ?? ""}
          />
        ) : part.startsWith("### ") ? (
          <h4
            className={
              hideLead && i === 0 ? "sb-text-sub sb-lead-moved" : "sb-text-sub"
            }
            key={part}
          >
            <Inline text={part.slice(4).trim()} />
          </h4>
        ) : part.startsWith("## ") ? (
          <h3 className="sb-text-title" key={part}>
            <Inline text={part.slice(3).trim()} />
          </h3>
        ) : (
          <p key={part}>
            <Lines breaks={breaks} text={part} />
          </p>
        )
      )}
    </>
  );
}

/** Parágrafos de um texto (linha em branco separa), sem os vazios. */
const textParas = (text: string) => text.split(/\n{2,}/).filter(t => t.trim());

/** Anúncio no meio do texto do post (com o rótulo "Continua depois da publicidade" em cima). */
function InTextAd({
  ctx,
  label,
  offset,
}: {
  ctx: RenderContext;
  label?: string;
  offset: number;
}) {
  return (
    <div className="sb-post-adinline">
      {label ? <span>{label}</span> : null}
      <AdBox
        ctx={ctx}
        items={[]}
        label=""
        link=""
        offset={offset}
        seconds={6}
        size="banner"
        slot="postInline"
      />
    </div>
  );
}

/** Ponto de um anúncio dentro de um bloco de texto do post (`Conteúdo do post` põe isso só na hora de desenhar). */
const inTextAdSchema = z.object({ after: z.number(), offset: z.number() });

const text = defineBlock(
  z.object({
    /** Anúncios no meio deste texto: depois de qual parágrafo (só o `Conteúdo do post` preenche; não se grava). */
    inTextAds: z.array(inTextAdSchema).optional().catch(undefined),
    /** O rótulo desses anúncios (o do `Conteúdo do post`). */
    inTextLabel: z.string().optional().catch(undefined),
    /** O subtítulo do começo está em cima da foto do post (só o `Conteúdo do post` preenche; não se grava). */
    leadMoved: z.boolean().optional().catch(undefined),
    text: str("Escreva seu texto aqui."),
  }),
  {
    fields: [
      {
        key: "text",
        kind: "textarea",
        label:
          "Texto (linha em branco separa parágrafos; **negrito**, *itálico*, [texto](link))",
      },
    ],
    group: "content",
    label: "Texto",
    render: (p, ctx) => {
      const ads = p.inTextAds ?? [];
      if (!ads.length)
        return (
          <div className="sb-container sb-text">
            <Paragraphs hideLead={p.leadMoved} text={p.text} />
          </div>
        );
      // Texto do post com anúncio no meio: o texto em pedaços, com o anúncio depois do parágrafo de cada um.
      const paras = textParas(p.text);
      let from = 0;
      return (
        <div className="sb-container sb-text">
          {ads.map((ad, i) => {
            const chunk = paras.slice(from, ad.after + 1).join("\n\n");
            from = ad.after + 1;
            return (
              <Fragment key={ad.offset}>
                <Paragraphs hideLead={p.leadMoved && i === 0} text={chunk} />
                <InTextAd ctx={ctx} label={p.inTextLabel} offset={ad.offset} />
              </Fragment>
            );
          })}
          <Paragraphs text={paras.slice(from).join("\n\n")} />
        </div>
      );
    },
    type: "text",
  }
);

/** Proporções que o corte da mídia do post oferece no painel (o arrasto no canvas aceita qualquer valor). */
const POST_RATIOS = [
  { label: "Inteira (sem cortar)", value: "0" },
  { label: "Horizontal 16:9", value: "1.7778" },
  { label: "Padrão 4:3", value: "1.3333" },
  { label: "Quadrada 1:1", value: "1" },
  { label: "Retrato 3:4", value: "0.75" },
  { label: "Vertical 9:16", value: "0.5625" },
];

/**
 * Post solto numa página: título (opcional), imagem ou vídeo e descrição, com o estilo do template.
 * A mídia pode ser reduzida (`mediaWidth`, % da largura, sempre inteira) e cortada (`mediaRatio` = largura ÷ altura
 * da moldura; 0 = inteira), escolhendo qual parte aparece (`mediaX`/`mediaY`).
 */
const postItem = defineBlock(
  z.object({
    description: str(),
    /** O subtítulo do começo está em cima da foto do post (só o `Conteúdo do post` preenche; não se grava). */
    leadMoved: z.boolean().optional().catch(undefined),
    media: str(),
    mediaRatio: z.coerce.number().min(0).max(4).default(0).catch(0),
    mediaWidth: z.coerce.number().min(10).max(100).default(100).catch(100),
    mediaX: z.coerce.number().min(0).max(100).default(50).catch(50),
    mediaY: z.coerce.number().min(0).max(100).default(50).catch(50),
    title: str(),
  }),
  {
    fields: [
      { key: "title", kind: "text", label: "Título (opcional)" },
      { key: "media", kind: "media", label: "Imagem ou vídeo" },
      {
        key: "mediaWidth",
        kind: "number",
        label: "Largura da mídia em % (10–100; ou arraste a quina no canvas)",
      },
      {
        customLabel: "Personalizado (arrastado no canvas)",
        key: "mediaRatio",
        kind: "select",
        label: "Corte da mídia (ou arraste a alça de baixo no canvas)",
        options: POST_RATIOS,
      },
      {
        key: "mediaX",
        kind: "number",
        label: "Parte que aparece no corte: horizontal em % (0 = esquerda)",
      },
      {
        key: "mediaY",
        kind: "number",
        label: "Parte que aparece no corte: vertical em % (0 = topo)",
      },
      {
        key: "description",
        kind: "textarea",
        label:
          "Descrição (linha em branco separa parágrafos; ## título, ### subtítulo, **negrito**, *itálico*, __sublinhado__, [texto](link))",
      },
    ],
    group: "content",
    label: "Post",
    render: p => (
      <div className="sb-post-item">
        {p.title ? (
          <div className="sb-container sb-heading">
            <h2>{p.title}</h2>
          </div>
        ) : null}
        {p.media ? (
          <div className="sb-container sb-image">
            <div
              className={
                p.mediaRatio > 0 ? "sb-post-media is-cropped" : "sb-post-media"
              }
              style={
                {
                  "--pm-pos": `${p.mediaX}% ${p.mediaY}%`,
                  aspectRatio: p.mediaRatio > 0 ? p.mediaRatio : undefined,
                  width: p.mediaWidth < 100 ? `${p.mediaWidth}%` : undefined,
                } as CSSProperties
              }
            >
              <Img alt={p.title} src={p.media} />
            </div>
          </div>
        ) : null}
        {p.description ? (
          <div className="sb-container sb-text">
            <Paragraphs breaks hideLead={p.leadMoved} text={p.description} />
          </div>
        ) : null}
      </div>
    ),
    type: "postItem",
  }
);

const image = defineBlock(z.object({ alt: str(), src: str(), url: str() }), {
  fields: [
    { key: "src", kind: "image", label: "Imagem" },
    { key: "alt", kind: "text", label: "Texto alternativo" },
    { key: "url", kind: "url", label: "Link ao clicar (opcional)" },
  ],
  group: "media",
  label: "Imagem",
  render: (p, ctx) => (
    <div className="sb-container sb-image" data-sb-field="src alt url">
      {p.url ? (
        <a href={href(ctx, p.url)} {...newTab(p.url)}>
          <Img alt={p.alt} src={p.src} />
        </a>
      ) : (
        <Img alt={p.alt} src={p.src} />
      )}
    </div>
  ),
  type: "image",
});

const button = defineBlock(
  z.object({
    buttonLabel: str("Clique aqui"),
    buttonUrl: str("#"),
    variant: z.enum(["primary", "wide"]).default("primary"),
  }),
  {
    fields: [
      ...linkFields(),
      {
        key: "variant",
        kind: "select",
        label: "Aparência",
        options: [
          { label: "Padrão", value: "primary" },
          { label: "Largo (link na bio)", value: "wide" },
        ],
      },
    ],
    group: "content",
    label: "Botão",
    render: (p, ctx) => (
      <div className="sb-container sb-align-center">
        <LinkButton
          ctx={ctx}
          label={p.buttonLabel}
          url={p.buttonUrl}
          variant={p.variant}
        />
      </div>
    ),
    type: "button",
  }
);

const videoGrid = defineBlock(
  z.object({
    title: str("Últimas novidades:"),
    videos: z.array(z.object({ title: str(), youtubeId: str() })).default([]),
  }),
  {
    autoVideo: {
      item: v => ({ title: v.title, youtubeId: v.url }),
      list: "videos",
      max: 12,
    },
    fields: [
      { key: "title", kind: "text", label: "Título" },
      {
        itemFields: [
          { key: "title", kind: "text", label: "Título do vídeo" },
          {
            key: "youtubeId",
            kind: "text",
            label:
              "Link do vídeo: YouTube, TikTok, Instagram, Facebook ou Vimeo (um ID de canal do YouTube mostra o último vídeo dele)",
          },
        ],
        key: "videos",
        kind: "list",
        label: "Vídeos",
      },
    ],
    group: "media",
    label: "Vídeos do YouTube",
    render: (p, ctx) => (
      <section className="sb-container">
        <h2>{p.title}</h2>
        <div className="sb-grid sb-grid-3">
          {p.videos.map(v => {
            const id = v.youtubeId.trim();
            const src = isYouTubeChannelId(id)
              ? latestVideoEmbed(id)
              : popupVideoEmbed(id);
            const ratio = playerRatio(id);
            return src ? (
              <iframe
                allowFullScreen
                className="sb-video"
                key={v.youtubeId}
                loading="lazy"
                {...frameProps(
                  ctx,
                  src,
                  ratio ? { aspectRatio: ratio } : undefined
                )}
                title={v.title || "Vídeo"}
              />
            ) : null;
          })}
        </div>
      </section>
    ),
    type: "videoGrid",
  }
);

const channelVideos = defineBlock(
  z.object({
    items: z
      .array(
        z.object({
          channel: z
            .object({ id: str(), input: str(), name: str() })
            .default({}),
          mode: z.enum(["latest", "specific"]).default("latest"),
          title: str(),
          video: str(),
        })
      )
      .default([]),
    title: str("Vídeos dos canais"),
  }),
  {
    fields: [
      { key: "title", kind: "text", label: "Título da seção" },
      {
        itemFields: [
          { key: "channel", kind: "youtubeChannel", label: "Canal" },
          {
            key: "mode",
            kind: "select",
            label: "O que mostrar",
            options: [
              { label: "Sempre o último vídeo do canal", value: "latest" },
              { label: "Um vídeo específico", value: "specific" },
            ],
          },
          {
            key: "video",
            kind: "text",
            label: "Link do vídeo",
            showWhen: { equals: "specific", key: "mode" },
          },
          { key: "title", kind: "text", label: "Título (opcional)" },
        ],
        key: "items",
        kind: "list",
        label: "Canais",
      },
    ],
    group: "media",
    label: "Vídeos de canais",
    render: (p, ctx) => {
      const players = p.items.flatMap((item, i) => {
        const src =
          item.mode === "specific"
            ? popupVideoEmbed(item.video)
            : latestVideoEmbed(item.channel.id);
        const title =
          item.title || item.channel.name || item.channel.input || "Vídeo";
        if (src)
          return [
            // biome-ignore lint/suspicious/noArrayIndexKey: itens da lista não têm id estável
            <figure className="sb-channel-video" key={`${i}-${src}`}>
              <iframe
                allowFullScreen
                className="sb-video"
                loading="lazy"
                {...frameProps(
                  ctx,
                  src,
                  item.mode === "specific" && playerRatio(item.video)
                    ? { aspectRatio: playerRatio(item.video) ?? undefined }
                    : undefined
                )}
                title={title}
              />
              {item.title || item.channel.name ? (
                <figcaption>{item.title || item.channel.name}</figcaption>
              ) : null}
            </figure>,
          ];
        // No site publicado, item incompleto some; no editor mostra o que falta.
        return ctx.mode === "edit"
          ? [
              // biome-ignore lint/suspicious/noArrayIndexKey: itens da lista não têm id estável
              <div className="sb-channel-video sb-channel-empty" key={i}>
                {item.mode === "specific"
                  ? "Cole o link do vídeo"
                  : "Escolha o canal"}
              </div>,
            ]
          : [];
      });
      return (
        <section className="sb-container">
          {p.title ? <h2>{p.title}</h2> : null}
          <div className="sb-grid sb-grid-3">{players}</div>
        </section>
      );
    },
    type: "channelVideos",
  }
);

const categoryGrid = defineBlock(
  z.object({
    buttonLabel: str(),
    buttonUrl: str("/categorias/"),
    headImage: str(),
    images: z.array(z.object({ src: str(), text: str() })).default([]),
    items: z.array(z.object({ category: str(), label: str() })).default([]),
    /** Onde fica o nome: faixa no topo (padrão), legenda embaixo da foto ou etiqueta sobre a foto. */
    labelStyle: z
      .enum(["head", "caption", "tag"])
      .default("head")
      .catch("head"),
    limit: z.coerce.number().default(0),
    showCount: z.enum(["yes", "no"]).default("no").catch("no"),
    subtitle: str(),
    title: str("Categorias"),
  }),
  {
    fields: [
      { key: "title", kind: "text", label: "Título" },
      { key: "subtitle", kind: "text", label: "Subtítulo" },
      {
        key: "labelStyle",
        kind: "select",
        label: "Nome da categoria",
        options: [
          { label: "Faixa no topo do card", value: "head" },
          { label: "Legenda embaixo da foto", value: "caption" },
          { label: "Etiqueta sobre a foto", value: "tag" },
        ],
      },
      {
        key: "showCount",
        kind: "select",
        label: "Mostrar a quantidade de posts, ex.: (3)",
        options: SHOW_OPTIONS,
      },
      {
        itemFields: [
          { key: "src", kind: "image", label: "Imagem" },
          { key: "text", kind: "textarea", label: "Descrição" },
        ],
        key: "images",
        kind: "list",
        label: "Imagens e textos dos cards (na ordem das categorias)",
      },
      {
        key: "headImage",
        kind: "image",
        label: "Fundo da faixa do nome (opcional, todos os cards)",
      },
      {
        itemFields: [
          { key: "category", kind: "text", label: "Slug da categoria" },
          { key: "label", kind: "text", label: "Texto do card (vazio = nome)" },
        ],
        key: "items",
        kind: "list",
        label: "Ordem e textos dos cards (vazio = todas as categorias)",
      },
      { key: "limit", kind: "number", label: "Máx. de cards (0 = todos)" },
      ...linkFields(),
    ],
    group: "blog",
    label: "Grade de categorias",
    render: (p, ctx) => {
      // Com `items`, a ordem e o texto de cada card vêm daí; senão, todas as categorias.
      const chosen = p.items.length
        ? p.items.flatMap(it => {
            const c = ctx.site.categories.find(x => x.slug === it.category);
            return c ? [{ ...c, name: it.label || c.name }] : [];
          })
        : ctx.site.categories;
      const cats = p.limit > 0 ? chosen.slice(0, p.limit) : chosen;
      const posts =
        p.showCount === "yes" ? visiblePosts(ctx.site, ctx.mode) : [];
      const countOf = (id: string) =>
        posts.filter(post => post.categoryId === id).length;
      return (
        <section
          className={
            p.labelStyle === "head"
              ? "sb-container"
              : `sb-container sb-cat-l-${p.labelStyle}`
          }
          style={
            p.headImage
              ? ({ "--cat-head-img": cssUrl(p.headImage) } as CSSProperties)
              : undefined
          }
        >
          {p.title ? <h2>{p.title}</h2> : null}
          {p.subtitle ? <p className="sb-sub">{p.subtitle}</p> : null}
          <div className="sb-grid sb-grid-3" data-repeat-list="">
            {cats.map((c, i) => (
              <a
                className={`sb-card sb-cat-card${p.images[i]?.src ? "" : "plain"}`}
                href={href(ctx, categoryPath(c))}
                key={c.id}
              >
                <span className="sb-cat-head">
                  <span>
                    {c.name}
                    {p.showCount === "yes" ? (
                      <em className="sb-cat-count"> ({countOf(c.id)})</em>
                    ) : null}
                  </span>
                  <svg
                    aria-hidden="true"
                    fill="none"
                    stroke="currentColor"
                    strokeLinecap="square"
                    strokeWidth="3.2"
                    viewBox="0 0 24 24"
                  >
                    <path d="M7 17 17 7M9 6h9v9" />
                  </svg>
                </span>
                {p.images[i]?.src ? <Img src={p.images[i]?.src} /> : null}
                {p.images[i]?.text ? (
                  <small className="sb-cat-text">{p.images[i]?.text}</small>
                ) : null}
              </a>
            ))}
          </div>
          <div className="sb-align-center">
            <LinkButton ctx={ctx} label={p.buttonLabel} url={p.buttonUrl} />
          </div>
        </section>
      );
    },
    type: "categoryGrid",
  }
);

const stats = defineBlock(
  z.object({
    backgroundImage: str(),
    items: z
      .array(z.object({ label: str(), suffix: str(), value: str() }))
      .default([]),
    title: str(),
  }),
  {
    fields: [
      { key: "title", kind: "text", label: "Título" },
      { key: "backgroundImage", kind: "image", label: "Imagem de fundo" },
      {
        itemFields: [
          { key: "value", kind: "text", label: "Número" },
          { key: "suffix", kind: "text", label: "Sufixo (+, %)" },
          { key: "label", kind: "text", label: "Legenda" },
        ],
        key: "items",
        kind: "list",
        label: "Números",
      },
    ],
    group: "content",
    label: "Contadores",
    render: p => (
      <section className="sb-container sb-align-center sb-stats-wrap">
        {p.backgroundImage ? <Img alt="" src={p.backgroundImage} /> : null}
        {p.title ? <h2>{p.title}</h2> : null}
        <div className="sb-stats">
          {p.items.map(i => (
            <div key={i.label + i.value}>
              <strong>
                {i.value}
                <small>{i.suffix}</small>
              </strong>
              <span>{i.label}</span>
            </div>
          ))}
        </div>
      </section>
    ),
    type: "stats",
  }
);

const cardGrid = defineBlock(
  z.object({
    buttonLabel: str(),
    buttonUrl: str(),
    cards: z
      .array(
        z.object({ image: str(), tag: str(), title: str(), url: str("#") })
      )
      .default([]),
    title: str("Ferramentas & Soluções"),
  }),
  {
    fields: [
      { key: "title", kind: "text", label: "Título" },
      ...linkFields("Botão do título"),
      {
        itemFields: [
          { key: "tag", kind: "text", label: "Etiqueta" },
          { key: "title", kind: "text", label: "Título" },
          { key: "image", kind: "image", label: "Imagem" },
          { key: "url", kind: "url", label: "Link" },
        ],
        key: "cards",
        kind: "list",
        label: "Cards (o primeiro vira destaque largo)",
      },
    ],
    group: "content",
    label: "Cards de destaque",
    render: (p, ctx) => {
      const [first, ...rest] = p.cards;
      return (
        <section className="sb-container">
          <div className="sb-row-between">
            <h2>{p.title}</h2>
            <LinkButton
              ctx={ctx}
              label={p.buttonLabel}
              size="lg"
              url={p.buttonUrl}
            />
          </div>
          {first ? (
            <a className="sb-card sb-feature" href={href(ctx, first.url)}>
              <Img src={first.image} />
              <div>
                {first.tag ? <span className="sb-tag">{first.tag}</span> : null}
                <h3>{first.title}</h3>
              </div>
            </a>
          ) : null}
          <div className="sb-grid sb-grid-3">
            {rest.map(c => (
              <a
                className="sb-card sb-feature sb-feature-tall"
                href={href(ctx, c.url)}
                key={c.title}
              >
                <Img src={c.image} />
                <div>
                  {c.tag ? <span className="sb-tag">{c.tag}</span> : null}
                  <h3>{c.title}</h3>
                </div>
              </a>
            ))}
          </div>
        </section>
      );
    },
    type: "cardGrid",
  }
);

const featuredPost = defineBlock(
  z.object({
    backgroundImage: str(),
    backgroundImage2: str(),
    backgroundImage3: str(),
    buttonLabel: str("Ver Mais"),
    label: str("Melhor Post"),
    postSlug: str(),
    showImage: z.enum(["yes", "no"]).default("yes"),
    sideImage: str(),
  }),
  {
    fields: [
      { key: "label", kind: "text", label: "Rótulo" },
      {
        key: "backgroundImage",
        kind: "image",
        label: "Ondas ao fundo (camada 1)",
      },
      {
        key: "backgroundImage3",
        kind: "image",
        label: "Ondas ao fundo (camada 2)",
      },
      {
        key: "backgroundImage2",
        kind: "image",
        label: "Ondas ao fundo (camada 3, na frente)",
      },
      { key: "sideImage", kind: "image", label: "Imagem decorativa ao lado" },
      {
        key: "postSlug",
        kind: "text",
        label: "Slug do post (vazio = mais recente)",
      },
      { key: "buttonLabel", kind: "text", label: "Texto do botão" },
      {
        key: "showImage",
        kind: "select",
        label: "Mostrar a imagem do post",
        options: SHOW_OPTIONS,
      },
    ],
    group: "blog",
    label: "Post em destaque",
    render: (p, ctx) => {
      const posts = visiblePosts(ctx.site, ctx.mode);
      const post = posts.find(x => x.slug === p.postSlug) ?? posts[0];
      if (!post) return null;
      return (
        <section
          className={
            p.showImage === "yes"
              ? "sb-featured-wrap"
              : "sb-featured-wrap sb-featured-text"
          }
        >
          {p.backgroundImage ? (
            <Img alt="" className="w1" src={p.backgroundImage} />
          ) : null}
          {p.backgroundImage3 ? (
            <Img alt="" className="w3" src={p.backgroundImage3} />
          ) : null}
          {p.backgroundImage2 ? (
            <Img alt="" className="w2" src={p.backgroundImage2} />
          ) : null}
          <div className="sb-container sb-featured-inner">
            {p.sideImage ? <Img alt="" src={p.sideImage} /> : null}
            <div className="sb-card sb-featured-post">
              {p.label ? (
                <h3>
                  {p.label}
                  <i />
                </h3>
              ) : null}
              {p.showImage === "yes" ? <Img src={post.coverImage} /> : null}
              <p>{post.title}</p>
              <LinkButton
                ctx={ctx}
                label={p.buttonLabel}
                url={postPath(post)}
                variant="light"
              />
            </div>
          </div>
        </section>
      );
    },
    type: "featuredPost",
  }
);

const testimonials = defineBlock(
  z.object({
    items: z
      .array(
        z.object({ avatar: str(), name: str(), quote: str(), role: str() })
      )
      .default([]),
    subtitle: str(),
    title: str("O que dizem sobre nós"),
  }),
  {
    fields: [
      { key: "title", kind: "text", label: "Título" },
      { key: "subtitle", kind: "text", label: "Subtítulo" },
      {
        itemFields: [
          { key: "quote", kind: "textarea", label: "Depoimento" },
          { key: "name", kind: "text", label: "Nome" },
          { key: "role", kind: "text", label: "Cargo" },
          { key: "avatar", kind: "image", label: "Foto" },
        ],
        key: "items",
        kind: "list",
        label: "Depoimentos",
      },
    ],
    group: "content",
    label: "Depoimentos",
    render: p => (
      <section className="sb-container">
        <div className="sb-align-center">
          <h2>{p.title}</h2>
          {p.subtitle ? <p className="sb-sub">{p.subtitle}</p> : null}
        </div>
        <div className="sb-grid sb-grid-3">
          {p.items.map(t => (
            <figure className="sb-card sb-testimonial" key={t.name + t.quote}>
              <blockquote>{t.quote}</blockquote>
              <figcaption>
                <Img className="sb-avatar" src={t.avatar} />
                <div>
                  <strong>{t.name}</strong>
                  <span>{t.role}</span>
                </div>
              </figcaption>
            </figure>
          ))}
        </div>
      </section>
    ),
    type: "testimonials",
  }
);

const splitSection = defineBlock(
  z.object({
    buttonLabel: str("Ver Mais →"),
    buttonUrl: str("#"),
    decoration: str(),
    image: str(),
    text: str(),
    title: str("Título da seção"),
  }),
  {
    fields: [
      { key: "title", kind: "text", label: "Título" },
      { key: "text", kind: "textarea", label: "Texto" },
      { key: "image", kind: "image", label: "Imagem" },
      {
        key: "decoration",
        kind: "image",
        label: "Imagem decorativa (opcional)",
      },
      ...linkFields(),
    ],
    group: "content",
    label: "Texto + imagem",
    render: (p, ctx) => (
      <section className="sb-container sb-split">
        {p.decoration ? (
          <Img alt="" className="sb-split-deco" src={p.decoration} />
        ) : null}
        <div>
          <h2>{p.title}</h2>
          <p>{p.text}</p>
          <LinkButton
            ctx={ctx}
            label={p.buttonLabel}
            size="lg"
            url={p.buttonUrl}
          />
        </div>
        <Img src={p.image} />
      </section>
    ),
    type: "splitSection",
  }
);

function filterPosts(
  posts: ReturnType<typeof visiblePosts>,
  query: Record<string, string>,
  categoryId?: string
) {
  const q = (query.q ?? "").trim().toLowerCase();
  return posts.filter(
    p =>
      (!categoryId || p.categoryId === categoryId) &&
      (!q || `${p.title} ${p.excerpt}`.toLowerCase().includes(q))
  );
}

const CAROUSEL_JS = `(function(){document.querySelectorAll('.sb-mag-main').forEach(function(box){if(box.dataset.ready)return;box.dataset.ready='1';var t=box.querySelector('.sb-mag-track'),d=box.querySelectorAll('.sb-mag-dots button');if(!t||d.length<2)return;function cur(){return Math.round(t.scrollLeft/t.clientWidth)}function mark(){var i=cur();d.forEach(function(b,j){b.className=j===i?'on':''})}function go(i){t.scrollTo({left:i*t.clientWidth,behavior:'smooth'})}d.forEach(function(b,j){b.onclick=function(){go(j)}});t.addEventListener('scroll',mark,{passive:true});mark();setInterval(function(){if(box.matches(':hover'))return;go((cur()+1)%d.length)},5000)})})();`;

const postExplorer = defineBlock(
  z.object({
    buttonLabel: str("Pesquisar"),
    categoriesLabel: str("Categorias"),
    emptyText: str("Nenhum conteúdo encontrado."),
    layout: z.enum(["grid", "magazine"]).default("grid"),
    limit: z.coerce.number().default(6),
    placeholder: str("Digite aqui..."),
    readMore: str("Ver mais »"),
    selectLabel: str("Selecionar categoria"),
    title: str("Todos os conteúdos"),
  }),
  {
    fields: [
      { key: "title", kind: "text", label: "Título" },
      {
        key: "layout",
        kind: "select",
        label: "Aparência",
        options: [
          { label: "Grade de cards", value: "grid" },
          { label: "Destaque + lista", value: "magazine" },
        ],
      },
      { key: "limit", kind: "number", label: "Quantidade de posts" },
      { key: "placeholder", kind: "text", label: "Busca — texto de exemplo" },
      { key: "buttonLabel", kind: "text", label: "Busca — texto do botão" },
      { key: "categoriesLabel", kind: "text", label: "Rótulo das categorias" },
      {
        key: "selectLabel",
        kind: "text",
        label: "Categorias — primeira opção",
      },
      {
        key: "readMore",
        kind: "text",
        label: "Texto do link “ver mais” (destaque + lista)",
      },
      { key: "emptyText", kind: "text", label: "Texto quando não há conteúdo" },
    ],
    group: "blog",
    label: "Busca + lista de posts",
    render: (p, ctx) => {
      const cat = ctx.site.categories.find(c => c.slug === ctx.query.category);
      const posts = filterPosts(
        visiblePosts(ctx.site, ctx.mode),
        ctx.query,
        cat?.id
      ).slice(0, p.limit);
      if (p.layout === "magazine") {
        const slides = posts.slice(0, 3);
        const side = posts.slice(3, 6);
        const catName = (post: (typeof posts)[number]) =>
          categoryOf(ctx.site, post)?.name ?? "";
        return (
          // biome-ignore lint/correctness/useUniqueElementIds: âncora fixa (#conteudos) usada pelo botão do hero
          <section className="sb-container" id="conteudos">
            <h2 className="sb-align-center">{p.title}</h2>
            <form
              action={href(ctx, "/pesquisa/")}
              className="sb-mag"
              method="get"
            >
              <div className="sb-mag-search">
                <input
                  defaultValue={ctx.query.q ?? ""}
                  name="q"
                  placeholder={p.placeholder}
                  type="search"
                />
                <button className="sb-btn sb-btn-primary" type="submit">
                  {p.buttonLabel}
                </button>
              </div>
              <div className="sb-mag-cats">
                <strong>{p.categoriesLabel}</strong>
                <select defaultValue={ctx.query.category ?? ""} name="category">
                  <option value="">{p.selectLabel}</option>
                  {ctx.site.categories.map(c => (
                    <option key={c.id} value={c.slug}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>
              {slides.length ? (
                <div className="sb-mag-main">
                  <div className="sb-mag-track">
                    {slides.map(post => (
                      <a
                        className="sb-mag-slide"
                        href={href(ctx, postPath(post))}
                        key={post.id}
                      >
                        <Img alt={post.title} src={post.coverImage} />
                        <small>{catName(post)}</small>
                        <h3>{post.title}</h3>
                        <p>{post.excerpt}</p>
                      </a>
                    ))}
                  </div>
                  {slides.length > 1 ? (
                    <div className="sb-mag-dots">
                      {slides.map((post, i) => (
                        <button
                          aria-label={`Notícia ${i + 1}`}
                          className={i === 0 ? "on" : ""}
                          key={post.id}
                          type="button"
                        />
                      ))}
                    </div>
                  ) : null}
                </div>
              ) : null}
              <div className="sb-mag-side">
                {side.slice(0, 3).map(post => (
                  <a href={href(ctx, postPath(post))} key={post.id}>
                    <Img alt={post.title} src={post.coverImage} />
                    <span>
                      <h3>{post.title}</h3>
                      <em>{p.readMore}</em>
                    </span>
                  </a>
                ))}
              </div>
            </form>
            {posts.length === 0 ? (
              <p className="sb-align-center">{p.emptyText}</p>
            ) : null}
            {/* Pontos e troca automática do carrossel; script fixo, sem conteúdo do usuário. */}
            {/* biome-ignore lint/security/noDangerouslySetInnerHtml: script constante */}
            <script dangerouslySetInnerHTML={{ __html: CAROUSEL_JS }} />
          </section>
        );
      }
      return (
        // biome-ignore lint/correctness/useUniqueElementIds: âncora fixa (#conteudos) usada pelo botão do hero
        <section className="sb-container" id="conteudos">
          <h2 className="sb-align-center">{p.title}</h2>
          <form
            action={href(ctx, "/pesquisa/")}
            className="sb-filter"
            method="get"
          >
            <input
              defaultValue={ctx.query.q ?? ""}
              name="q"
              placeholder={p.placeholder}
              type="search"
            />
            <select defaultValue={ctx.query.category ?? ""} name="category">
              <option value="">{p.selectLabel}</option>
              {ctx.site.categories.map(c => (
                <option key={c.id} value={c.slug}>
                  {c.name}
                </option>
              ))}
            </select>
            <button className="sb-btn sb-btn-primary" type="submit">
              {p.buttonLabel}
            </button>
          </form>
          <div className="sb-grid sb-grid-3" data-repeat-list="">
            {posts.map(post => (
              <PostCard ctx={ctx} key={post.id} post={post} />
            ))}
          </div>
          {posts.length === 0 ? (
            <p className="sb-align-center">{p.emptyText}</p>
          ) : null}
        </section>
      );
    },
    type: "postExplorer",
  }
);

const postList = defineBlock(
  z.object({
    buttonLabel: str("Acessar"),
    cardStyle: z
      .enum(["compact", "excerpt", "grid", "archive", "product"])
      .default("compact"),
    emptyText: str(),
    includeCurrent: z.enum(["yes", "no"]).default("no"),
    limit: z.coerce.number().default(6),
    nextLabel: str("Próxima »"),
    nextUrl: str(),
    offset: z.coerce.number().default(0),
    prevLabel: str("« Anterior"),
    prevUrl: str(),
    readMore: str(),
    title: str("Mais conteúdos como esse:"),
  }),
  {
    fields: [
      { key: "title", kind: "text", label: "Título" },
      { key: "limit", kind: "number", label: "Quantidade" },
      {
        key: "offset",
        kind: "number",
        label: "Pular os primeiros (paginação)",
      },
      { key: "prevUrl", kind: "url", label: "Link da página anterior" },
      { key: "prevLabel", kind: "text", label: "Texto do botão anterior" },
      { key: "nextUrl", kind: "url", label: "Link da próxima página" },
      { key: "nextLabel", kind: "text", label: "Texto do botão próxima" },
      {
        key: "emptyText",
        kind: "text",
        label: "Mensagem quando não há resultados (vazio = nada)",
      },
      {
        key: "cardStyle",
        kind: "select",
        label: "Estilo do card",
        options: [
          { label: "Imagem + categoria + título", value: "compact" },
          { label: "Imagem + título + resumo + botão", value: "excerpt" },
          {
            label: "Grade: imagem, título, categoria e resumo (tema Central)",
            value: "grid",
          },
          {
            label:
              "Arquivo: imagem com etiqueta, título, resumo e Ler mais (tema Central)",
            value: "archive",
          },
          {
            label: "Produto: imagem, título e link opcional (tema Marketplace)",
            value: "product",
          },
        ],
      },
      {
        key: "buttonLabel",
        kind: "text",
        label:
          "Texto do botão (estilo com resumo) / do link do produto (vazio = sem link)",
      },
      {
        key: "readMore",
        kind: "text",
        label: "Texto do link “ler mais” (vazio = o padrão do estilo)",
      },
      {
        key: "includeCurrent",
        kind: "select",
        label: "Incluir o post aberto na lista",
        options: SHOW_OPTIONS,
      },
    ],
    group: "blog",
    label: "Lista de posts (relacionados / categoria)",
    render: (p, ctx) => {
      const all = visiblePosts(ctx.site, ctx.mode).filter(
        x => p.includeCurrent === "yes" || x.id !== ctx.current.post?.id
      );
      // Na página de pesquisa o filtro de categoria vem do select (?category=).
      const queryCategory = ctx.site.categories.find(
        c => c.slug === ctx.query.category
      );
      const posts = filterPosts(
        all,
        ctx.query,
        ctx.current.category?.id ?? queryCategory?.id
      ).slice(p.offset, p.offset + p.limit);
      return (
        <section className="sb-container">
          {p.title ? <h2>{p.title}</h2> : null}
          {posts.length === 0 && p.emptyText ? (
            <p className="sb-align-center sb-empty">{p.emptyText}</p>
          ) : null}
          <div
            className={
              p.cardStyle === "excerpt"
                ? "sb-grid sb-grid-3 sb-related"
                : "sb-grid sb-grid-3"
            }
            data-repeat-list=""
          >
            {posts.map(post =>
              p.cardStyle === "excerpt" ? (
                <ExcerptCard
                  buttonLabel={p.buttonLabel}
                  ctx={ctx}
                  key={post.id}
                  post={post}
                />
              ) : p.cardStyle === "grid" ||
                p.cardStyle === "archive" ||
                p.cardStyle === "product" ? (
                <PostCard
                  ctx={ctx}
                  key={post.id}
                  moreLabel={p.buttonLabel}
                  post={post}
                  readMore={p.readMore}
                  variant={p.cardStyle}
                />
              ) : (
                <PostCard
                  compact
                  ctx={ctx}
                  key={post.id}
                  post={post}
                  readMore={p.readMore}
                />
              )
            )}
          </div>
          {p.prevUrl || p.nextUrl ? (
            <nav className="sb-pager">
              {p.prevUrl ? (
                <a
                  className="sb-btn sb-btn-primary"
                  href={href(ctx, p.prevUrl)}
                >
                  {p.prevLabel}
                </a>
              ) : null}
              {p.nextUrl ? (
                <a
                  className="sb-btn sb-btn-primary"
                  href={href(ctx, p.nextUrl)}
                >
                  {p.nextLabel}
                </a>
              ) : null}
            </nav>
          ) : null}
        </section>
      );
    },
    type: "postList",
  }
);

const shortDate = (iso: string | null) =>
  iso
    ? new Date(iso).toLocaleDateString("pt-BR", {
        day: "2-digit",
        month: "2-digit",
        timeZone: "UTC",
        year: "numeric",
      })
    : "";

const newsFront = defineBlock(
  z.object({
    /**
     * O destaque mostra a capa do post que está nele como fundo (`yes`, e o padrão `auto`) ou só o título (`no`).
     */
    leadCover: z.enum(["auto", "yes", "no"]).default("auto").catch("auto"),
    /**
     * Antiga "imagem de fundo do destaque": ficava no lugar, não no post, então todo post que caía na manchete
     * (inclusive um novo) aparecia com ela. Não é mais desenhada (fica no schema para sites antigos validarem).
     */
    leadImage: str(),
    relatedCount: z.coerce.number().default(3),
  }),
  {
    fields: [
      {
        customLabel: "Automático",
        key: "leadCover",
        kind: "select",
        label: "Destaque (post maior)",
        options: [
          { label: "Com a capa do post como fundo", value: "yes" },
          { label: "Sem foto, só o título", value: "no" },
        ],
      },
      {
        key: "relatedCount",
        kind: "number",
        label:
          "Links relacionados na manchete (só da mesma categoria do destaque)",
      },
    ],
    group: "blog",
    label: "Manchete (destaque + 2 fotos)",
    render: (p, ctx) => {
      const { lead, photos, related } = planFront(
        visiblePosts(ctx.site, ctx.mode),
        p.relatedCount
      );
      if (!lead) return null;
      const kicker = (post: typeof lead) =>
        categoryOf(ctx.site, post)?.name ?? "";
      // Padrão: foto completa (a capa do post preenche o destaque); "só o título" é escolha do bloco.
      const withCover = p.leadCover !== "no";
      // Post sem capa fica sem foto (nunca com a imagem de outro).
      const leadCover = withCover ? lead.coverImage : null;
      return (
        <section className="sb-container sb-news-front">
          <div
            className={
              leadCover ? "sb-news-lead sb-news-lead-img" : "sb-news-lead"
            }
          >
            {/* A capa é do próprio post: clicar nela no editor muda a capa daquele post. */}
            {leadCover ? <Img alt="" src={leadCover} /> : null}
            <span className="sb-news-kicker">{kicker(lead)}</span>
            <a className="sb-news-lead-title" href={href(ctx, postPath(lead))}>
              {lead.title}
            </a>
            {/* A descrição do próprio post (não links de outros posts). */}
            {lead.excerpt.trim() ? (
              <p className="sb-news-lead-excerpt">{lead.excerpt}</p>
            ) : null}
            {related.length ? (
              <ul>
                {related.map(post => (
                  <li key={post.id}>
                    <a href={href(ctx, postPath(post))}>{post.title}</a>
                  </li>
                ))}
              </ul>
            ) : null}
          </div>
          <div className="sb-news-photos">
            {photos.map(post => (
              <a
                className="sb-news-photo"
                href={href(ctx, postPath(post))}
                key={post.id}
              >
                <Img alt="" src={post.coverImage} />
                <span className="sb-news-kicker">{kicker(post)}</span>
                <strong>{post.title}</strong>
              </a>
            ))}
          </div>
        </section>
      );
    },
    type: "newsFront",
  }
);

const newsFeed = defineBlock(
  z.object({
    adItems: adItemsSchema,
    adLink: str(),
    adSeconds: z.coerce.number().min(2).max(60).default(6).catch(6),
    fromCategory: z.enum(["yes", "no"]).default("no"),
    inLabel: str("Em"),
    limit: z.coerce.number().default(8),
    moreLabel: str(),
    moreUrl: str("#"),
    /** O que a coluna lateral lista (métrica do sistema; ver `renderer/metrics.ts`) e de que período. */
    popularMetric: metricSchema,
    popularPeriod: periodSchema,
    popularTitle: str("Mais lidas"),
    /** Números do ranking da coluna lateral: cor (vazio = a de destaque do tema), tamanho em px (0 = padrão) e fonte. */
    rankColor: str(),
    rankFont: z.enum(["heading", "body"]).default("heading").catch("heading"),
    rankSize: z.coerce.number().min(0).max(120).default(0).catch(0),
    showSide: z.enum(["yes", "no"]).default("yes"),
    sideAd: z
      .enum(["none", "side", "side2", "side3"])
      .default("none")
      .catch("none"),
    sideAds: z.enum(["1", "2", "3"]).default("1").catch("1"),
    sideFlow: z.enum(["yes", "no"]).default("no").catch("no"),
    skip: z.coerce.number().default(5),
  }),
  {
    fields: [
      {
        key: "fromCategory",
        kind: "select",
        label: "Mostrar só a categoria da página (layout de categoria)",
        options: SHOW_OPTIONS,
      },
      { key: "skip", kind: "number", label: "Pular as primeiras notícias" },
      { key: "limit", kind: "number", label: "Quantidade de notícias" },
      {
        key: "inLabel",
        kind: "text",
        label: "Palavra antes da categoria, depois da data (ex.: “Em”)",
      },
      {
        key: "showSide",
        kind: "select",
        label: "Mostrar coluna lateral",
        options: SHOW_OPTIONS,
      },
      { key: "popularTitle", kind: "text", label: "Título da coluna lateral" },
      {
        key: "popularMetric",
        kind: "select",
        label: "Coluna lateral: o que ela lista (automático)",
        options: METRIC_OPTIONS,
      },
      {
        key: "popularPeriod",
        kind: "select",
        label: "Coluna lateral: período",
        options: PERIOD_OPTIONS,
      },
      {
        key: "rankColor",
        kind: "color",
        label: "Números do ranking: cor (vazio = cor de destaque do tema)",
      },
      {
        key: "rankSize",
        kind: "number",
        label: "Números do ranking: tamanho em px (0 = padrão, 30)",
      },
      {
        key: "rankFont",
        kind: "select",
        label: "Números do ranking: fonte",
        options: [
          { label: "A dos títulos", value: "heading" },
          { label: "A do texto", value: "body" },
        ],
      },
      {
        key: "sideAd",
        kind: "select",
        label:
          "Sem coluna lateral: anúncio no lugar dela (só com Anúncios ligados)",
        options: [
          { label: "Nenhum", value: "none" },
          { label: "Lateral direita · 1º anúncio (300×250)", value: "side" },
          { label: "Lateral direita · 2º anúncio (300×250)", value: "side2" },
          { label: "Lateral direita · 3º anúncio (300×250)", value: "side3" },
        ],
      },
      {
        key: "sideFlow",
        kind: "select",
        label:
          "Coluna lateral continua ao lado dos blocos de baixo (aproveita o espaço vazio ao lado dos vídeos curtos)",
        options: SHOW_OPTIONS,
      },
      {
        key: "sideAds",
        kind: "select",
        label:
          "Quantos anúncios na lateral direita (cada um igual em todas as páginas)",
        options: [
          { label: "1 anúncio na lateral direita", value: "1" },
          { label: "2 anúncios na lateral direita", value: "2" },
          { label: "3 anúncios na lateral direita", value: "3" },
        ],
      },
      {
        itemFields: adItemFields,
        key: "adItems",
        kind: "list",
        label:
          "Mídia só do 1º anúncio da lateral direita (vazio = usa o anúncio do site; no portal de notícias esta lista é ignorada)",
      },
      { key: "adLink", kind: "url", label: "Anúncio lateral — link" },
      {
        key: "adSeconds",
        kind: "number",
        label: "Anúncio lateral — segundos por imagem",
      },
      {
        key: "moreLabel",
        kind: "text",
        label: "Botão do fim da lista — texto",
      },
      { key: "moreUrl", kind: "url", label: "Botão do fim da lista — link" },
    ],
    group: "blog",
    label: "Feed de notícias + mais lidas",
    render: (p, ctx) => {
      const all = visiblePosts(ctx.site, ctx.mode).filter(
        x =>
          p.fromCategory !== "yes" ||
          !ctx.current.category ||
          x.categoryId === ctx.current.category.id
      );
      // Numa página com Manchete, a lista continua de onde ela parou (o que ela mostrou não se repete; post de foto
      // pequena entra aqui pela data).
      const { list, skip } = feedPosts(ctx, all, p.skip);
      // No portal, a coluna lateral com anúncios fica mais alta que poucas notícias: o feed mostra o
      // mínimo de linhas para caber ao menos um anúncio embaixo de "mais lidas" (o retângulo, 300 × 600, pede 5).
      // Com a coluna "continuando" sobre os blocos de baixo (`sideFlow`), ela não segura a altura e nada muda.
      const minRows =
        ctx.site.theme.variant === "portal" &&
        p.showSide === "yes" &&
        p.sideFlow !== "yes" &&
        adsEnabled(ctx)
          ? ([0, 5, 4, 5] as const)[sideAdCount(ctx.site.theme, p.sideAds)]
          : 0;
      const limit = Math.max(p.limit, minRows);
      const feed = list.slice(skip, skip + limit);
      // Com botão no fim, o resto da lista já vem no HTML, escondido, e o botão revela aos poucos.
      const extra = p.moreLabel ? list.slice(skip + limit) : [];
      // "Mais lidas": a ordem vem das visitas (métrica do sistema); sem visitas ainda, os mais recentes.
      const popular = rankedPosts(
        ctx,
        p.popularMetric,
        p.popularPeriod,
        5,
        all
      );
      const popularCat =
        p.fromCategory === "yes" ? ctx.current.category?.id : undefined;
      const sideCount = sideAdCount(ctx.site.theme, p.sideAds);
      // A coluna completa sozinha com anúncios conforme a altura das notícias. Com ela "continuando" sobre os blocos
      // de baixo (`sideFlow`), o script da página (`fx-runtime`) mede até onde a direita fica vazia — as notícias e os
      // blocos de baixo marcados com `data-side-free` — e estica os anúncios até lá; sem o script, ficam os escolhidos.
      const fit = adsEnabled(ctx);
      const rows = [...feed, ...extra];
      // Faixa "No meio do texto" a cada `FEED_AD_EVERY` notícias (não depois da última que aparece nem da última da
      // lista): lista longa recebe mais, curta menos. Fica dentro da linha da notícia, como último filho — não muda o
      // caminho dos outros elementos (estilos do editor) — e aparece junto com ela no "Mostrar mais".
      const stripAt = (i: number) =>
        (i + 1) % FEED_AD_EVERY === 0 &&
        i !== feed.length - 1 &&
        i !== rows.length - 1
          ? freeTextSpot((i + 1) / FEED_AD_EVERY - 1)
          : null;
      // Faixa larga no fim da lista, entre o feed e o bloco de baixo. Não num feed cuja coluna continua sobre os blocos
      // de baixo: ela passaria por cima da faixa.
      const endStrip =
        !(p.showSide === "yes" && p.sideFlow === "yes") &&
        freeAdShows(ctx, [FREE_BANNER_SPOT], BANNER_ACCEPTS);
      // Rodízio da coluna começando depois das colunas dos blocos de cima (cada coluna com outros anúncios).
      const offset = adsEnabled(ctx) ? columnOffset(ctx) : 0;
      // Sem coluna lateral (nem o anúncio escolhido no lugar dela): espaço livre na coluna vazia.
      const freeCol =
        p.showSide === "no" &&
        p.sideAd === "none" &&
        !underSideFlow(ctx) &&
        freeAdShows(
          ctx,
          Array.from({ length: SIDE_FIT_MAX }, (_, n) => freeSpot(n)),
          COLUMN_ACCEPTS
        );
      // No editor, clicar num número do ranking abre os campos de cor, tamanho e fonte dos números.
      const rankField =
        ctx.mode === "edit"
          ? { "data-sb-field": "rankColor rankSize rankFont" }
          : {};
      if (feed.length === 0) return null;
      return (
        <section className="sb-container sb-news-feedwrap">
          <div
            className="sb-news-feed"
            data-repeat-list=""
            // Sem coluna nenhuma, embaixo de uma coluna que continua: a direita das notícias fica para ela.
            {...(p.showSide === "no" && p.sideAd === "none"
              ? sideFreeAttrs(ctx)
              : {})}
          >
            {rows.map((post, i) => {
              const cat = categoryOf(ctx.site, post);
              const strip = stripAt(i);
              return (
                <article
                  className="sb-news-row"
                  hidden={i >= feed.length}
                  key={post.id}
                >
                  <a
                    className="sb-news-row-img"
                    href={href(ctx, postPath(post))}
                  >
                    <Img alt={post.title} src={post.coverImage} />
                  </a>
                  <div>
                    {cat ? (
                      <span className="sb-news-kicker">{cat.name}</span>
                    ) : null}
                    <h3>
                      <a href={href(ctx, postPath(post))}>{post.title}</a>
                    </h3>
                    <p>{post.excerpt}</p>
                    <time>
                      {shortDate(post.publishedAt)}
                      {cat ? ` — ${p.inLabel} ${cat.name}` : ""}
                    </time>
                  </div>
                  {strip && freeAdShows(ctx, [strip], TEXT_ACCEPTS) ? (
                    <div className="sb-news-adrow">
                      <AdBox
                        accepts={TEXT_ACCEPTS}
                        ctx={ctx}
                        format="texto"
                        items={[]}
                        label="Publicidade"
                        link=""
                        offset={(i + 1) / FEED_AD_EVERY - 1}
                        seconds={6}
                        size="banner"
                        spot={strip}
                      />
                    </div>
                  ) : null}
                </article>
              );
            })}
          </div>
          {p.showSide === "yes" ? (
            <div
              className="sb-news-sidecol"
              data-ads={String(sideCount)}
              data-fit={fit ? "" : undefined}
              data-flow={p.sideFlow === "yes" ? "" : undefined}
            >
              <aside
                className="sb-news-side"
                style={
                  {
                    "--sb-rank-color": p.rankColor || undefined,
                    "--sb-rank-font":
                      p.rankFont === "body" ? "var(--sb-font-body)" : undefined,
                    "--sb-rank-size": p.rankSize
                      ? `${p.rankSize}px`
                      : undefined,
                  } as CSSProperties
                }
              >
                <h4>{p.popularTitle}</h4>
                <ol
                  {...metricAttrs(
                    p.popularMetric,
                    p.popularPeriod,
                    5,
                    popularCat
                  )}
                >
                  {popular.map((post, i) => (
                    <li key={post.id}>
                      {/* Número de verdade (não `::before`): clicar nele no editor abre a cor, o tamanho e a fonte. */}
                      <b className="sb-news-rank" {...rankField}>
                        {i + 1}
                      </b>
                      <a href={href(ctx, postPath(post))}>{post.title}</a>
                    </li>
                  ))}
                  <template data-sb-metric-item="">
                    <li>
                      <b className="sb-news-rank" data-m-n="" />
                      <a data-m-link="" data-m-title="" href="/">
                        Post
                      </a>
                    </li>
                  </template>
                </ol>
              </aside>
              {fit ? (
                // Os anúncios ocupam só a altura que sobra ao lado das notícias: cabem mais numa página com muitas
                // notícias, menos (ou nenhum) numa com poucas — nunca deixam buraco do lado das notícias. Os que não
                // cabem ficam fora da vista (CSS, `.sb-news-sideads`); no celular, só os escolhidos.
                <div className="sb-news-sideads">
                  <div className="sb-news-sideads-in">
                    {sideAdKeys(SIDE_FIT_MAX).map((ad, n) => (
                      <div
                        className="sb-news-sidead"
                        data-extra={n >= sideCount ? "" : undefined}
                        key={ad.spot ?? ad.slot}
                      >
                        <AdBox
                          accepts={COLUMN_ACCEPTS}
                          column={sideCount}
                          ctx={ctx}
                          items={n === 0 ? p.adItems : []}
                          label="Publicidade"
                          link={n === 0 ? p.adLink : ""}
                          offset={offset + n}
                          seconds={p.adSeconds}
                          size="side"
                          slot={ad.slot}
                          spot={ad.spot}
                        />
                      </div>
                    ))}
                  </div>
                </div>
              ) : (
                sideAdKeys(sideCount).map((ad, n) => (
                  <AdBox
                    accepts={COLUMN_ACCEPTS}
                    ctx={ctx}
                    items={n === 0 ? p.adItems : []}
                    key={ad.slot}
                    label="Publicidade"
                    link={n === 0 ? p.adLink : ""}
                    seconds={p.adSeconds}
                    size="side"
                    slot={ad.slot}
                  />
                ))
              )}
            </div>
          ) : null}
          {p.showSide === "no" && p.sideAd !== "none" && adsEnabled(ctx) ? (
            <div className="sb-news-sidecol">
              <AdBox
                ctx={ctx}
                items={[]}
                label="Publicidade"
                link=""
                seconds={6}
                size="square"
                slot={p.sideAd}
              />
            </div>
          ) : null}
          {freeCol ? (
            // Sem "mais lidas", a coluna da direita vazia vira espaço livre: retângulos ou quadrados, quantos couberem
            // ao lado das notícias (como os anúncios de baixo da coluna lateral).
            <div
              className="sb-news-sidecol"
              data-ads={String(sideCount)}
              data-fit=""
              data-free=""
            >
              <div className="sb-news-sideads">
                <div className="sb-news-sideads-in">
                  {Array.from({ length: SIDE_FIT_MAX }, (_, n) => (
                    <div
                      className="sb-news-sidead"
                      data-extra={n > 0 ? "" : undefined}
                      key={freeSpot(n)}
                    >
                      <AdBox
                        accepts={COLUMN_ACCEPTS}
                        column={sideCount}
                        ctx={ctx}
                        items={[]}
                        label="Publicidade"
                        link=""
                        offset={offset + n}
                        seconds={6}
                        size="side"
                        spot={freeSpot(n)}
                      />
                    </div>
                  ))}
                </div>
              </div>
            </div>
          ) : null}
          {p.moreLabel && extra.length > 0 ? (
            <button
              className="sb-news-more"
              data-step={Math.max(1, limit)}
              type="button"
            >
              {p.moreLabel}
            </button>
          ) : p.moreLabel ? (
            <a className="sb-news-more" href={href(ctx, p.moreUrl)}>
              {p.moreLabel}
            </a>
          ) : null}
          {endStrip ? (
            <div className="sb-news-adend">
              <AdBox
                accepts={BANNER_ACCEPTS}
                ctx={ctx}
                items={[]}
                label="Publicidade"
                link=""
                seconds={6}
                size="banner"
                spot={FREE_BANNER_SPOT}
              />
            </div>
          ) : null}
        </section>
      );
    },
    type: "newsFeed",
  }
);

const newsSection = defineBlock(
  z.object({
    categorySlug: str(),
    limit: z.coerce.number().default(4),
    title: str("Mais notícias"),
  }),
  {
    fields: [
      { key: "title", kind: "text", label: "Título da editoria" },
      {
        key: "categorySlug",
        kind: "text",
        label: "Slug da categoria (vazio = todas)",
      },
      { key: "limit", kind: "number", label: "Quantidade de notícias" },
    ],
    group: "blog",
    label: "Editoria (título + notícias)",
    render: (p, ctx) => {
      const cat = ctx.site.categories.find(c => c.slug === p.categorySlug);
      const posts = visiblePosts(ctx.site, ctx.mode)
        .filter(x => !cat || x.categoryId === cat.id)
        .slice(0, p.limit);
      if (posts.length === 0) return null;
      return (
        <section className="sb-container sb-news-section">
          <h2 className="sb-news-title">
            <a href={cat ? href(ctx, categoryPath(cat)) : "#"}>{p.title}</a>
          </h2>
          <div className="sb-news-cards" data-repeat-list="">
            {posts.map(post => (
              <a
                className="sb-news-card"
                href={href(ctx, postPath(post))}
                key={post.id}
              >
                <Img alt={post.title} src={post.coverImage} />
                <span className="sb-news-kicker">
                  {categoryOf(ctx.site, post)?.name ?? ""}
                </span>
                <h3>{post.title}</h3>
                <time>{shortDate(post.publishedAt)}</time>
              </a>
            ))}
          </div>
        </section>
      );
    },
    type: "newsSection",
  }
);

/** Player do vídeo curto ao clicar: YouTube sem cookies, ou o player oficial de TikTok, Instagram, Facebook e Vimeo. */
function shortEmbed(input: string): string {
  const yt = videoEmbed(input);
  if (yt) return yt;
  const media = parseMediaSource(input);
  return media?.kind === "embed" ? media.src : "";
}

const shortVideos = defineBlock(
  z.object({
    /** Conta/Página da plataforma que precisa de conexão (guardada para quando a conexão for liberada). */
    account: str(),
    channel: z.object({ id: str(), input: str(), name: str() }).default({}),
    count: z.coerce.number().min(1).max(12).default(8).catch(8),
    /** Últimos vídeos buscados da plataforma (o site publicado usa estes, sem depender dela). */
    feed: z
      .object({
        at: str(),
        channel: str(),
        items: z
          .array(z.object({ image: str(), title: str(), video: str() }))
          .default([]),
      })
      .default({}),
    items: z
      .array(
        z.object({
          duration: str("1 min"),
          image: str(),
          title: str(),
          url: str("#"),
          video: str(),
        })
      )
      .default([]),
    sideAd: z
      .enum(["none", "side", "side2", "side3"])
      .default("none")
      .catch("none"),
    source: z
      .enum(SHORT_SOURCES as [ShortSource, ...ShortSource[]])
      .default("manual")
      .catch("manual"),
    title: str("Vídeos curtos"),
  }),
  {
    fields: [
      { key: "title", kind: "text", label: "Título" },
      {
        key: "source",
        kind: "select",
        label: "De onde vêm os vídeos",
        optionHelp: SHORT_SOURCE_HELP,
        options: SHORT_SOURCES.map(value => ({
          label: SHORT_SOURCE_LABELS[value],
          value,
        })),
      },
      {
        key: "channel",
        kind: "youtubeChannel",
        label: "Canal do YouTube",
        showWhen: { equals: "youtube", key: "source" },
      },
      {
        key: "count",
        kind: "number",
        label: "Quantos vídeos mostrar (1 a 12)",
        showWhen: { equals: "youtube", key: "source" },
      },
      {
        help: "Fica guardado para quando a conexão com a plataforma for liberada.",
        key: "account",
        kind: "text",
        label: "Perfil ou Página (@usuario ou link)",
        showWhen: { equals: CONNECT_SOURCES, key: "source" },
      },
      {
        key: "sideAd",
        kind: "select",
        label:
          "Anúncio ao lado, na coluna direita vazia (só com Anúncios ligados)",
        options: [
          { label: "Nenhum", value: "none" },
          { label: "Lateral direita · 1º anúncio (300×250)", value: "side" },
          { label: "Lateral direita · 2º anúncio (300×250)", value: "side2" },
          { label: "Lateral direita · 3º anúncio (300×250)", value: "side3" },
        ],
      },
      {
        itemFields: [
          {
            key: "video",
            kind: "media",
            label:
              "Vídeo vertical: envie o arquivo MP4/WebM (ex.: exportado do CapCut) ou cole o link do YouTube Shorts, TikTok, Instagram Reels, Facebook Reels ou Vimeo",
          },
          {
            key: "image",
            kind: "image",
            label: "Capa (vertical, aparece até o vídeo carregar)",
          },
          { key: "title", kind: "text", label: "Título" },
          { key: "duration", kind: "text", label: "Duração (ex.: 1 min)" },
          { key: "url", kind: "url", label: "Link (se não houver vídeo)" },
        ],
        key: "items",
        kind: "list",
        label: "Vídeos",
      },
    ],
    group: "media",
    label: "Vídeos curtos (carrossel vertical)",
    render: (p, ctx) => {
      // YouTube automático: os últimos vídeos buscados do canal; senão (ou sem nada ainda), os colados à mão.
      const auto =
        p.source === "youtube" &&
        p.channel.id &&
        p.feed.channel === p.channel.id &&
        p.feed.items.length > 0
          ? p.feed.items.slice(0, p.count).map(f => ({
              duration: "",
              image: f.image,
              title: f.title,
              url: f.video,
              video: f.video,
            }))
          : null;
      const items = auto ?? p.items;
      const note =
        ctx.mode !== "edit" || auto
          ? ""
          : p.source === "youtube"
            ? p.channel.id
              ? "Buscando os últimos Shorts do canal…"
              : "Escolha o canal no painel: os últimos Shorts aparecem aqui sozinhos."
            : CONNECT_SOURCES.includes(p.source)
              ? `${SHORT_SOURCE_LABELS[p.source].split(" · ")[0]}: falta conectar a conta (veja "Como funciona" no painel). Por enquanto aparecem os vídeos colados no painel.`
              : "";
      if (items.length === 0 && !note) return null;
      // Coluna da direita vazia ao lado do carrossel: o anúncio escolhido no painel ou, sem ele, um espaço livre — ali
      // só cabe o quadrado (o carrossel é baixo para o retângulo).
      const freeAccepts = squareAccepts(ctx.site.theme);
      const ad =
        p.sideAd !== "none" && adsEnabled(ctx) ? (
          <AdBox
            ctx={ctx}
            items={[]}
            label="Publicidade"
            link=""
            seconds={6}
            size="square"
            slot={p.sideAd}
          />
        ) : p.sideAd === "none" &&
          !underSideFlow(ctx) &&
          freeAdShows(ctx, [freeSpot(0)], freeAccepts) ? (
          <AdBox
            accepts={freeAccepts}
            ctx={ctx}
            items={[]}
            label="Publicidade"
            link=""
            offset={columnOffset(ctx)}
            seconds={6}
            size="square"
            spot={freeSpot(0)}
          />
        ) : null;
      return (
        <section
          className={
            ad
              ? "sb-container sb-shorts sb-shorts-ad"
              : "sb-container sb-shorts"
          }
          // Sem anúncio ao lado, embaixo de uma coluna que continua: a direita do carrossel fica para ela.
          {...(ad ? {} : sideFreeAttrs(ctx))}
        >
          <div className="sb-shorts-main">
            <div className="sb-shorts-head">
              <h2>{p.title}</h2>
              <div className="sb-shorts-nav">
                <button aria-label="Anterior" type="button">
                  ‹
                </button>
                <button aria-label="Próximo" type="button">
                  ›
                </button>
              </div>
            </div>
            {note ? <p className="sb-shorts-note">{note}</p> : null}
            <div className="sb-shorts-track">
              {items.map((item, i) => {
                // Arquivo de vídeo toca no próprio cartão (mudo, em loop); a imagem vira a capa.
                const file =
                  isVideoFile(item.video) &&
                  /^https?:\/\//i.test(item.video.trim())
                    ? item.video.trim()
                    : "";
                // GIF no lugar do vídeo: ele mesmo é a imagem do cartão (já se mexe; sem botão de play).
                const gif = isGifFile(item.video) ? item.video.trim() : "";
                return (
                  <a
                    className="sb-short"
                    data-reel={file || shortEmbed(item.video)}
                    // Cada cartão é o item N da lista (o editor acha o item para duplicar, excluir e editar).
                    data-sb-field={auto ? undefined : `items.${i}`}
                    data-title={item.title}
                    href={href(ctx, item.url)}
                    // biome-ignore lint/suspicious/noArrayIndexKey: com a posição, porque um cartão duplicado tem o mesmo título e link (a chave repetida confundia o React)
                    key={`${i}:${item.title}${item.url}`}
                  >
                    {file ? (
                      <video
                        autoPlay={!ctx.thumbnail}
                        loop
                        muted
                        playsInline
                        poster={item.image || undefined}
                        preload={ctx.thumbnail ? "none" : "metadata"}
                        src={ctx.thumbnail ? undefined : file}
                      />
                    ) : (
                      <Img alt="" src={gif || item.image} />
                    )}
                    {item.duration ? (
                      <span className="sb-short-time">{item.duration}</span>
                    ) : null}
                    {file || gif ? null : (
                      <span aria-hidden="true" className="sb-short-play" />
                    )}
                    <strong>{item.title}</strong>
                  </a>
                );
              })}
            </div>
          </div>
          {ad}
        </section>
      );
    },
    type: "shortVideos",
  }
);

const categorySearch = defineBlock(
  z.object({
    buttonLabel: str("Pesquisar"),
    categoriesLabel: str("Categorias"),
    layout: z.enum(["wide", "compact"]).default("wide").catch("wide"),
    placeholder: str("Digite aqui..."),
    selectLabel: str("Selecionar categoria"),
  }),
  {
    fields: [
      {
        key: "layout",
        kind: "select",
        label: "Disposição",
        options: [
          { label: "Busca larga, categorias ao lado", value: "wide" },
          {
            label: "Busca compacta à esquerda, categorias à direita",
            value: "compact",
          },
        ],
      },
      { key: "placeholder", kind: "text", label: "Texto do campo de busca" },
      { key: "buttonLabel", kind: "text", label: "Texto do botão" },
      { key: "categoriesLabel", kind: "text", label: "Título das categorias" },
      {
        key: "selectLabel",
        kind: "text",
        label: "Texto do seletor de categoria",
      },
    ],
    group: "blog",
    label: "Busca da categoria",
    render: (p, ctx) => (
      <form
        action={href(ctx, "/pesquisa/")}
        className={catSearchClass(p.layout)}
        method="get"
      >
        <div className="sb-mag-search">
          <input
            defaultValue={ctx.query.q ?? ""}
            name="q"
            placeholder={p.placeholder}
            type="search"
          />
          <button className="sb-btn sb-btn-primary" type="submit">
            {p.buttonLabel}
          </button>
        </div>
        <div className="sb-mag-cats">
          <strong>{p.categoriesLabel}</strong>
          <select
            defaultValue={ctx.current.category?.slug ?? ""}
            name="category"
          >
            <option value="">{p.selectLabel}</option>
            {ctx.site.categories.map(c => (
              <option key={c.id} value={c.slug}>
                {c.name}
              </option>
            ))}
          </select>
        </div>
      </form>
    ),
    type: "categorySearch",
  }
);

const categoryHeader = defineBlock(
  z.object({
    backLabel: str("Voltar"),
    backUrl: str("/categorias/"),
    title: str(),
  }),
  {
    fields: [
      {
        key: "title",
        kind: "text",
        label: "Título (vazio = nome da categoria)",
      },
      { key: "backLabel", kind: "text", label: "Texto do voltar" },
      { key: "backUrl", kind: "url", label: "Link do voltar" },
    ],
    group: "blog",
    label: "Cabeçalho de categoria",
    render: (p, ctx) => (
      <div className="sb-container sb-cat-header">
        <h1>{p.title || ctx.current.category?.name || "Categoria"}</h1>
        <a className="sb-btn sb-btn-primary" href={href(ctx, p.backUrl)}>
          {p.backLabel}
        </a>
      </div>
    ),
    type: "categoryHeader",
  }
);

const postHeader = defineBlock(
  z.object({
    backgroundImage: str(),
    showCover: z.enum(["yes", "no"]).default("yes"),
    watermark: str(),
  }),
  {
    fields: [
      {
        key: "backgroundImage",
        kind: "image",
        label: "Imagem de fundo do título (tema Central)",
      },
      { key: "watermark", kind: "text", label: "Texto grande ao fundo" },
      {
        key: "showCover",
        kind: "select",
        label: "Mostrar imagem, categoria e data aqui",
        options: SHOW_OPTIONS,
      },
    ],
    group: "blog",
    label: "Cabeçalho do post",
    render: (p, ctx) => {
      const post = ctx.current.post;
      if (!post) return null;
      return (
        <div
          className="sb-container sb-post-header sb-heading"
          style={
            p.backgroundImage
              ? ({ "--ct-img": cssUrl(p.backgroundImage) } as CSSProperties)
              : undefined
          }
        >
          {p.watermark ? (
            <span aria-hidden="true" className="sb-watermark">
              {p.watermark}
            </span>
          ) : null}
          <h1>{post.title}</h1>
          {p.showCover === "yes" ? <PostMeta ctx={ctx} /> : null}
        </div>
      );
    },
    type: "postHeader",
  }
);

function PostMeta({
  cover = true,
  ctx,
}: {
  /** Mostra a capa (imagem, GIF ou vídeo); post sem capa não ganha um quadro vazio. */
  cover?: boolean;
  ctx: RenderContext;
}) {
  const post = ctx.current.post;
  if (!post) return null;
  const cat = categoryOf(ctx.site, post);
  const variant = ctx.site.theme.variant;
  return (
    <>
      {cover && showPostCover(post) ? (
        <>
          <Img alt={post.title} src={post.coverImage} />
          <CoverCaption post={post} />
        </>
      ) : null}
      {cat ? <span className="sb-tag">{cat.name}</span> : null}
      {variant === "central" ? (
        <h2 className="sb-ct-post-title">{post.title}</h2>
      ) : null}
      <time>
        {variant === "spyhacker" || variant === "central"
          ? wpDate(post.publishedAt)
          : formatDate(post.publishedAt)}
      </time>
    </>
  );
}

/** Parágrafos de texto de um bloco do corpo do post (o que conta para espaçar os anúncios). */
function paragraphsOf(block: Block): number {
  const text =
    block.type === "text"
      ? block.props.text
      : block.type === "postItem"
        ? block.props.description
        : "";
  return typeof text === "string"
    ? text.split(/\n{2,}/).filter(t => t.trim()).length
    : 0;
}

/** Lugar de um anúncio no meio do texto: depois do bloco `block` ou, com `para`, depois desse parágrafo dele. */
export interface InTextAdSpot {
  block: number;
  para?: number;
}

const isHeadingPara = (para: string) => /^#{2,3} /.test(para.trim());
const isBulletPara = (para: string | undefined) =>
  Boolean(para?.startsWith("• "));

/**
 * Onde entram os anúncios no meio do texto: depois do parágrafo em que se completam `every` parágrafos desde o
 * último anúncio — também no meio de um bloco de texto (post com o texto todo num bloco só recebe os anúncios) —,
 * nunca depois do último parágrafo do post, e no máximo `max`. Não logo depois de um título (`## `) nem no meio de
 * uma lista: vai no parágrafo seguinte. Texto curto recebe menos anúncios (os que cabem); texto longo recebe todos.
 */
export function inTextAdSlots(
  blocks: Block[],
  max: number,
  every: number
): InTextAdSpot[] {
  const out: InTextAdSpot[] = [];
  if (max <= 0 || every <= 0) return out;
  let since = 0;
  blocks.forEach((b, i) => {
    if (out.length >= max) return;
    const lastBlock = i === blocks.length - 1;
    if (b.type === "text" && typeof b.props.text === "string") {
      const paras = textParas(b.props.text);
      paras.forEach((para, k) => {
        if (out.length >= max) return;
        since++;
        if (since < every || isHeadingPara(para)) return;
        if (k === paras.length - 1) {
          // Último parágrafo do bloco: o anúncio vai depois do bloco (se não é o fim do post).
          if (!lastBlock) {
            out.push({ block: i });
            since = 0;
          }
          return;
        }
        if (isBulletPara(para) && isBulletPara(paras[k + 1])) return;
        out.push({ block: i, para: k });
        since = 0;
      });
      return;
    }
    since += paragraphsOf(b);
    if (since >= every && !lastBlock) {
      out.push({ block: i });
      since = 0;
    }
  });
  return out;
}

const postContent = defineBlock(
  z.object({
    /** Quantos anúncios no meio do texto, no máximo (texto curto recebe só os que cabem). */
    adCount: z.coerce.number().min(0).max(10).default(0).catch(0),
    /** A cada quantos parágrafos entra um anúncio no meio do texto. */
    adEvery: z.coerce.number().min(1).max(20).default(3).catch(3),
    adLabel: str("Continua depois da publicidade"),
    /** Anúncio 300×250 ao lado do primeiro parágrafo (como nos portais de notícia). */
    adSide: z.enum(["yes", "no"]).default("no").catch("no"),
    /**
     * A capa aparece no topo do post? `auto`: sim (o que se põe no post aparece nele), menos quando o cabeçalho do
     * post já mostra ou o post começa com um vídeo (a capa é a miniatura dele); ver `blocks/post-cover.ts`.
     */
    metaCover: z.enum(["auto", "yes", "no"]).default("auto").catch("auto"),
    /**
     * Ordem do topo do post quando o texto começa com um subtítulo ("### …"): `cover` = foto, depois o subtítulo (o
     * texto como está); `lead` = o subtítulo aparece antes da foto de capa (Título → Subtítulo → Foto → Texto). Post
     * sem foto no topo fica como está (o subtítulo já é o começo). Ver `blocks/post-lead.ts`.
     */
    order: z.enum(["cover", "lead"]).default("cover").catch("cover"),
    showMeta: z.enum(["yes", "no"]).default("no"),
  }),
  {
    fields: [
      {
        key: "showMeta",
        kind: "select",
        label: "Mostrar categoria e data antes do texto",
        options: SHOW_OPTIONS,
      },
      {
        customLabel: "Automático (sim; em post de vídeo, só o vídeo)",
        key: "metaCover",
        kind: "select",
        label: "Imagem de capa no topo do post",
        options: SHOW_OPTIONS,
      },
      {
        key: "order",
        kind: "select",
        label: "Ordem da foto e do subtítulo",
        options: [
          { label: "Foto, depois o subtítulo", value: "cover" },
          { label: "Subtítulo, depois a foto", value: "lead" },
        ],
      },
      // Quantos anúncios e onde: no modal Anúncios → Dentro dos posts (todos os posts ou posts escolhidos).
      {
        key: "adLabel",
        kind: "text",
        label: "Rótulo do anúncio no meio do texto",
      },
    ],
    group: "blog",
    label: "Conteúdo do post",
    render: (p, ctx) => {
      const post = ctx.current.post;
      const blocks = post?.blocks ?? [];
      // A regra do post (se ele tem uma), senão a de todos os posts, senão o padrão do template (estes campos).
      const rule = postAdsRule(ctx.site, post, {
        count: p.adCount,
        every: p.adEvery,
        side: p.adSide === "yes",
      });
      // Anúncios de dentro do post têm mídias próprias; sem nenhuma, o espaço (e o rótulo) não aparece no site.
      const has = (k: "postInline" | "postSide") =>
        ctx.mode === "edit" || postAdHasMedia(ctx.site, k);
      const slots =
        adsEnabled(ctx) && has("postInline")
          ? inTextAdSlots(blocks, rule.count, rule.every)
          : [];
      // Anúncio no meio de um bloco de texto: o próprio texto o desenha entre os parágrafos (o bloco continua um só,
      // e editar o texto no canvas edita o texto inteiro, que é o que está gravado).
      const withAds = (b: Block, i: number): Block => {
        const inside = slots.flatMap((s, offset) =>
          s.block === i && s.para !== undefined
            ? [{ after: s.para, offset }]
            : []
        );
        return inside.length
          ? {
              ...b,
              props: { ...b.props, inTextAds: inside, inTextLabel: p.adLabel },
            }
          : b;
      };
      const cover = contentShowsCover(ctx.site, post, p.metaCover);
      // "Subtítulo, depois a foto": o subtítulo do começo do texto aparece em cima da foto. Entra no fim do quadro da
      // capa (o CSS o desenha em cima) e fica escondido no texto: nenhum item muda de posição no bloco, e os estilos
      // de item do editor continuam nos mesmos elementos. Ver `blocks/post-lead.ts`.
      const lead =
        p.order === "lead" &&
        cover &&
        (p.showMeta !== "yes" || showPostCover(post))
          ? postLead(post)
          : null;
      const leadBox = lead ? (
        <div className="sb-container sb-text sb-post-lead">
          <Paragraphs breaks={lead.breaks} text={lead.lead} />
        </div>
      ) : null;
      const metaClass = lead ? "sb-post-meta sb-lead-up" : "sb-post-meta";
      const shown = (b: Block, i: number): Block => {
        const out = withAds(b, i);
        return i === 0 && lead
          ? { ...out, props: { ...out.props, leadMoved: true } }
          : out;
      };
      return (
        <div
          className="sb-post-content"
          // Alinhamento do texto do post (modal do post); sem escolha, justificado.
          data-align={post?.textAlign ?? "justify"}
        >
          {p.showMeta === "yes" ? (
            <div className={metaClass}>
              <PostMeta cover={cover} ctx={ctx} />
              {leadBox}
            </div>
          ) : cover && post ? (
            // Sem categoria e data, a capa vem sozinha no topo.
            <div className={metaClass}>
              <Img alt={post.title} src={post.coverImage} />
              {leadBox}
            </div>
          ) : null}
          {post && rule.side && adsEnabled(ctx) && has("postSide") ? (
            <div className="sb-post-adside">
              <AdBox
                ctx={ctx}
                items={[]}
                label="Publicidade"
                link=""
                seconds={6}
                size="square"
                slot="postSide"
              />
            </div>
          ) : null}
          {blocks.map((b, i) => {
            const after = slots.findIndex(
              s => s.block === i && s.para === undefined
            );
            return (
              <Fragment key={b.id}>
                {ctx.renderBlocks([shown(b, i)])}
                {after >= 0 ? (
                  <InTextAd ctx={ctx} label={p.adLabel} offset={after} />
                ) : null}
              </Fragment>
            );
          })}
        </div>
      );
    },
    type: "postContent",
  }
);

/** A barra lateral mostra métricas? `auto`: no Portal de Notícias sim (mais lidos), nos outros temas a busca. */
const sidebarShowsMetrics = (content: string, ctx: RenderContext) =>
  content === "metrics" ||
  (content === "auto" && ctx.site.theme.variant === "portal");

const sidebarBanner = defineBlock(
  z.object({
    buttonLabel: str("Pesquisar"),
    categoriesTitle: str("Categorias"),
    /** O que a lateral mostra: métricas do site (mais lidos…) ou busca + categorias. */
    content: z
      .enum(["auto", "metrics", "search"])
      .default("auto")
      .catch("auto"),
    image: str(),
    metric: metricSchema,
    metricLimit: z.coerce.number().min(1).max(10).default(5).catch(5),
    metricPeriod: periodSchema,
    metricTitle: str("Mais lidos"),
    placeholder: str("Digite aqui..."),
    selectLabel: str("Selecionar categoria"),
    url: str("#"),
  }),
  {
    fields: [
      {
        customLabel: "Automático (Portal: métricas; outros: busca)",
        key: "content",
        kind: "select",
        label: "O que a lateral mostra",
        options: [
          { label: "Métricas do site (mais lidos…)", value: "metrics" },
          { label: "Busca e categorias", value: "search" },
        ],
      },
      { key: "metricTitle", kind: "text", label: "Métricas: título" },
      {
        key: "metric",
        kind: "select",
        label: "Métricas: o que listar",
        options: METRIC_OPTIONS,
      },
      {
        key: "metricPeriod",
        kind: "select",
        label: "Métricas: período",
        options: PERIOD_OPTIONS,
      },
      {
        key: "metricLimit",
        kind: "number",
        label: "Métricas: quantidade (1–10)",
      },
      { key: "placeholder", kind: "text", label: "Busca: texto do campo" },
      { key: "buttonLabel", kind: "text", label: "Busca: texto do botão" },
      {
        key: "categoriesTitle",
        kind: "text",
        label: "Busca: título das categorias",
      },
      {
        key: "selectLabel",
        kind: "text",
        label: "Busca: texto do seletor de categoria",
      },
      { key: "image", kind: "image", label: "Banner" },
      { key: "url", kind: "url", label: "Link" },
    ],
    group: "blog",
    label: "Barra lateral (métricas ou busca + banner)",
    render: (p, ctx) =>
      sidebarShowsMetrics(p.content, ctx) ? (
        <aside className="sb-sidebar sb-sidebar-metrics">
          {p.metricTitle ? <h4>{p.metricTitle}</h4> : null}
          <MetricList
            ctx={ctx}
            limit={p.metricLimit}
            metric={p.metric}
            period={p.metricPeriod}
            // O post aberto não entra na lista dele mesmo.
            pool={visiblePosts(ctx.site, ctx.mode).filter(
              x => x.id !== ctx.current.post?.id
            )}
          />
          {p.image ? (
            <a href={safeUrl(p.url)}>
              <Img src={p.image} />
            </a>
          ) : null}
        </aside>
      ) : (
        <aside className="sb-sidebar">
          <form
            action={href(ctx, "/pesquisa/")}
            className="sb-filter"
            method="get"
          >
            <input name="q" placeholder={p.placeholder} type="search" />
            <button className="sb-btn sb-btn-primary" type="submit">
              {p.buttonLabel}
            </button>
          </form>
          <h4>{p.categoriesTitle}</h4>
          <form action={href(ctx, "/pesquisa/")} method="get">
            <select className="sb-select" name="category">
              <option value="">{p.selectLabel}</option>
              {ctx.site.categories.map(c => (
                <option key={c.id} value={c.slug}>
                  {c.name}
                </option>
              ))}
            </select>
          </form>
          {p.image ? (
            <a href={safeUrl(p.url)}>
              <Img src={p.image} />
            </a>
          ) : null}
        </aside>
      ),
    type: "sidebarBanner",
  }
);

const SHARE_NETWORKS = ["facebook", "twitter", "linkedin"] as const;

const postShare = defineBlock(
  z.object({ label: str("Compartilhar este Post:") }),
  {
    fields: [{ key: "label", kind: "text", label: "Texto" }],
    group: "blog",
    label: "Compartilhar post",
    // O link de cada rede é montado no clique (`nav-runtime`), com o endereço da página aberta.
    render: (p, ctx) =>
      ctx.current.post ? (
        <div className="sb-container sb-share">
          {p.label ? <span>{p.label}</span> : null}
          <div>
            {SHARE_NETWORKS.map(n => (
              <button
                aria-label={`Compartilhar no ${n === "twitter" ? "X" : n}`}
                data-share={n}
                key={n}
                type="button"
              >
                <ShareIcon network={n} />
              </button>
            ))}
          </div>
        </div>
      ) : null,
    type: "postShare",
  }
);

function ShareIcon({ network }: { network: (typeof SHARE_NETWORKS)[number] }) {
  if (network === "linkedin")
    return (
      <svg aria-hidden="true" fill="currentColor" viewBox="0 0 448 512">
        <path d="M416 32H31.9C14.3 32 0 46.5 0 64.3v383.4C0 465.5 14.3 480 31.9 480H416c17.6 0 32-14.5 32-32.3V64.3c0-17.8-14.4-32.3-32-32.3zM135.4 416H69V202.2h66.5V416zm-33.2-243c-21.3 0-38.5-17.3-38.5-38.5S80.9 96 102.2 96c21.2 0 38.5 17.3 38.5 38.5 0 21.3-17.2 38.5-38.5 38.5zm282.1 243h-66.4V312c0-24.8-.5-56.7-34.5-56.7-34.6 0-39.9 27-39.9 54.9V416h-66.4V202.2h63.7v29.2h.9c8.9-16.8 30.6-34.5 62.9-34.5 67.2 0 79.7 44.3 79.7 101.9V416z" />
      </svg>
    );
  if (network === "twitter")
    return (
      <svg aria-hidden="true" fill="currentColor" viewBox="0 0 512 512">
        <path d="M459.37 151.716c.325 4.548.325 9.097.325 13.645 0 138.72-105.583 298.558-298.558 298.558-59.452 0-114.68-17.219-161.137-47.106 8.447.974 16.568 1.299 25.34 1.299 49.055 0 94.213-16.568 130.274-44.832-46.132-.975-84.792-31.188-98.112-72.772 6.498.974 12.995 1.624 19.818 1.624 9.421 0 18.843-1.3 27.614-3.573-48.081-9.747-84.143-51.98-84.143-102.985v-1.299c13.969 7.797 30.214 12.67 47.431 13.319-28.264-18.843-46.781-51.005-46.781-87.391 0-19.492 5.197-37.36 14.294-52.954 51.655 63.675 129.3 105.258 216.365 109.807-1.624-7.797-2.599-15.918-2.599-24.04 0-57.828 46.782-104.934 104.934-104.934 30.213 0 57.502 12.67 76.67 33.137 23.715-4.548 46.456-13.32 66.599-25.34-7.798 24.366-24.366 44.833-46.132 57.827 21.117-2.273 41.584-8.122 60.426-16.243-14.292 20.791-32.161 39.308-52.628 54.253z" />
      </svg>
    );
  return (
    <svg aria-hidden="true" fill="currentColor" viewBox="0 0 512 512">
      <path d="M504 256C504 119 393 8 256 8S8 119 8 256c0 123.78 90.69 226.38 209.25 245V327.69h-63V256h63v-54.64c0-62.15 37-96.48 93.67-96.48 27.14 0 55.52 4.84 55.52 4.84v61h-31.28c-30.8 0-40.41 19.12-40.41 38.73V256h68.78l-11 71.69h-57.78V501C413.31 482.38 504 379.78 504 256z" />
    </svg>
  );
}

const postNav = defineBlock(
  z.object({ nextLabel: str("Próximo"), prevLabel: str("Anterior") }),
  {
    fields: [
      { key: "prevLabel", kind: "text", label: "Texto do anterior" },
      { key: "nextLabel", kind: "text", label: "Texto do próximo" },
    ],
    group: "blog",
    label: "Post anterior / próximo",
    // Anterior = o post publicado logo antes deste; próximo = o logo depois.
    render: (p, ctx) => {
      const post = ctx.current.post;
      if (!post) return null;
      const posts = visiblePosts(ctx.site, ctx.mode);
      const i = posts.findIndex(x => x.id === post.id);
      const prev = i >= 0 ? posts[i + 1] : undefined;
      const next = i > 0 ? posts[i - 1] : undefined;
      return (
        <nav className="sb-container sb-post-nav">
          {prev ? (
            <a className="sb-post-nav-prev" href={href(ctx, postPath(prev))}>
              <i aria-hidden="true">←</i>
              <span>
                <small>{p.prevLabel}</small>
                <b>{prev.title}</b>
              </span>
            </a>
          ) : (
            <span />
          )}
          {next ? (
            <a className="sb-post-nav-next" href={href(ctx, postPath(next))}>
              <span>
                <small>{p.nextLabel}</small>
                <b>{next.title}</b>
              </span>
              <i aria-hidden="true">→</i>
            </a>
          ) : null}
        </nav>
      );
    },
    type: "postNav",
  }
);

/** Contêiner de duas colunas: filho 0 = principal, filho 1 = lateral. */
const twoColumns = defineBlock(z.object({}), {
  fields: [],
  group: "layout",
  label: "Duas colunas",
  render: (_p, _ctx, children) => (
    <div className="sb-container sb-two-cols">
      <div className="sb-col-main">{children[0]}</div>
      <div className="sb-col-side">{children[1]}</div>
    </div>
  ),
  type: "twoColumns",
});

const linkCards = defineBlock(
  z.object({
    items: z
      .array(z.object({ image: str(), name: str(), url: str("#") }))
      .default([]),
    title: str("Nossos blogs"),
  }),
  {
    fields: [
      { key: "title", kind: "text", label: "Título" },
      {
        itemFields: [
          { key: "name", kind: "text", label: "Nome" },
          { key: "url", kind: "url", label: "Link" },
          { key: "image", kind: "image", label: "Imagem" },
        ],
        key: "items",
        kind: "list",
        label: "Itens",
      },
    ],
    group: "content",
    label: "Cards de links externos",
    render: p => (
      <section className="sb-container">
        {p.title ? <h2>{p.title}</h2> : null}
        <div className="sb-link-cards">
          {p.items.map(i => (
            <a
              className="sb-card sb-link-card"
              href={safeUrl(i.url)}
              key={i.name}
            >
              <Img src={i.image} />
              <span className="sb-cat-head">
                <span>{i.name}</span>
                <b aria-hidden="true">↗</b>
              </span>
            </a>
          ))}
        </div>
      </section>
    ),
    type: "linkCards",
  }
);

const socialIcons = defineBlock(
  z.object({
    items: z.array(z.object({ label: str(), url: str("#") })).default([]),
  }),
  {
    fields: [
      {
        itemFields: [
          {
            key: "label",
            kind: "text",
            label: "Rede (Instagram, YouTube, X…)",
          },
          { key: "url", kind: "url", label: "Link" },
        ],
        key: "items",
        kind: "list",
        label: "Redes",
      },
    ],
    group: "content",
    label: "Ícones de redes sociais",
    render: p => (
      <div className="sb-container sb-social-row">
        {p.items.map(i => (
          <a
            aria-label={i.label}
            href={safeUrl(i.url)}
            key={i.label + i.url}
            title={i.label}
          >
            <SocialIcon label={i.label} />
          </a>
        ))}
      </div>
    ),
    type: "socialIcons",
  }
);

export const blockDefinitions: BlockDefinition[] = [
  socialIcons,
  header,
  footer,
  whatsappFloat,
  hero,
  heading,
  text,
  postItem,
  image,
  button,
  videoGrid,
  channelVideos,
  categoryGrid,
  stats,
  cardGrid,
  featuredPost,
  testimonials,
  splitSection,
  postExplorer,
  postList,
  newsFront,
  newsFeed,
  shortVideos,
  ...portalHubBlocks,
  ...columnistBlocks,
  ...centralBlocks,
  ...marketplaceBlocks,
  ...margemBlocks,
  ...universoBlocks,
  ...patrimonialBlocks,
  ...motoristaBlocks,
  ...areaflixBlocks,
  ...seopackBlocks,
  ...resolvitBlocks,
  ...zyrionBlocks,
  ...zyrionHomeBlocks,
  ...zyrionPageBlocks,
  ...holofoteBlocks,
  ...diarioBlocks,
  ...diarioPageBlocks,
  ...pousadaBlocks,
  ...igrejaBlocks,
  ...igrejaPageBlocks,
  ...sautBlocks,
  ...sorveteriaBlocks,
  ...fundacaoBlocks,
  ...fundacaoPageBlocks,
  ...holofotePageBlocks,
  ...seguidoresBlocks,
  ...raizBlocks,
  ...simBlocks,
  ...simPageBlocks,
  ...pagatgBlocks,
  ...outroladoBlocks,
  ...ebookBlocks,
  ...habilidadesBlocks,
  ...presetsBlocks,
  ...instafanBlocks,
  ...vslmilionarioBlocks,
  ...gatilhosBlocks,
  ...corteBlocks,
  ...viralpackBlocks,
  ...consultoriaBlocks,
  ...granaBlocks,
  ...atlasBlocks,
  ...adBlocks,
  ...metricBlocks,
  // Catálogo de elementos prontos (painel "Elementos").
  ...kitBlocks,
  kitSocialIcons,
  kitWhatsapp,
  ...scrollTopBlocks,
  ...shapeBlocks,
  ...graphicsBlocks,
  ...chartBlocks,
  ...frameBlocks,
  newsSection,
  categoryHeader,
  categorySearch,
  postHeader,
  postContent,
  postShare,
  postNav,
  sidebarBanner,
  twoColumns,
  linkCards,
];
