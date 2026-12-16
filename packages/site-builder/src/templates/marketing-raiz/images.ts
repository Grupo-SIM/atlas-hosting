import { POST_PHOTO_PATHS } from "./post-photos.js";

/**
 * Todas as imagens do template: as originais do marketingraiz.com, baixadas e convertidas para WebP em
 * `frontend/public/marketing-raiz/` e servidas pela Atlas em `MEDIA_BASE`. O WordPress original deixou de entregar as
 * fotos aos navegadores (certificado vencido em 2026-12-09), então nenhuma imagem sai mais de lá.
 * Ficam de fora só o banner da lateral e o fundo do funil, que no original são artes de uma série de TV (direito de
 * terceiros): ali entram artes geradas aqui (SVG em `data:`, sem `;` por causa do `cssUrl`).
 * Cada link antigo → cópia na Atlas fica em `MARKETING_RAIZ_SWAPS`, que corrige também o rascunho e a versão publicada
 * guardados no banco e os sites já criados (no "Sincronizar fotos").
 */
const WP = "https://marketingraiz.com/wp-content/uploads";

/** Onde a Atlas serve as cópias (`frontend/public/marketing-raiz/`). */
export const MEDIA_BASE = "https://atlashosting.com.br/marketing-raiz/";

const slug = (s: string) =>
  s
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");

/**
 * Nome do arquivo da cópia de `AAAA/MM/nome.ext` do WordPress: `AAAA-MM-<nome em slug, até 100 letras>.ext.webp`
 * (o mesmo nome que o download usou ao gravar `frontend/public/marketing-raiz/`).
 */
export function mediaFile(path: string): string {
  const m = /^(\d{4})\/(\d{2})\/(.+)\.([a-z0-9]+)$/i.exec(
    decodeURIComponent(path)
  );
  if (!m) throw new Error(`Caminho fora do padrão do WordPress: ${path}`);
  const [, year, month, name, ext] = m as unknown as [
    string,
    string,
    string,
    string,
    string,
  ];
  const base = slug(name).slice(0, 100).replace(/-$/, "");
  return `${year}-${month}-${base}.${ext.toLowerCase()}.webp`;
}

/** Endereço da cópia na Atlas de `AAAA/MM/nome.ext` do WordPress. */
export const media = (path: string) => `${MEDIA_BASE}${mediaFile(path)}`;

