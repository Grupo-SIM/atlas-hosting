import { type CSSProperties, Fragment, type ReactNode } from "react";
import { adSpaceGrows, isTextAdSpace, textAdSeat } from "../blocks/ad-space.js";
import { aiPageCss } from "../blocks/ai-section.js";
import { visiblePosts } from "../blocks/helpers.js";
import { coverFocusCss } from "../blocks/post-cover.js";
import { getBlockDefinition } from "../blocks/registry.js";
import type { RenderContext } from "../blocks/types.js";
import {
  altCss,
  altOptionsOf,
  colorModeCss,
  colorModeOf,
  colorModeRuntime,
  inlineAltCss,
  TOGGLE_HTML,
} from "../model/color-mode.js";
import { fxCss, fxRuntimeData } from "../model/fx.js";
import { BLOCK_ANCHOR, type Block, type Site } from "../model/index.js";
import { cleanLinks } from "../model/links.js";
import { cleanSeats } from "../model/seat.js";
import {
  cleanStyle,
  colorsCss,
  deviceStylesCss,
  ELEMENT_PATH,
  elementStylesCss,
  gradientPaintCss,
  HEX_RING,
  hideCss,
  hoverCss,
  inheritedCss,
  layeredKeys,
  maskCss,
  translateCss,
} from "../model/style.js";
import { areaflixCss, areaflixVars, isAreaflix } from "./areaflix.js";
import { atlasCss, atlasVars, isAtlas } from "./atlas.js";
import { centralCss, centralVars, isCentral } from "./central.js";
import {
  consultoriaCss,
  consultoriaVars,
  isConsultoria,
} from "./consultoria.js";
import { corteCss, corteVars, isCorte } from "./corte.js";
import { diarioCss, diarioVars, isDiario } from "./diario.js";
import { FlowFit } from "./FlowFit.js";
import { FxRuntime } from "./FxRuntime.js";
import { customFonts, fontFaceCss, fontStylesheet } from "./fonts.js";
import { fundacaoCss, fundacaoVars, isFundacao } from "./fundacao.js";
import { gatilhosCss, gatilhosVars, isGatilhos } from "./gatilhos.js";
import { granaCss, granaVars, isGrana } from "./grana.js";
import {
  habilidadesCss,
  habilidadesVars,
  isHabilidades,
} from "./habilidades.js";
import { holofoteCss, holofoteVars, isHolofote } from "./holofote.js";
import { elementIds } from "./ids-runtime.js";
import { igrejaCss, igrejaVars, isIgreja } from "./igreja.js";
import { instafanCss, instafanVars, isInstafan } from "./instafan.js";
import { isJournal, journalCss, journalVars } from "./journal.js";
import { isMagma, magmaCss, magmaVars } from "./magma.js";
import { isMargem, margemCss, margemVars } from "./margem.js";
import {
  isMarketplace,
  marketplaceCss,
  marketplaceVars,
} from "./marketplace.js";
import type { SiteMetrics } from "./metrics.js";
import { isMotorista, motoristaCss, motoristaVars } from "./motorista.js";
import { isOutroLado, outroladoCss, outroladoVars } from "./outrolado.js";
import { isPagaTg, pagatgCss, pagatgVars } from "./pagatg.js";
import { pageCount, pagerItems, pagingOf } from "./pager.js";
import {
  isPatrimonial,
  patrimonialCss,
  patrimonialVars,
} from "./patrimonial.js";
import { isPortal, portalCss, portalVars } from "./portal.js";
import { blockPostSource, withPostSource } from "./post-source.js";
import { isPousada, pousadaCss, pousadaVars } from "./pousada.js";
import { isPresets, presetsCss, presetsVars } from "./presets.js";
import { canvasCss } from "./preview-css.js";
import { isRaiz, raizCss, raizVars } from "./raiz.js";
import { isResolvit, resolvitCss, resolvitVars } from "./resolvit.js";
import { type Route, resolveRoute } from "./routes.js";
import { SeatFit } from "./SeatFit.js";
import { isSaut, sautCss, sautVars } from "./saut.js";
import {
  isSeguidores,
  seguidoresCss,
  seguidoresOwnCss,
  seguidoresVars,
} from "./seguidores.js";
import { isSeopack, seopackCss, seopackVars } from "./seopack.js";
import { isSim, simCss, simVars } from "./sim.js";
import { isSorveteria, sorveteriaCss, sorveteriaVars } from "./sorveteria.js";
import { isSpy, spyCss } from "./spyhacker.js";
import { siteCss, themeVars } from "./styles.js";
import { isUniverso, universoCss, universoVars } from "./universo.js";
import { isViralpack, viralpackCss, viralpackVars } from "./viralpack.js";
import {
  isVslMilionario,
  vslmilionarioCss,
  vslmilionarioVars,
} from "./vslmilionario.js";
import { isZyrion, zyrionCss, zyrionVars } from "./zyrion.js";

