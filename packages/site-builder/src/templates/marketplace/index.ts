import type { Block, Fx, Page, Site, SiteTemplate } from "../../model/index.js";
import { BRAND } from "./brand.js";
import { IMG } from "./images.js";
import {
  type LegalBrand,
  type LegalItem,
  privacidade,
  termos,
} from "./legal.js";
import { categories, posts } from "./posts.js";

/**
 * Template "Marketplace": migração do marketplace.centraldomarketing.com (WordPress + Elementor) com a
 * variante `marketplace`. Textos, produtos, categorias, efeitos e imagens vêm do original (as imagens ficam
 * hospedadas no Atlas, ver `images.ts`); marca e contatos ficam em `brand.ts`. Inventário:
 * `plans/marketplace-inventario.md`.
 */

let seq = 0;
const block = (
  type: string,
  props: Record<string, unknown>,
  extra?: Pick<Block, "byDevice" | "elStyles" | "fx" | "style">
): Block => ({ id: `mk-${seq++}`, props, type, ...extra });

const page = (
  slug: string,
  title: string,
  blocks: Block[],
  extra?: Partial<Page>
): Page => ({
  blocks,
  id: `page-${slug || "home"}`,
  slug,
  status: "published",
  title,
  ...extra,
});

/** Título de seção centralizado ("TOP Produtos 💥"…), que desce suave como no original. */
const sectionTitle = (
  text: string,
  /** Respiro no celular (o original muda de seção para seção). */
  mobilePadding: string,
  extra?: Pick<Block, "elStyles">,
  /** Respiro no tablet; vazio mantém o do computador. */
  tabletPadding?: string
) =>
  block(
    "heading",
    { align: "center", level: "h2", subtitle: "", text },
    {
      byDevice: {
        mobile: {
          elStyles: { "1": { padding: "0" } },
          style: { padding: mobilePadding },
        },
        ...(tabletPadding
          ? {
              tablet: {
                elStyles: { "1": { padding: "0" } },
                style: { padding: tabletPadding },
              },
            }
          : {}),
      },
      fx: { "1": { enter: "fadeInDown" } },
      ...extra,
    }
  );

const rise: Fx = { enter: "fadeInUp" };

const LEGAL_BRAND: LegalBrand = {
  domain: BRAND.domain,
  email: BRAND.email,
  name: BRAND.legalName,
};

const banner = (title: string) =>
  block("mkBanner", {
    leftImage: IMG.bannerLeft,
    midImage: IMG.bannerMid,
    rightImage: IMG.bannerRight,
    title,
  });

const search = () =>
  block("categorySearch", {
    buttonLabel: "Pesquisar",
    categoriesLabel: "Categorias",
    layout: "compact",
    placeholder: "Digite aqui...",
    selectLabel: "Selecionar categoria",
  });

const productGrid = (
  moreLabel: string,
  emptyText: string,
  extra?: Pick<Block, "byDevice" | "style">
) =>
  block(
    "postList",
    {
      buttonLabel: moreLabel,
      cardStyle: "product",
      emptyText,
      includeCurrent: "yes",
      limit: 100,
      title: "",
    },
    extra
  );

/* ───────────────────────── conteúdos repetidos ───────────────────────── */

