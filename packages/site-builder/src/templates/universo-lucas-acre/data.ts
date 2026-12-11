/** Conteúdo e destinos do projeto local `linktree` (components/*Screen.tsx e ScopeCreep/GameScreen.tsx). */
export const LUCAS = {
  instagram: "https://www.instagram.com/olucasacre/",
  photo: "",
  telegram: "https://t.me/canaldoluketa",
  tiktok: "https://www.tiktok.com/@lucasacre",
  youtube: "https://www.youtube.com/@lucasacre",
};

/** Vídeo do carregamento (do grupo, o mesmo do hub), servido pelo `frontend/public/universo/`. */
export const LOADER_VIDEO =
  "https://atlashosting.com.br/universo/carregamento.mp4";

export const CREDIT = "Created by SIM INT";
export const CNPJ = "38.486.051/0001-48";
export const NOTE =
  "DAQUI PRA FRENTE, CADA CLIQUE ABRE UMA NOVA POSSIBILIDADE.";

export const SEO = {
  description:
    "Hub do Lucas Acre: comunidades, plataformas, conteúdo, redes e serviços do ecossistema SIM.",
  title: "Lucas Acre — Escolha sua carta",
};

/** Opções do carrossel da home (mesmos textos e quebras de linha do hub). */
export const OPTIONS = [
  {
    choices: [],
    countdown: "yes",
    description: "GRUPOS, NETWORKING, ACESSO\nPRIVADO, RESENHA E CONTEÚDO.",
    kind: "confirm",
    title: "COMUNIDADES",
    url: "https://lp.centraldomarketing.com/comunidades-no-whatsapp/",
  },
  {
    choices: [],
    countdown: "yes",
    description: "SISTEMAS, SAAS, AUTOMAÇÕES,\nFERRAMENTAS E TECNOLOGIAS.",
    kind: "confirm",
    title: "PLATAFORMAS",
    url: "https://simintermediacoes.com/portfolio-tecnologia/",
  },
  {
    choices: [
      { countdown: "no", label: "PAGO", url: "/pago/" },
      { countdown: "no", label: "GRATUITO", url: "/gratuito/" },
    ],
    countdown: "yes",
    description: "BLOGS, AULAS,\nNOTÍCIAS E INFOPRODUTOS.",
    kind: "choices",
    title: "CONTEÚDO",
    url: "",
  },
  {
    choices: [
      { countdown: "no", label: "LUCAS ACRE", url: "/lucas-acre/" },
      { countdown: "no", label: "MARCAS", url: "/marcas/" },
    ],
    countdown: "yes",
    description: "YOUTUBE, TIKTOK,\nTELEGRAM, INSTAGRAM",
    kind: "choices",
    title: "PRESENÇA DIGITAL",
    url: "",
  },
  {
    choices: [
      {
        countdown: "yes",
        label: "SIM INTERMEDIAÇÕES - SERVIÇOS DIGITAIS",
        url: "https://simintermediacoes.com/",
      },
    ],
    countdown: "yes",
    description: "NOS CONTRATE E ESCALE\nSEU PRODUTO OU\nPRESTAÇÃO DE SERVIÇOS",
    kind: "choices",
    title: "SERVIÇOS E EMPRESAS",
    url: "",
  },
];

interface Item {
  name: string;
  niche?: string;
  soon?: boolean;
  url: string;
}

export const PAGO: Item[] = [
  { name: "E-BOOKS", url: "https://ebooksim.com/" },
  // O botão CURSOS do original é desativado, com selo "EM BREVE".
  { name: "CURSOS", soon: true, url: "#" },
  { name: "MARKETPLACE", url: "https://marketplace.centraldomarketing.com/" },
];

// O projeto original ainda usa # nestes cinco links; preservar os destinos fornecidos.
export const GRATUITO: Item[] = [
  { name: "MARKETING RAIZ", niche: "Nicho de Marketing", url: "#" },
  { name: "CENTRAL DO MARKETING", niche: "Nicho de Marketing", url: "#" },
  { name: "SEGUIDORES EM ALTA", niche: "Nicho de Redes Sociais", url: "#" },
  { name: "007SPYHACKER", niche: "Nicho de Tecnologia", url: "#" },
  { name: "ZYRION BRAZIL", niche: "Jornal Digital", url: "#" },
];