export interface SiteRendererProps {
  /** Prefixo das URLs internas; vazio quando o site roda na raiz do domínio. */
  basePath?: string;
  mode?: "edit" | "view";
  /** O HTML publicado liga os efeitos com um script inline; aí o componente cliente não é necessário. */
  skipFxRuntime?: boolean;
  /**
   * O CSS base (`siteBaseCss`) vai num arquivo à parte, ligado no `<head>` do HTML publicado: sem o `<style>` de
   * ~150 KB repetido em cada página.
   */
  externalCss?: boolean;
  /** Força o layout de tela estreita (preview de celular/tablet no editor, onde a media query não enxerga o quadro). */
  narrow?: boolean;
  /**
   * Preview do editor dentro de uma moldura com `container: sbf / inline-size`: as `@media` de largura viram
   * `@container` dela (ver `preview-css.ts`), então o layout segue a largura do aparelho, como o site no ar.
   */
  frameQueries?: boolean;
  /** Caminho dentro do site (`/`, `/blogs/`…). */
  path: string;
  /** Miniatura reduzida (galeria, "Meus sites"): iframes de vídeo/site saem sem player. */
  thumbnail?: boolean;
  /**
   * Sem o CSS do Google Fonts nem as fontes enviadas (cai na fonte do sistema). Para miniaturas bem pequenas: o
   * `<link rel="stylesheet">` no corpo da página bloqueia a renderização até chegar, e a 30% de escala ninguém
   * distingue a fonte. As imagens pré-geradas da galeria de templates não usam isto (saem com a fonte certa).
   */
  skipFonts?: boolean;
  query?: Record<string, string>;
  site: Site;
  /** Ranking dos posts por métrica (ex.: mais lidos), lido pelo Atlas; sem isto os blocos usam os mais recentes. */
  metrics?: SiteMetrics;
}

function layoutFor(site: Site, route: Route): Block[] {
  switch (route.kind) {
    case "page":
      return route.page.blocks;
    case "post":
      return site.postLayout;
    case "category":
      return site.categoryLayout;
    default:
      return [];
  }
}

/** Hash curto (FNV-1a) do CSS de uma variante: nome estável do `<style href>` compartilhado entre miniaturas. */
export function cssKey(css: string): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < css.length; i++) {
    h ^= css.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return (h >>> 0).toString(36);
}

const originsCache = new WeakMap<Site, string[]>();

/**
 * Templates de origem dos elementos salvos de outro template usados no site (sem repetir). Uma vez por site: a
 * publicação desenha todas as páginas com o mesmo objeto (o site é imutável).
 */
export function originsOf(site: Site): string[] {
  const hit = originsCache.get(site);
  if (hit) return hit;
  const out = new Set<string>();
  const walk = (blocks: Block[]) => {
    for (const b of blocks) {
      if (b.origin && b.origin !== site.theme.variant) out.add(b.origin);
      walk(b.children ?? []);
    }
  };
  walk(site.header);
  walk(site.footer);
  walk(site.postLayout);
  walk(site.categoryLayout);
  for (const p of site.pages) walk(p.blocks);
  for (const p of site.posts) walk(p.blocks);
  const list = [...out];
  originsCache.set(site, list);
  return list;
}

/**
 * CSS do template de origem de cada elemento salvo de outro template, valendo só dentro dele: as regras da raiz do
 * template de origem (`.sb.sb-pt …`) passam a valer em `[data-sb-origin="portal"] …`, e as variáveis do template
 * vão no próprio bloco. As cores seguem o tema do site onde o elemento está.
 */
