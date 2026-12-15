/**
 * Imagens do template: as do centraldomarketing.com, baixadas do WordPress em 2026-12-14 e servidas pelo Atlas
 * (`frontend/public/central-marketing/`, WebP com as proporções originais). Nada aponta para o WordPress, que vai sair
 * do ar. O nome do arquivo segue o do original: `<ano>-<mês>-<nome>.webp`.
 */
export const MEDIA_BASE = "https://atlashosting.com.br/central-marketing/";

/** Endereço público de um arquivo de `frontend/public/central-marketing/`. */
export const media = (file: string) => `${MEDIA_BASE}${file}`;

export const IMG = {
  /** Fundo dos banners de título (Blogs, Categorias e posts): cidade verde com chuva. */
  banner: media("2025-04-illustration-rain-futuristic-city-23-2151406593.webp"),
  /** Banner de chamada da home (pessoa com óculos de RV em neon azul). */
  ctaBanner: media(
    "2025-04-pessoa-usando-oculos-vr-de-alta-tecnologia-enquanto-esta-cercada-por-cores-de-neon.webp"
  ),
  /** Seção "Curiosidades" (avaliação no notebook). */
  curiosities: media("2025-04-template-16-1.webp"),
  favicon: media("2025-04-logo-central-150x150.webp"),
  /** Fundo do painel do hero (nômade digital em preto e branco). */
  heroPanel: media(
    "2025-04-retrato-em-preto-e-branco-de-nomades-digitais-23-2151254043.webp"
  ),
  /** Banner de título dos Termos de Uso e da Política de Privacidade. */
  legalBanner: media("2025-04-orig-16-result-11zon.webp"),
  /** Logo quadrada (página de links). */
  logoSquare: media("2025-04-logo-central-300x300.webp"),
  /** Logo com o nome (cabeçalho e rodapé), 600×150. */
  logoWide: media("2025-04-central-do-marketing-logo-oficial.webp"),
  /** Seção "Mais Pesquisados" (escritório à noite). */
  mostSearched: media("2025-04-template-9.webp"),
  /** Banner da lateral dos posts (SEO Pack). */
  sidebar: media("2025-04-img-seo-pack.webp"),
  /** Seção "Em Destaque" (carro em preto e branco). */
  spotlight: media(
    "2025-04-photo-1519245659620-e859806a8d3b-scaled-e1743641786359.webp"
  ),
  /** Textura escura com estilhaços verdes: fundo dos selos e dos cartões de categoria. */
  texture: media("2025-04-06-result.webp"),
} as const;

/** Fotos dos 4 rostos ao lado do "+10M" do hero. */
export const HERO_AVATARS = [
  "2025-04-social-1.webp",
  "2025-04-social-2.webp",
  "2025-04-social-2-1.webp",
  "2025-04-social-3.webp",
].map(media);

/** Fotos dos 3 depoimentos ("Curiosidades"). */
export const TESTIMONIAL_AVATARS = [
  "2025-04-1.webp",
  "2025-04-2.webp",
  "2025-04-3.webp",
].map(media);

/** Logos do carrossel, na ordem do original. */
export const CAROUSEL_LOGOS = [
  ["2025-04-logo-carousel-site-2.webp", "Fraternity"],
  ["2025-04-logo-carousel-site-4.webp", "Seguidores em Alta"],
  ["2025-04-logo-carousel-site-8.webp", "Frendz"],
  ["2025-04-logo-spy-hacker-carousel.webp", "007 Spy Hacker"],
  ["2025-06-logo-carousel-site-15.webp", "Área Flix"],
  ["2025-04-marketing-raiz-branco-logo.webp", "Marketing Raiz"],
  ["2025-04-sim-int-branco-logo.webp", "SIM Intermediações"],
  ["2025-04-marketplace-central-branco-logo.webp", "Marketplace Central"],
  ["2025-04-logo-carousel-site-12.webp", "SimPass"],
  ["2025-04-logo-carousel-site-14.webp", "Atlashost"],
].map(([file, alt]) => ({ alt, src: media(file) }));

/** Fotos verticais dos cartões de produto (vitrine "Produtos"). */
export const PRODUCT_IMAGES = {
  academia: media("2026-06-barbeiro-em-local-de-trabalho-202606092346.webp"),
  comunicacao: media("2025-04-comunicacao-900x1600-1.webp"),
  gatilhos: media("2025-04-gatilhos-mentais-900x1600-1.webp"),
  instafan: media("2025-04-insta-fan-fortune-900x1600-1.webp"),
  outroLado: media("2025-04-selfies-6.webp"),
  vsl: media("2025-04-vsl-milionaria-900x1600-1.webp"),
} as const;

/** Imagens dos 5 blogs parceiros (página Blogs). */
export const BLOG_IMAGES = {
  marketingRaiz: media("2025-04-marketingraizblog.webp"),
  renovada: media("2025-04-renovadablog.webp"),
  seguidores: media("2025-04-seguidoresemaltablog.webp"),
  spyHacker: media("2025-04-007spyhackerblog.webp"),
  zyrion: media("2025-05-zyrion-logo.webp"),
} as const;

/** Foto quadrada de cada categoria (página Categorias), por slug. */
export const CATEGORY_IMAGES: Record<string, string> = {
  afiliados: media("2025-04-image-fx-12.webp"),
  branding: media(
    "2025-04-flux-dev-a-modern-and-sophisticated-branding-scene-in-a-dark-a-2.webp"
  ),
  copy: media("2025-04-image-fx-1.webp"),
  crm: media("2025-04-image-fx-15.webp"),
  design: media("2025-04-image-fx-18.webp"),
  "edicao-de-videos": media("2025-04-image-fx-6.webp"),
  "email-marketing": media("2025-04-image-fx-19.webp"),
  "funil-de-vendas": media("2025-04-image-fx-4.webp"),
  "gestao-de-trafego": media("2025-04-image-fx-2.webp"),
  "inbound-marketing": media("2025-04-image-fx-14.webp"),
  "monetizacao-vendas": media("2025-04-image-fx-3.webp"),
  neuromarketing: media("2025-04-image-fx-16.webp"),
  produtividade: media(
    "2025-04-flux-dev-a-futuristic-and-conceptual-digital-illustration-repr-3.webp"
  ),
  "redes-sociais": media("2025-04-image-fx-9.webp"),
  seo: media("2025-04-seo-central-do-marketing.webp"),
  sites: media("2025-04-image-fx-10.webp"),
};