export const REDES: Item[] = [
  { name: "INSTAGRAM", url: LUCAS.instagram },
  { name: "TIKTOK", url: LUCAS.tiktok },
  { name: "TELEGRAM", url: LUCAS.telegram },
  { name: "YOUTUBE", url: LUCAS.youtube },
];

export const MARCAS: Item[] = [
  {
    name: "Marketing Raiz",
    niche: "Marketing",
    url: "https://www.instagram.com/mktraiz.br/",
  },
  {
    name: "Central do Marketing",
    niche: "Marketing",
    url: "https://www.instagram.com/centraldomarketingbr/",
  },
  {
    name: "Seguidores em Alta",
    niche: "Redes Sociais",
    url: "https://www.instagram.com/segemalta/",
  },
  {
    name: "007SpyHacker",
    niche: "Tecnologia",
    url: "https://www.instagram.com/007spyhacker/",
  },
  {
    name: "Zyrion Brazil",
    niche: "Jornal Digital",
    url: "https://www.instagram.com/zyrionbrazil/",
  },
  {
    name: "Vivendo de Bet",
    niche: "Apostas",
    url: "https://www.instagram.com/vivendodebetbr/",
  },
  {
    name: "Corte dos Ricos",
    niche: "Empreendedorismo",
    url: "https://www.instagram.com/cortesdosricosbr/",
  },
  {
    name: "SIMPASS",
    niche: "Bilheteria Digital",
    url: "https://www.instagram.com/use.simpass/",
  },
  {
    name: "Atlas Hosting",
    niche: "Domínio e Hospedagem",
    url: "https://atlashosting.com.br/",
  },
  {
    name: "SIM Intermediações",
    niche: "Empresa de Serviços",
    url: "https://www.instagram.com/sim.intermediacoes/",
  },
  {
    name: "Fraternidade SIM",
    niche: "Gestora de Comunidades",
    soon: true,
    url: "https://www.instagram.com/fraternidadesim/",
  },
  {
    name: "Ebook SIM",
    niche: "Marketplace de Livros",
    url: "https://ebooksim.com/",
  },
  { name: "Paga TG", niche: "Checkout", url: "https://pagatg.com/" },
  {
    name: "SIM Int Pay",
    niche: "Gateway de Pagamentos",
    url: "https://simintpay.com/",
  },
  {
    name: "Áreaflix",
    niche: "Área de Membros",
    url: "https://areaflix.simintermediacoes.com/",
  },
  { name: "Teron", niche: "Comunicação em Equipe", url: "https://teron.app/" },
];

const svg = (s: string) => `data:image/svg+xml,${encodeURIComponent(s)}`;

/** Mesmo favicon do projeto linktree, servido junto com o vídeo original. */
export const FAVICON = "https://atlashosting.com.br/universo/favicon.ico";

/** Miniatura do template: três cartas em leque sob a coluna em arco. */
export const PREVIEW = svg(
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 800"><rect width="1200" height="800" fill="#050000"/><path d="M376 800V250A224 130 0 0 1 824 250V800" fill="#0a0505" stroke="#e11d3a" stroke-width="3"/><g fill="none" stroke="#e11d3a" stroke-opacity=".3"><ellipse cx="600" cy="360" rx="300" ry="70" transform="rotate(-14 600 360)"/><ellipse cx="600" cy="450" rx="280" ry="52" transform="rotate(10 600 450)"/></g><text x="600" y="330" fill="#fff" font-family="Oswald,Arial" font-size="34" font-weight="700" letter-spacing="5" text-anchor="middle">VOCÊ ENTROU NO</text><text x="600" y="384" fill="#fff" font-family="Oswald,Arial" font-size="34" font-weight="700" letter-spacing="5" text-anchor="middle">LUGAR CERTO.</text><text x="600" y="470" fill="#e11d3a" font-family="Oswald,Arial" font-size="18" font-weight="700" letter-spacing="4" text-anchor="middle">ESCOLHA SUA CARTA</text><g fill="#220709" stroke="#8c2a37" stroke-width="3"><rect x="345" y="600" width="200" height="300" rx="12" transform="rotate(-12 445 900)"/><rect x="655" y="600" width="200" height="300" rx="12" transform="rotate(12 755 900)"/><rect x="500" y="560" width="200" height="300" rx="12"/></g><g fill="none" stroke="#c23a4c" stroke-width="3"><circle cx="600" cy="690" r="34"/><ellipse cx="600" cy="690" rx="66" ry="15" transform="rotate(-18 600 690)"/></g></svg>`
);
