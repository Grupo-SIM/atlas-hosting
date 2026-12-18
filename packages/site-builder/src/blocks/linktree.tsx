import type { CSSProperties, ReactNode } from "react";
import { z } from "zod";
import { defineBlock } from "./define.js";
import { href, Img, Inline, NetworkGlyph, newTab } from "./helpers.js";
import { linkIconFor } from "./link-icons.js";
import type { FieldDef } from "./types.js";

/**
 * Página de links no estilo Linktree (painel Elementos → Linktree): foto ou capa, nome, bio, redes sociais e uma
 * coluna de botões com ícone (galeria `link-icons.ts`), subtítulo, seta e destaque. Seis modelos prontos
 * (`LINKTREE_MODELS`); o campo "Modelo" troca só o visual (cores, botões, efeito ao passar o mouse), sem mexer nos
 * links. O editor põe o elemento numa página nova sem cabeçalho e rodapé (`page` na definição). CSS em
 * `renderer/linktree.ts` (`.lt`), sem script: hover e entrada em CSS puro.
 */

const str = (d = "") => z.string().default(d).catch(d);

/** Cor aceita nas variáveis CSS: hex, rgb/rgba, hsl/hsla ou `transparent`; o resto vira vazio (= a do modelo). */
/**
 * Fontes da página de links: o valor é a pilha CSS, com o nome entre aspas simples — o renderer baixa do Google Fonts
 * toda fonte de `SITE_FONTS` que aparece assim nas props (`renderer/fonts.ts`). Vazio = a do site (ou, no título, a
 * do resto da página). As "de impacto" só têm um peso: o título não força negrito nelas (`DISPLAY_FONTS`).
 */
export const LINKTREE_FONTS = [
  {
    label: "Elegante (Playfair Display)",
    value: "'Playfair Display', Georgia, serif",
  },
  {
    label: "Clássica (Cormorant Garamond)",
    value: "'Cormorant Garamond', Georgia, serif",
  },
  { label: "Moderna (Inter)", value: "'Inter', system-ui, sans-serif" },
  { label: "Geométrica (Montserrat)", value: "'Montserrat', sans-serif" },
  { label: "Redonda (Poppins)", value: "'Poppins', sans-serif" },
  { label: "Arredondada (Nunito)", value: "'Nunito', sans-serif" },
  { label: "Impacto condensada (Anton)", value: "'Anton', Impact, sans-serif" },
  {
    label: "Condensada (Bebas Neue)",
    value: "'Bebas Neue', Impact, sans-serif",
  },
  { label: "Condensada leve (Oswald)", value: "'Oswald', sans-serif" },
  { label: "Manuscrita (Dancing Script)", value: "'Dancing Script', cursive" },
] as const;
const FONT_VALUES = new Set<string>(LINKTREE_FONTS.map(f => f.value));
const DISPLAY_FONTS = /Anton|Bebas Neue|Dancing Script/;
const font = (d = "") =>
  z
    .string()
    .default(d)
    .catch(d)
    .transform(v => (FONT_VALUES.has(v) ? v : ""));