/** "Blogs" parceiros (home e /blogs/): links externos, abrem em nova aba. */
const PARTNERS = [
  {
    image: IMG.partner("seguidores"),
    shade: "linear-gradient(rgba(17,17,17,0) 38%,rgba(17,17,17,0.95) 73%)",
    tag: "Redes Sociais",
    text: "Tudo sobre o algoritmo das plataformas, tendências, estratégias e muito mais…",
    title: "Seguidores em Alta",
    url: "https://seguidoresemalta.com/",
  },
  {
    image: IMG.partner("marketingRaiz"),
    shade: "linear-gradient(rgba(17,17,17,0) 55%,rgba(17,17,17,0.9) 70%)",
    tag: "Marketing",
    text: "Conteúdo para quem quer aprender marketing digital de verdade, sem enrolação…",
    title: "Marketing Raiz",
    url: "https://marketingraiz.com/",
  },
  {
    image: IMG.partner("spy"),
    shade: "linear-gradient(rgba(17,17,17,0) 46%,rgba(17,17,17,0.9) 70%)",
    tag: "Tecnologia",
    text: "Noticias tecnológicas, IA, guias, tutoriais, tendências e muito mais…",
    title: "007SpyHacker",
    url: "https://007spyhacker.com/",
  },
  {
    image: IMG.partner("renovada"),
    shade: "linear-gradient(rgba(17,17,17,0) 39%,rgba(17,17,17,0.9) 70%)",
    tag: "Cristão",
    text: "Seja edificado pela palavra de Deus e fortaleça a sua fé…",
    title: "Renovada",
    url: "https://www.renovada12.com.br/blog/",
  },
  {
    image: IMG.partner("zyrion"),
    shade: "linear-gradient(rgba(17,17,17,0) 42%,rgba(17,17,17,0.9) 69%)",
    tag: "Jornal",
    text: "Notícias, informações e entretenimento de qualidade para uma experiência incrível…",
    title: "Zyrion Brazil",
    url: "https://zyrionbrazil.com/",
  },
  {
    image: IMG.partner("central"),
    shade: "linear-gradient(rgba(17,17,17,0) 50%,rgba(17,17,17,0.7) 80%)",
    tag: "Marketing",
    text: "O portal mais completo de conteúdos voltados ao mundo digital…",
    title: "Central do Marketing",
    url: "https://centraldomarketing.com/",
  },
].map(p => ({ ...p, linkLabel: "Acessar" }));

const partnerCards = (extra?: Pick<Block, "byDevice" | "style">) =>
  block(
    "mkCards",
    { avatar: IMG.avatar, columns: 3, items: PARTNERS },
    { fx: { "1.1": { ...rise, each: true, stagger: 100 } }, ...extra }
  );

/** Os 4 tipos de produto (home e /categorias/). Ícones sólidos em laranja, os mesmos do original. */
const productTypes = (extra?: Pick<Block, "byDevice" | "style">) =>
  block(
    "featureGrid",
    {
      columns: 4,
      items: [
        {
          icon: "bookReader",
          text: "Do básico ao avançado: tudo que você precisa para evoluir",
          title: "Cursos",
        },
        {
          icon: "addressBook",
          text: "Conteúdos ricos, estratégicos e prontos para aplicar",
          title: "E-books",
        },
        {
          icon: "asymmetrik",
          text: "Menos tarefas manuais, mais tempo para crescer",
          title: "Sistemas",
        },
        {
          icon: "objectUngroup",
          text: "O que não se encaixa nas outras categorias, mas faz total sentido pra você",
          title: "Outros",
        },
      ].map(it => ({
        ...it,
        image: "",
        kicker: "",
        linkLabel: "",
        tag: "",
        url: "",
      })),
      style: "icon",
    },
    { fx: { "1.1": { ...rise, each: true, stagger: 100 } }, ...extra }
  );

/** "Powered by" + selo SIMINT. Na home o selo é menor e fica mais longe dos cartões do que em /blogs/. */
const powered = (size: "home" | "blogs") => {
  const home = size === "home";
  return [
    block(
      "text",
      { text: BRAND.poweredBy.label },
      {
        byDevice: {
          mobile: { style: { padding: "82px 0 0" } },
          tablet: { style: { padding: home ? "80px 0 0" : "96px 0 0" } },
        },
        style: {
          color: BRAND.colors.title,
          padding: home ? "155px 0 0" : "96px 0 0",
          textAlign: "center",
        },
      }
    ),
    block(
      "image",
      {
        alt: BRAND.poweredBy.alt,
        src: IMG.poweredBy,
        url: BRAND.poweredBy.url,
      },
      {
        byDevice: {
          mobile: {
            style: home
              ? { margin: "-30px auto 0", maxWidth: "250px" }
              : { margin: "-10px auto 0", maxWidth: "271px" },
          },
        },
        style: home
          ? { margin: "-15px auto 0", maxWidth: "390px", padding: "0 0 40px" }
          : { margin: "30px auto 0", maxWidth: "516px", padding: "0 0 30px" },
      }
    ),
  ];
};

