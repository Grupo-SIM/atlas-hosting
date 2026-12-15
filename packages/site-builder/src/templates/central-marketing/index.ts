import type { Block, Page, Site, SiteTemplate } from "../../model/index.js";
import { BRAND } from "./brand.js";
import {
  BLOG_IMAGES,
  CAROUSEL_LOGOS,
  CATEGORY_IMAGES,
  HERO_AVATARS,
  IMG,
  PRODUCT_IMAGES,
  TESTIMONIAL_AVATARS,
} from "./images.js";
import { LEGAL, type LegalItem } from "./legal.js";
import { categories, posts } from "./posts.js";

/**
 * Template do centraldomarketing.com (WordPress + Elementor do Breno, migrado para o Criador de Sites): textos, links,
 * imagens, categorias e os 44 posts são os do original (levantamento de 2026-12-14); layout e efeitos medidos de lá.
 */
let seq = 0;
const block = (
  type: string,
  props: Record<string, unknown>,
  children?: Block[],
  fx?: Block["fx"]
): Block => ({ children, fx, id: `ct-${seq++}`, props, type });

/** Mesmo bloco, com âncora para links `#nome` (ex.: o "Saber mais" da home). */
const anchored = (anchor: string, b: Block): Block => ({ ...b, anchor });

/** Redes do rodapé, na ordem do original ("Video" = Kwai). */
const SOCIALS = [
  ["Instagram", "https://www.instagram.com/centraldomarketingbr/"],
  ["YouTube", BRAND.youtubeUrl],
  ["X", "https://x.com/centraldomktbr"],
  ["Facebook", "https://www.facebook.com/centraldomarketingbr/"],
  ["Threads", "https://www.threads.com/@centraldomarketingbr"],
  ["TikTok", "https://www.tiktok.com/@centraldomarketingbr"],
  ["Video", "https://www.kwai.com/@centraldomarketing"],
].map(([label, url]) => ({ label, url }));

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

/** Entrada em sequência (como no original: 0, 100, 200… ms) nos filhos de um elemento. */
const stagger = (
  step = 100,
  enter: "fadeIn" | "fadeInUp" | "fadeInRight" = "fadeInUp"
) => ({ each: true, enter, stagger: step });

const legalBlocks = (items: LegalItem[]): Block[] =>
  items.map(([kind, text]) =>
    kind === "t"
      ? block("text", { text })
      : block("heading", { align: "left", level: kind, subtitle: "", text })
  );

const legalPage = (slug: string, title: string, items: LegalItem[]) =>
  page(
    slug,
    title,
    [
      block(
        "ctBanner",
        { image: IMG.legalBanner, mode: "title", title },
        undefined,
        { "1.1.1": { enter: "fadeInUp" } }
      ),
      ...legalBlocks(items),
    ],
    { prose: true }
  );

/** Os 9 vídeos recomendados da home (canal da Central do Marketing), na ordem do original. */
const VIDEOS = [
  "2z39bEyVSoI",
  "PoJp--Et920",
  "m4K0quoikDs",
  "HZ80xlo9HxQ",
  "f4SyJXW-UI0",
  "nY26-6JnH1c",
  "7awz3nqzMtM",
  "aRn1sz_6PXQ",
  "SbR-9RpPGhY",
].map(id => ({
  title: "",
  youtubeId: `https://www.youtube.com/watch?v=${id}`,
}));

/** Ordem dos cartões na página /categorias/ (a do original) e o nome mostrado quando difere do da categoria. */
const CATEGORY_CARDS: [slug: string, label: string][] = [
  ["copy", ""],
  ["gestao-de-trafego", ""],
  ["monetizacao-vendas", ""],
  ["funil-de-vendas", ""],
  ["design", ""],
  ["edicao-de-videos", ""],
  ["email-marketing", "E-mail Marketing"],
  ["redes-sociais", ""],
  ["sites", ""],
  ["seo", ""],
  ["afiliados", ""],
  ["inbound-marketing", ""],
  ["crm", ""],
  ["produtividade", ""],
  ["branding", ""],
  ["neuromarketing", ""],
];