const svg = (body: string, w: number, h: number) =>
  `data:image/svg+xml,${encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}">${body}</svg>`
  )}`;

const gradient = (a: string, b: string) =>
  `<defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient></defs><rect width="100%" height="100%" fill="url(#g)"/>`;

/** Caminhos do WordPress usados fora dos posts (preenchido pelo `wp` ao montar `IMG`). */
const paths: string[] = [];
const wp = (path: string) => {
  paths.push(path);
  return media(path);
};

/** Slide do carrossel nas três versões do original (computador, tablet, celular). */
const slide = (desktop: string, tablet: string, mobile: string) => ({
  image: desktop ? wp(desktop) : "",
  imageMobile: wp(mobile),
  imageTablet: wp(tablet),
});

export const IMG = {
  /** Fotos dos depoimentos, na ordem de `TESTIMONIALS` (Daniel, Yasmin, Elissandra, João). */
  avatars: [
    wp("2025/02/WhatsApp-Image-2025-02-11-at-15.57.54.jpeg"),
    wp("2025/02/WhatsApp-Image-2025-02-11-at-16.12.16.jpeg"),
    wp("2025/02/WhatsApp-Image-2025-02-11-at-16.01.40.jpeg"),
    wp("2025/02/WhatsApp-Image-2025-02-11-at-16.01.07.jpeg"),
  ],
  bannerBlogs: wp(
    "2025/04/cropped-view-of-businesswoman-typing-on-laptop-at-workplace-with-multimedia-icons.jpg"
  ),
  /** Banner de título de /categorias/ (e demais páginas internas). */
  bannerCategories: wp("2025/06/categoria.jpeg"),
  /** Foto redonda da página de links. */
  bio: wp("2025/02/Frame-2-1-300x276.png"),
  blogs: {
    central: wp("2025/04/centraldomarketingblog-1.webp"),
    renovada: wp("2025/04/renovadablog-1.png"),
    seguidores: wp("2025/04/seguidoresemaltablog-1.webp"),
    spy: wp("2025/04/007spyhackerblog-1.webp"),
    zyrion: wp("2025/06/Zyrion-Logo.jpg"),
  },
  categories: {
    estudos: wp("2025/04/image_fx-3.webp"),
    "funil-de-vendas": wp("2025/04/image_fx-4.webp"),
    marketing: wp("2025/04/image_fx-2.webp"),
    vendas: wp("2025/04/image_fx-1.webp"),
  },
  /** Faixa embaixo de cada cartão de /categorias/. */
  categoryStrip: wp("2025/04/06_result.webp"),
  /** Fundo escuro das páginas de funil (no lugar das fotos da série do original). */
  funnelBg: svg(gradient("#050505", "#1b1233"), 1600, 900),
  hero: wp("2025/02/hannah-wei-aso6SYJZGps-unsplash-1-1-scaled.jpg"),
  logo: wp(
    "2025/02/cropped-logo-marketing-raiz-a-verdade-sobre-como-vender-na-internet-de-verdade2-1.webp"
  ),
  logoFooter: wp("2025/02/logo-MarketingRaiz-footer-branca.png"),
  /** Imagem da 404 e da lateral do post. */
  notFound: wp(
    "2025/02/lucre-todo-dia-com-o-insta-fun-fortune-sem-expor-seu-rosto-ganhe-hoje-muita-grana.webp"
  ),
  /** Banner da lateral (/plano/ no original: arte da série; aqui, arte própria nas mesmas proporções). */
  sideBanner: svg(
    `<defs><linearGradient id="g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2b3366"/><stop offset="1" stop-color="#1b1f3d"/></linearGradient></defs><rect width="100%" height="100%" fill="url(#g)"/><g fill="#fff" font-family="Arial,Helvetica,sans-serif" font-size="25" font-weight="700" text-anchor="middle"><text x="232" y="64">DESCUBRA QUAL É O SEU</text><text x="232" y="98">PERFIL DE VENDEDOR,</text><text x="232" y="132" text-decoration="underline">CLIQUE AQUI!</text></g><g fill="#ffffff1a">${[
      0, 1, 2, 3, 4,
    ]
      .map(
        i =>
          `<rect x="${92 + i * 60}" y="${560 - i * 70}" width="40" height="${i * 70 + 40}" rx="6"/>`
      )
      .join("")}</g>`,
    464,
    656
  ),
  /**
   * Slides do carrossel de produtos, com a arte de cada tamanho de tela (a ordem das páginas de destino está em
   * `index.ts`). O e-book "8 ideias" não tem arte para computador: no original ele só aparece no tablet e no celular.
   */
  slides: [
    slide(
      "2025/02/1.png",
      "2025/02/1-3.png",
      "2025/02/capas-blogs-1080-x-1350-px8.png"
    ),
    slide(
      "2025/02/2.png",
      "2025/02/propagandas-desktop-768-x-839-px.png",
      "2025/02/3-4.png"
    ),
    slide("2025/02/3.png", "2025/02/3-3.png", "2025/02/4-1.png"),
    slide(
      "",
      "2025/02/4-3.png",
      "2025/02/WhatsApp-Image-2025-02-11-at-19.54.31.jpeg"
    ),
    slide(
      "2025/02/BLOG-NA-HORIZONTAL1.png",
      "2025/02/propagandas-desktop-768-x-839-px1.png",
      "2025/02/8-1.png"
    ),
  ],
} as const;

/**
 * Todas as trocas de imagem do template: link do WordPress original → cópia na Atlas. Vale para o template do código
 * (`swap` nos posts) e, pelo `swapDeadPhotos`, para o que já foi salvo com os links antigos.
 */
export const MARKETING_RAIZ_SWAPS: Readonly<Record<string, string>> =
  Object.fromEntries(
    [...POST_PHOTO_PATHS, ...paths].map(path => [`${WP}/${path}`, media(path)])
  );

/** A cópia na Atlas de um link do WordPress original (link de fora do mapa volta igual). */
export const swap = (url: string): string => MARKETING_RAIZ_SWAPS[url] ?? url;
