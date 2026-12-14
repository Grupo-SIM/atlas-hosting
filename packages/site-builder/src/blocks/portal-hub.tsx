import type { CSSProperties } from "react";
import { z } from "zod";
import type { Site } from "../model/index.js";
import type { AdFormat } from "./ad-manager.js";
import {
  AdBox,
  columnOffset,
  freeAdShows,
  freeSpot,
  hiddenPaths,
  squareAccepts,
} from "./ads.js";
import { defineBlock } from "./define.js";
import {
  categoryOf,
  categoryPath,
  href,
  Img,
  postPath,
  visiblePosts,
} from "./helpers.js";
import { hubVideoList } from "./hub-videos.js";
import {
  agendaLeagues,
  findSign,
  horoscopeLink,
  LEAGUES,
  pctLabel,
  SIGNS,
  splitMatch,
  type WidgetsData,
  type WidgetsEconomyRow,
  type WidgetsGame,
  type WidgetsTeam,
} from "./hub-widgets.js";
import type { RenderContext } from "./types.js";
import { isGifFile } from "./youtube.js";

const str = (d = "") => z.string().default(d);

type PostLike = ReturnType<typeof visiblePosts>[number];

const columnSchema = z.object({
  categorySlug: str(),
  /** Quantos dos mais recentes da categoria a coluna pula ("De onde vêm os posts" com a coluna selecionada). */
  skip: z.coerce.number().int().min(0).default(0).catch(0),
  title: str(),
});
const COLUMN_FIELDS = [
  { key: "title", kind: "text", label: "Título da coluna" },
  { key: "categorySlug", kind: "text", label: "Categoria (endereço)" },
] as const;
/** Cada coluna puxa da sua categoria: com a coluna selecionada, "De onde vêm os posts" muda só ela. */
const COLUMN_POSTS = {
  category: "categorySlug",
  list: "columns",
  skip: "skip",
} as const;

const cycle = (list: PostLike[], start: number, count: number) =>
  Array.from({ length: Math.min(count, list.length) }, (_, i) => {
    return list[(start + i) % list.length] as PostLike;
  });

/** Posts da categoria primeiro, completando com os demais para a coluna nunca ficar curta. */
const pool = (ctx: RenderContext, slug: string, skip = 0) => {
  const all = visiblePosts(ctx.site, ctx.mode);
  const cat = ctx.site.categories.find(c => c.slug === slug);
  const mine = cat ? all.filter(p => p.categoryId === cat.id) : all;
  const from = mine.slice(skip);
  return {
    cat,
    list: [...from, ...all.filter(p => !from.includes(p))],
  };
};

const HubCard = ({
  ctx,
  post,
  sub,
}: {
  ctx: RenderContext;
  post: PostLike;
  sub?: boolean;
}) => (
  <article className="sb-hub-card">
    <a className="sb-hub-card-img" href={href(ctx, postPath(post))}>
      <Img alt="" src={post.coverImage} />
    </a>
    <h3>
      <a href={href(ctx, postPath(post))}>{post.title}</a>
    </h3>
    {sub ? <p className="sb-hub-sub">{post.excerpt}</p> : null}
  </article>
);

/**
 * As 3 áreas da Vitrine (destaque, coluna do meio, coluna da direita), cada uma com a sua categoria: com uma área
 * selecionada, "De onde vêm os posts" muda só ela. Sem nada escolhido, cada área segue o padrão de sempre (os mais
 * recentes de todas, a partir da sua posição).
 */
const FRONT_POSTS = {
  category: "categorySlug",
  // Índices fixos (sites salvos usam 0–2): o destaque é a foto grande com os links; os cards embaixo dele são o 3.
  labels: ["Destaque", "Meio", "Direita", "Cards abaixo do destaque"],
  list: "areas",
  skip: "skip",
  // Os cards já não repetem os posts do destaque: começam do 1º que sobra (0).
  starts: [0, 2, 6, 0],
} as const;
const frontAreaSchema = z.object({
  categorySlug: str(),
  skip: z.coerce.number().int().min(0).default(0).catch(0),
});

/**
 * Slides do destaque da Vitrine: cada post do destaque com a capa e as "Mais imagens para o destaque" dele
 * (`Post.gallery`); um slide por imagem, todos com o título do post. Post sem imagem nenhuma vira um slide sem foto.
 */
function leadSlides(posts: PostLike[]) {
  return posts.flatMap(post => {
    const images = [post.coverImage, ...(post.gallery ?? [])].filter(
      (src): src is string => Boolean(src?.trim())
    );
    return (images.length ? images : [null]).map((src, i) => ({
      key: `${post.id}-${i}`,
      post,
      src,
    }));
  });
}

