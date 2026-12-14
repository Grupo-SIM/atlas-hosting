import { POST_PHOTOS } from "./post-photos.js";

/**
 * Todas as imagens do template. O marketingraiz.com (WordPress de onde o template veio) deixou de entregar as fotos aos
 * navegadores — certificado vencido em 2026-12-09 — e elas apareciam quebradas (menos no navegador que ainda as tinha
 * em cache). Por isso nenhuma imagem sai mais de lá: as fotos são do Unsplash (licença Unsplash) escolhidas pelo
 * assunto, e marca, blogs e carrossel são artes geradas aqui (SVG em `data:`, sem `;` por causa do `cssUrl`).
 * Cada troca fica registrada (link antigo → novo) em `MARKETING_RAIZ_SWAPS`, que também corrige o rascunho e a versão
 * publicada guardados no banco e os sites já criados (no "Sincronizar fotos").
 */
const WP = "https://marketingraiz.com/wp-content/uploads";

const unsplash = (id: string, w = 1200) =>
  `https://images.unsplash.com/photo-${id}?w=${w}&q=80&auto=format&fit=crop`;

const svg = (body: string, w: number, h: number) =>
  `data:image/svg+xml,${encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}">${body}</svg>`
  )}`;

const gradient = (a: string, b: string) =>
  `<defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient></defs><rect width="100%" height="100%" fill="url(#g)"/>`;

const FONT = 'font-family="Arial,Helvetica,sans-serif"';

/** As três barras subindo do logo, na posição (x, y) e na escala `s`. */
const bars = (fill: string, x = 0, y = 0, s = 1) =>
  `<g transform="translate(${x} ${y}) scale(${s})" fill="${fill}"><rect x="0" y="34" width="14" height="30" rx="3"/><rect x="21" y="18" width="14" height="46" rx="3"/><rect x="42" y="0" width="14" height="64" rx="3"/></g>`;

/** Logo "MarketingRaiz" (o do cabeçalho em cores; o do rodapé, branco). */
const logo = (text: string, accent: string, icon: string) =>
  svg(
    `${bars(icon, 4, 10)}<text x="74" y="62" ${FONT} font-size="40" fill="${text}">Marketing<tspan font-weight="700" fill="${accent}">Raiz</tspan></text>`,
    400,
    84
  );

/** Cartão de um blog parceiro: o nome sobre um degradê. */
const blogCard = (name: string, a: string, b: string, size: number) =>
  svg(
    `${gradient(a, b)}<text x="300" y="118" ${FONT} font-size="22" font-weight="700" letter-spacing="6" fill="#ffffffb3" text-anchor="middle">BLOG</text><text x="300" y="${150 + size * 0.35}" ${FONT} font-size="${size}" font-weight="700" fill="#fff" text-anchor="middle">${name}</text>`,
    600,
    300
  );

/** Slide do carrossel de produtos (16:7): etiqueta, título em até duas linhas e o botão. */
const slide = (kicker: string, lines: string[], a: string, b: string) =>
  svg(
    `${gradient(a, b)}<circle cx="1390" cy="120" r="300" fill="#ffffff14"/><circle cx="1500" cy="640" r="200" fill="#ffffff0f"/>${bars("#ffffff40", 1230, 250, 3.2)}<text x="120" y="210" ${FONT} font-size="34" font-weight="700" letter-spacing="8" fill="#fab837">${kicker}</text>${lines
      .map(
        (line, i) =>
          `<text x="120" y="${320 + i * 96}" ${FONT} font-size="84" font-weight="700" fill="#fff">${line}</text>`
      )
      .join(
        ""
      )}<rect x="120" y="${380 + lines.length * 96 - 60}" width="300" height="76" rx="38" fill="#fab837"/><text x="270" y="${380 + lines.length * 96 - 10}" ${FONT} font-size="28" font-weight="700" fill="#1c244b" text-anchor="middle">SAIBA MAIS</text>`,
    1600,
    700
  );

/** Link do WordPress original → imagem que fica no lugar (preenchido pelo `was` ao montar `IMG`). */
const swaps: Record<string, string> = {};
const was = (path: string, next: string) => {
  swaps[`${WP}/${path}`] = next;
  return next;
};

export const IMG = {
  avatars: [
    was(
      "2025/02/WhatsApp-Image-2025-02-11-at-15.57.54.jpeg",
      unsplash("1507003211169-0a1dd7228f2d", 200)
    ),
    was(
      "2025/02/WhatsApp-Image-2025-02-11-at-16.12.16.jpeg",
      unsplash("1494790108377-be9c29b29330", 200)
    ),
    was(
      "2025/02/WhatsApp-Image-2025-02-11-at-16.01.40.jpeg",
      unsplash("1438761681033-6461ffad8d80", 200)
    ),
    was(
      "2025/02/WhatsApp-Image-2025-02-11-at-16.01.07.jpeg",
      unsplash("1500648767791-00dcc994a43e", 200)
    ),
  ],
  bannerBlogs: was(
    "2025/04/06_result.webp",
    unsplash("1504384308090-c894fdcc538d", 1600)
  ),
  /** Banner de título de /categorias/ e de /blogs/ (e demais páginas internas). */
  bannerCategories: was(
    "2025/06/categoria.jpeg",
    unsplash("1477959858617-67f85cf4f1df", 1600)
  ),
  /** Foto redonda da página de links: o símbolo do logo. */
  bio: was(
    "2025/02/Frame-2-1-300x276.png",
    svg(
      `<rect width="240" height="240" fill="#6617ff"/>${bars("#fff", 67, 59, 1.9)}`,
      240,
      240
    )
  ),
  blogs: {
    central: was(
      "2025/04/centraldomarketingblog-1.webp",
      blogCard("Central do Marketing", "#6617ff", "#2962ff", 46)
    ),
    renovada: was(
      "2025/04/renovadablog-1.png",
      blogCard("Renovada", "#88ca58", "#2c495f", 64)
    ),
    seguidores: was(
      "2025/04/seguidoresemaltablog-1.webp",
      blogCard("Seguidores em Alta", "#ff4f8b", "#6617ff", 50)
    ),
    spy: was(
      "2025/04/007spyhackerblog-1.webp",
      blogCard("007SpyHacker", "#111111", "#3a3f4b", 58)
    ),
    zyrion: was(
      "2025/06/Zyrion-Logo.jpg",
      blogCard("Zyrion Brazil", "#1c244b", "#6617ff", 58)
    ),
  },
  categories: {
    estudos: was(
      "2025/04/image_fx-3.webp",
      unsplash("1635621456241-16e4a3a009a0", 800)
    ),
    "funil-de-vendas": was(
      "2025/04/image_fx-4.webp",
      unsplash("1460925895917-afdab827c52f", 800)
    ),
    marketing: was(
      "2025/04/image_fx-2.webp",
      unsplash("1501281668745-f7f57925c3b4", 800)
    ),
    vendas: was(
      "2025/04/image_fx-1.webp",
      unsplash("1593113598332-cd288d649433", 800)
    ),
  },
  /** Fundo escuro das páginas de funil (no lugar das fotos da série do original). */
  funnelBg: svg(gradient("#050505", "#1b1233"), 1600, 900),
  /** Foto do hero (escura: o título branco fica legível por cima). */
  hero: was(
    "2025/02/hannah-wei-aso6SYJZGps-unsplash-1-1-scaled.jpg",
    unsplash("1531297484001-80022131f5a1", 1920)
  ),
  logo: was(
    "2025/02/cropped-logo-marketing-raiz-a-verdade-sobre-como-vender-na-internet-de-verdade2-1.webp",
    logo("#1c244b", "#6617ff", "#6617ff")
  ),
  logoFooter: was(
    "2025/02/logo-MarketingRaiz-footer-branca.png",
    logo("#ffffff", "#ffffff", "#ffffff")
  ),
  /** Imagem da 404. */
  notFound: was(
    "2025/02/lucre-todo-dia-com-o-insta-fun-fortune-sem-expor-seu-rosto-ganhe-hoje-muita-grana.webp",
    unsplash("1451187580459-43490279c0fa", 640)
  ),
  /** Banner da lateral (/plano/ no original: arte da série; aqui, placeholder). */
  sideBanner: svg(
    `${gradient("#6617ff", "#1c244b")}<text x="50%" y="42%" fill="#fff" font-family="Arial,sans-serif" font-size="52" font-weight="700" text-anchor="middle">Descubra seu</text><text x="50%" y="52%" fill="#fab837" font-family="Arial,sans-serif" font-size="64" font-weight="700" text-anchor="middle">perfil de vendedor</text>`,
    768,
    839
  ),
  /** Slides do carrossel de produtos (a ordem das páginas de destino está em `index.ts`). */
  slides: [
    was(
      "2025/02/1.png",
      slide("CURSO", ["Habilidades de", "comunicação"], "#1c244b", "#6617ff")
    ),
    was(
      "2025/02/2.png",
      slide("E-BOOK", ["Gatilhos Mentais"], "#6617ff", "#ff4f8b")
    ),
    was(
      "2025/02/3.png",
      slide("INSTAGRAM", ["InstaFanFortune"], "#c13584", "#fab837")
    ),
    was(
      "2025/02/4-1.png",
      slide(
        "E-BOOK",
        ["Como ganhar dinheiro", "na internet: 8 ideias"],
        "#2c495f",
        "#88ca58"
      )
    ),
    was(
      "2025/02/8-1.png",
      slide("LIGHTROOM", ["757 Presets"], "#111111", "#2962ff")
    ),
  ],
} as const;

/**
 * Todas as trocas de imagem do template: link do WordPress original → imagem nova. Vale para o template do código
 * (`swap` nos posts) e, pelo `swapDeadPhotos`, para o que já foi salvo com os links antigos.
 */
export const MARKETING_RAIZ_SWAPS: Readonly<Record<string, string>> = {
  ...Object.fromEntries(
    Object.entries(POST_PHOTOS).map(([path, id]) => [
      `${WP}/${path}`,
      unsplash(id),
    ])
  ),
  ...swaps,
};

/** A imagem que fica no lugar de um link do WordPress original (link de fora do mapa volta igual). */
export const swap = (url: string): string => MARKETING_RAIZ_SWAPS[url] ?? url;