/* ───────────────────────── páginas ───────────────────────── */

const TOP = [
  "ebook-gatilhos-mentais",
  "o-outro-lado-da-internet",
  "insta-fan-fortune",
];

/** Ranking "Mais quentes" do original. "Resolvit" não tem página lá (404): aponta para /produtos/. */
const HOT: [
  title: string,
  slug: string | null,
  thumb: Parameters<typeof IMG.rank>[0],
][] = [
  ["Insta Fan Fortune", "insta-fan-fortune", "insta-fan-fortune"],
  [
    "Habilidades de Comunicação",
    "ebook-habilidades-de-comunicacao",
    "habilidades-de-comunicacao",
  ],
  ["Academia do Corte", "academia-do-corte", "academia-do-corte"],
  ["Atlas Hosting", "atlashosting", "atlashosting"],
  ["Resolvit", null, "resolvit"],
  ["Viral Pack", "viralpack", "viralpack"],
  ["757 Presets", "757-presets", "757-presets"],
  ["VSL milionário", "e-book-vsl-milionario", "vsl-milionario"],
  ["ÁreaFlix", "areaflix-area-de-membros", "areaflix"],
  ["Gestão Patrimonial", "controle-patrimonial", "gestao-patrimonial"],
];

/** Categorias da home: ordem e rótulo com emoji, como no original (a contagem é calculada). */
const HOME_CATEGORIES: [slug: string, label: string][] = [
  ["dinheiro-e-financas", "💰 Dinheiro e Finanças"],
  ["marketing", "🎯 Marketing"],
  ["saude-e-fitness", "💪🏻 Saúde & Fitness"],
  ["desenvolvimento-pessoal", "📚 Desenvolvimento Pessoal"],
  ["cursos-profissionalizantes", "🎓 Cursos Profissionalizantes"],
  ["sistemas", "🧑🏻‍💻 Sistemas"],
  ["servicos", "👨‍💻 Serviços"],
  ["outros", "🔎 Outros"],
];

const categoryCards = (
  list: [slug: string, label: string][],
  labelStyle: "caption" | "tag",
  extra?: Pick<Block, "byDevice" | "fx" | "style">
) =>
  block(
    "categoryGrid",
    {
      buttonLabel: "",
      buttonUrl: "",
      headImage: "",
      images: list.map(([slug]) => ({ src: IMG.category(slug), text: "" })),
      items: list.map(([category, label]) => ({ category, label })),
      labelStyle,
      limit: 0,
      showCount: labelStyle === "caption" ? "yes" : "no",
      subtitle: "",
      title: "",
    },
    extra
  );

const productOf = (slug: string) => posts.find(p => p.slug === slug);