export function originCss(site: Site): string {
  let css = "";
  for (const origin of originsOf(site)) {
    const look = lookOf({ ...site.theme, variant: origin });
    if (!look.css) continue;
    const scope = `[data-sb-origin="${origin}"]`;
    let scoped = look.css;
    for (const cls of look.classes) {
      const esc = cls.replace(/[-]/g, "\\-");
      scoped = scoped
        .replace(new RegExp(`\\.sb\\.${esc}(?![\\w-])`, "g"), `.sb ${scope}`)
        .replace(new RegExp(`\\.${esc}(?![\\w-])`, "g"), scope);
    }
    const vars = Object.entries(look.vars)
      .map(([k, v]) => `${k}:${v}`)
      .join(";");
    css += `${vars ? `.sb ${scope}{${vars}}` : ""}${scoped}`;
  }
  return css;
}

/**
 * Visual próprio do template (`theme.variant`): as classes da raiz, as variáveis de CSS e o CSS da variante. Serve
 * ao site inteiro e aos elementos salvos de outro template (`block.origin`), que levam o visual de onde vieram.
 */
export function lookOf(theme: Record<string, string>): {
  central: boolean;
  classes: string[];
  css: string;
  journal: boolean;
  vars: Record<string, string>;
} {
  const journal = isJournal(theme);
  const portal = isPortal(theme);
  const spy = isSpy(theme);
  const central = isCentral(theme);
  const market = isMarketplace(theme);
  const margem = isMargem(theme);
  const magma = isMagma(theme);
  const patrimonial = isPatrimonial(theme);
  const motorista = isMotorista(theme);
  const areaflix = isAreaflix(theme);
  const resolvit = isResolvit(theme);
  const zyrion = isZyrion(theme);
  const seguidores = isSeguidores(theme);
  const raiz = isRaiz(theme);
  const holofote = isHolofote(theme);
  const sim = isSim(theme);
  const pagatg = isPagaTg(theme);
  const outrolado = isOutroLado(theme);
  const habilidades = isHabilidades(theme);
  const presets = isPresets(theme);
  const instafan = isInstafan(theme);
  const seopack = isSeopack(theme);
  const atlas = isAtlas(theme);
  const vslmilionario = isVslMilionario(theme);
  const gatilhos = isGatilhos(theme);
  const corte = isCorte(theme);
  const viralpack = isViralpack(theme);
  const consultoria = isConsultoria(theme);
  const diario = isDiario(theme);
  const grana = isGrana(theme);
  const universo = isUniverso(theme);
  const pousada = isPousada(theme);
  const igreja = isIgreja(theme);
  const saut = isSaut(theme);
  const sorveteria = isSorveteria(theme);
  const fundacao = isFundacao(theme);

  // CSS da variante do template (além do base): a primeira que valer, na mesma ordem de antes.
  const variants: [boolean, string][] = [
    [fundacao, fundacaoCss],
    [igreja, igrejaCss],
    [pousada, pousada ? pousadaCss(theme) : ""],
    [saut, sautCss],
    [sorveteria, sorveteriaCss],
    [universo, universoCss],
    [atlas, atlasCss],
    [diario, diarioCss],
    [grana, granaCss],
    [consultoria, consultoriaCss],
    [viralpack, viralpackCss],
    [corte, corteCss],
    [gatilhos, gatilhosCss],
    [resolvit, resolvitCss],
    [seopack, seopackCss],
    [instafan, instafanCss],
    [presets, presetsCss],
    [habilidades, habilidadesCss],
    [outrolado, outroladoCss],
    [pagatg, pagatgCss],
    [sim, simCss],
    [holofote, holofoteCss],
    [raiz, raizCss],
    [zyrion, zyrionCss],
    [journal, journalCss],
    [portal, portalCss],
    [spy, spyCss],
    [central, centralCss],
    [market, marketplaceCss],
    [margem, margemCss],
    [magma, magmaCss],
    [seguidores, seguidoresCss + seguidoresOwnCss],
    [areaflix, areaflixCss],
    [patrimonial, patrimonialCss],
    [motorista, motoristaCss],
    [vslmilionario, vslmilionarioCss],
  ];
  const variantCss = variants.find(([on]) => on)?.[1] ?? "";
  const classes = [
    journal ? "sb-j" : "",
    portal ? "sb-pt" : "",
    spy ? "sb-sh" : "",
    central ? "sb-ct" : "",
    market ? "sb-mk" : "",
    margem ? "sb-mg" : "",
    magma ? "sb-mm" : "",
    patrimonial ? "sb-cp" : "",
    motorista ? "sb-cm" : "",
    areaflix ? "sb-af" : "",
    resolvit ? "sb-rv" : "",
    zyrion ? "sb-zy" : "",
    seguidores ? "sb-sg" : "",
    raiz ? "sb-mr" : "",
    holofote ? "sb-hf" : "",
    sim ? "sb-si" : "",
    pagatg ? "sb-pg" : "",
    outrolado ? "sb-ol" : "",
    habilidades ? "sb-hc" : "",
    presets ? "sb-p7" : "",
    instafan ? "sb-if" : "",
    seopack ? "sb-sp" : "",
    atlas ? "sb-at" : "",
    vslmilionario ? "sb-vm" : "",
    gatilhos ? "sb-gm" : "",
    corte ? "sb-ac" : "",
    viralpack ? "sb-vp" : "",
    consultoria ? "sb-cf" : "",
    diario ? "sb-dd" : "",
    grana ? "sb-gh" : "",
    universo ? "sb-uv" : "",
    pousada ? "sb-vv" : "",
    igreja ? "sb-cv" : "",
    saut ? "sb-sa" : "",
    sorveteria ? "sb-fr" : "",
    fundacao ? "sb-sv" : "",
  ].filter(Boolean) as string[];
  const vars = {
    ...themeVars(theme),
    ...(journal ? journalVars(theme) : {}),
    ...(portal ? portalVars(theme) : {}),
    ...(central ? centralVars(theme) : {}),
    ...(market ? marketplaceVars(theme) : {}),
    ...(margem ? margemVars(theme) : {}),
    ...(magma ? magmaVars(theme) : {}),
    ...(patrimonial ? patrimonialVars(theme) : {}),
    ...(motorista ? motoristaVars(theme) : {}),
    ...(areaflix ? areaflixVars(theme) : {}),
    ...(resolvit ? resolvitVars(theme) : {}),
    ...(zyrion ? zyrionVars(theme) : {}),
    ...(seguidores ? seguidoresVars(theme) : {}),
    ...(raiz ? raizVars(theme) : {}),
    ...(holofote ? holofoteVars(theme) : {}),
    ...(sim ? simVars(theme) : {}),
    ...(pagatg ? pagatgVars(theme) : {}),
    ...(outrolado ? outroladoVars(theme) : {}),
    ...(habilidades ? habilidadesVars(theme) : {}),
    ...(presets ? presetsVars(theme) : {}),
    ...(instafan ? instafanVars(theme) : {}),
    ...(seopack ? seopackVars(theme) : {}),
    ...(atlas ? atlasVars(theme) : {}),
    ...(vslmilionario ? vslmilionarioVars(theme) : {}),
    ...(gatilhos ? gatilhosVars(theme) : {}),
    ...(corte ? corteVars(theme) : {}),
    ...(viralpack ? viralpackVars(theme) : {}),
    ...(consultoria ? consultoriaVars(theme) : {}),
    ...(diario ? diarioVars(theme) : {}),
    ...(grana ? granaVars(theme) : {}),
    ...(universo ? universoVars(theme) : {}),
    ...(pousada ? pousadaVars(theme) : {}),
    ...(igreja ? igrejaVars(theme) : {}),
    ...(saut ? sautVars(theme) : {}),
    ...(sorveteria ? sorveteriaVars(theme) : {}),
    ...(fundacao ? fundacaoVars(theme) : {}),
  } as Record<string, string>;
  return { central, classes, css: variantCss, journal, vars };
}
/**
 * CSS base do site: fontes enviadas, blocos e visual do template (e dos elementos de outro template). É o mesmo em
 * todas as páginas do site — o HTML publicado o leva num arquivo só (`externalCss`).
 */