/** Os 9 nichos em destaque na home (ícone, título e chamada de cada cartão). */
const HOME_CATEGORIES = [
  {
    icon: "keyboard",
    slug: "copy",
    text: "Como usar palavras que vendem e criam conexões reais com o público-alvo.",
    title: "Copywriting",
  },
  {
    icon: "chatMoney",
    slug: "monetizacao-vendas",
    text: "Entenda como transformar audiência em lucro com táticas simples, escaláveis e reais.",
    title: "Monetização & Vendas",
  },
  {
    icon: "objects",
    slug: "gestao-de-trafego",
    text: "Aprenda do zero ao avançado como ganhar dinheiro com anuncios online.",
    title: "Gestão de Tráfego",
  },
  {
    icon: "news",
    slug: "seo",
    text: "Entenda como a otimização para motores de busca pode mudar o nível do seu negócio.",
    title: "SEO",
  },
  {
    icon: "devices",
    slug: "edicao-de-videos",
    text: "Dicas práticas, rápidas e aplicáveis no dia a dia, do zero ao avançado.",
    title: "Edição de Vídeos",
  },
  {
    icon: "phone",
    slug: "redes-sociais",
    text: "Entenda todos os segredos das plataformas mais usadas no mundo.",
    title: "Redes Sociais",
  },
  {
    icon: "funnel",
    slug: "funil-de-vendas",
    text: "Como construir jornadas de conversão poderosas, desde o primeiro clique até a etapa final.",
    title: "Funil de Vendas",
  },
  {
    icon: "mail",
    slug: "email-marketing",
    text: "Estratégias para criar campanhas que realmente geram abertura, cliques e vendas.",
    title: "E-mail Marketing",
  },
  {
    icon: "feather",
    slug: "design",
    text: "Dicas criativas e aplicáveis no dia-a-dia para transformar suas ideias em peças visuais incríveis.",
    title: "Design",
  },
];

/** Produtos da vitrine "Conteúdos exclusivos" (e-books do Marketplace). */
const PRODUCTS = [
  {
    image: PRODUCT_IMAGES.comunicacao,
    kicker: "Guia Prático",
    tag: "Neuromarketing",
    text: "Aprenda como expressar suas ideias de maneira clara e convincente, conquistando a atenção e o respeito das pessoas ao seu redor.",
    title: "Habilidades de Comunicação",
    url: `${BRAND.marketplaceUrl}ebook-habilidades-de-comunicacao/`,
  },
  {
    image: PRODUCT_IMAGES.gatilhos,
    kicker: "Entenda os Princípios",
    tag: "Neuromarketing",
    text: "Você sabia que a persuasão segue princípios lógicos e científicos? Entenda como usar os gatilhos mentais a seu favor.",
    title: "Gatilhos Mentais",
    url: `${BRAND.marketplaceUrl}ebook-gatilhos-mentais/`,
  },
  {
    image: PRODUCT_IMAGES.instafan,
    kicker: "Instagram Lucrativo",
    tag: "Monetização",
    text: "Desbloqueie um universo de oportunidades com o Instagram. Transformando seu Instagram em uma máquina de vendas recorrente.",
    title: "Insta Fan Fortune",
    url: `${BRAND.marketplaceUrl}insta-fan-fortune/`,
  },
  {
    image: PRODUCT_IMAGES.academia,
    kicker: "Lucre Todos os Dias",
    tag: "Monetização",
    text: "A forma mais rápida de ganhar dinheiro hoje. Sem enrolação, conteúdo objetivo para você aplicar no mesmo dia.",
    title: "Academia do Corte",
    url: `${BRAND.marketplaceUrl}academia-do-corte/`,
  },
  {
    image: PRODUCT_IMAGES.outroLado,
    kicker: "Tornando-se Invisível",
    tag: "Sites",
    text: "Descubra os perigos ocultos da internet, a ilusão da navegação “segura” e os mistérios da DarkWeb. Tudo isso no verdadeiro anonimato.",
    title: "O Outro Lado da Internet",
    url: `${BRAND.marketplaceUrl}o-outro-lado-da-internet/`,
  },
  {
    image: PRODUCT_IMAGES.vsl,
    kicker: "Criando Vídeos Persuasivos",
    tag: "Copy",
    text: "Tenha acesso ao guia definitivo para vídeos de vendas que convertem uma audiência engajada em clientes.",
    title: "VSL Milionário",
    url: `${BRAND.marketplaceUrl}e-book-vsl-milionario/`,
  },
];