const home = page("", "Marketplace", [
  block(
    "mkHero",
    {
      background: IMG.stars,
      button2Label: "Ver Produtos",
      button2Url: "/produtos/",
      buttonLabel: "Explorar",
      buttonUrl: "/categorias/",
      decorA: IMG.decorA,
      decorB: IMG.decorB,
      image: IMG.hero,
      imageHover: IMG.heroHover,
      layout: "hero",
      level: "h1",
      text: "Aqui temos soluções para levar seu jogo para o próximo nível. Transforme conhecimento em resultados agora mesmo!",
      title: "Tudo o que você precisa para crescer no digital, em um só lugar",
    },
    {
      // Como no original: foto + faixa aparecem depois (700 ms); título desce, botões sobem, o texto fica parado;
      // os enfeites giram ao entrar — o grande segue o mouse ao contrário, o pequeno acompanha o mouse.
      fx: {
        "1.1.1": { delay: 700, enter: "fadeIn" },
        "1.1.2.1": { enter: "fadeInDown" },
        "1.1.2.3": rise,
        "1.2": { enter: "rotateIn", mouse: -3 },
        "1.3": { delay: 200, enter: "rotateIn", mouse: 3 },
      },
    }
  ),
  sectionTitle("TOP Produtos 💥", "0 0 20px", undefined, "0 0 19px"),
  block(
    "mkCards",
    {
      avatar: IMG.avatar,
      columns: 3,
      items: TOP.map((slug, i) => {
        const p = productOf(slug);
        const tags = ["Neuromarketing", "Marketing", "Dinheiro e Finanças"];
        return {
          image: IMG.top[i] ?? IMG.product(slug),
          linkLabel: "Adquirir agora",
          // Degradês do original, cartão a cartão (computador e celular).
          shade: [
            "linear-gradient(rgba(0,0,0,0) 50%,#000 90%)",
            "linear-gradient(rgba(17,17,17,0) 72%,rgba(17,17,17,0.7) 95%)",
            "linear-gradient(rgba(17,17,17,0) 59%,rgba(17,17,17,0.95) 70%)",
          ][i],
          shadeMobile: [
            "linear-gradient(rgba(0,0,0,0) 0%,rgba(0,0,0,0.95) 77%)",
            "linear-gradient(rgba(17,17,17,0) 27%,rgba(17,17,17,0.83) 62%)",
            "linear-gradient(rgba(17,17,17,0) 11%,rgba(17,17,17,0.88) 50%)",
          ][i],
          tag: tags[i],
          text: p?.excerpt ?? "",
          title: [
            "Gatilhos Mentais",
            "O Outro Lado da Internet",
            "Insta Fan Fortune",
          ][i],
          url: `/${slug}/`,
        };
      }),
    },
    {
      // No celular o texto dos 3 cartões TOP tem 25px a mais de respiro que os de Parceiros.
      byDevice: {
        mobile: {
          elStyles: Object.fromEntries(
            [1, 2, 3].map(n => [`1.1.${n}.1.3.2`, { padding: "5px 0 20px" }])
          ),
        },
        // No tablet as linhas de cartões TOP encostam uma na outra.
        tablet: { elStyles: { "1.1": { gap: "0" } } },
      },
      fx: { "1.1": rise },
    }
  ),
  sectionTitle("Mais quentes 🔥", "60px 0 20px", undefined, "90px 0 20px"),
  block(
    "mkRank",
    {
      badge: "🔥",
      badgeImage: IMG.fire,
      columns: 5,
      items: HOT.map(([title, slug, thumb]) => ({
        image: IMG.rank(thumb),
        title,
        url: slug ? `/${slug}/` : "/produtos/",
      })),
    },
    { fx: { "1.1": { ...rise, each: true, stagger: 60 } } }
  ),
  sectionTitle("Categorias 🚀", "70px 0 30px", undefined, "89px 0 31px"),
  categoryCards(HOME_CATEGORIES, "caption", {
    fx: { "1.1": { each: true, enter: "fadeIn", stagger: 80 } },
  }),
  block(
    "textMarquee",
    {
      color: BRAND.colors.accent,
      direction: "left",
      items: [{ text: "MARKETPLACE" }, { text: "CENTRAL DO MARKETING" }],
      seconds: 55,
      separator: "",
      size: 200,
      sizeMobile: 60,
      sizeTablet: 90,
    },
    {
      byDevice: {
        mobile: { style: { padding: "100px 0 0" } },
        tablet: { style: { padding: "120px 0 0" } },
      },
      style: { padding: "214px 0 0" },
    }
  ),
  productTypes(),
  sectionTitle(
    "Por que somos os melhores? ⚡",
    "45px 0 21px",
    { elStyles: { "1": { padding: "0 0 30px" } } },
    "0 0 30px"
  ),
  block(
    "mkVideo",
    {
      background: IMG.videoBg,
      image: IMG.video,
      playImage: IMG.play,
      playLabel: "Assistir ao vídeo",
      videoUrl: BRAND.video,
    },
    // Parallax nas linhas de fundo (1º filho), como no original.
    { fx: { "1.1": { parallax: -4 } } }
  ),
  sectionTitle(
    "Parceiros:",
    "75px 0 22px",
    { elStyles: { "1": { padding: "0 0 30px" } } },
    "100px 0 20px"
  ),
  // No tablet o original põe a Central do Marketing na 2ª linha, antes do 007SpyHacker.
  partnerCards({
    byDevice: {
      tablet: {
        elStyles: Object.fromEntries(
          [1, 2, 6, 3, 4, 5].map((n, i) => [
            `1.1.${n}`,
            { order: String(i + 1) },
          ])
        ),
      },
    },
  }),
  ...powered("home"),
]);