export function siteBaseCss(site: Site): string {
  const css =
    fontFaceCss(customFonts(site.theme)) +
    siteCss +
    lookOf(site.theme).css +
    originCss(site) +
    aiPageCss(site.theme);
  // Site com os dois modos de cor: a camada do outro modo vai no mesmo arquivo, logo depois.
  return colorModeOf(site.theme)
    ? css + altCss(css, altOptionsOf(site.theme))
    : css;
}

export function SiteRenderer({
  basePath = "",
  externalCss = false,
  frameQueries = false,
  metrics,
  mode = "view",
  narrow = false,
  path,
  query = {},
  site,
  skipFonts = false,
  skipFxRuntime = false,
  thumbnail = false,
}: SiteRendererProps) {
  const route = resolveRoute(site, path, mode);
  const fonts = skipFonts ? "" : fontStylesheet(site, originsOf(site));
  const notFoundPage =
    route.kind === "notFound"
      ? site.pages.find(p => p.slug === "404")
      : undefined;
  const wide =
    route.kind === "category" ||
    (route.kind === "page" && route.page.wide === true);
  const prose = route.kind === "page" && route.page.prose === true;
  const bare = route.kind === "page" && route.page.bare === true;
  const look = lookOf(site.theme);
  const { central, journal } = look;

  // Modo claro/escuro (`model/color-mode.ts`): o CSS ganha a camada do outro modo (não nas miniaturas).
  const colorMode = thumbnail ? "" : colorModeOf(site.theme);
  const alt = colorMode ? altOptionsOf(site.theme) : undefined;
  const forFrame = (text: string) =>
    canvasCss(text, { alt, frameQueries, mode });
  const ctx: RenderContext = {
    alt,
    basePath,
    current: {
      category: route.kind === "category" ? route.category : undefined,
      post: route.kind === "post" ? route.post : undefined,
    },
    frameQueries,
    metrics,
    mode,
    path,
    query,
    renderBlocks: blocks => renderBlocks(blocks, ctx),
    site,
    thumbnail,
  };

  const variantCss = look.css + originCss(site) + aiPageCss(site.theme);
  const fontFaces = skipFonts ? "" : fontFaceCss(customFonts(site.theme));

  return (
    <div
      className={[
        "sb",
        // Editor: o que está oculto num aparelho (`hideCss`) continua no canvas, apagado.
        mode === "edit" ? "sb-edit" : "",
        // Fonte escolhida para o site inteiro: vale também onde o template tinha fonte própria (menu, botões…).
        site.theme.fontAll === "on" ? "sb-font-all" : "",
        narrow ? "sb-narrow" : "",
        wide ? "sb-wide" : "",
        prose ? "sb-prose" : "",
        journal ? "sb-j" : "",
        (journal || central) && bare ? "sb-bare" : "",
        ...look.classes.filter(c => c !== "sb-j"),
      ]
        .filter(Boolean)
        .join(" ")}
      style={
        {
          ...look.vars,
        } as CSSProperties
      }
    >
      {thumbnail ? (
        <>
          {/* Miniatura: o CSS base e o da variante vão em <style href precedence>, que o React coloca uma vez só
              no documento mesmo com dezenas de miniaturas (antes cada cartão carregava ~70 KB do mesmo CSS). */}
          <style href="sb-base" precedence="sb">
            {siteCss}
          </style>
          {variantCss ? (
            <style href={`sb-v-${cssKey(variantCss)}`} precedence="sb">
              {variantCss}
            </style>
          ) : null}
          {fontFaces ? <style>{fontFaces}</style> : null}
        </>
      ) : externalCss ? null : (
        <style>{forFrame(fontFaces + siteCss + variantCss)}</style>
      )}
      {/* Cor do site inteiro (tema) e desta página: antes dos blocos, que vencem com a cor própria deles. Na
          miniatura não (várias miniaturas dividem a página e a regra de uma pintaria as outras). */}
      {(() => {
        if (thumbnail) return null;
        const own =
          colorsCss(".sb", { bg: site.theme.allBg, text: site.theme.allText }) +
          colorsCss(
            ".sb",
            route.kind === "page" ? route.page.colors : undefined
          );
        return own ? <style>{forFrame(own)}</style> : null;
      })()}
      {colorMode ? <style>{colorModeCss(site.theme, look.vars)}</style> : null}
      {/* Ponto escolhido da capa de cada post (cartões de outra proporção): ver `coverFocusCss`. */}
      {(() => {
        const focus = coverFocusCss(site);
        return focus ? <style>{focus}</style> : null;
      })()}
      {fonts ? <link href={fonts} rel="stylesheet" /> : null}
      {bare ? null : renderBlocks(site.header, ctx)}
      <main>
        {route.kind === "notFound" && notFoundPage ? (
          renderBlocks(notFoundPage.blocks, ctx)
        ) : route.kind === "notFound" ? (
          <div className="sb-container sb-align-center">
            <h1>Página não encontrada</h1>
            <a className="sb-link" href={basePath || "/"}>
              Voltar para a home
            </a>
          </div>
        ) : (
          renderBlocks(layoutFor(site, route), ctx)
        )}
      </main>
      {bare ? null : renderBlocks(site.footer, ctx)}
      {mode === "view" && colorMode === "both" ? (
        <button
          aria-label="Mudar o modo de cor"
          className="sb-cm-btn"
          // biome-ignore lint/security/noDangerouslySetInnerHtml: ícones fixos do sol e da lua (TOGGLE_HTML)
          dangerouslySetInnerHTML={{ __html: TOGGLE_HTML }}
          data-sb-color-toggle=""
          type="button"
        />
      ) : null}
      {mode === "view" && colorMode ? (
        <script
          // biome-ignore lint/security/noDangerouslySetInnerHtml: script fixo do modo de cor (só o tema entra, validado)
          dangerouslySetInnerHTML={{ __html: colorModeRuntime(site.theme) }}
        />
      ) : null}
      {mode === "view" && !skipFxRuntime ? <FxRuntime /> : null}
      {thumbnail || !hasSeats(site) ? null : <SeatFit />}
      {/* No editor os efeitos não rodam; a coluna lateral que continua sobre os blocos de baixo, sim (anúncios). */}
      {mode === "edit" && !skipFxRuntime && site.theme.variant === "portal" ? (
        <FlowFit />
      ) : null}
    </div>
  );
}

