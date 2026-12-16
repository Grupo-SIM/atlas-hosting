/**
 * Imagens do template: as originais do seguidoresemalta.com (WebP) e os 2 JSON Lottie do hero, servidos pelo Atlas
 * em `frontend/public/seguidores-em-alta/`. Trocar uma imagem é editar só este arquivo.
 */
export const MEDIA_BASE = "https://atlashosting.com.br/seguidores-em-alta/";
export const media = (file: string) => `${MEDIA_BASE}${file}`;

export const IMG = {
  avatar: media("2025-11-cropped-logo-seguidores-em-alta-300x300.webp"),
  bannerBlogs: media(
    "2025-11-cropped-view-of-businesswoman-typing-on-laptop-at-workplace-with-multimedia-icons.webp"
  ),
  bannerCategorias: media("2025-11-categoria.webp"),
  bannerConteudo: media("2025-11-centraldomarketingblog-1.webp"),
  /** Banner fixo da lateral dos posts (Insta Fun Fortune). */
  bannerPost: media(
    "2025-11-lucre-todo-dia-com-o-insta-fun-fortune-sem-expor-seu-rosto-ganhe-hoje-muita-grana.webp"
  ),
  blogs: {
    centralMarketing: media("2025-11-centraldomarketingblog-1.webp"),
    marketingRaiz: media("2025-11-marketingraizblog-1.webp"),
    renovada: media("2025-11-renovadablog-1.webp"),
    spyHacker: media("2025-11-may-15-2025-11-46-37-am-e1764108647131.webp"),
    zyrion: media("2025-11-zyrion-logo.webp"),
  },
  categories: {
    "branding-e-marca": media(
      "2025-11-gemini-generated-image-p54afxp54afxp54a.webp"
    ),
    "crescimento-rapido": media(
      "2025-11-gemini-generated-image-fx5176fx5176fx51.webp"
    ),
    "criacao-de-conteudo": media("2025-11-image-fx-3.webp"),
    ferramentas: media(
      "2025-11-gemini-generated-image-jjqe3vjjqe3vjjqe-1.webp"
    ),
    monetizacao: media("2025-11-image-fx-1.webp"),
    "novidades-e-atualizacoes": media(
      "2025-11-gemini-generated-image-8vdg8o8vdg8o8vdg.webp"
    ),
    "redes-sociais": media(
      "2025-11-gemini-generated-image-ctaid9ctaid9ctai.webp"
    ),
    seguranca: media("2025-11-gemini-generated-image-q8y1ihq8y1ihq8y1.webp"),
  } as Record<string, string>,
  footerLogo: media("2025-11-seg-logo.webp"),
  heroPhoto: media("2025-11-9964487-1024x1024.webp"),
  logo: media("2025-11-logo-seguidores-em-alta.webp"),
  /** Animações Lottie do hero (o JSON precisa mandar CORS ao ser copiado para o storage). */
  lottie1: media("2025-11-social-bubble.json"),
  lottie2: media("lottie-hero-2.json"),
  mockup: media("2025-11-iphone-13-mockup-11-1-1-editado-1-1-1.webp"),
  overlayCta: media("2025-11-overlay-13.webp"),
  overlayTexture: media("2025-11-overlay-3.webp"),
  products: {
    areaflix: media("2025-11-arefaflix400x.webp"),
    dark: media("2026-06-dark-web.webp"),
    gatilhos: media("2026-06-gatilhos-mentais-ebook.webp"),
    habilidades: media("2025-11-habilidades-comunicacao-e-book.webp"),
    viralpack: media("2025-11-viralpack-430x300-2.webp"),
  },
  reviewers: [
    media("2025-11-whatsapp-image-2025-02-11-at-15-57-54.webp"),
    media("2025-11-whatsapp-image-2025-02-11-at-16-12-16.webp"),
    media("2025-11-whatsapp-image-2025-02-11-at-16-01-40.webp"),
    media("2025-11-whatsapp-image-2025-02-11-at-16-01-07.webp"),
  ],
  reviewsBg: media("2025-11-male-streamer-recording-in-studio-yl2z65w.webp"),
  social: {
    instagram: media("2025-11-logo-instagram-1024x1024.webp"),
    kwai: media("2025-11-logo-kwai-01-1024x1024.webp"),
    tiktok: media("2025-11-logo-tik-tok-1024x1024.webp"),
    youtube: media("2025-11-logo-you-tube-1024x1024.webp"),
  },
} as const;