const hubFront = defineBlock(
  z.object({
    areas: z.array(frontAreaSchema).default([]),
    /** Quantos posts passam no destaque (slide); 1 = um post só (as imagens extras dele ainda passam). */
    leadCount: z.coerce.number().int().min(1).max(6).default(1).catch(1),
    /**
     * `photo`: só a foto do destaque passa (as 3 manchetes de baixo ficam paradas). `rotate`: a foto e as 3 manchetes
     * passam juntas — a foto mostra uma matéria e a faixa as 3 seguintes; a cada slide tudo anda uma, e as próximas
     * da categoria vão entrando.
     */
    leadMode: z.enum(["photo", "rotate"]).default("photo").catch("photo"),
    /** Segundos de cada slide do destaque. */
    leadSeconds: z.coerce.number().min(2).max(30).default(6).catch(6),
    /** Passam juntas: quantas matérias da categoria giram no destaque e na faixa. */
    rotateCount: z.coerce.number().int().min(2).max(20).default(8).catch(8),
  }),
  {
    fields: [
      {
        key: "leadMode",
        kind: "select",
        label: "Destaque e as 3 manchetes de baixo",
        optionHelp: {
          photo:
            "A foto grande mostra os posts do destaque (mais de 1 = slide); as 3 manchetes de baixo ficam paradas.",
          rotate:
            "Um slide só: a foto mostra uma matéria e a faixa de baixo as 3 seguintes. A cada slide tudo anda uma e as próximas da categoria do destaque vão entrando.",
        },
        options: [
          { label: "Só a foto passa", value: "photo" },
          {
            label: "Passam juntas (foto + 3 manchetes)",
            value: "rotate",
          },
        ],
      },
      {
        key: "leadCount",
        kind: "number",
        label: "Posts no destaque (mais de 1 = slide)",
        showWhen: { equals: "photo", key: "leadMode" },
      },
      {
        help: "Da categoria do destaque, das mais recentes; faltando, completa com as outras matérias do site.",
        key: "rotateCount",
        kind: "number",
        label: "Quantas matérias passam",
        showWhen: { equals: "rotate", key: "leadMode" },
      },
      {
        key: "leadSeconds",
        kind: "number",
        label: "Segundos de cada slide do destaque",
      },
    ],
    group: "blog",
    itemPosts: FRONT_POSTS,
    label: "Vitrine do portal (3 colunas)",
    render: (p, ctx) => {
      const all = visiblePosts(ctx.site, ctx.mode);
      /**
       * Posts de uma área e de onde ela começa: só os da categoria dela, a partir do "pular" (como o filtro do bloco
       * inteiro fazia), ou o padrão (todas, da posição de sempre). Categoria sem post nenhum cai em todas.
       */
      const area = (i: number, start: number) => {
        const a = p.areas[i];
        if (!(a?.categorySlug || a?.skip)) return { list: all, start };
        const cat = ctx.site.categories.find(c => c.slug === a.categorySlug);
        const mine = cat ? all.filter(post => post.categoryId === cat.id) : all;
        return { list: mine.length ? mine : all, start: a.skip };
      };
      const main = area(0, 0);
      const colB = area(1, 2);
      const colC = area(2, 6);
      /** Cards abaixo do destaque: área própria (3); sem categoria, os posts que o destaque e os links não mostraram. */
      const gridPosts = (shown: Set<string>) => {
        const a = p.areas[3];
        const cat =
          a?.categorySlug &&
          ctx.site.categories.find(c => c.slug === a.categorySlug);
        const base = cat ? all.filter(post => post.categoryId === cat.id) : all;
        const rest = base.filter(post => !shown.has(post.id));
        return {
          list: rest.length ? rest : base.length ? base : all,
          start: a?.skip ?? 0,
        };
      };
      const lead = main.list[main.start];
      if (!lead) return null;
      // Passam juntas: as matérias da categoria do destaque (a partir do "pular"), completadas com as outras do site.
      const rotate = p.leadMode === "rotate";
      const rotation = rotate
        ? (() => {
            const from = main.list.slice(main.start);
            return [...from, ...all.filter(post => !from.includes(post))].slice(
              0,
              p.rotateCount
            );
          })()
        : [];
      // Posts do destaque (sem repetir quando a lista é curta) e os slides: cada imagem de cada um.
      const leads = rotate
        ? rotation
        : cycle(main.list, main.start, p.leadCount);
      const slides = leadSlides(leads);
      const after = main.start + leads.length;
      const links = rotate ? rotation : cycle(main.list, after, 3);
      const grid = gridPosts(
        new Set([...leads, ...links].map(post => post.id))
      );
      const slide = (s: (typeof slides)[number]) => (
        <a
          data-post={rotate ? rotation.indexOf(s.post) : undefined}
          href={href(ctx, postPath(s.post))}
          key={s.key}
        >
          <Img alt="" src={s.src} />
          <strong>{s.post.title}</strong>
        </a>
      );
      return (
        <section className="sb-container sb-hub-top">
          <div className="sb-hub-main">
            <div className="sb-hub-lead" data-sb-item={0}>
              {slides.length > 1 ? (
                <div
                  className="si-car sb-hub-slides"
                  data-delay={Math.round(p.leadSeconds * 1000)}
                  data-dots="1"
                  data-fade="1"
                  data-follow={rotate ? "1" : undefined}
                  data-si-car=""
                  data-speed="600"
                >
                  <div className="si-car-track">{slides.map(slide)}</div>
                  <button
                    aria-label="Anterior"
                    className="si-car-arrow prev"
                    type="button"
                  >
                    ‹
                  </button>
                  <button
                    aria-label="Próximo"
                    className="si-car-arrow next"
                    type="button"
                  >
                    ›
                  </button>
                  <div className="si-car-dots" />
                </div>
              ) : (
                slides.map(slide)
              )}
              {/* Passam juntas: todas as matérias na lista, à mostra só as 3 seguintes à da foto (o slide mexe nisso). */}
              {rotate && links.length < 2 ? null : (
                <ul data-sb-follow={rotate ? "" : undefined}>
                  {links.map((post, i) => (
                    <li
                      data-off={rotate && (i === 0 || i > 3) ? "" : undefined}
                      data-post={rotate ? i : undefined}
                      key={post.id}
                      style={
                        rotate && i > 0 && i <= 3 ? { order: i } : undefined
                      }
                    >
                      <a href={href(ctx, postPath(post))}>{post.title}</a>
                    </li>
                  ))}
                </ul>
              )}
            </div>
            <div className="sb-hub-grid" data-sb-item={3}>
              {cycle(grid.list, grid.start, 6).map(post => (
                <HubCard ctx={ctx} key={post.id} post={post} sub />
              ))}
            </div>
          </div>
          <div className="sb-hub-col sb-hub-col-b" data-sb-item={1}>
            {cycle(colB.list, colB.start, 4).map(post => (
              <HubCard ctx={ctx} key={post.id} post={post} />
            ))}
          </div>
          <div className="sb-hub-col sb-hub-col-c" data-sb-item={2}>
            {cycle(colC.list, colC.start, 4).map(post => (
              <HubCard ctx={ctx} key={post.id} post={post} />
            ))}
          </div>
        </section>
      );
    },
    type: "hubFront",
  }
);

/** Faixa "Rolou no fim de semana": título com botão e 4 cards (bloco `hubRolou`, e o `hubSections` antigo). */
const RolouStrip = ({
  ctx,
  label,
  title,
  url,
}: {
  ctx: RenderContext;
  label: string;
  title: string;
  url: string;
}) => (
  <>
    <div className="sb-hub-title sb-hub-title-grey">
      <h2>{title}</h2>
      <a className="sb-hub-pill" href={href(ctx, url)}>
        {label}
      </a>
    </div>
    <div className="sb-hub-rolou">
      {cycle(visiblePosts(ctx.site, ctx.mode), 3, 4).map(post => (
        <a
          className="sb-hub-rolou-card"
          href={href(ctx, postPath(post))}
          key={post.id}
        >
          <Img alt="" src={post.coverImage} />
          <span>{post.title}</span>
        </a>
      ))}
    </div>
  </>
);

const hubRolou = defineBlock(
  z.object({
    buttonLabel: str("Mais notícias"),
    buttonUrl: str("/editorias/"),
    title: str("Rolou no fim de semana: você viu?"),
  }),
  {
    fields: [
      { key: "title", kind: "text", label: "Título" },
      { key: "buttonLabel", kind: "text", label: "Botão — texto" },
      { key: "buttonUrl", kind: "url", label: "Botão — link" },
    ],
    group: "blog",
    label: "Faixa de destaques (4 notícias)",
    render: (p, ctx) =>
      visiblePosts(ctx.site, ctx.mode).length === 0 ? null : (
        <section className="sb-container sb-hub-rolou-sec">
          <RolouStrip
            ctx={ctx}
            label={p.buttonLabel}
            title={p.title}
            url={p.buttonUrl}
          />
        </section>
      ),
    type: "hubRolou",
  }
);

/** O `hubSections` antigo trazia a faixa de destaques em cima das colunas; agora ela é o bloco `hubRolou`. */
const ROLOU_ONLY = { equals: "yes", key: "rolou" };

const hubSections = defineBlock(
  z.object({
    columns: z.array(columnSchema).default([]),
    /**
     * `yes` = o bloco antigo, com a faixa de destaques em cima (sites salvos antes da separação, até o editor abrir
     * e separar com `splitStackedBlocks`); `no` = só as colunas.
     */
    rolou: z.enum(["yes", "no"]).default("yes"),
    rolouLabel: str("Mais notícias"),
    rolouTitle: str("Rolou no fim de semana: você viu?"),
    rolouUrl: str("/editorias/"),
  }),
  {
    fields: [
      {
        key: "rolouTitle",
        kind: "text",
        label: "Título da faixa de destaques",
        showWhen: ROLOU_ONLY,
      },
      {
        key: "rolouLabel",
        kind: "text",
        label: "Botão da faixa — texto",
        showWhen: ROLOU_ONLY,
      },
      {
        key: "rolouUrl",
        kind: "url",
        label: "Botão da faixa — link",
        showWhen: ROLOU_ONLY,
      },
      {
        itemFields: [...COLUMN_FIELDS],
        key: "columns",
        kind: "list",
        label: "Colunas por editoria",
      },
    ],
    group: "blog",
    itemPosts: COLUMN_POSTS,
    label: "Seções por editoria (3 colunas)",
    render: (p, ctx) => {
      if (visiblePosts(ctx.site, ctx.mode).length === 0) return null;
      return (
        <section className="sb-container sb-hub-sections">
          {p.rolou === "yes" ? (
            <RolouStrip
              ctx={ctx}
              label={p.rolouLabel}
              title={p.rolouTitle}
              url={p.rolouUrl}
            />
          ) : null}
          <div className="sb-hub-cols">
            {p.columns.map((col, i) => {
              const { cat, list } = pool(ctx, col.categorySlug, col.skip);
              const [feat, ...rest] = list;
              if (!feat) return null;
              return (
                <div
                  className={`sb-hub-editoria sb-hub-e${i % 3}`}
                  data-sb-item={i}
                  key={col.title}
                >
                  <h2 className="sb-hub-title">{col.title}</h2>
                  <a
                    className="sb-hub-feature"
                    href={href(ctx, postPath(feat))}
                  >
                    <Img alt="" src={feat.coverImage} />
                    <strong>{feat.title}</strong>
                  </a>
                  {rest.slice(0, 4).map(post => (
                    <a
                      className="sb-hub-item"
                      href={href(ctx, postPath(post))}
                      key={post.id}
                    >
                      <Img alt="" src={post.coverImage} />
                      <span>{post.title}</span>
                    </a>
                  ))}
                  <a
                    className="sb-hub-more"
                    href={href(ctx, cat ? categoryPath(cat) : "/editorias/")}
                  >
                    Mais {col.title}
                  </a>
                </div>
              );
            })}
          </div>
        </section>
      );
    },
    type: "hubSections",
  }
);