const home = page("", "Início", [
  block(
    "ctHero",
    {
      avatars: HERO_AVATARS.map((src, i) => ({
        alt: `Pessoa impactada ${i + 1}`,
        src,
      })),
      buttonLabel: "Ver todos os posts",
      buttonUrl: "/categorias/",
      chips: [
        ["Monetização & Vendas", "monetizacao-vendas"],
        ["Funil de Vendas", "funil-de-vendas"],
        ["Copy", "copy"],
        ["Tráfego Pago", "gestao-de-trafego"],
        ["Designer", "design"],
        ["Edição de Vídeos", "edicao-de-videos"],
        ["SEO", "seo"],
      ].map(([label, slug]) => ({ label, url: `/category/${slug}/` })),
      highlight: "marketing digital",
      panelImage: IMG.heroPanel,
      proofLabel: "Pessoas impactadas",
      proofValue: "+10M",
      socials: SOCIALS.slice(0, 2),
      taglines: [
        { text: "Resultados Comprovados ->" },
        { text: "Conteúdos Validados ->" },
        { text: "Conhecimento Gratuito" },
      ],
      text: "Você acaba de acessar a melhor plataforma de conhecimento digital gratuito do Brasil! Se o seu objetivo é crescer no digital e aprender estratégias sem enrolação, você está no lugar certo.",
      title: "Aprenda o que realmente funciona no",
      videoUrl: BRAND.heroVideo,
    },
    undefined,
    {
      "1.1": { enter: "fadeInUp" },
      "1.2.1.1": stagger(100, "fadeIn"),
      "1.3": { enter: "fadeIn" },
    }
  ),
  block("logoMarquee", {
    logos: CAROUSEL_LOGOS.map(l => ({ ...l, url: "" })),
    secondsPerLogo: 1.5,
    showDesktop: 5,
    showMobile: 2,
    showTablet: 4,
  }),
  block(
    "ctSplit",
    {
      badgeFootIcon: "trend",
      badgeIcon: "chart",
      badgeImage: IMG.texture,
      badgeKicker: "Crescimento",
      badgeValue: "rápido",
      buttonLabel: "Saber mais",
      buttonUrl: "#sabermais",
      eyebrow: "Mais Pesquisados",
      image: IMG.mostSearched,
      imageAlt: "Escritório à noite com gráficos na tela do notebook",
      text: "O Marketing Digital não apenas ampliou as oportunidades para marcas consolidadas, mas também possibilitou que pequenos empreendedores e novos negócios disputassem espaço de forma competitiva.\n\nCom as estratégias certas, é possível aumentar a visibilidade, atrair clientes qualificados e multiplicar os lucros, independentemente do nicho de atuação.",
      title:
        "Como o Marketing Digital Pode Transformar Seu Negócio e Multiplicar Seus Lucros",
      variant: "feature",
    },
    undefined,
    {
      "1.1.2": { enter: "fadeInUp" },
      "1.2.1": { enter: "fadeInRight" },
      "1.2.2": { enter: "zoomIn" },
    }
  ),
  block(
    "featureGrid",
    {
      columns: 3,
      items: [
        { title: "Sem promessas vazias, só resultados" },
        { title: "Segredos revelados de vários nichos" },
        { title: "Somente conteúdo aplicável no dia a dia" },
      ],
      style: "simple",
    },
    undefined,
    { "1.1": stagger(100) }
  ),
  anchored(
    "sabermais",
    block(
      "heading",
      {
        align: "center",
        eyebrow: "Categorias",
        level: "h2",
        subtitle: "",
        text: "Qual nicho você quer saber mais?",
      },
      undefined,
      { "1.2": { enter: "fadeInUp" } }
    )
  ),
  block(
    "featureGrid",
    {
      columns: 3,
      items: HOME_CATEGORIES.map(({ slug, ...it }, i) => ({
        ...it,
        image: i % 2 === 1 ? IMG.texture : "",
        kicker: "",
        linkLabel: "Ver Mais",
        tag: "",
        url: `/category/${slug}/`,
      })),
      style: "icon",
    },
    undefined,
    { "1.1": stagger(100, "fadeIn") }
  ),
  block("button", {
    buttonLabel: "Ver todas as categorias",
    buttonUrl: "/categorias/",
    variant: "primary",
  }),
  block("heading", {
    align: "center",
    level: "h2",
    subtitle: "",
    text: "Videos recomendados",
  }),
  block("videoGrid", { title: "", videos: VIDEOS }, undefined, {
    "1.1": { enter: "fadeIn" },
  }),
  block("button", {
    buttonLabel: "Ver mais videos",
    buttonUrl: BRAND.youtubeUrl,
    variant: "primary",
  }),
  block(
    "heading",
    {
      align: "center",
      eyebrow: BRAND.name,
      level: "h2",
      subtitle: "",
      text: "O melhor do Marketing Digital em um único lugar",
    },
    undefined,
    { "1.2": { enter: "fadeInUp" } }
  ),
  block(
    "featureGrid",
    {
      columns: 3,
      items: [
        { icon: "book", title: "Materiais Exclusivos" },
        { icon: "report", title: "Conteúdo Multiformato" },
        { icon: "check", title: "Estudos de Casos Reais" },
      ],
      style: "numbered",
    },
    undefined,
    { "1.1": stagger(100) }
  ),
  block(
    "ctSplit",
    {
      badgeImage: IMG.texture,
      badgeLabel: "Fonte Confiável de Informações",
      badgeStars: 5,
      badgeValue: "4.9",
      buttonLabel: "Aprender agora gratuitamente",
      buttonUrl: "/branding-o-que-e-como-criar-e-sua-gestao/",
      eyebrow: "Em Destaque",
      image: IMG.spotlight,
      imageAlt: "Carro esportivo em preto e branco num salão",
      items: [
        { icon: "triangle", text: "O que é Branding?" },
        { icon: "shield", text: "Qual a diferença entre branding e marca?" },
        { icon: "check", text: "Quais os principais benefícios do branding?" },
        {
          icon: "coins",
          text: "Como criar um branding de forma estratégica no Marketing Digital?",
        },
      ],
      quote: "“Ele transforma negócios comuns em marcas memoráveis.”",
      title:
        "Branding: O que é, como criar e como fazer a gestão da sua marca em 2025",
      variant: "spotlight",
    },
    undefined,
    {
      "1.1.2": { enter: "fadeInUp" },
      "1.1.4": stagger(100, "fadeInRight"),
      "1.2.1": { enter: "fadeInLeft" },
      "1.2.2": { enter: "fadeInUp" },
    }
  ),
  block(
    "ctBanner",
    {
      buttonLabel: "Acessar gratuitamente",
      buttonUrl: "https://007spyhacker.com/",
      image: IMG.ctaBanner,
      mode: "cta",
      text: "IA, robôs, sistemas, ferramentas e muito mais… Até onde a Tecnologia pode chegar e como isso pode impactar você? Clique abaixo e descubra!",
      title: "O que acha de Explorar o lado Invisível da Tecnologia?",
    },
    undefined,
    { "": { enter: "zoomIn" } }
  ),
  anchored(
    "produtos",
    block(
      "heading",
      {
        align: "center",
        eyebrow: "Produtos",
        level: "h2",
        subtitle: "",
        text: "Conteúdos exclusivos",
      },
      undefined,
      { "1.2": { enter: "fadeInUp" } }
    )
  ),
  block(
    "featureGrid",
    {
      columns: 3,
      items: PRODUCTS.map(it => ({
        ...it,
        icon: "",
        linkLabel: "Ver agora",
      })),
      style: "product",
    },
    undefined,
    { "1.1": stagger(100, "fadeIn") }
  ),
  block("button", {
    buttonLabel: "Ver mais produtos",
    buttonUrl: BRAND.marketplaceUrl,
    variant: "primary",
  }),
  block(
    "ctSplit",
    {
      badgeImage: IMG.texture,
      badgeLabel: "Aprovação dos Visitantes",
      badgeNote: "Sua satisfação prova que estamos no caminho certo.",
      badgeValue: "98%",
      buttonLabel: "Ver Mais",
      buttonUrl: "/ghost-writer-o-escritor-fantasma-o-que-e-e/",
      eyebrow: "Curiosidades",
      image: IMG.curiosities,
      imageAlt:
        "Pessoa avaliando um serviço com estrelas na frente do notebook",
      quotes: [
        {
          avatar: TESTIMONIAL_AVATARS[0] ?? "",
          name: "Guilherme Lima",
          role: "Gestor de Tráfego",
          text: "Sempre ouvi falar de tráfego pago, mas achava que era coisa complicada e cara. Depois que comecei a acompanhar os conteúdos desse site, finalmente consegui entender como funciona e aprendi a investir do jeito certo.",
        },
        {
          avatar: TESTIMONIAL_AVATARS[1] ?? "",
          name: "Sabrina Santos",
          role: "Criadora de Conteúdo",
          text: "Eu achava que ganhar dinheiro online era coisa de guru, mas depois de aprender aqui sobre marketing digital, percebi que qualquer pessoa pode fazer dinheiro na internet desde que tenha o conhecimento certo.",
        },
        {
          avatar: TESTIMONIAL_AVATARS[2] ?? "",
          name: "Vitória Gomes",
          role: "Copywriter",
          text: "Nunca entendia porque eu não conseguia fazer vendas através da minha landing page, até que navegando por aqui eu encontrei o melhor conteúdo sobre copy que já ví. Depois que comecei a aplicar as estratégias e dicas na minha página, minhas vendas começaram a aparecer.",
        },
      ],
      text: "Empresas, empreendedores e até figuras públicas recorrem a esses especialistas para dar voz aos seus projetos, sejam eles livros, artigos, discursos ou outros materiais…",
      title: "Ghost Writer, o Escritor Fantasma: O que é e como trabalha?",
      variant: "story",
    },
    undefined,
    {
      "1.1.2": { enter: "fadeInUp" },
      "1.2.1": { enter: "fadeInLeft" },
      "1.2.2": { enter: "zoomIn" },
      "1.3": stagger(100, "fadeInRight"),
    }
  ),
  block(
    "heading",
    {
      align: "center",
      eyebrow: "Blog",
      level: "h2",
      subtitle: "",
      text: "Todos os Conteúdos",
    },
    undefined,
    { "1.2": { enter: "fadeInUp" } }
  ),
  block("categorySearch", {}),
  block("postList", { cardStyle: "grid", limit: 9, title: "" }),
]);