/** Algum item solto do site tem lugar próprio no tablet ou no celular? */
const hasSeats = (site: Site): boolean => {
  const any = (blocks: Block[]): boolean =>
    blocks.some(
      b => b.seats || isTextAdSpace(b) || (b.children && any(b.children))
    );
  return [
    site.header,
    site.footer,
    site.postLayout,
    site.categoryLayout,
    ...site.pages.map(p => p.blocks),
    ...site.posts.map(p => p.blocks),
  ].some(any);
};

/**
 * Tipos de bloco retirados de propósito. Sites criados antes da remoção ainda guardam o bloco nos dados;
 * em vez de "Bloco desconhecido" no editor, ele simplesmente não aparece (e some do site publicado).
 */
const REMOVED_BLOCK_TYPES = new Set(["atChat"]);

/**
 * Item solto na metade de cima do bloco: no celular e no tablet ele aparece antes do conteúdo do bloco (os de baixo,
 * depois). A ordem do HTML não muda — os estilos de elemento guardam o caminho pela posição dos filhos —, quem
 * reordena é o CSS (`.sb-free-first`, ver `renderer/styles.ts`).
 */
const isTopFree = (item: Block) => (item.place?.y ?? 100) < 50;

/**
 * Espaço aberto embaixo do original para a cópia solta recém-duplicada (`Block.reserve`): margem de baixo dele, só em
 * tela larga (no celular e no tablet o item solto já fica no fluxo do bloco).
 */