/** Campos digitados à mão só aparecem sem os dados automáticos. */
const MANUAL = { equals: "no", key: "auto" };

/** Jogos que a Agenda mostra de cara; os outros abrem em "Mais jogos". */
const GAMES_SHOWN = 4;

/** Gráfico do dia do índice (linha e área), em SVG: sobe = verde, cai = vermelho. */
export function sparkPath(
  points: number[],
  w = 100,
  h = 32
): { area: string; line: string } {
  if (points.length < 2) return { area: "", line: "" };
  const min = Math.min(...points);
  const max = Math.max(...points);
  const span = max - min || 1;
  const xy = points.map((v, i) => [
    (i / (points.length - 1)) * w,
    h - 2 - ((v - min) / span) * (h - 4),
  ]);
  const line = xy
    .map(([x, y], i) => `${i ? "L" : "M"}${x?.toFixed(1)} ${y?.toFixed(1)}`)
    .join(" ");
  return { area: `${line} L${w} ${h} L0 ${h} Z`, line };
}

function Spark({ points, up }: { points: number[]; up: boolean }) {
  const { area, line } = sparkPath(points);
  if (!line) return null;
  return (
    <svg
      aria-hidden="true"
      className={up ? "sb-hub-spark is-up" : "sb-hub-spark is-down"}
      preserveAspectRatio="none"
      viewBox="0 0 100 32"
    >
      <path className="area" d={area} />
      <path className="line" d={line} />
    </svg>
  );
}

/** Variação pequena ao lado do valor de uma moeda: "▲ 0,43%" / "▼ 0,10%". */
const rowChange = (change?: number) =>
  typeof change === "number" && Number.isFinite(change) ? (
    <small className={change < 0 ? "sb-hub-chg is-down" : "sb-hub-chg is-up"}>
      {pctLabel(change)}
    </small>
  ) : null;

function HubTeam({ away, team }: { away?: boolean; team: WidgetsTeam }) {
  const logo = team.logo ? <img alt="" loading="lazy" src={team.logo} /> : null;
  return (
    <span className="sb-hub-team">
      {away ? logo : null}
      {team.name}
      {away ? null : logo}
    </span>
  );
}

/** Um jogo da Agenda: o campeonato em cima e, na linha, mandante com escudo, placar (ou horário) e visitante. */
function HubGame({
  extra,
  game,
  liveLabel,
}: {
  extra: boolean;
  game: WidgetsGame;
  liveLabel: string;
}) {
  const typed = game.home && game.away ? undefined : splitMatch(game.match);
  const home = game.home ?? (typed ? { name: typed.home } : undefined);
  const away = game.away ?? (typed ? { name: typed.away } : undefined);
  return (
    <div className={extra ? "sb-hub-game sb-hub-game-x" : "sb-hub-game"}>
      <small className="sb-hub-game-league">
        {game.league}
        {game.when ? <b className="sb-hub-game-when">{game.when}</b> : null}
        {game.live ? (
          <em className="sb-hub-live">
            {liveLabel}
            {game.clock ? ` ${game.clock}` : ""}
          </em>
        ) : null}
      </small>
      {home && away ? (
        <div className="sb-hub-game-row">
          <HubTeam team={home} />
          <strong>{game.center ?? typed?.center ?? "×"}</strong>
          <HubTeam away team={away} />
        </div>
      ) : (
        <p className="sb-hub-score">{game.match}</p>
      )}
    </div>
  );
}