const blogs = page("blogs", "Blogs", [
  block(
    "ctBanner",
    { image: IMG.banner, mode: "title", title: "Blogs" },
    undefined,
    { "1.1.1": { enter: "fadeInUp" } }
  ),
  block("categorySearch", { layout: "compact" }),
  block("linkCards", {
    items: [
      [
        BLOG_IMAGES.marketingRaiz,
        "Marketing Raiz",
        "https://marketingraiz.com/",
      ],
      [BLOG_IMAGES.spyHacker, "007SpyHacker", "https://007spyhacker.com/"],
      [
        BLOG_IMAGES.seguidores,
        "Seguidores em Alta",
        "https://seguidoresemalta.com/",
      ],
      [BLOG_IMAGES.zyrion, "Zyrion Brazil", "https://zyrionbrazil.com/"],
      [BLOG_IMAGES.renovada, "Renovada", "https://www.renovada12.com.br/blog/"],
    ].map(([image, name, url]) => ({ image, name, url })),
    title: "",
  }),
]);

const categorias = page("categorias", "Categorias", [
  block(
    "ctBanner",
    { image: IMG.banner, mode: "title", title: "Categorias" },
    undefined,
    { "1.1.1": { enter: "fadeInUp" } }
  ),
  block(
    "heading",
    { align: "center", level: "h2", subtitle: "", text: "O que você procura?" },
    undefined,
    { "1.1": { enter: "fadeInUp" } }
  ),
  block(
    "categoryGrid",
    {
      buttonLabel: "",
      buttonUrl: "",
      headImage: IMG.texture,
      images: CATEGORY_CARDS.map(([slug]) => ({
        src: CATEGORY_IMAGES[slug] ?? "",
        text: "",
      })),
      items: CATEGORY_CARDS.map(([category, label]) => ({ category, label })),
      limit: 0,
      subtitle: "",
      title: "",
    },
    undefined,
    { "1.1": stagger(100, "fadeIn") }
  ),
]);

