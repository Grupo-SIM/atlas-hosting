import type { Block, Page, Site, SiteTemplate } from "../../model/index.js";
import { MAGMA_ASSETS } from "../../renderer/magma.js";
import { PROJECTS } from "./projects.js";

/**
 * Template "Magma": portfólio do Caio, web designer independente fictício (estúdio "magma"), numa cena 3D só. A home
 * é um poço de 30 capas de sites em três fileiras, visto de cima, que vira três anéis em volta do título; rolar é
 * mergulhar até o Caio, em pé numa pedra no meio de um chão de lava, com a parede curva de projetos atrás. Todo card
 * abre o case do projeto, e a capa sai exatamente de cima do card clicado.
 *
 * Fiel ao pacote original: o bloco `mmPortfolio` (`blocks/magma.tsx`) é o `index.html` com as seções, o CSS é o do
 * pacote (`renderer/magma.ts`) e o movimento é o código dele (`runtime/magma/`), com os tempos, as molas e as medidas
 * acertados. Imagens, avatar e runtime em `frontend/public/magma/`. Os 30 projetos são clientes fictícios.
 */

const ASSET = (path: string) => `${MAGMA_ASSETS}${path}`;
const img = (id: string, file: string) => ASSET(`projetos/${id}/${file}.webp`);

const page = (slug: string, title: string, blocks: Block[], bare = false) =>
  ({
    blocks,
    id: `page-${slug || "home"}`,
    slug,
    status: "published",
    title,
    ...(bare ? { bare: true } : {}),
  }) satisfies Page;

const NAME = "Caio · Web designer";

const home = page(
  "",
  NAME,
  [
    {
      id: "mm-portfolio",
      props: {
        projects: PROJECTS.map(p => ({
          card: img(p.id, "card"),
          cardSmall: img(p.id, "card-p"),
          cover: img(p.id, "capa"),
          name: p.name,
          print1: img(p.id, "1"),
          print2: img(p.id, "2"),
          role: p.role,
          text: p.text.join("\n"),
          type: p.type,
          year: p.year,
        })),
      },
      type: "mmPortfolio",
    },
  ],
  true
);

const notFound = page("404", "Página não encontrada", [
  {
    id: "mm-404-titulo",
    props: {
      align: "center",
      eyebrow: "",
      level: "h1",
      subtitle: "",
      text: "Esta página não existe.",
      watermark: "",
    },
    style: { padding: "160px 0 0" },
    type: "heading",
  },
  {
    id: "mm-404-texto",
    props: {
      text: "O endereço pode ter mudado. Os projetos continuam todos no poço.",
    },
    type: "text",
  },
  {
    id: "mm-404-botao",
    props: {
      buttonLabel: "Voltar para o início",
      buttonUrl: "/",
      variant: "primary",
    },
    style: { padding: "0 0 160px" },
    type: "button",
  },
]);

const site: Site = {
  categories: [],
  categoryLayout: [],
  footer: [],
  header: [],
  menu: [],
  name: NAME,
  pages: [home, notFound],
  postLayout: [],
  posts: [],
  theme: {
    accent: "#ff5a1a",
    bar: "#1a0b06",
    bg: "#2a2521",
    card: "#140c09",
    deep: "#120a07",
    favicon: ASSET("marca.svg"),
    fg: "#f5eee8",
    fontBody: "'Geist', sans-serif",
    fontHeading: "'Geist', sans-serif",
    ink: "#1d0b03",
    muted: "#a39c97",
    panel: "#140c09",
    seoDescription:
      "Caio, web designer independente: sites do primeiro rabisco ao ar, para marcas, startups e agências.",
    variant: "magma",
    warm: "#ffb15c",
  },
};

export const magma: SiteTemplate = {
  description:
    "Portfólio de web designer numa cena 3D só: 30 capas de sites formam um poço visto de cima, que vira três anéis em volta do título; ao rolar, a câmera mergulha girando até o designer, em pé numa pedra no meio de um chão de lava. Cada card abre a página do projeto, com a capa saindo de cima do card. Lista de projetos, menu e contato em telas cheias.",
  // O editor de blocos só mostra a cena parada: o modo Dev abre em conversa, com o site funcionando ao lado.
  editor: "chat",
  id: "magma",
  name: "Magma",
  preview: ASSET("poster.webp"),
  site,
  tags: ["Portfólio", "3D", "Landing"],
};