const reserveCss = (id: string, free: Block[]): string => {
  const rules = free.flatMap(item => {
    const r = item.reserve;
    if (!(r && ELEMENT_PATH.test(r.path) && Number.isFinite(r.px))) return [];
    const sel = r.path
      .split(".")
      .map(n => `>:nth-child(${Number(n)})`)
      .join("");
    return [
      `[data-block-id="${id.replace(/["<>]/g, "")}"]${sel}{margin-bottom:${Math.round(r.px)}px!important}`,
    ];
  });
  return rules.length ? `@media (min-width:861px){${rules.join("")}}` : "";
};

function renderBlocks(blocks: Block[], ctx: RenderContext): ReactNode {
  const css = (text: string) => canvasCss(text, ctx);
  return blocks.map(block => {
    if (block.hidden) return null;
    const def = getBlockDefinition(block.type);
    if (!def) {
      if (REMOVED_BLOCK_TYPES.has(block.type)) return null;
      return ctx.mode === "edit" ? (
        <div className="sb-container" key={block.id}>
          Bloco desconhecido: {block.type}
        </div>
      ) : null;
    }
    // De onde vêm os posts (`block.posts`, ou o da categoria aberta no Layout das categorias): o bloco (e o que estiver
    // dentro dele) só enxerga esses posts. O id do bloco vai junto: os espaços de anúncio dele são identificados por
    // ele (`adSpotId`).
    const src = blockPostSource(block, ctx.current.category);
    const bctx = { ...withPostSource(ctx, src), blockId: block.id };
    // Itens soltos (com `place`) ficam por cima do bloco, onde foram soltos; os outros filhos vão para o bloco.
    const kids = block.children ?? [];
    const free = kids.filter(c => c.place && !c.hidden);
    const childrenIn = (c: RenderContext) =>
      kids.filter(k => !k.place).map(child => renderBlocks([child], c));
    // Paginação dos posts ("De onde vêm os posts" → Paginação): quantas páginas os posts da origem dão.
    const paging = pagingOf(src);
    const pages = paging
      ? pageCount(visiblePosts(bctx.site, ctx.mode).length, paging.per)
      : 0;
    const fxData = fxRuntimeData(block.fx);
    const fxStyles = fxCss(block.id, block.fx, ctx.mode === "edit");
    const {
      translate: blockShift,
      height: blockHeight,
      hoverBackground,
      hoverBorderColor,
      hoverColor,
      hideOn: blockHideOn,
      icon: _icon,
      iconGap: _iconGap,
      iconPos: _iconPos,
      ...blockStyle
    } = cleanStyle(block.style) ?? {};
    const blockHide = hideCss(
      `[data-block-id="${block.id.replace(/["<>]/g, "")}"]`,
      blockHideOn
    );
    const blockHover = hoverCss(
      `[data-block-id="${block.id.replace(/["<>]/g, "")}"]`,
      { hoverBackground, hoverBorderColor, hoverColor } as Record<
        string,
        string | number
      >,
      blockStyle as Record<string, string | number>,
      true
    );
    // Texto ou borda em degradê: saem do estilo inline (lá não valem) e vão pelo CSS em camadas.
    const blockPaint = gradientPaintCss(
      `[data-block-id="${block.id.replace(/["<>]/g, "")}"]`,
      blockStyle,
      true
    );
    for (const k of layeredKeys(blockStyle, false))
      delete (blockStyle as Record<string, unknown>)[k];
    // Altura do bloco é mínima: se um elemento de dentro crescer, o bloco cresce junto e empurra os
    // de baixo, em vez de o conteúdo vazar por cima do bloco seguinte.
    if (blockHeight !== undefined) {
      (blockStyle as CSSProperties).minHeight = blockHeight;
    }
    /**
     * O bloco desenhado com os posts de `pctx`. `page` (2, 3…) = cópia da paginação: escondida, sem âncora nem os
     * estilos (que já valem para ela pelo `data-block-id`) e sem a barra.
     */
    const draw = (pctx: RenderContext, page?: number) => (
      <div
        className={
          free.length
            ? free.some(isTopFree)
              ? "sb-block sb-has-free sb-free-first"
              : "sb-block sb-has-free"
            : "sb-block"
        }
        data-block-id={block.id}
        data-block-type={block.type}
        data-fx={fxData.length ? JSON.stringify(fxData) : undefined}
        // IDs dos itens (`ids-runtime` no site publicado).
        data-sb-ids={(() => {
          const ids = elementIds(block);
          return ids ? JSON.stringify(ids) : undefined;
        })()}
        // Links próprios dos itens (`links-runtime` no site publicado): só os válidos.
        data-sb-links={(() => {
          const links = cleanLinks(block.links);
          return links ? JSON.stringify(links) : undefined;
        })()}
        data-sb-origin={
          block.origin && block.origin !== ctx.site.theme.variant
            ? block.origin
            : undefined
        }
        data-sb-page={page}
        hidden={page ? true : undefined}
        id={
          !page && block.anchor && BLOCK_ANCHOR.test(block.anchor)
            ? block.anchor
            : undefined
        }
        key={page ? `${block.id}~${page}` : block.id}
        style={
          blockStyle.backdropFilter
            ? ({
                ...blockStyle,
                WebkitBackdropFilter: blockStyle.backdropFilter,
              } as CSSProperties)
            : (blockStyle as CSSProperties)
        }
      >
        {def.render(block.props, pctx, childrenIn(pctx))}
        {free.map(item => (
          <div
            className={[
              "sb-free",
              isTopFree(item) && "sb-free-top",
              adSpaceGrows(item) && "sb-free-grow",
              isTextAdSpace(item) && "sb-free-flow",
            ]
              .filter(Boolean)
              .join(" ")}
            // Lugar dele no tablet e no celular (`seat-runtime`).
            data-sb-seat={(() => {
              const seats = textAdSeat(item) ?? cleanSeats(item.seats);
              return seats ? JSON.stringify(seats) : undefined;
            })()}
            key={item.id}
            style={
              {
                "--sb-fw": `${item.place?.w}%`,
                "--sb-fx": `${item.place?.x}%`,
                "--sb-fy": `${item.place?.y}%`,
              } as CSSProperties
            }
          >
            {renderBlocks([item], ctx)}
          </div>
        ))}
        {!page && paging && pages > 1 ? (
          <nav
            aria-label="Paginação"
            className={`sb-paging sb-paging-${paging.mode}`}
            data-pages={pages}
            data-sb-pager={paging.mode}
            // No site, o script mostra a barra quando liga as páginas (sem script fica só a 1ª página).
            hidden={ctx.mode === "view" ? true : undefined}
          >
            {paging.mode === "more" ? (
              <button className="sb-paging-more" type="button">
                Carregar mais
              </button>
            ) : (
              <>
                <button
                  aria-label="Página anterior"
                  className="sb-paging-prev"
                  disabled
                  type="button"
                >
                  ‹
                </button>
                <span className="sb-paging-nums">
                  {pagerItems(pages, 1).map((n, i) =>
                    n ? (
                      <button
                        aria-current={n === 1 ? "page" : undefined}
                        className={n === 1 ? "on" : undefined}
                        data-go={n}
                        key={n}
                        type="button"
                      >
                        {n}
                      </button>
                    ) : (
                      // biome-ignore lint/suspicious/noArrayIndexKey: as reticências não têm número; a posição basta
                      <span className="sb-paging-gap" key={`gap${i}`}>
                        …
                      </span>
                    )
                  )}
                </span>
                <button
                  aria-label="Próxima página"
                  className="sb-paging-next"
                  type="button"
                >
                  ›
                </button>
              </>
            )}
          </nav>
        ) : null}
        {page ? null : (
          <>
            {free.some(f => f.reserve) ? (
              <style>{css(reserveCss(block.id, free))}</style>
            ) : null}
            {block.elStyles ? (
              <style>
                {css(
                  elementStylesCss(block.id, block.elStyles, ctx.site.theme.bg)
                )}
              </style>
            ) : null}
            {fxStyles ? <style>{css(fxStyles)}</style> : null}
            {/* Cores inline do bloco no outro modo de cor: regra com `!important` para vencer o inline. */}
            {ctx.alt && Object.keys(blockStyle).length ? (
              <style>
                {inlineAltCss(
                  `[data-block-id="${block.id.replace(/["<>]/g, "")}"]`,
                  blockStyle as Record<string, unknown>,
                  ctx.alt
                )}
              </style>
            ) : null}
            {blockHover ? <style>{css(blockHover)}</style> : null}
            {blockHide ? <style>{css(blockHide)}</style> : null}
            {blockPaint ? <style>{css(blockPaint)}</style> : null}
            {blockShift ? (
              <style>
                {css(
                  translateCss(
                    `[data-block-id="${block.id.replace(/["<>]/g, "")}"]`,
                    blockShift
                  )
                )}
              </style>
            ) : null}
            {block.style?.fontFamily ||
            block.style?.color ||
            block.style?.background ||
            Number(block.style?.fontWeight) >= 600 ||
            block.style?.letterSpacing !== undefined ||
            block.style?.lineHeight !== undefined ||
            block.style?.fontStyle === "italic" ||
            String(block.style?.textDecoration ?? "").includes("underline") ? (
              <style>
                {css(
                  inheritedCss(
                    `[data-block-id="${block.id.replace(/["<>]/g, "")}"]`,
                    cleanStyle(block.style),
                    true
                  )
                )}
              </style>
            ) : null}
            {block.style?.clipPath === HEX_RING ? (
              <style>
                {css(
                  maskCss(
                    `[data-block-id="${block.id.replace(/["<>]/g, "")}"]`,
                    cleanStyle(block.style) ?? {},
                    true
                  )
                )}
              </style>
            ) : null}
            {/* Ajustes só de um aparelho: depois do estilo geral, para vencer na faixa de largura dele. */}
            {block.byDevice ? (
              <style>
                {css(
                  deviceStylesCss(block.id, block.byDevice, ctx.site.theme.bg)
                )}
              </style>
            ) : null}
          </>
        )}
      </div>
    );
    // No site, as outras páginas vão logo depois do bloco, escondidas: cada uma com os posts seguintes da origem.
    if (!(paging && pages > 1 && ctx.mode === "view" && !ctx.thumbnail))
      return draw(bctx);
    const skip = Math.max(0, Math.floor(src?.skip ?? 0));
    return (
      <Fragment key={block.id}>
        {draw(bctx)}
        {Array.from({ length: pages - 1 }, (_, i) => {
          const page = i + 2;
          return draw(
            {
              ...withPostSource(ctx, {
                ...src,
                skip: skip + (page - 1) * paging.per,
              }),
              blockId: block.id,
            },
            page
          );
        })}
      </Fragment>
    );
  });
}