const produtos = page("produtos", "Produtos", [
  banner("Seu negócio merece\nmais do que o básico"),
  search(),
  productGrid("Ver mais »", "Nenhum produto encontrado."),
]);

/** Ordem das categorias em /categorias/ (a mesma de `CATEGORIES`). */
const CATEGORY_PAGE: [string, string][] = [
  ["dinheiro-e-financas", ""],
  ["marketing", ""],
  ["desenvolvimento-pessoal", ""],
  ["sistemas", ""],
  ["saude-e-fitness", ""],
  ["cursos-profissionalizantes", ""],
  ["servicos", ""],
  ["outros", ""],
];

const categoriasPage = page("categorias", "Categorias", [
  categoryCards(CATEGORY_PAGE, "tag", {
    byDevice: {
      mobile: { style: { padding: "21px 0 0" } },
      tablet: { style: { padding: "21px 0 0" } },
    },
    fx: { "1.1": { ...rise, each: true, stagger: 100 } },
    style: { padding: "110px 0 0" },
  }),
  productTypes({
    byDevice: {
      mobile: { style: { padding: "21px 0 109px" } },
      tablet: { style: { padding: "20px 0 71px" } },
    },
    style: { padding: "63px 0 0" },
  }),
]);

const blogs = page("blogs", "Blogs", [
  partnerCards({
    byDevice: {
      mobile: { style: { padding: "50px 0 0" } },
      tablet: { style: { padding: "50px 0 0" } },
    },
    style: { padding: "100px 0 0" },
  }),
  ...powered("blogs"),
]);

const pesquisa = page("pesquisa", "Resultado da pesquisa", [
  banner("Resultado da pesquisa"),
  search(),
  productGrid("", "Nenhum produto encontrado para a sua pesquisa."),
]);

const notFound = page("404", "Página não encontrada", [
  block("mkHero", {
    background: IMG.errorBg,
    button2Label: "",
    button2Url: "",
    buttonLabel: "Página inicial",
    buttonUrl: "/",
    decorA: "",
    decorB: "",
    image: IMG.errorArt,
    layout: "error",
    level: "h1",
    text: "Desculpe! A página que você estava procurando não pôde ser encontrada.\n\nTente procurá-la ou navegue pelo nosso site.",
    title: "Página não encontrada!",
  }),
  block(
    "textMarquee",
    {
      color: BRAND.colors.accent,
      direction: "left",
      items: [{ text: "DESCULPE" }, { text: "PÁGINA NÃO ENCONTRADA" }],
      seconds: 40,
      separator: "•",
      size: 200,
      sizeMobile: 60,
      sizeTablet: 90,
    },
    // Sobe 90 px sobre o cartão, como no original.
    {
      // No tablet o original esconde o letreiro.
      byDevice: {
        mobile: { style: { margin: "0", padding: "0 0 60px" } },
        tablet: { style: { display: "none" } },
      },
      style: { margin: "-110px 0 0", padding: "0 0 110px" },
    }
  ),
]);