const links = page(
  "links",
  "Links",
  [
    block("image", { alt: BRAND.name, src: IMG.logoSquare }),
    block("heading", {
      align: "center",
      level: "h1",
      subtitle: BRAND.tagline,
      text: BRAND.name,
    }),
    block("socialIcons", {
      items: [
        {
          label: "Facebook",
          url: "https://www.facebook.com/centraldomarketingbr/",
        },
        { label: "YouTube", url: "https://youtube.com/@marketingraiz" },
        {
          label: "TikTok",
          url: "https://www.tiktok.com/@centraldomarketingbr",
        },
      ],
    }),
    block("button", {
      buttonLabel: "Conteúdo Gratuito",
      buttonUrl: "/",
      variant: "wide",
    }),
    block("button", {
      buttonLabel: "Comunidades",
      buttonUrl: BRAND.communitiesUrl,
      variant: "wide",
    }),
    block("button", {
      buttonLabel: "Marketplace",
      buttonUrl: BRAND.marketplaceUrl,
      variant: "wide",
    }),
  ],
  { bare: true }
);

const pesquisa = page(
  "pesquisa",
  "Resultado da Pesquisa",
  [
    block("categorySearch", {}),
    block("categoryHeader", {
      backLabel: "Voltar",
      backUrl: "/",
      title: "Resultado da Pesquisa:",
    }),
    block("postList", { cardStyle: "archive", limit: 100, title: "" }),
  ],
  { wide: true }
);