const COLOR =
  /^(#[0-9a-f]{3,8}|rgba?\([\d\s.,%]+\)|hsla?\([\d\s.,%deg]+\)|transparent)$/i;
const color = (d = "") =>
  z
    .string()
    .default(d)
    .catch(d)
    .transform(v => (COLOR.test(v.trim()) ? v.trim() : ""));

const num = (min: number, max: number, d: number) =>
  z.coerce.number().min(min).max(max).default(d).catch(d);

const pick = <T extends readonly [string, ...string[]]>(
  values: T,
  d: T[number]
) =>
  z
    .enum(values)
    .default(d as never)
    .catch(d as never);

const IMG = (id: string, w = 900) =>
  `https://images.unsplash.com/photo-${id}?auto=format&fit=crop&w=${w}&q=80`;

const linkItem = z.object({
  /** Fundo só deste botão; vazio = o dos botões. */
  bg: color(),
  /** Texto e ícone só deste botão; vazio = o dos botões. */
  color: color(),
  /** "yes" = botão em destaque (cores de destaque). */
  highlight: pick(["yes", "no"], "no"),
  /** Ícone da galeria (`link-icons.ts`); vazio = automático pelo link; `none` = sem ícone. */
  icon: str(),
  /** Miniatura no lugar do ícone (foto, capa do produto). */
  image: str(),
  label: str("Novo link"),
  sub: str(),
  url: str(),
});

const socialItem = z.object({ icon: str(), url: str() });

export type LinktreeLink = z.infer<typeof linkItem>;

/** Visual (o que o "Modelo" troca): tudo menos o conteúdo. */
const styleShape = {
  animate: pick(["yes", "no"], "yes"),
  arrow: pick(["none", "chevron", "circle"], "circle"),
  avatarRing: color(),
  avatarShape: pick(["circle", "rounded", "square"], "circle"),
  avatarSize: num(48, 180, 96),
  bannerRatio: pick(["wide", "medium", "video", "slim"], "wide"),
  bannerText: pick(["yes", "no"], "yes"),
  bg: color("#f5eee7"),
  bg2: color("#ead9c9"),
  bgAngle: num(0, 360, 180),
  bgOverlay: num(0, 90, 35),
  bgPattern: pick(["none", "grid", "dots"], "none"),
  bgType: pick(["solid", "gradient", "image"], "solid"),
  btnAlign: pick(["center", "left"], "left"),
  btnBg: color("#fbf7f3"),
  btnBorder: color("#eadfd4"),
  btnRadius: num(0, 40, 18),
  btnShadow: color("#b89b84"),
  btnSize: pick(["sm", "md", "lg"], "lg"),
  btnStyle: pick(["fill", "soft", "outline", "glass", "shadow"], "soft"),
  btnText: color("#5b4636"),
  cardBg: color("#ffffff"),
  font: font("'Playfair Display', Georgia, serif"),
  frame: pick(["full", "card"], "full"),
  gap: num(4, 32, 14),
  glow: color(),
  hlBg: color("#5b4636"),
  hlText: color("#fbf7f3"),
  hoverBg: color("#ffffff"),
  hoverBorder: color("#c9a98a"),
  hoverFx: pick(["lift", "grow", "push", "glow", "shake", "none"], "lift"),
  hoverMs: num(80, 1000, 250),
  hoverText: color(),
  iconStyle: pick(["box", "circle", "plain", "none"], "box"),
  linkLayout: pick(["button", "banner"], "button"),
  markColor: color(),
  nameFont: font(),
  nameSize: num(14, 56, 26),
  socialColor: color(),
  socialSize: num(14, 48, 20),
  socialStyle: pick(["circle", "plain", "brand", "filled"], "circle"),
  textColor: color("#5b4636"),
  width: num(300, 720, 460),
};

export type LinktreeStyle = {
  [K in keyof typeof styleShape]: z.infer<(typeof styleShape)[K]>;
};

const schema = z.object({
  ...styleShape,
  avatar: str(),
  bgImage: str(),
  bio: str(
    "Cuidado da sua beleza com delicadeza, atenção e procedimentos pensados para realçar sua autoestima."
  ),
  cover: str(IMG("1573496359142-b8d87734a5a2")),
  coverHeight: num(120, 480, 280),
  footer: str("© 2026 Studio Bella. Todos os direitos reservados."),
  links: z.array(linkItem).default([
    {
      bg: "",
      color: "",
      highlight: "no",
      icon: "agenda",
      image: "",
      label: "Agendamento",
      sub: "Agende sua avaliação e descubra o procedimento ideal para você",
      url: "https://wa.me/5511999999999",
    },
    {
      bg: "",
      color: "",
      highlight: "no",
      icon: "documento",
      image: "",
      label: "Procedimentos",
      sub: "Conheça os procedimentos aplicados no nosso estúdio",
      url: "#",
    },
    {
      bg: "",
      color: "",
      highlight: "no",
      icon: "fotos",
      image: "",
      label: "Resultados",
      sub: "Veja resultados, avaliações e conteúdos exclusivos",
      url: "https://instagram.com/",
    },
    {
      bg: "",
      color: "",
      highlight: "no",
      icon: "local",
      image: "",
      label: "Localização",
      sub: "Um ambiente acolhedor, sofisticado e pensado para você",
      url: "https://maps.google.com/",
    },
    {
      bg: "",
      color: "",
      highlight: "no",
      icon: "whatsapp",
      image: "",
      label: "Fale conosco",
      sub: "Tire suas dúvidas ou fale com nossa equipe pelo WhatsApp",
      url: "https://wa.me/5511999999999",
    },
  ]),
  logo: str(),
  name: str("Studio Bella"),
  socials: z.array(socialItem).default([
    { icon: "instagram", url: "https://instagram.com/" },
    { icon: "whatsapp", url: "https://wa.me/5511999999999" },
    { icon: "local", url: "https://maps.google.com/" },
  ]),
  socialsAt: pick(["top", "bottom", "both", "none"], "both"),
  socialsTitle: str("Conecte-se"),
});

type Props = z.infer<typeof schema>;

/** Um modelo pronto: o visual (`style`, aplicado também ao trocar o "Modelo") e o conteúdo de exemplo dele. */
export interface LinktreeModel {
  content: Partial<Props>;
  id: string;
  name: string;
  style: Partial<LinktreeStyle>;
}

const link = (
  label: string,
  icon: string,
  url: string,
  extra: Partial<LinktreeLink> = {}
): LinktreeLink => ({
  bg: "",
  color: "",
  highlight: "no",
  icon,
  image: "",
  label,
  sub: "",
  url,
  ...extra,
});

/** Visual que todo modelo começa (o modelo só escreve o que muda). */
const BASE: LinktreeStyle = schema.parse({}) as LinktreeStyle;
const styleOnly = (p: Record<string, unknown>): LinktreeStyle =>
  Object.fromEntries(
    Object.keys(styleShape).map(k => [k, p[k]])
  ) as LinktreeStyle;
/** O visual do primeiro modelo: o ponto de partida de todos (trocar o modelo zera o que o outro tinha a mais). */
const BASE_STYLE = styleOnly(BASE);

/**
 * Os modelos do painel, inspirados nos exemplos de página de links: elegante (salão/clínica, capa com foto e cartões
 * com subtítulo), escuro com contorno, vibrante, foto de fundo, cartão minimalista, gradiente com sombra e banners
 * (fundo escuro em grade com brilho, título condensado com palavras destacadas e links em banners com imagem).
 */
export const LINKTREE_MODELS: LinktreeModel[] = [
  {
    content: {},
    id: "elegante",
    name: "Elegante",
    style: BASE_STYLE,
  },
  {
    content: {
      avatar: IMG("1500648767791-00dcc994a43e", 240),
      bio: "Criatividade acima de tudo. Conteúdo novo toda semana.",
      cover: "",
      footer: "",
      links: [
        link("Meu canal no YouTube", "youtube", "https://youtube.com/"),
        link("Episódios do podcast", "spotify", "https://spotify.com/"),
        link("Apoie o projeto", "patreon", "https://patreon.com/"),
        link("Loja oficial", "loja", "#"),
        link("Fale comigo", "email", "mailto:contato@seusite.com.br"),
      ],
      name: "@seuperfil",
      socials: [
        { icon: "instagram", url: "https://instagram.com/" },
        { icon: "x", url: "https://x.com/" },
        { icon: "tiktok", url: "https://tiktok.com/" },
      ],
      socialsAt: "bottom",
      socialsTitle: "",
    },
    id: "escuro",
    name: "Escuro com contorno",
    style: {
      animate: "yes",
      arrow: "none",
      avatarRing: "#ff5a4e",
      avatarShape: "circle",
      avatarSize: 96,
      bg: "#0f2a4a",
      bg2: "#0a1d36",
      bgAngle: 180,
      bgType: "gradient",
      btnAlign: "center",
      btnBg: "#0f2a4a",
      btnBorder: "#3f6aa6",
      btnRadius: 40,
      btnShadow: "#000000",
      btnSize: "md",
      btnStyle: "outline",
      btnText: "#cfe0ff",
      font: "'Inter', system-ui, sans-serif",
      frame: "full",
      gap: 14,
      hlBg: "#ff5a4e",
      hlText: "#ffffff",
      hoverBg: "#17375f",
      hoverBorder: "#8fb4ff",
      hoverFx: "glow",
      hoverMs: 250,
      hoverText: "#ffffff",
      iconStyle: "circle",
      nameSize: 20,
      socialColor: "#8fb4ff",
      socialSize: 22,
      socialStyle: "plain",
      textColor: "#e8f0ff",
      width: 460,
    },
  },
  {
    content: {
      avatar: IMG("1507003211169-0a1dd7228f2d", 240),
      bio: "Humor, receitas e bastidores. Escolha por onde começar 👇",
      cover: "",
      footer: "",
      links: [
        link("Assine a newsletter", "none", "#", { highlight: "yes" }),
        link("Episódio novo de hoje", "play", "https://youtube.com/"),
        link("Nosso podcast", "spotify", "https://spotify.com/"),
        link("Siga no TikTok", "tiktok", "https://tiktok.com/"),
        link("Loja de camisetas", "loja", "#"),
      ],
      name: "@seucanal",
      socials: [
        { icon: "instagram", url: "https://instagram.com/" },
        { icon: "x", url: "https://x.com/" },
        { icon: "youtube", url: "https://youtube.com/" },
      ],
      socialsAt: "bottom",
      socialsTitle: "",
    },
    id: "vibrante",
    name: "Vibrante",
    style: {
      animate: "yes",
      arrow: "none",
      avatarRing: "#ffffff",
      avatarShape: "circle",
      avatarSize: 96,
      bg: "#ff5a3c",
      bg2: "#ffa25c",
      bgAngle: 180,
      bgType: "gradient",
      btnAlign: "center",
      btnBg: "#ffffff",
      btnBorder: "",
      btnRadius: 40,
      btnShadow: "#b2381f",
      btnSize: "md",
      btnStyle: "fill",
      btnText: "#1f1f1f",
      font: "'Nunito', sans-serif",
      frame: "full",
      gap: 14,
      hlBg: "#2b1a16",
      hlText: "#ffffff",
      hoverBg: "#fff1e8",
      hoverBorder: "",
      hoverFx: "grow",
      hoverMs: 220,
      hoverText: "",
      iconStyle: "circle",
      nameSize: 20,
      socialColor: "#ffffff",
      socialSize: 22,
      socialStyle: "plain",
      textColor: "#ffffff",
      width: 460,
    },
  },
  {
    content: {
      avatar: IMG("1438761681033-6461ffad8d80", 240),
      bgImage: IMG("1451187580459-43490279c0fa", 1400),
      bio: "Turnê 2026, álbum novo e tudo o que está rolando.",
      cover: "",
      footer: "",
      links: [
        link("Ouça o álbum novo", "musica", "https://spotify.com/"),
        link("Datas da turnê", "ingresso", "#"),
        link("Clipe oficial", "youtube", "https://youtube.com/"),
        link("Loja", "loja", "#"),
        link("Site oficial", "site", "#"),
      ],
      name: "@suaarte",
      socials: [
        { icon: "instagram", url: "https://instagram.com/" },
        { icon: "tiktok", url: "https://tiktok.com/" },
        { icon: "spotify", url: "https://spotify.com/" },
      ],
      socialsAt: "top",
      socialsTitle: "",
    },
    id: "foto",
    name: "Foto de fundo",
    style: {
      animate: "yes",
      arrow: "none",
      avatarRing: "#ffffff",
      avatarShape: "circle",
      avatarSize: 92,
      bg: "#0b1020",
      bg2: "#1d2a4a",
      bgAngle: 180,
      bgOverlay: 40,
      bgType: "image",
      btnAlign: "center",
      btnBg: "#ffffff",
      btnBorder: "#ffffff",
      btnRadius: 40,
      btnShadow: "#000000",
      btnSize: "md",
      btnStyle: "glass",
      btnText: "#ffffff",
      font: "'Inter', system-ui, sans-serif",
      frame: "full",
      gap: 14,
      hlBg: "#ffffff",
      hlText: "#111111",
      hoverBg: "#ffffff",
      hoverBorder: "#ffffff",
      hoverFx: "lift",
      hoverMs: 250,
      hoverText: "#111111",
      iconStyle: "plain",
      nameSize: 20,
      socialColor: "#ffffff",
      socialSize: 22,
      socialStyle: "plain",
      textColor: "#ffffff",
      width: 460,
    },
  },
  {
    content: {
      avatar: IMG("1494790108377-be9c29b29330", 240),
      bio: "",
      cover: "",
      footer: "",
      links: [
        link("Loja", "none", "#", { highlight: "yes" }),
        link("Nova coleção", "none", "#"),
        link("Contato", "none", "#"),
      ],
      name: "@suamarca",
      socials: [
        { icon: "instagram", url: "https://instagram.com/" },
        { icon: "tiktok", url: "https://tiktok.com/" },
        { icon: "youtube", url: "https://youtube.com/" },
      ],
      socialsAt: "bottom",
      socialsTitle: "",
    },
    id: "cartao",
    name: "Cartão minimalista",
    style: {
      animate: "yes",
      arrow: "none",
      avatarRing: "",
      avatarShape: "circle",
      avatarSize: 88,
      bg: "#0a3cff",
      bg2: "#4a6bff",
      bgAngle: 160,
      bgType: "gradient",
      btnAlign: "center",
      btnBg: "#eef1f4",
      btnBorder: "",
      btnRadius: 40,
      btnShadow: "#0a3cff",
      btnSize: "md",
      btnStyle: "fill",
      btnText: "#111111",
      cardBg: "#ffffff",
      font: "'Inter', system-ui, sans-serif",
      frame: "card",
      gap: 12,
      hlBg: "#0a3cff",
      hlText: "#ffffff",
      hoverBg: "#e2e6ec",
      hoverBorder: "",
      hoverFx: "grow",
      hoverMs: 200,
      hoverText: "",
      iconStyle: "none",
      nameSize: 18,
      socialColor: "",
      socialSize: 24,
      socialStyle: "brand",
      textColor: "#111111",
      width: 420,
    },
  },
  {
    content: {
      avatar: IMG("1573496359142-b8d87734a5a2", 240),
      bio: "Artista e produtora cultural, com um carinho especial pelo que é local.",
      cover: "",
      footer: "",
      links: [
        link("Datas da agenda", "agenda", "#"),
        link("Nosso Discord", "discord", "https://discord.com/"),
        link("Site", "link", "#"),
        link("E-mail", "email", "mailto:contato@seusite.com.br"),
      ],
      name: "Seu Nome",
      socials: [
        { icon: "tiktok", url: "https://tiktok.com/" },
        { icon: "youtube", url: "https://youtube.com/" },
        { icon: "x", url: "https://x.com/" },
        { icon: "instagram", url: "https://instagram.com/" },
      ],
      socialsAt: "bottom",
      socialsTitle: "",
    },
    id: "gradiente",
    name: "Gradiente com sombra",
    style: {
      animate: "yes",
      arrow: "none",
      avatarRing: "#2a9fd6",
      avatarShape: "circle",
      avatarSize: 96,
      bg: "#6f9fd0",
      bg2: "#e3a2b6",
      bgAngle: 180,
      bgType: "gradient",
      btnAlign: "center",
      btnBg: "#ffffff",
      btnBorder: "",
      btnRadius: 6,
      btnShadow: "#7b8fc0",
      btnSize: "md",
      btnStyle: "shadow",
      btnText: "#3d4766",
      font: "'Inter', system-ui, sans-serif",
      frame: "full",
      gap: 18,
      hlBg: "#3d4766",
      hlText: "#ffffff",
      hoverBg: "#ffffff",
      hoverBorder: "",
      hoverFx: "push",
      hoverMs: 150,
      hoverText: "",
      iconStyle: "plain",
      nameSize: 20,
      socialColor: "#ffffff",
      socialSize: 28,
      socialStyle: "plain",
      textColor: "#ffffff",
      width: 460,
    },
  },
  {
    content: {
      avatar: "",
      bio: "CONFIRA O NOSSO TRABALHO:",
      cover: "",
      footer: "",
      links: [
        link("MÉTODO", "none", "#", {
          highlight: "yes",
          image: IMG("1460925895917-afdab827c52f", 1050),
          sub: "Venda todo dia sem depender de viralizar",
        }),
        link("GANHE TEMPO", "none", "#", {
          image: IMG("1451187580459-43490279c0fa", 1050),
          sub: "Contrate nossa equipe e escale seu produto ou serviço",
        }),
        link("LIVRO", "none", "#", {
          image: IMG("1454165804606-c3d57bc86b40", 1050),
          sub: "O guia prático para vender mais com palavras",
        }),
      ],
      name: "VEIO PELO **NOSSO CONTEÚDO**, NÉ?",
      socials: [
        { icon: "instagram", url: "https://instagram.com/" },
        { icon: "youtube", url: "https://youtube.com/" },
        { icon: "whatsapp", url: "https://wa.me/5511999999999" },
      ],
      socialsAt: "none",
      socialsTitle: "",
    },
    id: "banners",
    name: "Banners no escuro",
    style: {
      animate: "yes",
      arrow: "none",
      avatarRing: "",
      avatarShape: "circle",
      avatarSize: 88,
      bannerRatio: "wide",
      bannerText: "yes",
      bg: "#07070b",
      bg2: "#120814",
      bgAngle: 180,
      bgPattern: "grid",
      bgType: "solid",
      btnAlign: "center",
      btnBg: "#121218",
      btnBorder: "#2a2a35",
      btnRadius: 22,
      btnShadow: "#000000",
      btnSize: "md",
      btnStyle: "fill",
      btnText: "#ffffff",
      font: "'Inter', system-ui, sans-serif",
      frame: "full",
      gap: 22,
      glow: "#ff1f6e",
      hlBg: "#ffffff",
      hlText: "#111111",
      hoverBg: "",
      hoverBorder: "#ff2d78",
      hoverFx: "lift",
      hoverMs: 250,
      hoverText: "",
      iconStyle: "none",
      linkLayout: "banner",
      markColor: "#ff2d78",
      nameFont: "'Anton', Impact, sans-serif",
      nameSize: 50,
      socialColor: "#ffffff",
      socialSize: 22,
      socialStyle: "plain",
      textColor: "#ffffff",
      width: 480,
    },
  },
];

/** Props completas de um modelo (para o elemento pronto do painel): o padrão do bloco, o visual e o conteúdo. */
export function linktreeModelProps(id: string): Record<string, unknown> {
  const model = LINKTREE_MODELS.find(m => m.id === id) ?? LINKTREE_MODELS[0];
  return structuredClone({
    ...schema.parse({}),
    ...model?.style,
    ...model?.content,
    look: model?.id ?? "elegante",
  });
}

const MODEL_OPTIONS = LINKTREE_MODELS.map(m => ({
  label: m.name,
  value: m.id,
}));

const BTN_HEIGHT: Record<string, number> = { lg: 72, md: 56, sm: 46 };

const yesNo = (key: string, label: string, help?: string): FieldDef => ({
  help,
  key,
  kind: "switch",
  label,
});

const fields: FieldDef[] = [
  {
    help: "Troca o visual (cores, botões, fundo e efeito ao passar o mouse). Os seus links, textos e fotos continuam.",
    key: "look",
    kind: "select",
    label: "Modelo",
    options: MODEL_OPTIONS,
    pin: true,
  },
  {
    help: "Vale para qualquer modelo: cor lisa, degradê de duas cores ou uma foto (ou vídeo) atrás de tudo.",
    key: "bgType",
    kind: "select",
    label: "Fundo da página",
    options: [
      { label: "Cor", value: "solid" },
      { label: "Degradê", value: "gradient" },
      { label: "Foto ou vídeo", value: "image" },
    ],
    pin: true,
  },
  {
    key: "bg",
    kind: "color",
    label: "Cor do fundo",
    pin: true,
    showWhen: { equals: ["solid", "gradient"], key: "bgType" },
  },
  {
    key: "bg2",
    kind: "color",
    label: "Segunda cor do degradê",
    pin: true,
    showWhen: { equals: "gradient", key: "bgType" },
  },
  {
    key: "bgAngle",
    kind: "number",
    label: "Direção do degradê (graus: 180 = de cima para baixo)",
    pin: true,
    showWhen: { equals: "gradient", key: "bgType" },
  },
  {
    key: "bgImage",
    kind: "media",
    label: "Foto ou vídeo do fundo",
    pin: true,
    showWhen: { equals: "image", key: "bgType" },
  },
  {
    key: "bgOverlay",
    kind: "number",
    label: "Escurecer a foto (%, 0 a 90)",
    pin: true,
    showWhen: { equals: "image", key: "bgType" },
  },
  // Conteúdo
  {
    help: "Coloque **entre dois asteriscos** as palavras que devem sair na cor de destaque (ex.: VEIO PELO **NOSSO CONTEÚDO**, NÉ?).",
    key: "name",
    kind: "text",
    label: "Nome ou título",
  },
  { key: "bio", kind: "textarea", label: "Descrição (bio)" },
  {
    itemFields: [
      { key: "label", kind: "text", label: "Texto do botão" },
      { key: "sub", kind: "text", label: "Subtítulo (opcional)" },
      {
        help: "Página, perfil, WhatsApp (https://wa.me/55DDDnúmero), e-mail (mailto:) ou telefone (tel:).",
        key: "url",
        kind: "url",
        label: "Link",
      },
      {
        help: "Automático = o ícone da rede pelo link (Instagram, YouTube, WhatsApp…).",
        key: "icon",
        kind: "icon",
        label: "Ícone",
      },
      {
        help: "Foto pequena no lugar do ícone (ex.: capa do produto ou do vídeo). No formato Banners, é a imagem do banner (ideal 1050 × 400 px; a arte pode já trazer o texto).",
        key: "image",
        kind: "image",
        label: "Miniatura ou banner",
      },
      yesNo("highlight", "Botão em destaque (cores de destaque)"),
      {
        key: "bg",
        kind: "color",
        label: "Fundo só deste botão (vazio = o dos botões)",
      },
      {
        key: "color",
        kind: "color",
        label: "Texto só deste botão (vazio = o dos botões)",
      },
    ],
    key: "links",
    kind: "list",
    label: "Links (botões)",
  },
  {
    itemFields: [
      { key: "icon", kind: "icon", label: "Rede" },
      { key: "url", kind: "url", label: "Link" },
    ],
    key: "socials",
    kind: "list",
    label: "Redes sociais (ícones)",
  },
  {
    key: "socialsAt",
    kind: "select",
    label: "Onde ficam os ícones das redes",
    options: [
      { label: "Em cima e embaixo", value: "both" },
      { label: "Em cima (abaixo da bio)", value: "top" },
      { label: "Embaixo (depois dos botões)", value: "bottom" },
      { label: "Esconder", value: "none" },
    ],
  },
  {
    key: "socialsTitle",
    kind: "text",
    label: "Título das redes embaixo (ex.: Conecte-se)",
    showWhen: { equals: ["both", "bottom"], key: "socialsAt" },
  },
  { key: "footer", kind: "text", label: "Texto do rodapé (direitos)" },
  // Perfil
  { key: "avatar", kind: "image", label: "Foto de perfil" },
  {
    key: "avatarShape",
    kind: "select",
    label: "Formato da foto",
    options: [
      { label: "Círculo", value: "circle" },
      { label: "Cantos arredondados", value: "rounded" },
      { label: "Quadrada", value: "square" },
    ],
  },
  {
    key: "avatarSize",
    kind: "number",
    label: "Tamanho da foto (px, 48 a 180)",
  },
  {
    key: "avatarRing",
    kind: "color",
    label: "Borda da foto (vazio = sem borda)",
  },
  {
    help: "Foto grande no topo, que se mistura com o fundo (como em páginas de salão e clínica).",
    key: "cover",
    kind: "image",
    label: "Foto de capa (opcional)",
  },
  {
    key: "coverHeight",
    kind: "number",
    label: "Altura da capa (px, 120 a 480)",
  },
  { key: "logo", kind: "image", label: "Logo (opcional, acima do nome)" },
  {
    key: "font",
    kind: "select",
    label: "Fonte",
    options: [{ label: "A do site", value: "" }, ...LINKTREE_FONTS],
  },
  {
    key: "nameFont",
    kind: "select",
    label: "Fonte do nome ou título",
    options: [{ label: "A mesma do resto", value: "" }, ...LINKTREE_FONTS],
  },
  {
    key: "markColor",
    kind: "color",
    label: "Cor das palavras em destaque no título (**assim**)",
  },
  { key: "nameSize", kind: "number", label: "Tamanho do nome (px, 14 a 56)" },
  { key: "textColor", kind: "color", label: "Cor do nome e da bio" },
  // Fundo
  {
    key: "frame",
    kind: "select",
    label: "Disposição",
    options: [
      { label: "Página inteira", value: "full" },
      { label: "Cartão no meio da página", value: "card" },
    ],
  },
  {
    key: "cardBg",
    kind: "color",
    label: "Cor do cartão",
    showWhen: { equals: "card", key: "frame" },
  },
  {
    key: "bgPattern",
    kind: "select",
    label: "Textura do fundo",
    options: [
      { label: "Nenhuma", value: "none" },
      { label: "Grade", value: "grid" },
      { label: "Pontinhos", value: "dots" },
    ],
  },
  { key: "glow", kind: "color", label: "Brilho no topo (vazio = sem brilho)" },
  { key: "width", kind: "number", label: "Largura da coluna (px, 300 a 720)" },
  // Botões
  {
    help: "Banners: cada link com imagem vira um banner largo, clicável (a imagem do link fica em “Miniatura ou banner”). Link sem imagem continua botão.",
    key: "linkLayout",
    kind: "select",
    label: "Formato dos links",
    options: [
      { label: "Botões", value: "button" },
      { label: "Banners com imagem", value: "banner" },
    ],
  },
  {
    key: "bannerRatio",
    kind: "select",
    label: "Formato do banner",
    options: [
      { label: "Largo (21:8)", value: "wide" },
      { label: "Médio (2:1)", value: "medium" },
      { label: "Vídeo (16:9)", value: "video" },
      { label: "Fino (3:1)", value: "slim" },
    ],
    showWhen: { equals: "banner", key: "linkLayout" },
  },
  {
    help: "Desligue quando a arte do banner já traz o texto.",
    key: "bannerText",
    kind: "switch",
    label: "Texto e subtítulo por cima do banner",
    showWhen: { equals: "banner", key: "linkLayout" },
  },
  {
    key: "btnStyle",
    kind: "select",
    label: "Estilo dos botões",
    options: [
      { label: "Preenchido", value: "fill" },
      { label: "Suave (com sombra leve)", value: "soft" },
      { label: "Contorno", value: "outline" },
      { label: "Vidro (transparente)", value: "glass" },
      { label: "Sombra marcada", value: "shadow" },
    ],
  },
  {
    key: "btnAlign",
    kind: "select",
    label: "Texto dos botões",
    options: [
      { label: "Centralizado", value: "center" },
      { label: "À esquerda (com subtítulo)", value: "left" },
    ],
  },
  {
    key: "btnSize",
    kind: "select",
    label: "Altura dos botões",
    options: [
      { label: "Baixa", value: "sm" },
      { label: "Média", value: "md" },
      { label: "Alta", value: "lg" },
    ],
  },
  { key: "btnRadius", kind: "number", label: "Arredondamento (px, 0 a 40)" },
  { key: "gap", kind: "number", label: "Espaço entre os botões (px)" },
  { key: "btnBg", kind: "color", label: "Cor dos botões" },
  { key: "btnText", kind: "color", label: "Cor do texto dos botões" },
  {
    key: "btnBorder",
    kind: "color",
    label: "Cor da borda (vazio = sem borda)",
  },
  {
    key: "btnShadow",
    kind: "color",
    label: "Cor da sombra",
    showWhen: { equals: ["soft", "shadow"], key: "btnStyle" },
  },
  {
    key: "iconStyle",
    kind: "select",
    label: "Ícones dos botões",
    options: [
      { label: "Numa caixa com borda", value: "box" },
      { label: "Num círculo na cor da rede", value: "circle" },
      { label: "Só o ícone", value: "plain" },
      { label: "Sem ícones", value: "none" },
    ],
  },
  {
    key: "arrow",
    kind: "select",
    label: "Seta à direita",
    options: [
      { label: "Seta num círculo", value: "circle" },
      { label: "Só a seta", value: "chevron" },
      { label: "Sem seta", value: "none" },
    ],
  },
  { key: "hlBg", kind: "color", label: "Destaque: cor do botão" },
  { key: "hlText", kind: "color", label: "Destaque: cor do texto" },
  // Ao passar o mouse
  {
    key: "hoverFx",
    kind: "select",
    label: "Ao passar o mouse: efeito",
    options: [
      { label: "Subir", value: "lift" },
      { label: "Crescer", value: "grow" },
      { label: "Afundar (bom com sombra marcada)", value: "push" },
      { label: "Brilho em volta", value: "glow" },
      { label: "Balançar", value: "shake" },
      { label: "Nenhum", value: "none" },
    ],
  },
  {
    key: "hoverBg",
    kind: "color",
    label: "Ao passar o mouse: cor do botão (vazio = não muda)",
  },
  {
    key: "hoverText",
    kind: "color",
    label: "Ao passar o mouse: cor do texto (vazio = não muda)",
  },
  {
    key: "hoverBorder",
    kind: "color",
    label: "Ao passar o mouse: cor da borda (vazio = não muda)",
  },
  {
    key: "hoverMs",
    kind: "number",
    label: "Ao passar o mouse: velocidade (ms, 80 a 1000)",
  },
  // Redes
  {
    key: "socialStyle",
    kind: "select",
    label: "Estilo dos ícones das redes",
    options: [
      { label: "Círculo com borda", value: "circle" },
      { label: "Só o ícone", value: "plain" },
      { label: "Na cor de cada rede", value: "brand" },
      { label: "Círculo na cor da rede", value: "filled" },
    ],
  },
  {
    key: "socialSize",
    kind: "number",
    label: "Tamanho dos ícones das redes (px)",
  },
  {
    key: "socialColor",
    kind: "color",
    label: "Cor dos ícones das redes (vazio = a do nome)",
  },
  yesNo("animate", "Botões entram com animação ao abrir a página"),
];

const chevron = (
  <svg
    aria-hidden="true"
    fill="none"
    height="16"
    stroke="currentColor"
    strokeLinecap="round"
    strokeLinejoin="round"
    strokeWidth="2"
    viewBox="0 0 24 24"
    width="16"
  >
    <path d="m9 18 6-6-6-6" />
  </svg>
);

/** Variáveis CSS que só entram quando têm valor (vazio = a regra do CSS decide). */
function vars(entries: Record<string, string | number | undefined>) {
  const out: Record<string, string | number> = {};
  for (const [k, v] of Object.entries(entries))
    if (v !== undefined && v !== "") out[k] = v;
  return out as CSSProperties;
}

function Socials({
  ctx,
  items,
  title,
  where,
}: {
  ctx: Parameters<typeof href>[0];
  items: Props["socials"];
  title?: string;
  where: "bottom" | "top";
}) {
  if (!items.length) return null;
  return (
    <div className={`lt-socials lt-socials-${where}`}>
      {title ? <p className="lt-socials-title">{title}</p> : null}
      <div className="lt-soc-row">
        {items.map((s, i) => {
          const net = linkIconFor(s.icon, s.url) ?? linkIconFor("link");
          const url = s.url.trim() || "#";
          if (!net) return null;
          return (
            <a
              aria-label={net.label}
              className="lt-soc"
              data-sb-field={`socials.${i}`}
              href={href(ctx, url)}
              // biome-ignore lint/suspicious/noArrayIndexKey: a mesma rede pode aparecer duas vezes
              key={`${net.id}-${i}`}
              style={vars({ "--lt-brand": net.color, "--lt-on": net.on })}
              title={net.label}
              {...newTab(url)}
            >
              <NetworkGlyph net={net} size={24} />
            </a>
          );
        })}
      </div>
    </div>
  );
}

export const kitLinktree = defineBlock(
  schema.extend({ look: str("elegante") }),
  {
    derive: (key, props) => {
      if (key !== "look") return undefined;
      const model = LINKTREE_MODELS.find(m => m.id === props.look);
      if (!model) return undefined;
      const style: Record<string, unknown> = { ...BASE_STYLE, ...model.style };
      // A foto de fundo é conteúdo (não muda com o modelo), mas um modelo de foto sem foto fica liso: traz a dele.
      if (style.bgType === "image" && !props.bgImage)
        style.bgImage = model.content.bgImage ?? "";
      return style;
    },
    fields,
    group: "kitLinktree",
    label: "Página de links (Linktree)",
    page: { slug: "links", title: "Links" },
    render: (p, ctx) => {
      const showIcons = p.iconStyle !== "none";
      const leadOf = (l: LinktreeLink): ReactNode => {
        if (l.image)
          return (
            <span className="lt-thumb">
              <Img alt="" src={l.image} />
            </span>
          );
        if (!showIcons) return null;
        const net = linkIconFor(l.icon, l.url);
        return net ? (
          <span
            className="lt-ico"
            style={vars({ "--lt-brand": net.color, "--lt-on": net.on })}
          >
            <NetworkGlyph net={net} size={20} />
          </span>
        ) : null;
      };
      const background =
        p.bgType === "gradient"
          ? `linear-gradient(${p.bgAngle}deg, ${p.bg || "#ffffff"}, ${p.bg2 || p.bg || "#ffffff"})`
          : p.bg || undefined;
      const socialsTop = p.socialsAt === "top" || p.socialsAt === "both";
      const socialsBottom = p.socialsAt === "bottom" || p.socialsAt === "both";
      const animate = p.animate === "yes" && ctx.mode === "view";
      const plainName = p.name.replace(/\*+/g, "");
      const cls = [
        "lt",
        `lt-${p.frame}`,
        `lt-btn-${p.btnStyle}`,
        `lt-al-${p.btnAlign}`,
        `lt-ico-${p.iconStyle}`,
        `lt-hv-${p.hoverFx}`,
        `lt-soc-${p.socialStyle}`,
        `lt-av-${p.avatarShape}`,
        `lt-pat-${p.bgPattern}`,
        `lt-ratio-${p.bannerRatio}`,
        p.glow ? "lt-glow" : "",
        DISPLAY_FONTS.test(p.nameFont || p.font) ? "lt-display" : "",
        p.cover ? "lt-has-cover" : "",
        p.hoverBg ? "lt-hv-bg" : "",
        p.hoverText ? "lt-hv-text" : "",
        p.hoverBorder ? "lt-hv-border" : "",
        p.btnBorder ? "lt-has-border" : "",
        p.avatarRing ? "lt-av-ring" : "",
        animate ? "lt-anim" : "",
      ]
        .filter(Boolean)
        .join(" ");
      return (
        <section
          className={cls}
          style={vars({
            "--lt-avatar": `${p.avatarSize}px`,
            "--lt-bg": background,
            "--lt-border": p.btnBorder,
            "--lt-btn": p.btnBg,
            "--lt-btn-fg": p.btnText,
            "--lt-btn-h": `${BTN_HEIGHT[p.btnSize] ?? 56}px`,
            "--lt-card": p.cardBg,
            "--lt-cover-h": `${p.coverHeight}px`,
            "--lt-font": p.font,
            "--lt-gap": `${p.gap}px`,
            "--lt-glow": p.glow,
            "--lt-hl": p.hlBg,
            "--lt-hl-fg": p.hlText,
            "--lt-hover": p.hoverBg,
            "--lt-hover-border": p.hoverBorder,
            "--lt-hover-fg": p.hoverText,
            "--lt-mark": p.markColor,
            "--lt-ms": `${p.hoverMs}ms`,
            "--lt-name": `${p.nameSize}px`,
            "--lt-name-font": p.nameFont,
            "--lt-overlay": p.bgOverlay / 100,
            "--lt-radius": `${p.btnRadius}px`,
            "--lt-ring": p.avatarRing,
            "--lt-shadow": p.btnShadow,
            "--lt-soc": p.socialColor,
            "--lt-soc-size": `${p.socialSize}px`,
            "--lt-text": p.textColor,
            "--lt-w": `${p.width}px`,
          })}
        >
          {p.bgType === "image" && p.bgImage ? (
            <div className="lt-bgmedia" data-sb-field="bgImage">
              <Img alt="" src={p.bgImage} />
            </div>
          ) : null}
          <div className="lt-page">
            {p.cover ? (
              <div className="lt-cover" data-sb-field="cover">
                <Img alt={plainName} src={p.cover} />
              </div>
            ) : null}
            <header className="lt-head">
              {p.avatar ? (
                <div className="lt-avatar" data-sb-field="avatar">
                  <Img alt={plainName} src={p.avatar} />
                </div>
              ) : null}
              {p.logo ? (
                <div className="lt-logo" data-sb-field="logo">
                  <Img alt={plainName} src={p.logo} />
                </div>
              ) : null}
              {p.name ? (
                <h1 className="lt-name">
                  <Inline text={p.name} />
                </h1>
              ) : null}
              {p.bio ? <p className="lt-bio">{p.bio}</p> : null}
              {socialsTop ? (
                <Socials ctx={ctx} items={p.socials} where="top" />
              ) : null}
            </header>
            <nav aria-label="Links" className="lt-links">
              {p.links.map((l, i) => {
                const url = l.url.trim() || "#";
                if (p.linkLayout === "banner" && l.image) {
                  const text = p.bannerText === "yes";
                  return (
                    <a
                      aria-label={text ? undefined : l.label}
                      className={
                        l.highlight === "yes"
                          ? "lt-link lt-banner lt-hl"
                          : "lt-link lt-banner"
                      }
                      data-sb-field={`links.${i}`}
                      href={href(ctx, url)}
                      // biome-ignore lint/suspicious/noArrayIndexKey: a ordem é a da lista do painel
                      key={i}
                      style={vars({ "--lt-i": i, "--lt-item-bg": l.bg })}
                      {...newTab(url)}
                    >
                      <span className="lt-banner-img">
                        <Img alt={text ? "" : l.label} src={l.image} />
                      </span>
                      {text ? (
                        <span
                          className="lt-banner-txt"
                          style={vars({ color: l.color || undefined })}
                        >
                          <strong>{l.label}</strong>
                          {l.sub ? <small>{l.sub}</small> : null}
                        </span>
                      ) : null}
                    </a>
                  );
                }
                return (
                  <a
                    className={
                      l.highlight === "yes" ? "lt-link lt-hl" : "lt-link"
                    }
                    data-sb-field={`links.${i}`}
                    href={href(ctx, url)}
                    // biome-ignore lint/suspicious/noArrayIndexKey: a ordem é a da lista do painel
                    key={i}
                    style={vars({
                      "--lt-i": i,
                      "--lt-item-bg": l.bg,
                      "--lt-item-fg": l.color,
                    })}
                    {...newTab(url)}
                  >
                    <span className="lt-lead">{leadOf(l)}</span>
                    <span className="lt-txt">
                      <strong>{l.label}</strong>
                      {l.sub ? <small>{l.sub}</small> : null}
                    </span>
                    <span className="lt-trail">
                      {p.arrow === "none" ? null : (
                        <span className={`lt-arrow lt-arrow-${p.arrow}`}>
                          {chevron}
                        </span>
                      )}
                    </span>
                  </a>
                );
              })}
            </nav>
            {socialsBottom ? (
              <Socials
                ctx={ctx}
                items={p.socials}
                title={p.socialsTitle}
                where="bottom"
              />
            ) : null}
            {p.footer ? <p className="lt-foot">{p.footer}</p> : null}
          </div>
        </section>
      );
    },
    type: "kitLinktree",
  }
);