/**
 * Texto legal num bloco de texto só, como no original (um widget com parágrafos, títulos e listas):
 * "## " é título de seção, "### " subtítulo e itens de lista seguidos formam uma lista.
 */
const legalText = (items: LegalItem[]) => {
  const parts: string[] = [];
  let list: string[] = [];
  const flush = () => {
    if (list.length) parts.push(list.map(t => `• ${t}`).join("\n"));
    list = [];
  };
  for (const [kind, text] of items) {
    if (kind === "li") {
      list.push(text);
      continue;
    }
    flush();
    parts.push(
      kind === "h" ? `## ${text}` : kind === "s" ? `### ${text}` : text
    );
  }
  flush();
  return block("text", { text: parts.join("\n\n") });
};

const legalPage = (slug: string, title: string, items: LegalItem[]) =>
  page(
    slug,
    title,
    [
      banner(title),
      legalText(items),
      block("button", {
        buttonLabel: "Voltar",
        buttonUrl: "/",
        variant: "primary",
      }),
    ],
    { prose: true }
  );

/* ───────────────────────── site ───────────────────────── */

const site: Site = {
  categories,
  categoryLayout: [
    banner(""),
    search(),
    // A página da categoria tem mais respiro antes do rodapé que /produtos/, como no original.
    productGrid("", "Ainda não há produtos nesta categoria.", {
      style: { padding: "0 0 41px" },
    }),
  ],
  footer: [
    block("ctFooter", {
      columns: [
        {
          links:
            "Produtos | /produtos/\nCategorias | /categorias/\nBlogs | /blogs/",
          title: "Menu",
        },
        {
          links:
            "Política de privacidade | /politica-de-privacidade/\nTermos de uso | /termos-de-uso/",
          title: "Políticas e Termos",
        },
      ],
      copyright: BRAND.copyright,
      logo: IMG.logo,
      logoText: "",
      socials: [],
    }),
  ],
  header: [
    block("header", {
      buttonLabel: "",
      buttonUrl: "",
      logo: IMG.logo,
      logoText: "",
      searchLabel: "",
    }),
  ],
  menu: [
    { href: "/produtos/", label: "Produtos" },
    { href: "/categorias/", label: "Categorias" },
    { href: "/blogs/", label: "Blogs" },
  ],
  name: BRAND.name,
  pages: [
    home,
    produtos,
    categoriasPage,
    blogs,
    pesquisa,
    notFound,
    legalPage(
      "politica-de-privacidade",
      "Política de Privacidade",
      privacidade(LEGAL_BRAND)
    ),
    legalPage("termos-de-uso", "Termos de Uso", termos(LEGAL_BRAND)),
  ],
  // A página do produto é só o site dele incorporado (sem capa nem título), como no original.
  postLayout: [block("postContent", { metaCover: "no", showMeta: "no" })],
  posts,
  theme: {
    accent: BRAND.colors.accent,
    active: BRAND.colors.active,
    bg: BRAND.colors.bg,
    card: BRAND.colors.surface,
    favicon: IMG.favicon,
    fg: BRAND.colors.muted,
    fontBody: "'Roboto', sans-serif",
    fontHeading: "'Sora', sans-serif",
    line: BRAND.colors.line,
    muted: BRAND.colors.muted,
    pink: BRAND.colors.pink,
    soft: BRAND.colors.soft,
    title: BRAND.colors.title,
    variant: "marketplace",
  },
};

export const marketplace: SiteTemplate = {
  description:
    "Vitrine de produtos digitais escura com gradiente laranja e rosa: hero com foto inclinada, destaques, ranking, categorias, letreiro, vídeo e parceiros; 16 produtos em 8 categorias, cada um com a página do próprio site incorporada, busca e páginas legais. Igual ao Marketplace Central do Marketing, com as imagens originais.",
  id: "marketplace",
  name: "Marketplace — Vitrine de Produtos",
  preview: IMG.hero,
  site,
  tags: ["Loja", "Marketing", "Landing"],
};