const notFound = page("404", "Página não encontrada", [
  block("ctBanner", {
    buttonLabel: "Página Inicial",
    buttonUrl: "/",
    code: "404",
    mode: "error",
    text: "Parece que a página que você está procurando não existe ou pode ter sido movida. Nossa equipe é dedicada a fornecer soluções inovadoras e queremos ter certeza de que você encontre o que está procurando.",
    title: "Página não encontrada",
  }),
]);

const site: Site = {
  categories,
  categoryLayout: [
    block("categorySearch", {}),
    block("categoryHeader", { backLabel: "Voltar", backUrl: "/" }),
    block("postList", { cardStyle: "archive", limit: 30, title: "" }),
  ],
  footer: [
    block("ctFooter", {
      columns: [
        {
          links: `Categorias | /categorias/\nBlogs | /blogs/\nMarketplace | ${BRAND.marketplaceUrl}`,
          title: "Menu",
        },
        {
          links:
            "Termos de Uso | /termos-de-uso/\nPolítica de Privacidade | /politica-de-privacidade/",
          title: "Políticas e Termos",
        },
        {
          links: `${BRAND.email}\nAJUDE: Fundação Afif Arão | https://fundacaoafifarao.org.br/`,
          title: "Contato",
        },
      ],
      copyright: BRAND.copyright,
      logo: IMG.logoWide,
      logoText: "",
      socials: SOCIALS,
    }),
    block("whatsappFloat", {
      label: BRAND.whatsappLabel,
      url: BRAND.communitiesUrl,
    }),
  ],
  header: [
    block("header", {
      buttonLabel: "Marketplace",
      buttonUrl: BRAND.marketplaceUrl,
      logo: IMG.logoWide,
      logoText: "",
    }),
  ],
  menu: [
    { href: "/categorias/", label: "Categorias" },
    { href: "/blogs/", label: "Blogs" },
  ],
  name: BRAND.name,
  pages: [
    home,
    blogs,
    categorias,
    links,
    pesquisa,
    notFound,
    legalPage("termos-de-uso", "Termos de Uso", LEGAL.termos),
    legalPage(
      "politica-de-privacidade",
      "Política de Privacidade",
      LEGAL.privacidade
    ),
  ],
  postLayout: [
    block(
      "postHeader",
      { backgroundImage: IMG.banner, showCover: "no" },
      undefined,
      { "1.1": { enter: "fadeInUp" } }
    ),
    block("twoColumns", {}, [
      block("postContent", { showMeta: "yes" }),
      block("sidebarBanner", {
        image: IMG.sidebar,
        url: `${BRAND.marketplaceUrl}seo-pack/`,
      }),
    ]),
    block("postShare", { label: "Compartilhar este Post:" }),
    block("postNav", {}),
    block("postList", {
      cardStyle: "grid",
      limit: 6,
      title: "Mais Conteúdos Como Esse:",
    }),
  ],
  posts,
  theme: {
    accent: BRAND.accent,
    bg: "#121212",
    card: "#121212",
    favicon: IMG.favicon,
    fg: "#dafae4",
    fontBody: "'Content', sans-serif",
    fontHeading: "'Red Hat Text', sans-serif",
    line: "#313131",
    muted: "#aaaaaa",
    title: "#fcfcfc",
    variant: "central",
  },
};

export const centralMarketing: SiteTemplate = {
  description:
    "Cópia do centraldomarketing.com: portal de marketing digital escuro com verde neon. Home de landing (hero, carrossel de logos, nichos, vídeos, produtos, depoimentos), os 44 artigos do blog em 16 categorias com as imagens originais, busca, blogs parceiros e página de links.",
  id: "central-marketing",
  name: `${BRAND.name} — Portal de Marketing`,
  preview: IMG.heroPanel,
  site,
  tags: ["Blog", "Marketing", "Landing"],
};