const BAR_COLOR =
  /^(#[0-9a-f]{3,8}|(rgb|hsl)a?\([\d\s.,%]+\)|var\(--[\w-]+\)|[a-z]+)$/i;

/**
 * Cores próprias de uma coluna do "Economia, agenda e horóscopo": a faixa embaixo do título (`--hbar`) e, no
 * Horóscopo, o anel em volta do ícone do signo (`--hring`) e o fundo dos signos da grade ao passar o mouse e no
 * marcado (`--hhover`), e o fundo e o ícone do signo marcado (`--hselbg`, `--hseltext`). Valor vazio ou inválido = a
 * cor padrão da coluna.
 */
const barStyle = (
  bar: string,
  ring = "",
  hover = "",
  selBg = "",
  selText = ""
) => {
  const style: Record<string, string> = {};
  if (bar && BAR_COLOR.test(bar.trim())) style["--hbar"] = bar.trim();
  if (ring && BAR_COLOR.test(ring.trim())) style["--hring"] = ring.trim();
  if (hover && BAR_COLOR.test(hover.trim())) style["--hhover"] = hover.trim();
  if (selBg && BAR_COLOR.test(selBg.trim())) style["--hselbg"] = selBg.trim();
  if (selText && BAR_COLOR.test(selText.trim()))
    style["--hseltext"] = selText.trim();
  return Object.keys(style).length ? (style as CSSProperties) : undefined;
};

const hubWidgets = defineBlock(
  z.object({
    /** Cor da faixa embaixo do título de cada coluna; vazio = a cor da coluna (tema, verde, laranja). */
    agendaBar: str(),
    agendaGames: z
      .array(
        z.object({
          league: str(),
          live: z.enum(["yes", "no"]).default("no"),
          match: str(),
        })
      )
      .default([
        { league: "Campeonato Série B", live: "yes", match: "FOR 0 × 0 ACG" },
        { league: "Premier League", live: "no", match: "NEW 0 × 0 EVE" },
      ]),
    agendaHeadline: str("Jogos de hoje"),
    agendaMore: str("Mais jogos ›"),
    agendaTitle: str("Agenda"),
    /**
     * "yes" = economia, jogos e horóscopo de APIs públicas (`blocks/hub-widgets.ts`), guardados em `feed`. É o padrão;
     * bloco antigo com valores digitados à mão ganha `no` ao abrir o editor (`editor/widgets-mode.ts`).
     */
    auto: z.enum(["yes", "no"]).default("yes").catch("yes"),
    /** Botões embaixo de cada cartão (vazio no texto = sem botão); vazio no link = lista de editorias. */
    ctaAgenda: str("Mais Esportes"),
    ctaAgendaUrl: str(),
    ctaEco: str("Mais Jornalismo"),
    ctaEcoUrl: str(),
    ctaHoro: str("Mais Entretenimento"),
    ctaHoroUrl: str(),
    ecoBar: str(),
    ecoChange: str("▼ 0,75%"),
    ecoHeadline: str("Ibovespa"),
    ecoNote: str("Valores de exemplo — edite no bloco."),
    ecoRows: z.array(z.object({ label: str(), value: str() })).default([
      { label: "Dólar Comercial", value: "R$ 5,444" },
      { label: "Euro Comercial", value: "R$ 6,080" },
    ]),
    ecoSub: str("167.922 pts (−1262,80)"),
    ecoTitle: str("Economia"),
    /** Últimos dados buscados (o site publicado sai com eles e o script atualiza ao abrir). */
    feed: z.record(z.unknown()).default({}),
    horoBar: str(),
    horoDates: str("21/03 a 19/04"),
    /** Fundo dos signos da grade ao passar o mouse e do signo marcado; vazio = um tom claro da cor da coluna. */
    horoHover: str(),
    horoLink: str("Leia a previsão completa ›"),
    /** Para onde o botão leva; vazio = a previsão do signo na Personare. */
    horoLinkUrl: str(),
    horoNote: str(""),
    /** Cor do anel em volta do ícone do signo; vazio = um tom claro da cor da coluna. */
    horoRing: str(),
    /** Fundo do signo marcado na grade; vazio = o mesmo de "ao passar o mouse". */
    horoSelBg: str(),
    /** Cor do ícone do signo marcado; vazio = a cor da coluna. */
    horoSelText: str(),
    horoSign: str("Áries"),
    horoText: str(
      "O céu aponta que o momento pode pedir foco nas prioridades e atenção na área dos prazeres."
    ),
    horoTitle: str("Horóscopo"),
    /** Ligas da agenda (códigos do placar da ESPN); vazio ("Todas") = todos os campeonatos da lista. */
    leagues: z.array(z.string()).default(["bra.1"]),
    liveLabel: str("Tempo real"),
    sign: z.string().default("aries"),
  }),
  {
    fields: [
      {
        help: "Ligado: o Ibovespa (com o gráfico do dia), dólar, euro, libra e bitcoin, os jogos de hoje e dos próximos dias e o horóscopo do dia vêm de APIs públicas gratuitas e se atualizam sozinhos no site (a cada minuto com a página aberta). Desligado: você escreve os valores no painel.",
        key: "auto",
        kind: "switch",
        label: "Dados automáticos (APIs públicas)",
        pin: true,
      },
      {
        key: "sign",
        kind: "select",
        label: "Signo do horóscopo",
        options: SIGNS.map(s => ({ label: s.label, value: s.value })),
        pin: true,
        showWhen: { equals: "yes", key: "auto" },
      },
      {
        help: "“Todas” mostra os jogos de todos os campeonatos da lista (útil quando um campeonato terminou).",
        key: "leagues",
        kind: "checklist",
        label: "Jogos de quais campeonatos (agenda)",
        options: LEAGUES.map(l => ({ label: l.label, value: l.value })),
        pin: true,
        showWhen: { equals: "yes", key: "auto" },
      },
      { key: "ecoTitle", kind: "text", label: "Economia — título da coluna" },
      {
        key: "ecoBar",
        kind: "color",
        label: "Economia — cor da faixa embaixo do título (vazio = padrão)",
      },
      {
        key: "ctaEco",
        kind: "text",
        label: "Economia — texto do botão embaixo (vazio = sem botão)",
      },
      {
        key: "ctaEcoUrl",
        kind: "url",
        label: "Economia — link do botão (vazio = editorias)",
      },
      {
        key: "ecoHeadline",
        kind: "text",
        label: "Economia — índice (ex.: Ibovespa)",
        showWhen: MANUAL,
      },
      {
        key: "ecoSub",
        kind: "text",
        label: "Economia — pontos (ex.: 178.348 pts (+1.774,89))",
        showWhen: MANUAL,
      },
      {
        key: "ecoChange",
        kind: "text",
        label: "Economia — variação (▲ sobe verde, ▼ cai vermelho)",
        showWhen: MANUAL,
      },
      {
        itemFields: [
          { key: "label", kind: "text", label: "Nome" },
          { key: "value", kind: "text", label: "Valor" },
        ],
        key: "ecoRows",
        kind: "list",
        label: "Economia — moedas (valor de compra)",
        showWhen: MANUAL,
      },
      {
        key: "ecoNote",
        kind: "text",
        label: "Economia — rodapé (ex.: fonte)",
        showWhen: MANUAL,
      },
      { key: "agendaTitle", kind: "text", label: "Agenda — título da coluna" },
      {
        key: "agendaBar",
        kind: "color",
        label: "Agenda — cor da faixa embaixo do título (vazio = padrão)",
      },
      {
        key: "ctaAgenda",
        kind: "text",
        label: "Agenda — texto do botão embaixo (vazio = sem botão)",
      },
      {
        key: "ctaAgendaUrl",
        kind: "url",
        label: "Agenda — link do botão (vazio = editorias)",
      },
      { key: "agendaHeadline", kind: "text", label: "Agenda — destaque" },
      {
        itemFields: [
          { key: "league", kind: "text", label: "Campeonato" },
          { key: "match", kind: "text", label: "Jogo (ex.: FOR 0 × 0 ACG)" },
          {
            key: "live",
            kind: "select",
            label: 'Mostrar "Tempo real"',
            options: [
              { label: "Sim", value: "yes" },
              { label: "Não", value: "no" },
            ],
          },
        ],
        key: "agendaGames",
        kind: "list",
        label: "Agenda — jogos",
        showWhen: MANUAL,
      },
      {
        key: "liveLabel",
        kind: "text",
        label: "Agenda — selo de jogo ao vivo",
      },
      {
        key: "agendaMore",
        kind: "text",
        label: "Agenda — botão que mostra os outros jogos",
      },
      { key: "horoTitle", kind: "text", label: "Horóscopo — título da coluna" },
      {
        key: "horoBar",
        kind: "color",
        label: "Horóscopo — cor da faixa embaixo do título (vazio = padrão)",
      },
      {
        key: "horoRing",
        kind: "color",
        label:
          "Horóscopo — cor do anel em volta do ícone do signo (vazio = padrão)",
      },
      {
        key: "horoHover",
        kind: "color",
        label:
          "Horóscopo — fundo dos signos ao passar o mouse e do marcado (vazio = padrão)",
      },
      {
        key: "horoSelBg",
        kind: "color",
        label:
          "Horóscopo — fundo do signo marcado (vazio = o de passar o mouse)",
      },
      {
        key: "horoSelText",
        kind: "color",
        label:
          "Horóscopo — cor do ícone do signo marcado (vazio = cor da coluna)",
      },
      {
        key: "ctaHoro",
        kind: "text",
        label: "Horóscopo — texto do botão embaixo (vazio = sem botão)",
      },
      {
        key: "ctaHoroUrl",
        kind: "url",
        label: "Horóscopo — link do botão (vazio = editorias)",
      },
      {
        key: "horoSign",
        kind: "text",
        label: "Horóscopo — signo",
        showWhen: MANUAL,
      },
      {
        key: "horoDates",
        kind: "text",
        label: "Horóscopo — datas",
        showWhen: MANUAL,
      },
      {
        key: "horoText",
        kind: "textarea",
        label: "Horóscopo — texto",
        showWhen: MANUAL,
      },
      {
        key: "horoLink",
        kind: "text",
        label: "Horóscopo — texto do botão da previsão completa",
      },
      {
        key: "horoLinkUrl",
        kind: "url",
        label:
          "Horóscopo — link do botão (vazio = previsão do signo na Personare)",
      },
      {
        key: "horoNote",
        kind: "text",
        label: "Horóscopo — rodapé (ex.: fonte)",
        showWhen: MANUAL,
      },
    ],
    group: "blog",
    label: "Economia, agenda e horóscopo",
    render: (p, ctx) => {
      const auto = p.auto === "yes";
      const feed = (auto ? p.feed : {}) as Partial<WidgetsData>;
      const eco = feed.economia;
      const games = feed.agenda?.games;
      const horo = feed.horoscopo;
      const sign = SIGNS.find(s => s.value === p.sign) ?? SIGNS[0];
      const horoSign = auto
        ? (findSign(horo?.value ?? "") ?? sign)
        : findSign(p.horoSign);
      const change = eco ? pctLabel(eco.change) : p.ecoChange;
      const up = eco ? eco.change >= 0 : !p.ecoChange.includes("▼");
      const ecoRows = eco?.rows ?? p.ecoRows;
      const agenda =
        games ??
        p.agendaGames.map(g => ({
          league: g.league,
          live: g.live === "yes",
          match: g.match,
        }));
      return (
        <section
          className="sb-container sb-hub-cols sb-hub-widgets"
          data-sb-widgets={
            auto && !ctx.thumbnail
              ? JSON.stringify({
                  leagues: agendaLeagues(p.leagues),
                  live: p.liveLabel,
                  more: p.agendaMore,
                  sign: p.sign,
                })
              : undefined
          }
        >
          <div className="sb-hub-editoria sb-hub-e0" style={barStyle(p.ecoBar)}>
            <h2 className="sb-hub-title">{p.ecoTitle}</h2>
            <div className="sb-hub-panel sb-hub-eco">
              <b data-w="eco-title">{eco?.headline ?? p.ecoHeadline}</b>
              <small data-w="eco-sub">{eco?.sub ?? p.ecoSub}</small>
              <p
                className={up ? "sb-hub-up" : "sb-hub-down"}
                data-w="eco-change"
              >
                {change}
              </p>
              <div className="sb-hub-spark-box" data-w="eco-spark">
                {eco?.spark ? <Spark points={eco.spark} up={up} /> : null}
              </div>
              <div className="sb-hub-eco-head">
                <small>Moedas</small>
                <small>Compra</small>
              </div>
              <dl data-w="eco-rows">
                {ecoRows.flatMap((r: WidgetsEconomyRow, i) => [
                  // biome-ignore lint/suspicious/noArrayIndexKey: os itens são editáveis e podem repetir
                  <dt key={`t${i}`}>
                    {r.code ? <i className="sb-hub-cur">{r.code}</i> : null}
                    {r.label}
                  </dt>,
                  // biome-ignore lint/suspicious/noArrayIndexKey: os itens são editáveis e podem repetir
                  <dd key={`d${i}`}>
                    {r.value}
                    {rowChange(r.change)}
                  </dd>,
                ])}
              </dl>
              <div className="sb-hub-eco-foot">
                <small data-w="eco-updated">{eco?.updated ?? ""}</small>
                <small data-w="eco-note">
                  {eco ? (eco.source ?? "") : p.ecoNote}
                </small>
              </div>
            </div>
            {p.ctaEco ? (
              <a
                className="sb-hub-more"
                href={href(ctx, p.ctaEcoUrl || "/editorias/")}
              >
                {p.ctaEco}
              </a>
            ) : null}
          </div>
          <div
            className="sb-hub-editoria sb-hub-e1"
            style={barStyle(p.agendaBar)}
          >
            <h2 className="sb-hub-title">{p.agendaTitle}</h2>
            <div className="sb-hub-panel sb-hub-agenda">
              <b data-w="agenda-title">
                {auto && feed.agenda?.today === false
                  ? "Próximos jogos"
                  : p.agendaHeadline}
              </b>
              <div className="sb-hub-games" data-w="games">
                {agenda.length === 0 && auto ? (
                  <small>Sem jogos nos próximos dias nesses campeonatos.</small>
                ) : (
                  agenda.slice(0, 12).map((g, i) => (
                    <HubGame
                      extra={i >= GAMES_SHOWN}
                      game={g}
                      // biome-ignore lint/suspicious/noArrayIndexKey: os itens são editáveis e podem repetir
                      key={i}
                      liveLabel={p.liveLabel}
                    />
                  ))
                )}
                {agenda.length > GAMES_SHOWN ? (
                  <details className="sb-hub-more-toggle">
                    <summary>{p.agendaMore}</summary>
                  </details>
                ) : null}
              </div>
            </div>
            {p.ctaAgenda ? (
              <a
                className="sb-hub-more"
                href={href(ctx, p.ctaAgendaUrl || "/editorias/")}
              >
                {p.ctaAgenda}
              </a>
            ) : null}
          </div>
          <div
            className="sb-hub-editoria sb-hub-e2"
            style={barStyle(
              p.horoBar,
              p.horoRing,
              p.horoHover,
              p.horoSelBg,
              p.horoSelText
            )}
          >
            <h2 className="sb-hub-title">{p.horoTitle}</h2>
            <div className="sb-hub-panel sb-hub-horo">
              <div className="sb-hub-horo-top">
                <div>
                  <b data-w="horo-sign">
                    {horo?.sign ?? (auto ? sign.label : p.horoSign)}
                  </b>
                  <small data-w="horo-dates">
                    {horo?.dates ?? (auto ? sign.dates : p.horoDates)}
                  </small>
                  {auto ? (
                    <small className="sb-hub-horo-day" data-w="horo-date">
                      {horo?.date ? `Previsão de ${horo.date}` : ""}
                    </small>
                  ) : null}
                  <p className="sb-hub-horo-text" data-w="horo-text">
                    {horo?.text ?? p.horoText}
                  </p>
                </div>
                <span className="sb-hub-horo-icon" data-w="horo-icon">
                  {horoSign?.symbol ?? ""}
                </span>
              </div>
              {p.horoLink ? (
                <a
                  className="sb-hub-horo-more"
                  data-custom={p.horoLinkUrl ? "1" : undefined}
                  data-w="horo-link"
                  href={
                    p.horoLinkUrl
                      ? href(ctx, p.horoLinkUrl)
                      : (horo?.link ??
                        (horoSign ? horoscopeLink(horoSign.value) : "#"))
                  }
                  rel="noopener"
                  target={
                    !p.horoLinkUrl || /^https?:/i.test(p.horoLinkUrl)
                      ? "_blank"
                      : undefined
                  }
                >
                  {p.horoLink}
                </a>
              ) : null}
              {auto ? (
                <div className="sb-hub-signs">
                  {SIGNS.map(s => (
                    <button
                      aria-label={s.label}
                      className={
                        s.value === horoSign?.value ? "is-on" : undefined
                      }
                      data-sign={s.value}
                      key={s.value}
                      title={`${s.label} (${s.dates})`}
                      type="button"
                    >
                      {s.symbol}
                    </button>
                  ))}
                </div>
              ) : null}
              <small className="sb-hub-foot" data-w="horo-note">
                {/* Automático: sem "fonte: …" no horóscopo (fica vazio e o CSS esconde). */}
                {auto ? "" : p.horoNote}
              </small>
            </div>
            {p.ctaHoro ? (
              <a
                className="sb-hub-more"
                href={href(ctx, p.ctaHoroUrl || "/editorias/")}
              >
                {p.ctaHoro}
              </a>
            ) : null}
          </div>
        </section>
      );
    },
    type: "hubWidgets",
  }
);

const VIDEO_KIND_OPTIONS = [
  { label: "Vídeos do canal", value: "videos" },
  { label: "Shorts", value: "shorts" },
  { label: "Lives (ao vivo e gravadas)", value: "lives" },
];

const hubVideos = defineBlock(
  z.object({
    /** "yes" = os últimos vídeos do canal (`channel`/`kind`, guardados em `feed`); "no" = os links colados (`items`). */
    auto: z.enum(["yes", "no"]).default("no").catch("no"),
    channel: z.object({ id: str(), input: str(), name: str() }).default({}),
    count: z.coerce.number().min(1).max(6).default(6).catch(6),
    /** Últimos vídeos buscados do canal (o site publicado usa estes, sem depender do YouTube). */
    feed: z
      .object({
        at: str(),
        channel: str(),
        items: z
          .array(z.object({ image: str(), title: str(), url: str() }))
          .default([]),
        kind: str(),
      })
      .default({}),
    items: z
      .array(
        z.object({
          duration: str("1 min"),
          image: str(),
          title: str(),
          url: str("#"),
        })
      )
      .default([]),
    kind: z
      .enum(["videos", "shorts", "lives"])
      .default("videos")
      .catch("videos"),
    title: str("Vídeos em alta"),
  }),
  {
    fields: [
      { key: "title", kind: "text", label: "Título" },
      {
        help: "Ligado: os últimos vídeos do canal entram sozinhos. Desligado: você cola os links um por um.",
        key: "auto",
        kind: "switch",
        label: "Automático (do canal do YouTube)",
        pin: true,
      },
      {
        key: "channel",
        kind: "youtubeChannel",
        label: "Canal do YouTube (nome, @canal ou link)",
        pin: true,
        showWhen: { equals: "yes", key: "auto" },
      },
      {
        itemFields: [
          { key: "url", kind: "url", label: "Link do vídeo" },
          { key: "title", kind: "text", label: "Título" },
          {
            key: "image",
            kind: "image",
            label: "Capa (vazio = a thumbnail do YouTube)",
          },
          { key: "duration", kind: "text", label: "Duração (ex.: 3 min)" },
        ],
        key: "items",
        kind: "list",
        label: "Vídeos (o primeiro vira o destaque)",
        pin: true,
        showWhen: { equals: "no", key: "auto" },
      },
      {
        guide: [
          {
            items: [
              "No painel da direita, com o bloco selecionado: ligue “Automático” e escreva o canal no campo que aparece.",
              "Vale o nome do canal, o @ dele (ex.: @meucanal) ou o link (youtube.com/@meucanal ou youtube.com/channel/UC…).",
              "Desligado, você cola cada vídeo em “Vídeos”: o link do YouTube basta — o título você escreve e a capa vem sozinha do YouTube.",
            ],
            title: "Onde fica",
          },
          {
            items: [
              "Vídeos do canal: os vídeos comuns (horizontais).",
              "Shorts: os vídeos curtos, em pé.",
              "Lives: transmissões ao vivo, agendadas e gravadas.",
              "O primeiro da lista vira o destaque grande; os outros entram na lista ao lado (até 5).",
            ],
            title: "O que puxar do canal",
          },
          {
            items: [
              "No editor, os vídeos são buscados ao escolher o canal e de novo a cada 6 horas; ao publicar, o site sai com os mais recentes.",
              "Cada página tem o seu “Vídeos em alta”: uma pode ser automática e outra manual. Para ligar ou desligar todas de uma vez: botão Vídeos → Automático (robô).",
              "Sem nenhum vídeo no canal (ou antes da primeira busca), aparecem os vídeos colados à mão.",
            ],
            title: "Como funciona",
          },
        ],
        help: "Escolha se o automático puxa vídeos, Shorts ou lives, e quantos mostrar.",
        itemFields: [
          {
            key: "kind",
            kind: "select",
            label: "O que puxar do canal",
            options: VIDEO_KIND_OPTIONS,
          },
          {
            key: "count",
            kind: "number",
            label: "Quantos vídeos mostrar (1 a 6; o 1º é o destaque)",
          },
        ],
        key: "details",
        kind: "modal",
        label: "Mais detalhes (vídeos, Shorts ou lives)",
        pin: true,
        showWhen: { equals: "yes", key: "auto" },
      },
    ],
    group: "media",
    label: "Vídeos em alta (destaque + lista)",
    render: (p, ctx) => {
      const { auto, items } = hubVideoList(p);
      const [main, ...rest] = items;
      // No editor, o automático sem vídeos ainda diz o que falta (o site publicado mostra os colados, ou nada).
      const note =
        ctx.mode === "edit" && p.auto === "yes" && !auto
          ? p.channel.id
            ? "Automático: buscando os vídeos do canal… (enquanto isso, aparecem os colados à mão)"
            : "Automático: escreva o canal do YouTube no painel da direita."
          : "";
      if (!main)
        return note ? (
          <section className="sb-container sb-hub-videos">
            <p className="sb-shorts-note">{note}</p>
          </section>
        ) : null;
      return (
        <section className="sb-container sb-hub-videos">
          <div className="sb-hub-title sb-hub-title-grey">
            <h2>{p.title}</h2>
          </div>
          {note ? <p className="sb-shorts-note">{note}</p> : null}
          <div className="sb-hub-player">
            <a className="sb-hub-stage" href={href(ctx, main.url)}>
              <Img alt="" src={main.image} />
              {/* GIF já se mexe: sem o botão de play. */}
              {isGifFile(main.url) ? null : (
                <span aria-hidden="true" className="sb-hub-play" />
              )}
              <strong>{main.title}</strong>
            </a>
            <div className="sb-hub-playlist">
              {rest.slice(0, 5).map((v, i) => (
                // biome-ignore lint/suspicious/noArrayIndexKey: o mesmo link pode repetir na lista
                <a href={href(ctx, v.url)} key={`${v.url}-${i}`}>
                  <span className="sb-hub-thumb">
                    <Img alt="" src={v.image} />
                    {v.duration ? <em>{v.duration}</em> : null}
                  </span>
                  <b>{v.title}</b>
                </a>
              ))}
            </div>
          </div>
        </section>
      );
    },
    type: "hubVideos",
  }
);

const hubTop = defineBlock(
  z.object({
    columns: z.array(columnSchema).default([]),
    title: str("Top Portal"),
  }),
  {
    fields: [
      { key: "title", kind: "text", label: "Título" },
      {
        itemFields: [...COLUMN_FIELDS],
        key: "columns",
        kind: "list",
        label: "Colunas do ranking",
      },
    ],
    group: "blog",
    itemPosts: COLUMN_POSTS,
    label: "Ranking Top 5 por editoria",
    render: (p, ctx) => {
      if (visiblePosts(ctx.site, ctx.mode).length === 0) return null;
      return (
        <section className="sb-container sb-hub-top5">
          <h2 className="sb-hub-title sb-hub-title-blue">{p.title}</h2>
          <div className="sb-hub-cols">
            {p.columns.map((col, i) => (
              <div
                className={`sb-hub-e${i % 3}`}
                data-sb-item={i}
                key={col.title}
              >
                <h4>{col.title}</h4>
                <ol>
                  {cycle(pool(ctx, col.categorySlug, col.skip).list, 0, 5).map(
                    post => (
                      <li key={post.id}>
                        <a href={href(ctx, postPath(post))}>{post.title}</a>
                      </li>
                    )
                  )}
                </ol>
              </div>
            ))}
          </div>
        </section>
      );
    },
    type: "hubTop",
  }
);

/** Posts da categoria da página; sem categoria (ou categoria vazia) cai em todas. */
const categoryPosts = (ctx: RenderContext) => {
  const all = visiblePosts(ctx.site, ctx.mode);
  const cat = ctx.current.category;
  const mine = cat ? all.filter(p => p.categoryId === cat.id) : [];
  return { cat, list: mine.length > 0 ? mine : all };
};

const catSlider = defineBlock(
  z.object({ categorySlug: str(), limit: z.coerce.number().default(6) }),
  {
    fields: [
      {
        key: "categorySlug",
        kind: "text",
        label: "Categoria (vazio = a da página)",
      },
      { key: "limit", kind: "number", label: "Quantidade de destaques" },
    ],
    group: "blog",
    label: "Destaques da categoria (carrossel)",
    render: (p, ctx) => {
      const { list } = p.categorySlug
        ? pool(ctx, p.categorySlug)
        : categoryPosts(ctx);
      const base = list.slice(0, Math.max(1, p.limit));
      if (base.length === 0) return null;
      // Poucas notícias: repete a lista para os cards sempre encherem a largura.
      const items = Array.from(
        { length: Math.max(base.length, 8) },
        (_, i) => base[i % base.length] as PostLike
      );
      return (
        <section className="sb-cslider">
          <div className="sb-cslider-track">
            {items.map((post, i) => {
              const cat = categoryOf(ctx.site, post);
              return (
                <a
                  className="sb-cslider-card"
                  href={href(ctx, postPath(post))}
                  key={`${post.id}-${i}`}
                >
                  <Img alt="" src={post.coverImage} />
                  <span className="sb-cslider-text">
                    {cat ? <em>{cat.name}</em> : null}
                    <strong>{post.title}</strong>
                  </span>
                </a>
              );
            })}
          </div>
          <div className="sb-cslider-nav">
            <button aria-label="Anterior" type="button">
              ‹
            </button>
            <button aria-label="Próximo" type="button">
              ›
            </button>
          </div>
        </section>
      );
    },
    type: "catSlider",
  }
);

const catChips = defineBlock(
  z.object({
    images: z
      .array(z.object({ categorySlug: str(), image: str() }))
      .default([]),
    title: str("Veja também"),
  }),
  {
    fields: [
      { key: "title", kind: "text", label: "Título" },
      {
        itemFields: [
          { key: "categorySlug", kind: "text", label: "Categoria (endereço)" },
          { key: "image", kind: "image", label: "Imagem do atalho" },
        ],
        key: "images",
        kind: "list",
        label: "Imagem por categoria (sem imagem = cor sólida)",
      },
    ],
    group: "blog",
    label: "Atalhos de categorias (chips)",
    render: (p, ctx) => {
      const cats = ctx.site.categories;
      if (cats.length === 0) return null;
      return (
        <section className="sb-container sb-chips">
          <h2>{p.title}</h2>
          <div className="sb-chips-row">
            {cats.map((c, i) => {
              const image = p.images.find(
                x => x.categorySlug === c.slug
              )?.image;
              return (
                <a
                  className={["sb-chip", `sb-chip-${i % 6}`, image && "has-img"]
                    .filter(Boolean)
                    .join(" ")}
                  href={href(ctx, categoryPath(c))}
                  key={c.id}
                >
                  {image ? <Img alt="" src={image} /> : null}
                  <span>{c.name}</span>
                </a>
              );
            })}
          </div>
        </section>
      );
    },
    type: "catChips",
  }
);

const skinBar = defineBlock(
  z.object({
    name: str(),
    skin: z.enum(["ge", "gshow", "receitas", "gnt", "redeglobo"]).default("ge"),
  }),
  {
    fields: [
      {
        key: "name",
        kind: "text",
        label: "Nome da seção no cabeçalho (vazio = padrão do estilo)",
      },
      {
        key: "skin",
        kind: "select",
        label: "Estilo da página (marca, cabeçalho e cores)",
        options: [
          { label: "Esporte (verde)", value: "ge" },
          { label: "Entretenimento (laranja)", value: "gshow" },
          { label: "Receitas (amarelo)", value: "receitas" },
          { label: "Lifestyle (roxo)", value: "gnt" },
          { label: "TV (azul)", value: "redeglobo" },
        ],
      },
    ],
    group: "blog",
    label: "Estilo de seção (troca marca e cores da página)",
    render: p => {
      // O nome vira variável CSS (o cabeçalho o lê por `content: var(--skin-name)`).
      const name = p.name.replace(/[<>\\"]/g, "").trim();
      return (
        <>
          <span className="sb-skin" data-skin={p.skin} />
          {name ? (
            <style>{`.sb.sb-pt:has(.sb-skin[data-skin="${p.skin}"]){--skin-name:${JSON.stringify(name)}}`}</style>
          ) : null}
        </>
      );
    },
    type: "skinBar",
  }
);

const mosaic = defineBlock(z.object({ categorySlug: str() }), {
  fields: [
    { key: "categorySlug", kind: "text", label: "Categoria (vazio = todas)" },
  ],
  group: "blog",
  label: "Vitrine 1+2 (texto sobre a foto)",
  render: (p, ctx) => {
    const list = pool(ctx, p.categorySlug).list.slice(0, 3);
    if (list.length === 0) return null;
    // Célula vazia da direita (site com menos de 3 matérias, ou cartão excluído no editor — fica oculto e o lugar
    // dele, vazio): vira espaço livre, onde só cabe o quadrado. O anúncio vem depois dos cartões e a grade o põe na
    // célula que sobrou.
    const hidden = hiddenPaths(ctx);
    const empty =
      3 -
      list.length +
      list.filter((_, i) => i > 0 && hidden.has(`1.${i + 1}`)).length;
    const spots = hidden.has("1.1")
      ? []
      : Array.from({ length: empty }, (_, n) => freeSpot(n));
    const accepts = squareAccepts(ctx.site.theme);
    const ads = spots.length > 0 && freeAdShows(ctx, spots, accepts);
    const offset = ads ? columnOffset(ctx) : 0;
    return (
      <section className="sb-container sb-mosaic">
        {list.map((post, i) => (
          <a href={href(ctx, postPath(post))} key={post.id}>
            <Img alt="" src={post.coverImage} />
            <span>
              <em>{categoryOf(ctx.site, post)?.name ?? ""}</em>
              <strong>{post.title}</strong>
              {i === 0 ? <small>{post.excerpt}</small> : null}
            </span>
          </a>
        ))}
        {ads
          ? spots.map((spot, n) => (
              <div className="sb-mosaic-ad" key={spot}>
                <AdBox
                  accepts={accepts}
                  ctx={ctx}
                  items={[]}
                  label="Publicidade"
                  link=""
                  offset={offset + n}
                  seconds={6}
                  size="square"
                  spot={spot}
                />
              </div>
            ))
          : null}
      </section>
    );
  },
  type: "mosaic",
});

/** Círculos de hoje a partir das categorias (com a capa do post mais recente de cada uma). */
const categoryRounds = (site: Site, mode: "edit" | "view") => {
  const all = visiblePosts(site, mode);
  return site.categories
    .map(c => ({ c, post: all.find(x => x.categoryId === c.id) }))
    .filter(x => x.post)
    .map(({ c, post }) => ({
      image: post?.coverImage ?? "",
      label: c.name,
      url: categoryPath(c),
    }));
};

const roundChips = defineBlock(
  z.object({
    /** "yes" = cada círculo é uma categoria do site; "no" = os círculos próprios do bloco (`items`). */
    auto: z.enum(["yes", "no"]).default("yes").catch("yes"),
    items: z
      .array(z.object({ image: str(), label: str(), url: str("#") }))
      .default([]),
    title: str("Navegue por categoria"),
  }),
  {
    // Desligar "Usar as categorias do site" com a lista vazia copia os círculos de hoje: o visual não muda, e daí em
    // diante eles são só deste bloco (mudar um não mexe nas categorias nem nas outras cópias do elemento).
    derive: (key, props, site) =>
      key === "auto" &&
      props.auto === "no" &&
      !(Array.isArray(props.items) && props.items.length)
        ? { items: categoryRounds(site, "edit") }
        : undefined,
    fields: [
      { key: "title", kind: "text", label: "Título" },
      {
        help: "Ligado: cada círculo é uma categoria do site (nome e foto vêm dela, e mudar o nome muda a categoria). Desligado: círculos próprios deste bloco — mudar um não mexe nas categorias nem nas outras cópias.",
        key: "auto",
        kind: "switch",
        label: "Usar as categorias do site",
        pin: true,
      },
      {
        itemFields: [
          { key: "image", kind: "image", label: "Foto" },
          { key: "label", kind: "text", label: "Nome" },
          { key: "url", kind: "url", label: "Link" },
        ],
        key: "items",
        kind: "list",
        label: "Círculos",
        pin: true,
        showWhen: { equals: "no", key: "auto" },
      },
    ],
    group: "blog",
    label: "Categorias em círculos",
    render: (p, ctx) => {
      const own = p.auto === "no";
      const rounds = own ? p.items : categoryRounds(ctx.site, ctx.mode);
      if (rounds.length === 0) return null;
      return (
        <section className="sb-container sb-rounds">
          <h2>{p.title}</h2>
          <div className="sb-rounds-row">
            {rounds.map((r, i) => (
              <a
                className="sb-round"
                // No editor, clicar num círculo próprio abre os campos dele (não os da categoria).
                data-sb-field={
                  own && ctx.mode === "edit" ? `items.${i}` : undefined
                }
                href={href(ctx, r.url || "#")}
                // biome-ignore lint/suspicious/noArrayIndexKey: círculos próprios podem repetir nome e link
                key={`${r.url}-${i}`}
              >
                <Img alt="" src={r.image} />
                {r.label}
              </a>
            ))}
          </div>
        </section>
      );
    },
    type: "roundChips",
  }
);

const DEFAULT_SCORES = [
  ["15:00", "AZU", "VER", "Liga Nacional"],
  ["16:30", "LEO", "FAL", "Liga Nacional"],
  ["17:00", "TIG", "URS", "Copa do Estado"],
  ["19:30", "ESC", "NAU", "Liga Nacional"],
  ["20:00", "COM", "ATL", "Copa do Estado"],
  ["21:30", "RAI", "SOL", "Liga Nacional"],
].map(([time, home, away, league]) => ({
  away: away as string,
  home: home as string,
  league: league as string,
  time: time as string,
}));

/** Um jogo da faixa: horário (ou placar / "Ao vivo 67'"), os dois times (com escudo, se houver) e o campeonato. */
interface ScoreCard {
  away: string;
  awayLogo?: string;
  home: string;
  homeLogo?: string;
  league: string;
  time: string;
}

/** Os jogos da Agenda (API) no formato da faixa. */
function scoreCards(games: WidgetsGame[], liveLabel: string): ScoreCard[] {
  return games.map(g => {
    const typed = g.home && g.away ? undefined : splitMatch(g.match);
    const center = g.center ?? typed?.center ?? "";
    const time = g.live
      ? `${liveLabel}${g.clock ? ` ${g.clock}` : ""}`
      : [g.when, center].filter(Boolean).join(" · ");
    return {
      away: g.away?.name ?? typed?.away ?? "",
      awayLogo: g.away?.logo,
      home: g.home?.name ?? typed?.home ?? "",
      homeLogo: g.home?.logo,
      league: g.league,
      time,
    };
  });
}

function ScoreCardView({ card }: { card: ScoreCard }) {
  return (
    <div className="sb-score">
      <small>{card.time}</small>
      <b>
        {card.homeLogo ? (
          <img alt="" loading="lazy" src={card.homeLogo} />
        ) : null}
        {card.home}
      </b>
      <b>
        {card.awayLogo ? (
          <img alt="" loading="lazy" src={card.awayLogo} />
        ) : null}
        {card.away}
      </b>
      <small>{card.league}</small>
    </div>
  );
}

/** O espaço livre da faixa de jogos só aceita a faixa larga. */
const STRIP_ACCEPTS: readonly AdFormat[] = ["faixa"];

const scoreStrip = defineBlock(
  z.object({
    /**
     * "yes" = os mesmos jogos da Agenda do "Economia, agenda e horóscopo" (placar da ESPN pela rota do Atlas, guardados
     * em `feed`); "no" = os jogos digitados em `items`.
     */
    auto: z.enum(["yes", "no"]).default("yes").catch("yes"),
    /** Últimos jogos buscados (o site publicado sai com eles e o script atualiza). */
    feed: z.record(z.unknown()).default({}),
    items: z
      .array(
        z.object({
          away: str(),
          home: str(),
          league: str(),
          time: str(),
        })
      )
      .default(DEFAULT_SCORES),
    /** Campeonatos (códigos do placar da ESPN); vazio ("Todas") = todos os da lista. */
    leagues: z.array(z.string()).default([]),
    liveLabel: str("Ao vivo"),
  }),
  {
    fields: [
      {
        help: "Ligado: os mesmos jogos da Agenda (hoje e próximos dias, com escudos), que se atualizam sozinhos no site. Desligado: você digita os jogos.",
        key: "auto",
        kind: "switch",
        label: "Jogos automáticos (placar da ESPN)",
        pin: true,
      },
      {
        help: "“Todas” mostra os jogos de todos os campeonatos da lista.",
        key: "leagues",
        kind: "checklist",
        label: "Jogos de quais campeonatos",
        options: LEAGUES.map(l => ({ label: l.label, value: l.value })),
        pin: true,
        showWhen: { equals: "yes", key: "auto" },
      },
      {
        itemFields: [
          { key: "time", kind: "text", label: "Horário" },
          { key: "home", kind: "text", label: "Time da casa" },
          { key: "away", kind: "text", label: "Time visitante" },
          { key: "league", kind: "text", label: "Campeonato" },
        ],
        key: "items",
        kind: "list",
        label: "Jogos",
        showWhen: MANUAL,
      },
      {
        key: "liveLabel",
        kind: "text",
        label: "Selo de jogo em andamento",
        showWhen: { equals: "yes", key: "auto" },
      },
    ],
    group: "blog",
    label: "Faixa de jogos",
    render: (p, ctx) => {
      const auto = p.auto === "yes";
      const games = auto
        ? ((p.feed as Partial<WidgetsData>).agenda?.games ?? [])
        : [];
      const cards: ScoreCard[] = auto
        ? scoreCards(games, p.liveLabel)
        : p.items.map(i => ({ ...i }));
      if (!auto && cards.length === 0) return null;
      // Carrossel infinito: a lista vai duas vezes numa trilha que anda metade da largura e volta sem emenda.
      const roll = cards.length > 1;
      // Sem jogos, a faixa fica vazia: espaço livre para uma faixa larga embaixo do aviso (se os jogos chegarem
      // depois, pelo script do site, ela some — CSS `:has(.sb-score)`).
      const freeAd =
        auto &&
        cards.length === 0 &&
        freeAdShows(ctx, [freeSpot(0)], STRIP_ACCEPTS) ? (
          <div className="sb-container sb-ad-wrap sb-scores-free">
            <AdBox
              accepts={STRIP_ACCEPTS}
              ctx={ctx}
              items={[]}
              label="Publicidade"
              link=""
              seconds={6}
              size="banner"
              spot={freeSpot(0)}
            />
          </div>
        ) : null;
      return (
        <>
          <section
            className={
              roll ? "sb-container sb-scores is-roll" : "sb-container sb-scores"
            }
            data-sb-widgets={
              auto && !ctx.thumbnail
                ? JSON.stringify({
                    leagues: agendaLeagues(p.leagues),
                    live: p.liveLabel,
                    scores: true,
                  })
                : undefined
            }
          >
            <div
              className="sb-scores-track"
              data-w="scores"
              style={
                roll
                  ? ({
                      "--sb-scores-dur": `${Math.max(20, cards.length * 5)}s`,
                    } as CSSProperties)
                  : undefined
              }
            >
              {cards.length === 0 ? (
                <small className="sb-scores-empty">
                  Sem jogos nos próximos dias nesses campeonatos.
                </small>
              ) : null}
              {cards.map((c, i) => (
                // biome-ignore lint/suspicious/noArrayIndexKey: os jogos podem repetir
                <ScoreCardView card={c} key={`a${i}`} />
              ))}
              {roll ? (
                <div aria-hidden="true" className="sb-scores-copy">
                  {cards.map((c, i) => (
                    // biome-ignore lint/suspicious/noArrayIndexKey: os jogos podem repetir
                    <ScoreCardView card={c} key={`b${i}`} />
                  ))}
                </div>
              ) : null}
            </div>
          </section>
          {freeAd}
        </>
      );
    },
    type: "scoreStrip",
  }
);

const tvHero = defineBlock(z.object({ categorySlug: str() }), {
  fields: [
    { key: "categorySlug", kind: "text", label: "Categoria (vazio = todas)" },
  ],
  group: "blog",
  label: "Banner de TV (destaque + abas)",
  render: (p, ctx) => {
    const list = pool(ctx, p.categorySlug).list;
    const lead = list[0];
    if (!lead) return null;
    return (
      <section
        className="sb-tvhero"
        style={{ backgroundImage: `url(${lead.coverImage})` }}
      >
        <div className="sb-container">
          <strong>{lead.title}</strong>
          <nav>
            {cycle(list, 1, 4).map(post => (
              <a href={href(ctx, postPath(post))} key={post.id}>
                {post.title.length > 38
                  ? `${post.title.slice(0, 36)}…`
                  : post.title}
              </a>
            ))}
          </nav>
        </div>
      </section>
    );
  },
  type: "tvHero",
});

export const portalHubBlocks = [
  hubFront,
  hubRolou,
  hubSections,
  hubWidgets,
  hubVideos,
  hubTop,
  catSlider,
  catChips,
  skinBar,
  mosaic,
  roundChips,
  scoreStrip,
  tvHero,
];
