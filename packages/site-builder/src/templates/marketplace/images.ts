/**
 * Todas as imagens do template Marketplace passam por aqui. São as do marketplace.centraldomarketing.com
 * (WordPress original), convertidas para WebP e hospedadas no Atlas em `frontend/public/marketplace/`
 * (servidas em `https://atlashosting.com.br/marketplace/`). Para trocar uma imagem: grave o arquivo nessa
 * pasta e mude o nome aqui — nada de apontar para o WordPress.
 */

/** Pasta das imagens no Atlas (`frontend/public/marketplace/`). */
export const MEDIA_BASE = "https://atlashosting.com.br/marketplace/";

export const media = (file: string) => `${MEDIA_BASE}${file}`;

/** Capas 16:9 dos produtos (chave = slug do post). O Seo Pack só tem a capa em pé, como no original. */
const PRODUCT_FILES: Record<string, string> = {
  "757-presets": "2026-08-757-presets-1.webp",
  "academia-do-corte": "2025-04-academia-do-corte.webp",
  "areaflix-area-de-membros": "2025-04-areaflix.webp",
  atlashosting: "2026-08-atlashosting-1.webp",
  botzappy: "2026-06-botzap.webp",
  "controle-de-motoristas": "2026-08-controle-pratonial.webp",
  "controle-patrimonial": "2025-04-controle-patrimonial-2.webp",
  "e-book-vsl-milionario": "2026-08-vsl-milionario.webp",
  "ebook-gatilhos-mentais": "2025-04-gatilhos-mentais-v2.webp",
  "ebook-habilidades-de-comunicacao": "2025-04-habilidades-de-comunicacao.webp",
  "insta-fan-fortune": "2025-04-insta-fan-fortune.webp",
  "o-outro-lado-da-internet": "2026-08-o-outro-lado-da-internet-1.webp",
  pagatg: "2026-08-paga-tg.webp",
  "seo-pack": "2025-04-seo-pack-900x1600-1.webp",
  "sim-intermediacoes": "2026-08-simint.webp",
  viralpack: "2026-08-viralpack.webp",
};

/** Fotos quadradas das categorias (chave = slug da categoria). */
const CATEGORY_FILES: Record<string, string> = {
  "cursos-profissionalizantes": "2025-04-image-fx-26.webp",
  "desenvolvimento-pessoal": "2025-04-image-fx-24.webp",
  "dinheiro-e-financas": "2025-04-image-fx-20.webp",
  marketing: "2025-04-image-fx-22-1.webp",
  outros: "2025-04-image-fx-30.webp",
  "saude-e-fitness": "2025-04-image-fx-23.webp",
  servicos: "2025-04-image-fx-29.webp",
  sistemas: "2025-04-xaah3raa.webp",
};

/** Fotos em pé dos cartões dos blogs parceiros. */
const PARTNER_FILES = {
  central: "2025-04-image-fx-32.webp",
  marketingRaiz: "2025-04-marketingraizblog.webp",
  renovada: "2025-04-renovadablog.webp",
  seguidores:
    "2025-04-flux-dev-a-realistic-vertical-photograph-of-a-young-social-med-1.webp",
  spy: "2025-04-a4fa5617-4f18-4a20-99b9-bcef7b36a36b.webp",
  zyrion: "2025-05-logo-zyrion.webp",
} as const;

/** Miniaturas redondas do ranking "Mais quentes" (recorte central, 100 px). */
const RANK_FILES = {
  "757-presets": "rank-757-presets.webp",
  "academia-do-corte": "rank-academia-do-corte.webp",
  areaflix: "rank-areaflix.webp",
  atlashosting: "rank-atlashosting.webp",
  "gestao-patrimonial": "rank-gestao-patrimonial.webp",
  "habilidades-de-comunicacao": "rank-habilidades-de-comunicacao.webp",
  "insta-fan-fortune": "rank-insta-fan-fortune.webp",
  resolvit: "rank-resolvit.webp",
  viralpack: "rank-viralpack.webp",
  "vsl-milionario": "rank-vsl-milionario.webp",
} as const;

export const IMG = {
  /** Imagem redonda das pílulas "Adquirir agora" / "Acessar". */
  avatar: media("avatar.webp"),
  /** Banner de título: foto da esquerda, caixa do meio (linhas no canto) e foto da direita. */
  bannerLeft: media("2025-04-milad-fakurian-pjg-sxdkpwq-unsplash.webp"),
  bannerMid: media("2025-04-breadcrumbs.webp"),
  bannerRight: media("2025-04-simon-lee-2xngru-rnqo-unsplash.webp"),
  /** Foto quadrada da categoria (home e /categorias/). */
  category: (slug: string) =>
    media(CATEGORY_FILES[slug] ?? CATEGORY_FILES.outros),
  /** Enfeites de linhas do hero: o grande sai pela esquerda, o pequeno fica embaixo à direita. */
  decorA: media("2025-04-element-1.webp"),
  decorB: media("2025-04-element.webp"),
  errorArt: media("2025-04-illustration.webp"),
  errorBg: media("2025-04-bg-404.webp"),
  favicon: media("2025-04-footer-logo-marketplace.webp"),
  /** Selo 🔥 das miniaturas do ranking. */
  fire: media("2025-04-fire-logo.webp"),
  hero: media("2025-04-futuristic-technology-hologram-23-2151917439.webp"),
  /** Foto que aparece no lugar da do hero ao passar o mouse. */
  heroHover: media(
    "2025-04-futurism-perspective-digital-nomads-lifestyle-23-2151252473.webp"
  ),
  logo: media("2025-04-footer-logo-marketplace.webp"),
  partner: (key: keyof typeof PARTNER_FILES) => media(PARTNER_FILES[key]),
  play: media("2025-04-play.webp"),
  poweredBy: media("2025-04-sim-int-logo-scaled.webp"),
  /** Capa do produto (grade, páginas de categoria e busca). */
  product: (slug: string) =>
    media(PRODUCT_FILES[slug] ?? PRODUCT_FILES.botzappy),
  rank: (key: keyof typeof RANK_FILES) => media(RANK_FILES[key]),
  /** Textura de estrelas do hero (repetida, tamanho natural). */
  stars: media("2025-04-jeremy-perkins-uhjiu8fjnsq-unsplash.webp"),
  /** Fotos em pé dos 3 cartões "TOP Produtos". */
  top: [
    media("2025-04-gatilhos-mentais-900x1600-1.webp"),
    media("2025-04-selfies-6.webp"),
    media("2025-04-insta-fan-fortune-900x1600-1.webp"),
  ],
  video: media("2025-04-bekky-bekks-b7s2vibr0um-unsplash.webp"),
  /** Linhas onduladas atrás da capa do vídeo. */
  videoBg: media("2025-04-meet-xchain.webp"),
};
