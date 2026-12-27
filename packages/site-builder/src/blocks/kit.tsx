import type { CSSProperties } from "react";
import { z } from "zod";
import { defineBlock } from "./define.js";
import { frameProps } from "./frame.js";
import { href, Img, newTab, safeUrl } from "./helpers.js";
import { videoThumb } from "./hub-videos.js";
import { KIT_ICON_OPTIONS, KitIcon } from "./kit-icons.js";
import type { FieldDef, RenderContext } from "./types.js";
import {
  parseMediaSource,
  parseYouTubeVideoId,
  popupVideoEmbed,
} from "./youtube.js";

/**
 * Elementos prontos do catálogo (painel "Elementos"). Cada um é a versão para o construtor de um componente real,
 * baixado com a CLI oficial do shadcn (`npx shadcn@latest add`):
 *
 * - Navbar minimalista ← Origin UI `comp-586` · Navbar completa ← Origin UI `comp-577`
 * - Hero com imagem ← Shadcn Blocks `hero1` · Hero de impacto ← Aceternity `spotlight` + Magic UI `shimmer-button`
 * - Recursos em grade ← Shadcn Blocks `feature3` · Bento ← Magic UI `bento-grid` + `magic-card`
 * - Logos em faixa ← Magic UI `marquee` · Depoimentos ← Aceternity `infinite-moving-cards`
 * - Preços ← Shadcn Blocks `pricing4` · CTA / captura ← Shadcn Blocks `cta10` + campo do Origin UI
 * - FAQ ← Shadcn Blocks `faq1` (accordion do shadcn) · Rodapé ← Shadcn Blocks `footer2`
 *
 * O site publicado é HTML estático (sem Tailwind, sem React no navegador): a estrutura e o visual foram portados
 * para HTML + CSS do construtor (`renderer/kit.ts`), as animações para CSS, e o brilho que segue o mouse do bento
 * para um script de poucas linhas (`renderer/kit-runtime.ts`). Todo texto, link, imagem e lista é prop editável;
 * as cores vêm do tema do site (fundo, texto, cor principal, apagado, cartão).
 */

const str = (d = "") => z.string().default(d);
const IMG = (id: string, w = 1200) =>
  `https://images.unsplash.com/photo-${id}?auto=format&fit=crop&w=${w}&q=80`;

const go = (ctx: RenderContext, url: string) => ({
  href: href(ctx, url),
  ...newTab(url),
});

/** Botão do kit: principal (cor do tema), contorno ou só texto. Sem rótulo, não aparece. */
function Btn({
  ctx,
  label,
  url,
  variant = "primary",
  arrow,
}: {
  arrow?: boolean;
  ctx: RenderContext;
  label: string;
  url: string;
  variant?: "ghost" | "outline" | "primary";
}) {
  if (!label.trim()) return null;
  return (
    <a className={`kit-btn kit-btn-${variant}`} {...go(ctx, url)}>
      {label}
      {arrow ? <KitIcon name="arrowRight" size={16} /> : null}
    </a>
  );
}

/** Logo: imagem, se tiver; senão o nome em texto. */
function Logo({
  ctx,
  image,
  text,
  url,
}: {
  ctx: RenderContext;
  image: string;
  text: string;
  url: string;
}) {
  return (
    <a className="kit-logo" {...go(ctx, url)}>
      {image ? <Img alt={text} src={image} /> : <span>{text}</span>}
    </a>
  );
}

/** "Nome | /endereço" por linha → links (sem "|", o endereço é "#"). */
const linesToLinks = (text: string) =>
  text
    .split("\n")
    .map(l => l.trim())
    .filter(Boolean)
    .map(l => {
      const [label = "", url = "#"] = l.split("|").map(p => p.trim());
      return { label, url: url || "#" };
    });

const lines = (text: string) =>
  text
    .split("\n")
    .map(l => l.trim())
    .filter(Boolean);

/** Nome estável para os botões de rádio de um bloco (o mesmo conteúdo dá o mesmo nome). */
const hashName = (prefix: string, value: unknown) => {
  let h = 0;
  for (const c of JSON.stringify(value)) h = (h * 31 + c.charCodeAt(0)) | 0;
  return `${prefix}-${(h >>> 0).toString(36)}`;
};

const linkItem = z.object({ label: str(), url: str("#") });
const linkFields = [
  { key: "label", kind: "text" as const, label: "Texto" },
  { key: "url", kind: "url" as const, label: "Link" },
];

const SPEED_OPTIONS = [
  { label: "Lenta", value: "slow" },
  { label: "Normal", value: "normal" },
  { label: "Rápida", value: "fast" },
];
const DIRECTION_OPTIONS = [
  { label: "Para a esquerda", value: "left" },
  { label: "Para a direita", value: "right" },
];
const speedSeconds = { fast: 20, normal: 40, slow: 70 } as const;

// ---------------------------------------------------------------- Cabeçalho

const kitNavMinimal = defineBlock(
  z.object({
    ctaLabel: str("Começar agora"),
    ctaUrl: str("#contato"),
    linkLabel: str("Entrar"),
    linkUrl: str("#"),
    logoImage: str(),
    logoText: str("Sua Marca"),
    logoUrl: str("/"),
  }),
  {
    fields: [
      { key: "logoText", kind: "text", label: "Nome da marca" },
      { key: "logoImage", kind: "image", label: "Logo (opcional)" },
      { key: "logoUrl", kind: "url", label: "Link do logo" },
      { key: "linkLabel", kind: "text", label: "Link secundário" },
      { key: "linkUrl", kind: "url", label: "Endereço do link secundário" },
      { key: "ctaLabel", kind: "text", label: "Botão principal" },
      { key: "ctaUrl", kind: "url", label: "Link do botão" },
    ],
    group: "kitHeader",
    label: "Navbar minimalista",
    render: (p, ctx) => (
      <header className="kit kit-nav">
        <div className="kit-wrap kit-nav-row">
          <Logo
            ctx={ctx}
            image={p.logoImage}
            text={p.logoText}
            url={p.logoUrl}
          />
          <div className="kit-nav-actions">
            <Btn
              ctx={ctx}
              label={p.linkLabel}
              url={p.linkUrl}
              variant="ghost"
            />
            <Btn ctx={ctx} label={p.ctaLabel} url={p.ctaUrl} />
          </div>
        </div>
      </header>
    ),
    type: "kitNavMinimal",
  }
);

const kitNavFull = defineBlock(
  z.object({
    ctaLabel: str("Começar grátis"),
    ctaUrl: str("#contato"),
    links: z.array(linkItem).default([
      { label: "Início", url: "/" },
      { label: "Recursos", url: "#recursos" },
      { label: "Preços", url: "#precos" },
      { label: "Sobre", url: "#sobre" },
    ]),
    loginLabel: str("Entrar"),
    loginUrl: str("#"),
    logoImage: str(),
    logoText: str("Sua Marca"),
    logoUrl: str("/"),
  }),
  {
    fields: [
      { key: "logoText", kind: "text", label: "Nome da marca" },
      { key: "logoImage", kind: "image", label: "Logo (opcional)" },
      { key: "logoUrl", kind: "url", label: "Link do logo" },
      {
        itemFields: linkFields,
        key: "links",
        kind: "list",
        label: "Links do menu",
      },
      { key: "loginLabel", kind: "text", label: "Botão secundário" },
      { key: "loginUrl", kind: "url", label: "Link do botão secundário" },
      { key: "ctaLabel", kind: "text", label: "Botão principal" },
      { key: "ctaUrl", kind: "url", label: "Link do botão principal" },
    ],
    group: "kitHeader",
    label: "Navbar completa",
    render: (p, ctx) => (
      <header className="kit kit-nav kit-nav-full">
        <div className="kit-wrap kit-nav-row">
          <div className="kit-nav-left">
            {/* Menu do celular: abre e fecha sem script (caixa marcada). */}
            <label aria-label="Abrir o menu" className="kit-burger">
              <input type="checkbox" />
              <i />
              <i />
              <i />
            </label>
            <Logo
              ctx={ctx}
              image={p.logoImage}
              text={p.logoText}
              url={p.logoUrl}
            />
            <nav className="kit-nav-links">
              {p.links.map((l, i) => (
                // biome-ignore lint/suspicious/noArrayIndexKey: a ordem é a da lista do painel
                <a key={i} {...go(ctx, l.url)}>
                  {l.label}
                </a>
              ))}
            </nav>
          </div>
          <div className="kit-nav-actions">
            <Btn
              ctx={ctx}
              label={p.loginLabel}
              url={p.loginUrl}
              variant="ghost"
            />
            <Btn ctx={ctx} label={p.ctaLabel} url={p.ctaUrl} />
          </div>
        </div>
      </header>
    ),
    type: "kitNavFull",
  }
);

// ---------------------------------------------------------------- Hero

const kitHeroSplit = defineBlock(
  z.object({
    badge: str("Novidade: relatórios automáticos"),
    badgeUrl: str("#recursos"),
    description: str(
      "Organize clientes, vendas e atendimento num só lugar. Sua equipe enxerga o que importa e decide mais rápido, sem planilhas espalhadas."
    ),
    heading: str("A gestão do seu negócio, simples do começo ao fim."),
    image: str(IMG("1460925895917-afdab827c52f", 1400)),
    imageAlt: str("Painel com gráficos de vendas"),
    primaryLabel: str("Começar agora"),
    primaryUrl: str("#contato"),
    secondaryLabel: str("Ver como funciona"),
    secondaryUrl: str("#recursos"),
  }),
  {
    fields: [
      { key: "badge", kind: "text", label: "Selo acima do título" },
      { key: "badgeUrl", kind: "url", label: "Link do selo" },
      { key: "heading", kind: "textarea", label: "Título" },
      { key: "description", kind: "textarea", label: "Descrição" },
      { key: "primaryLabel", kind: "text", label: "Botão principal" },
      { key: "primaryUrl", kind: "url", label: "Link do botão principal" },
      { key: "secondaryLabel", kind: "text", label: "Botão secundário" },
      { key: "secondaryUrl", kind: "url", label: "Link do botão secundário" },
      { key: "image", kind: "image", label: "Imagem ao lado" },
      { key: "imageAlt", kind: "text", label: "Descrição da imagem" },
    ],
    group: "kitHero",
    label: "Hero com imagem",
    render: (p, ctx) => (
      <section className="kit kit-hero-split">
        <div className="kit-wrap kit-hero-grid">
          <div className="kit-hero-text">
            {p.badge ? (
              <a className="kit-badge" {...go(ctx, p.badgeUrl)}>
                {p.badge}
                <KitIcon name="arrowUpRight" size={14} />
              </a>
            ) : null}
            <h1 className="kit-h1">{p.heading}</h1>
            <p className="kit-lead">{p.description}</p>
            <div className="kit-actions">
              <Btn arrow ctx={ctx} label={p.primaryLabel} url={p.primaryUrl} />
              <Btn
                ctx={ctx}
                label={p.secondaryLabel}
                url={p.secondaryUrl}
                variant="outline"
              />
            </div>
          </div>
          <Img alt={p.imageAlt} className="kit-hero-img" src={p.image} />
        </div>
      </section>
    ),
    type: "kitHeroSplit",
  }
);

const kitHeroSpotlight = defineBlock(
  z.object({
    buttonLabel: str("Quero começar"),
    buttonUrl: str("#contato"),
    description: str(
      "Um site rápido, bonito e pronto para vender. Você muda textos, cores e imagens em minutos, sem depender de ninguém."
    ),
    eyebrow: str("Lançamento"),
    heading: str("Sua marca merece um site que chama atenção."),
    secondaryLabel: str("Ver exemplos"),
    secondaryUrl: str("#recursos"),
  }),
  {
    fields: [
      { key: "eyebrow", kind: "text", label: "Texto acima do título" },
      { key: "heading", kind: "textarea", label: "Título" },
      { key: "description", kind: "textarea", label: "Descrição" },
      { key: "buttonLabel", kind: "text", label: "Botão com brilho" },
      { key: "buttonUrl", kind: "url", label: "Link do botão com brilho" },
      { key: "secondaryLabel", kind: "text", label: "Botão secundário" },
      { key: "secondaryUrl", kind: "url", label: "Link do botão secundário" },
    ],
    group: "kitHero",
    label: "Hero de impacto (holofote)",
    render: (p, ctx) => (
      <section className="kit kit-hero-spot">
        <div aria-hidden="true" className="kit-grid-bg" />
        {/* Holofote (Aceternity `spotlight`): elipse desfocada que entra na diagonal. */}
        <svg
          aria-hidden="true"
          className="kit-spotlight"
          fill="none"
          viewBox="0 0 3787 2842"
        >
          <g filter="url(#kit-spot-blur)">
            <ellipse
              cx="1924.71"
              cy="273.501"
              fill="currentColor"
              fillOpacity="0.21"
              rx="1924.71"
              ry="273.501"
              transform="matrix(-0.822377 -0.568943 -0.568943 0.822377 3631.88 2291.09)"
            />
          </g>
          <defs>
            {/* biome-ignore lint/correctness/useUniqueElementIds: o filtro é igual em todo hero, qualquer cópia serve */}
            <filter
              colorInterpolationFilters="sRGB"
              filterUnits="userSpaceOnUse"
              height="2840.26"
              id="kit-spot-blur"
              width="3785.16"
              x="0.86"
              y="0.84"
            >
              <feFlood floodOpacity="0" result="bg" />
              <feBlend
                in="SourceGraphic"
                in2="bg"
                mode="normal"
                result="shape"
              />
              <feGaussianBlur result="blur" stdDeviation="151" />
            </filter>
          </defs>
        </svg>
        <div className="kit-wrap kit-hero-spot-inner">
          {p.eyebrow ? <span className="kit-eyebrow">{p.eyebrow}</span> : null}
          <h1 className="kit-h1 kit-gradient-text">{p.heading}</h1>
          <p className="kit-lead">{p.description}</p>
          <div className="kit-actions kit-center">
            {p.buttonLabel.trim() ? (
              // Botão com brilho girando na borda (Magic UI `shimmer-button`).
              <a className="kit-shimmer" {...go(ctx, p.buttonUrl)}>
                <span aria-hidden="true" className="kit-shimmer-spark">
                  <span className="kit-shimmer-slide">
                    <span className="kit-shimmer-spin" />
                  </span>
                </span>
                <span aria-hidden="true" className="kit-shimmer-bg" />
                <span className="kit-shimmer-label">{p.buttonLabel}</span>
              </a>
            ) : null}
            <Btn
              ctx={ctx}
              label={p.secondaryLabel}
              url={p.secondaryUrl}
              variant="outline"
            />
          </div>
        </div>
      </section>
    ),
    type: "kitHeroSpotlight",
  }
);

// ---------------------------------------------------------------- Recursos

const featureItem = z.object({
  description: str(),
  icon: str("zap"),
  image: str(),
  title: str(),
});
const featureFields = [
  {
    key: "icon",
    kind: "select" as const,
    label: "Ícone",
    options: KIT_ICON_OPTIONS,
  },
  { key: "title", kind: "text" as const, label: "Título" },
  { key: "description", kind: "textarea" as const, label: "Descrição" },
  { key: "image", kind: "image" as const, label: "Imagem (opcional)" },
];

const kitFeatureGrid = defineBlock(
  z.object({
    columns: z.enum(["3", "4"]).default("3").catch("3"),
    description: str(
      "Tudo o que sua empresa precisa para crescer, num lugar só e sem complicação."
    ),
    heading: str("Recursos pensados para o seu dia a dia"),
    items: z.array(featureItem).default([
      {
        description: "Páginas leves que abrem em segundos, até no 4G.",
        icon: "zap",
        image: "",
        title: "Rápido de verdade",
      },
      {
        description: "Cores, fontes e imagens com a cara da sua marca.",
        icon: "palette",
        image: "",
        title: "Do seu jeito",
      },
      {
        description: "Funciona bem no celular, no tablet e no computador.",
        icon: "layers",
        image: "",
        title: "Em qualquer tela",
      },
      {
        description: "Certificado de segurança e backup automático.",
        icon: "shield",
        image: "",
        title: "Seguro",
      },
      {
        description: "Acompanhe visitas e contatos num painel simples.",
        icon: "chart",
        image: "",
        title: "Resultados à vista",
      },
      {
        description: "Atendimento humano por WhatsApp, e-mail ou telefone.",
        icon: "message",
        image: "",
        title: "Suporte de perto",
      },
    ]),
  }),
  {
    anchor: "recursos",
    fields: [
      { key: "heading", kind: "textarea", label: "Título" },
      { key: "description", kind: "textarea", label: "Descrição" },
      {
        key: "columns",
        kind: "select",
        label: "Colunas",
        options: [
          { label: "3 colunas", value: "3" },
          { label: "4 colunas", value: "4" },
        ],
      },
      {
        itemFields: featureFields,
        key: "items",
        kind: "list",
        label: "Recursos",
      },
    ],
    group: "kitFeatures",
    label: "Recursos em grade",
    render: p => (
      <section className="kit kit-section">
        <div className="kit-wrap">
          <div className="kit-head">
            <h2 className="kit-h2">{p.heading}</h2>
            {p.description ? <p className="kit-lead">{p.description}</p> : null}
          </div>
          <div className={`kit-feature-grid c${p.columns}`}>
            {p.items.map((f, i) => (
              // biome-ignore lint/suspicious/noArrayIndexKey: a ordem é a da lista do painel
              <article className="kit-card kit-feature" key={i}>
                <span className="kit-feature-ico">
                  <KitIcon name={f.icon} />
                </span>
                <h3>{f.title}</h3>
                <p>{f.description}</p>
                {f.image ? (
                  <Img
                    alt={f.title}
                    className="kit-feature-img"
                    src={f.image}
                  />
                ) : null}
              </article>
            ))}
          </div>
        </div>
      </section>
    ),
    type: "kitFeatureGrid",
  }
);

const bentoItem = z.object({
  ctaLabel: str("Saiba mais"),
  ctaUrl: str("#"),
  description: str(),
  icon: str("sparkles"),
  image: str(),
  size: z.enum(["normal", "wide", "tall"]).default("normal").catch("normal"),
  title: str(),
});

const kitBento = defineBlock(
  z.object({
    description: str(
      "Ferramentas que trabalham juntas para você vender mais e se preocupar menos."
    ),
    heading: str("Tudo conectado, num só lugar"),
    items: z.array(bentoItem).default([
      {
        ctaLabel: "Saiba mais",
        ctaUrl: "#",
        description: "Veja vendas, visitas e contatos em tempo real.",
        icon: "chart",
        image: IMG("1454165804606-c3d57bc86b40", 900),
        size: "wide",
        title: "Painel de resultados",
      },
      {
        ctaLabel: "Saiba mais",
        ctaUrl: "#",
        description: "Respostas automáticas no WhatsApp e no site.",
        icon: "message",
        image: "",
        size: "normal",
        title: "Atendimento 24h",
      },
      {
        ctaLabel: "Saiba mais",
        ctaUrl: "#",
        description:
          "Sua loja aberta para o mundo, com entrega para todo o Brasil.",
        icon: "globe",
        image: IMG("1451187580459-43490279c0fa", 700),
        size: "tall",
        title: "Venda em qualquer lugar",
      },
      {
        ctaLabel: "Saiba mais",
        ctaUrl: "#",
        description: "Dados protegidos e backup todos os dias.",
        icon: "shield",
        image: "",
        size: "normal",
        title: "Segurança",
      },
      {
        ctaLabel: "Saiba mais",
        ctaUrl: "#",
        description: "Pix, cartão e boleto, com o dinheiro na sua conta.",
        icon: "zap",
        image: "",
        size: "normal",
        title: "Pagamentos fáceis",
      },
      {
        ctaLabel: "Saiba mais",
        ctaUrl: "#",
        description: "Lembretes e tarefas que se organizam sozinhos.",
        icon: "clock",
        image: IMG("1488590528505-98d2b5aba04b", 900),
        size: "wide",
        title: "Automação do dia a dia",
      },
    ]),
  }),
  {
    fields: [
      { key: "heading", kind: "textarea", label: "Título" },
      { key: "description", kind: "textarea", label: "Descrição" },
      {
        itemFields: [
          {
            key: "icon",
            kind: "select",
            label: "Ícone",
            options: KIT_ICON_OPTIONS,
          },
          { key: "title", kind: "text", label: "Título" },
          { key: "description", kind: "textarea", label: "Descrição" },
          { key: "image", kind: "image", label: "Imagem de fundo (opcional)" },
          {
            key: "size",
            kind: "select",
            label: "Tamanho do card",
            options: [
              { label: "Normal", value: "normal" },
              { label: "Largo (2 colunas)", value: "wide" },
              { label: "Alto (2 linhas)", value: "tall" },
            ],
          },
          { key: "ctaLabel", kind: "text", label: "Texto do link" },
          { key: "ctaUrl", kind: "url", label: "Link" },
        ],
        key: "items",
        kind: "list",
        label: "Cards",
      },
    ],
    group: "kitFeatures",
    label: "Bento grid interativo",
    render: (p, ctx) => (
      <section className="kit kit-section">
        <div className="kit-wrap">
          <div className="kit-head">
            <h2 className="kit-h2">{p.heading}</h2>
            {p.description ? <p className="kit-lead">{p.description}</p> : null}
          </div>
          <div className="kit-bento">
            {p.items.map((c, i) => (
              // Card do Magic UI (`bento-grid` + `magic-card`): brilho que segue o mouse e texto que sobe no hover.
              <article
                className={`kit-bento-card ${c.size}`}
                data-kit-glow=""
                // biome-ignore lint/suspicious/noArrayIndexKey: a ordem é a da lista do painel
                key={i}
              >
                {c.image ? (
                  <Img alt="" className="kit-bento-bg" src={c.image} />
                ) : null}
                <div className="kit-bento-body">
                  <span className="kit-bento-ico">
                    <KitIcon name={c.icon} size={36} />
                  </span>
                  <h3>{c.title}</h3>
                  <p>{c.description}</p>
                </div>
                {c.ctaLabel.trim() ? (
                  <a className="kit-bento-cta" {...go(ctx, c.ctaUrl)}>
                    {c.ctaLabel}
                    <KitIcon name="arrowRight" size={16} />
                  </a>
                ) : null}
              </article>
            ))}
          </div>
        </div>
      </section>
    ),
    type: "kitBento",
  }
);

// ---------------------------------------------------------------- Prova social

const kitLogoMarquee = defineBlock(
  z.object({
    direction: z.enum(["left", "right"]).default("left").catch("left"),
    heading: str("Empresas que já confiam no nosso trabalho"),
    logos: z
      .array(z.object({ image: str(), name: str() }))
      .default(
        [
          "Aurora",
          "Vértice",
          "Nexo Digital",
          "Bússola",
          "Ponto Alto",
          "Raiz Verde",
          "Horizonte",
          "Atlântica",
        ].map(name => ({ image: "", name }))
      ),
    speed: z.enum(["slow", "normal", "fast"]).default("normal").catch("normal"),
  }),
  {
    fields: [
      { key: "heading", kind: "text", label: "Título" },
      {
        itemFields: [
          { key: "name", kind: "text", label: "Nome da empresa" },
          { key: "image", kind: "image", label: "Logo (opcional)" },
        ],
        key: "logos",
        kind: "list",
        label: "Logos",
      },
      {
        key: "speed",
        kind: "select",
        label: "Velocidade",
        options: SPEED_OPTIONS,
      },
      {
        key: "direction",
        kind: "select",
        label: "Direção",
        options: DIRECTION_OPTIONS,
      },
    ],
    group: "kitSocial",
    label: "Logos em faixa infinita",
    render: p => {
      const row = p.logos.map((l, i) => (
        // biome-ignore lint/suspicious/noArrayIndexKey: a ordem é a da lista do painel
        <span className="kit-logo-item" key={i}>
          {l.image ? <Img alt={l.name} src={l.image} /> : l.name}
        </span>
      ));
      return (
        <section className="kit kit-section kit-tight">
          <div className="kit-wrap">
            {p.heading ? (
              <p className="kit-marquee-title">{p.heading}</p>
            ) : null}
            {/* Marquee do Magic UI: o conteúdo repetido corre sem fim (CSS), pausa no hover. */}
            <div
              className={`kit-marquee ${p.direction}`}
              style={
                { "--kit-dur": `${speedSeconds[p.speed]}s` } as CSSProperties
              }
            >
              {[0, 1, 2, 3].map(n => (
                <div
                  aria-hidden={n > 0 || undefined}
                  className="kit-marquee-row"
                  key={n}
                >
                  {row}
                </div>
              ))}
            </div>
          </div>
        </section>
      );
    },
    type: "kitLogoMarquee",
  }
);

const testimonialItem = z.object({
  avatar: str(),
  name: str(),
  quote: str(),
  role: str(),
});

const kitTestimonials = defineBlock(
  z.object({
    description: str("Quem usa, recomenda. Veja o que nossos clientes dizem."),
    direction: z.enum(["left", "right"]).default("left").catch("left"),
    heading: str("O que dizem sobre nós"),
    items: z.array(testimonialItem).default([
      {
        avatar: IMG("1494790108377-be9c29b29330", 160),
        name: "Mariana Costa",
        quote:
          "Em duas semanas o site novo já trazia mais pedidos que o antigo trazia no mês inteiro.",
        role: "Dona da Doce Ateliê",
      },
      {
        avatar: IMG("1500648767791-00dcc994a43e", 160),
        name: "Rafael Moura",
        quote:
          "Consigo mudar preços e fotos sozinho, no celular, sem esperar ninguém.",
        role: "Gerente da Moura Materiais",
      },
      {
        avatar: IMG("1573496359142-b8d87734a5a2", 160),
        name: "Juliana Prado",
        quote:
          "O atendimento é rápido e sempre resolve. Nos sentimos acompanhados.",
        role: "Sócia da Prado Advocacia",
      },
      {
        avatar: IMG("1507003211169-0a1dd7228f2d", 160),
        name: "Carlos Henrique",
        quote:
          "Ficou bonito, leve e profissional. Os clientes elogiam toda semana.",
        role: "Fundador da CH Fitness",
      },
      {
        avatar: IMG("1438761681033-6461ffad8d80", 160),
        name: "Beatriz Lima",
        quote:
          "Saímos do zero para a primeira página do Google na nossa cidade.",
        role: "Clínica Bem Viver",
      },
    ]),
    speed: z.enum(["slow", "normal", "fast"]).default("slow").catch("slow"),
  }),
  {
    fields: [
      { key: "heading", kind: "text", label: "Título" },
      { key: "description", kind: "textarea", label: "Descrição" },
      {
        itemFields: [
          { key: "quote", kind: "textarea", label: "Depoimento" },
          { key: "name", kind: "text", label: "Nome" },
          { key: "role", kind: "text", label: "Cargo ou empresa" },
          { key: "avatar", kind: "image", label: "Foto (opcional)" },
        ],
        key: "items",
        kind: "list",
        label: "Depoimentos",
      },
      {
        key: "speed",
        kind: "select",
        label: "Velocidade",
        options: SPEED_OPTIONS,
      },
      {
        key: "direction",
        kind: "select",
        label: "Direção",
        options: DIRECTION_OPTIONS,
      },
    ],
    group: "kitSocial",
    label: "Depoimentos em carrossel",
    render: p => {
      const card = (
        t: z.infer<typeof testimonialItem>,
        i: number,
        copy: boolean
      ) => (
        <li
          aria-hidden={copy || undefined}
          className="kit-quote"
          key={`${copy ? "c" : "o"}${i}`}
        >
          <KitIcon name="quote" size={22} />
          <blockquote>{t.quote}</blockquote>
          <div className="kit-quote-who">
            {t.avatar ? (
              <Img alt={t.name} src={t.avatar} />
            ) : (
              <span className="kit-quote-initial">
                {t.name.trim().charAt(0)}
              </span>
            )}
            <span>
              <b>{t.name}</b>
              <small>{t.role}</small>
            </span>
          </div>
        </li>
      );
      return (
        <section className="kit kit-section">
          <div className="kit-wrap">
            <div className="kit-head">
              <h2 className="kit-h2">{p.heading}</h2>
              {p.description ? (
                <p className="kit-lead">{p.description}</p>
              ) : null}
            </div>
          </div>
          {/* Aceternity `infinite-moving-cards`: a lista vai duas vezes e corre sem fim, pausando no hover. */}
          <div
            className={`kit-scroller ${p.direction}`}
            style={
              { "--kit-dur": `${speedSeconds[p.speed]}s` } as CSSProperties
            }
          >
            <ul>
              {p.items.map((t, i) => card(t, i, false))}
              {p.items.map((t, i) => card(t, i, true))}
            </ul>
          </div>
        </section>
      );
    },
    type: "kitTestimonials",
  }
);

// ---------------------------------------------------------------- Conversão e preços

const planItem = z.object({
  buttonLabel: str("Escolher plano"),
  buttonUrl: str("#contato"),
  features: str(),
  highlight: z.enum(["no", "yes"]).default("no").catch("no"),
  monthlyPrice: str(),
  name: str(),
  yearlyPrice: str(),
});

const kitPricing = defineBlock(
  z.object({
    description: str(
      "Comece grátis e mude de plano quando quiser. Sem fidelidade e sem taxa de instalação."
    ),
    heading: str("Planos que cabem no seu bolso"),
    monthlyLabel: str("Mensal"),
    monthlyPeriod: str("por mês"),
    plans: z.array(planItem).default([
      {
        buttonLabel: "Começar grátis",
        buttonUrl: "#contato",
        features:
          "1 site\nDomínio próprio\nCertificado de segurança\nSuporte por e-mail",
        highlight: "no",
        monthlyPrice: "R$ 0",
        name: "Essencial",
        yearlyPrice: "R$ 0",
      },
      {
        buttonLabel: "Escolher Profissional",
        buttonUrl: "#contato",
        features:
          "3 sites\nDomínio próprio\nE-mail profissional\nRelatórios de visitas\nSuporte por WhatsApp",
        highlight: "yes",
        monthlyPrice: "R$ 49",
        name: "Profissional",
        yearlyPrice: "R$ 490",
      },
      {
        buttonLabel: "Falar com vendas",
        buttonUrl: "#contato",
        features:
          "Sites ilimitados\nLoja virtual\nIntegrações sob medida\nGerente de conta dedicado",
        highlight: "no",
        monthlyPrice: "R$ 149",
        name: "Empresa",
        yearlyPrice: "R$ 1.490",
      },
    ]),
    yearlyLabel: str("Anual"),
    yearlyPeriod: str("por ano"),
  }),
  {
    anchor: "precos",
    fields: [
      { key: "heading", kind: "textarea", label: "Título" },
      { key: "description", kind: "textarea", label: "Descrição" },
      { key: "monthlyLabel", kind: "text", label: "Aba mensal" },
      { key: "yearlyLabel", kind: "text", label: "Aba anual" },
      { key: "monthlyPeriod", kind: "text", label: "Texto do preço mensal" },
      { key: "yearlyPeriod", kind: "text", label: "Texto do preço anual" },
      {
        itemFields: [
          { key: "name", kind: "text", label: "Nome do plano" },
          { key: "monthlyPrice", kind: "text", label: "Preço mensal" },
          { key: "yearlyPrice", kind: "text", label: "Preço anual" },
          {
            key: "features",
            kind: "textarea",
            label: "O que inclui (um item por linha)",
          },
          { key: "buttonLabel", kind: "text", label: "Botão" },
          { key: "buttonUrl", kind: "url", label: "Link do botão" },
          {
            key: "highlight",
            kind: "select",
            label: "Destacar este plano",
            options: [
              { label: "Não", value: "no" },
              { label: "Sim", value: "yes" },
            ],
          },
        ],
        key: "plans",
        kind: "list",
        label: "Planos",
      },
    ],
    group: "kitConversion",
    label: "Tabela de preços",
    render: (p, ctx) => {
      // Mensal/anual sem script: dois botões de rádio e o CSS mostra o preço do que está marcado.
      const name = hashName("kit-bill", p.plans);
      return (
        <section className="kit kit-section kit-pricing">
          <div className="kit-wrap">
            <div className="kit-pricing-head">
              <div>
                <h2 className="kit-h2">{p.heading}</h2>
                {p.description ? (
                  <p className="kit-lead">{p.description}</p>
                ) : null}
              </div>
              <div className="kit-tabs">
                <label>
                  <input defaultChecked name={name} type="radio" value="m" />
                  <span>{p.monthlyLabel}</span>
                </label>
                <label>
                  <input
                    className="kit-bill-y"
                    name={name}
                    type="radio"
                    value="y"
                  />
                  <span>{p.yearlyLabel}</span>
                </label>
              </div>
            </div>
            <div className="kit-plans">
              {p.plans.map((plan, i) => (
                <article
                  className={
                    plan.highlight === "yes" ? "kit-plan on" : "kit-plan"
                  }
                  // biome-ignore lint/suspicious/noArrayIndexKey: a ordem é a da lista do painel
                  key={i}
                >
                  <span className="kit-plan-name">{plan.name}</span>
                  <div className="kit-price kit-price-m">
                    <strong>{plan.monthlyPrice}</strong>
                    <small>{p.monthlyPeriod}</small>
                  </div>
                  <div className="kit-price kit-price-y">
                    <strong>{plan.yearlyPrice}</strong>
                    <small>{p.yearlyPeriod}</small>
                  </div>
                  <hr />
                  <ul>
                    {lines(plan.features).map(f => (
                      <li key={f}>
                        <KitIcon name="check" size={16} />
                        {f}
                      </li>
                    ))}
                  </ul>
                  <Btn
                    ctx={ctx}
                    label={plan.buttonLabel}
                    url={plan.buttonUrl}
                    variant={plan.highlight === "yes" ? "primary" : "outline"}
                  />
                </article>
              ))}
            </div>
          </div>
        </section>
      );
    },
    type: "kitPricing",
  }
);

const kitCtaLead = defineBlock(
  z.object({
    action: str(),
    buttonLabel: str("Quero receber"),
    description: str(
      "Deixe seu e-mail e receba dicas práticas para atrair mais clientes. Sem spam: um e-mail por semana."
    ),
    fieldName: str("email"),
    heading: str("Comece hoje mesmo"),
    note: str("Seus dados ficam seguros. Cancele quando quiser."),
    placeholder: str("Seu melhor e-mail"),
    secondaryLabel: str("Falar no WhatsApp"),
    secondaryUrl: str("https://wa.me/5500000000000"),
  }),
  {
    anchor: "contato",
    fields: [
      { key: "heading", kind: "textarea", label: "Título" },
      { key: "description", kind: "textarea", label: "Descrição" },
      { key: "placeholder", kind: "text", label: "Texto dentro do campo" },
      { key: "buttonLabel", kind: "text", label: "Botão do formulário" },
      {
        help: "Endereço do seu serviço de e-mail marketing (RD Station, Mailchimp…). Vazio: o botão leva ao link secundário.",
        key: "action",
        kind: "url",
        label: "Para onde o formulário envia",
      },
      {
        key: "fieldName",
        kind: "text",
        label: "Nome do campo de e-mail (no serviço)",
      },
      { key: "note", kind: "text", label: "Aviso abaixo do campo" },
      { key: "secondaryLabel", kind: "text", label: "Botão secundário" },
      { key: "secondaryUrl", kind: "url", label: "Link do botão secundário" },
    ],
    group: "kitConversion",
    label: "CTA com captura de e-mail",
    render: (p, ctx) => (
      <section className="kit kit-section">
        <div className="kit-wrap">
          <div className="kit-cta">
            <div className="kit-cta-text">
              <h2 className="kit-h2">{p.heading}</h2>
              <p className="kit-lead">{p.description}</p>
            </div>
            <div className="kit-cta-side">
              {p.action ? (
                <form action={p.action} className="kit-lead-form" method="post">
                  <input
                    aria-label={p.placeholder}
                    name={p.fieldName || "email"}
                    placeholder={p.placeholder}
                    required
                    type="email"
                  />
                  <button className="kit-btn kit-btn-primary" type="submit">
                    {p.buttonLabel}
                  </button>
                </form>
              ) : (
                <div className="kit-lead-form">
                  <input
                    aria-label={p.placeholder}
                    placeholder={p.placeholder}
                    type="email"
                  />
                  <a
                    className="kit-btn kit-btn-primary"
                    {...go(ctx, p.secondaryUrl)}
                  >
                    {p.buttonLabel}
                  </a>
                </div>
              )}
              {p.note ? <small className="kit-note">{p.note}</small> : null}
              <Btn
                ctx={ctx}
                label={p.secondaryLabel}
                url={p.secondaryUrl}
                variant="outline"
              />
            </div>
          </div>
        </div>
      </section>
    ),
    type: "kitCtaLead",
  }
);

/** Link do WhatsApp (`wa.me`) com o número só em dígitos e a mensagem pronta; sem número, "#". */
export const whatsappLink = (number: string, message: string) => {
  const digits = number.replace(/\D/g, "");
  if (!digits) return "#";
  return `https://wa.me/${digits}${message.trim() ? `?text=${encodeURIComponent(message.trim())}` : ""}`;
};

/**
 * Vídeo vertical + lista + WhatsApp: o vídeo em pé (9:16; aceita deitado — "Inteiro" mostra sem cortar), ao lado o
 * título, a lista com check e o botão do WhatsApp. Vídeo enviado, link do YouTube (inclusive Shorts), Instagram ou
 * TikTok (`parseMediaSource`). No celular, o vídeo fica em cima.
 */
const kitVideoList = defineBlock(
  z.object({
    buttonLabel: str("Falar no WhatsApp"),
    description: str(
      "Veja em menos de um minuto como funciona e tire suas dúvidas direto com a gente."
    ),
    eyebrow: str("Assista"),
    fit: z.enum(["cover", "contain"]).default("cover").catch("cover"),
    format: z
      .enum(["vertical", "horizontal"])
      .default("vertical")
      .catch("vertical"),
    heading: str("Conheça na prática"),
    items: z.array(z.object({ text: str(), title: str() })).default([
      {
        text: "Atendimento rápido, sem robô e sem enrolação.",
        title: "Resposta no mesmo dia",
      },
      {
        text: "Você recebe tudo explicado, passo a passo.",
        title: "Do jeito mais simples",
      },
      {
        text: "Sem taxa escondida: o preço combinado é o que você paga.",
        title: "Preço justo e claro",
      },
    ]),
    message: str("Olá! Vi o vídeo no site e quero saber mais."),
    note: str("Respondemos de segunda a sábado, das 8h às 20h."),
    poster: str(),
    side: z.enum(["left", "right"]).default("left").catch("left"),
    video: str(),
    whatsapp: str(),
  }),
  {
    autoVideo: { cover: "poster", url: "video" },
    fields: [
      {
        help: "Envie o vídeo ou cole o link (YouTube, Shorts, Instagram, TikTok ou arquivo .mp4). O quadro é feito para vídeo em pé, mas aceita deitado.",
        key: "video",
        kind: "media",
        label: "Vídeo",
      },
      {
        key: "poster",
        kind: "image",
        label: "Capa do vídeo (antes de dar play; opcional)",
      },
      {
        key: "format",
        kind: "select",
        label: "Formato do quadro",
        options: [
          { label: "Em pé (9:16, Reels/Shorts)", value: "vertical" },
          { label: "Deitado (16:9)", value: "horizontal" },
        ],
      },
      {
        key: "fit",
        kind: "select",
        label: "Ajuste do vídeo no quadro",
        options: [
          { label: "Preencher (corta as sobras)", value: "cover" },
          { label: "Inteiro (vídeo deitado sem cortar)", value: "contain" },
        ],
      },
      {
        key: "side",
        kind: "select",
        label: "Lado do vídeo",
        options: [
          { label: "Vídeo à esquerda", value: "left" },
          { label: "Vídeo à direita", value: "right" },
        ],
      },
      { key: "eyebrow", kind: "text", label: "Etiqueta acima do título" },
      { key: "heading", kind: "textarea", label: "Título" },
      { key: "description", kind: "textarea", label: "Texto" },
      {
        itemFields: [
          { key: "title", kind: "text", label: "Item" },
          { key: "text", kind: "text", label: "Detalhe (opcional)" },
        ],
        key: "items",
        kind: "list",
        label: "Lista",
      },
      { key: "buttonLabel", kind: "text", label: "Botão do WhatsApp" },
      {
        help: "Com DDI e DDD, ex.: 55 11 99999-9999. Só os números valem.",
        key: "whatsapp",
        kind: "text",
        label: "Número do WhatsApp",
      },
      {
        key: "message",
        kind: "textarea",
        label: "Mensagem que já vem escrita",
      },
      { key: "note", kind: "text", label: "Aviso abaixo do botão" },
    ],
    group: "kitVideo",
    label: "Vídeo vertical + lista + WhatsApp",
    render: (p, ctx) => {
      const media = p.video ? parseMediaSource(p.video) : null;
      return (
        <section className="kit kit-section kit-vlist">
          <div className="kit-wrap kit-vlist-grid" data-side={p.side}>
            <div className={`kit-vlist-media is-${p.format} fit-${p.fit}`}>
              {media?.kind === "file" ? (
                // biome-ignore lint/a11y/useMediaCaption: vídeo enviado pelo cliente; o construtor não recebe legendas
                <video
                  controls
                  playsInline
                  poster={p.poster || undefined}
                  preload="metadata"
                  src={media.src}
                />
              ) : media?.kind === "embed" ? (
                <iframe
                  allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
                  allowFullScreen
                  loading="lazy"
                  referrerPolicy="strict-origin-when-cross-origin"
                  title={p.heading || "Vídeo"}
                  {...frameProps(ctx, media.src)}
                />
              ) : p.video || p.poster ? (
                <Img alt="" src={p.video || p.poster} />
              ) : (
                <div className="kit-vlist-empty">
                  <KitIcon name="play" size={34} />
                  <span>
                    {ctx.mode === "edit"
                      ? "Envie o vídeo no painel"
                      : "Vídeo em breve"}
                  </span>
                </div>
              )}
            </div>
            <div className="kit-vlist-text">
              {p.eyebrow ? (
                <span className="kit-eyebrow">{p.eyebrow}</span>
              ) : null}
              <h2 className="kit-h2">{p.heading}</h2>
              {p.description ? (
                <p className="kit-lead">{p.description}</p>
              ) : null}
              {p.items.length ? (
                <ul className="kit-vlist-items">
                  {p.items.map((it, i) => (
                    // biome-ignore lint/suspicious/noArrayIndexKey: itens da lista podem repetir o texto
                    <li key={`${it.title}-${i}`}>
                      <span className="kit-vlist-check">
                        <KitIcon name="check" size={16} />
                      </span>
                      <div>
                        <strong>{it.title}</strong>
                        {it.text ? <p>{it.text}</p> : null}
                      </div>
                    </li>
                  ))}
                </ul>
              ) : null}
              {p.buttonLabel ? (
                <a
                  className="kit-btn kit-btn-whats"
                  {...go(ctx, whatsappLink(p.whatsapp, p.message))}
                >
                  <KitIcon name="message" size={18} />
                  {p.buttonLabel}
                </a>
              ) : null}
              {p.note ? <small className="kit-note">{p.note}</small> : null}
            </div>
          </div>
        </section>
      );
    },
    type: "kitVideoList",
  }
);

/** Até quantas categorias viram chip de filtro (o CSS tem uma regra por chip, `renderer/kit.ts`). */
export const SHOWCASE_MAX_CATS = 12;

const showcaseItem = z.object({
  category: str(),
  /** "auto" = a capa do próprio vídeo (YouTube, GIF); "custom" = a imagem escolhida (`image`). */
  cover: z.enum(["auto", "custom"]).default("auto").catch("auto"),
  description: str(),
  image: str(),
  title: str(),
  url: str(),
});
type ShowcaseItem = z.infer<typeof showcaseItem>;

/** Categorias da fileira, na ordem em que aparecem (sem repetir, sem diferença de maiúscula). */
export function showcaseCategories(items: { category: string }[]): string[] {
  const seen = new Map<string, string>();
  for (const it of items) {
    const name = it.category.trim();
    if (name && !seen.has(name.toLowerCase()))
      seen.set(name.toLowerCase(), name);
  }
  return [...seen.values()].slice(0, SHOWCASE_MAX_CATS);
}

/** Setas da fileira: rolam quase uma tela de cartões. Script fixo, sem conteúdo do usuário; roda uma vez por fileira. */
const SHOWCASE_JS = `(function(){document.querySelectorAll('.kit-vs-rail').forEach(function(w){if(w.dataset.ready)return;w.dataset.ready='1';var r=w.querySelector('.kit-vs-row');if(!r)return;w.querySelectorAll('[data-kit-scroll]').forEach(function(b){b.onclick=function(e){e.preventDefault();r.scrollBy({left:(+b.getAttribute('data-kit-scroll')||1)*r.clientWidth*.85,behavior:'smooth'})}})})})();`;

const SHOWCASE_DEMO: ShowcaseItem[] = [
  {
    category: "Entrevistas",
    cover: "auto",
    description:
      "Os bastidores de quem construiu um negócio do zero, contados sem filtro.",
    image: IMG("1492691527719-9d1e07e534b4", 1400),
    title: "Do zero ao primeiro milhão",
    url: "",
  },
  {
    category: "Entrevistas",
    cover: "auto",
    description: "",
    image: IMG("1438761681033-6461ffad8d80", 600),
    title: "A virada de chave",
    url: "",
  },
  {
    category: "Cortes",
    cover: "auto",
    description: "",
    image: IMG("1460925895917-afdab827c52f", 600),
    title: "O erro que custou caro",
    url: "",
  },
  {
    category: "Cortes",
    cover: "auto",
    description: "",
    image: IMG("1454165804606-c3d57bc86b40", 600),
    title: "Rotina de quem fatura alto",
    url: "",
  },
  {
    category: "Bastidores",
    cover: "auto",
    description: "",
    image: IMG("1488590528505-98d2b5aba04b", 600),
    title: "Um dia no escritório",
    url: "",
  },
  {
    category: "Cortes",
    cover: "auto",
    description: "",
    image: IMG("1451187580459-43490279c0fa", 600),
    title: "Investir ou guardar?",
    url: "",
  },
  {
    category: "Bastidores",
    cover: "auto",
    description: "",
    image: IMG("1486406146926-c627a92ad1ab", 600),
    title: "Por trás das câmeras",
    url: "",
  },
];

/**
 * Capa do cartão. "Escolher uma imagem" com imagem: ela. Senão a do próprio vídeo (YouTube, que vem com faixas pretas
 * e precisa de zoom em quadro em pé, ou o GIF); sem capa no vídeo (Instagram, TikTok…), a imagem guardada, se houver
 * (as fotos de exemplo do elemento).
 */
export function showcaseCover(item: {
  cover: string;
  image: string;
  url: string;
}): { src: string; yt: boolean } {
  const image = item.image.trim();
  if (item.cover === "custom" && image) return { src: image, yt: false };
  const auto = videoThumb({ url: item.url });
  if (auto) return { src: auto, yt: Boolean(parseYouTubeVideoId(item.url)) };
  return { src: image, yt: false };
}

/** Link que abre o vídeo: popup do site (`data-sb-video`, `nav-runtime`) quando é de um player conhecido; senão nova aba. */
function showcaseLink(url: string): {
  "data-sb-video"?: string;
  href?: string;
  rel?: string;
  target?: string;
} {
  const link = url.trim() ? safeUrl(url.trim()) : "";
  if (!link) return {};
  return {
    "data-sb-video": popupVideoEmbed(url) ?? undefined,
    href: link,
    rel: "noopener noreferrer",
    target: "_blank",
  };
}

const PlayGlyph = ({ size = 18 }: { size?: number }) => (
  <svg
    aria-hidden="true"
    fill="currentColor"
    height={size}
    viewBox="0 0 24 24"
    width={size}
  >
    <path d="M8 5.5v13a1 1 0 0 0 1.5.86l10.6-6.5a1 1 0 0 0 0-1.72L9.5 4.64A1 1 0 0 0 8 5.5z" />
  </svg>
);

/** Campos de cada vídeo (da primeira fileira e das fileiras extras). */
const SHOWCASE_VIDEO_FIELDS: FieldDef[] = [
  { key: "title", kind: "text", label: "Título" },
  {
    key: "url",
    kind: "url",
    label:
      "Link do vídeo: YouTube, Shorts, Instagram, TikTok, Facebook ou Vimeo",
  },
  {
    help: "Automática: a capa do próprio vídeo do YouTube. Instagram, TikTok, Facebook e Vimeo não mandam capa: escolha uma imagem.",
    key: "cover",
    kind: "select",
    label: "Capa do cartão",
    options: [
      { label: "Automática (a do próprio vídeo)", value: "auto" },
      { label: "Escolher uma imagem", value: "custom" },
    ],
  },
  {
    help: "No formato pôster, a capa ideal é em pé (2:3), ex.: 800 × 1200.",
    key: "image",
    kind: "image",
    label: "Imagem da capa",
    showWhen: { equals: "custom", key: "cover" },
  },
  {
    help: "Vídeos com a mesma categoria aparecem juntos ao clicar no botão dela.",
    key: "category",
    kind: "text",
    label: "Categoria (botão de filtro)",
  },
  {
    key: "description",
    kind: "textarea",
    label: "Texto (aparece no destaque)",
  },
];

/** Uma fileira de cartões (com setas, ou em grade). Clique abre o vídeo no popup do site. */
function ShowcaseRail({
  cardFormat,
  catIndex,
  items,
  layout,
  showTitles,
}: {
  cardFormat: string;
  catIndex: (category: string) => number;
  items: (ShowcaseItem & { field?: string })[];
  layout: string;
  showTitles: string;
}) {
  return (
    <div className="kit-vs-rail" data-layout={layout}>
      {layout === "row" ? (
        <button
          aria-label="Voltar"
          className="kit-vs-arrow kit-vs-back"
          data-kit-scroll="-1"
          type="button"
        >
          <KitIcon name="arrowRight" size={22} />
        </button>
      ) : null}
      <div className={`kit-vs-row is-${cardFormat}`}>
        {items.map((it, i) => {
          const cover = showcaseCover(it);
          const media = parseMediaSource(it.url);
          const link = showcaseLink(it.url);
          return (
            <a
              {...link}
              aria-label={it.title || "Assistir ao vídeo"}
              className={["kit-vs-card", cover.yt && "is-yt"]
                .filter(Boolean)
                .join(" ")}
              data-cat={catIndex(it.category) || undefined}
              data-sb-field={it.field}
              href={link.href}
              // biome-ignore lint/suspicious/noArrayIndexKey: o mesmo vídeo pode estar duas vezes
              key={`${i}-${it.url}`}
            >
              {cover.src ? (
                <Img alt="" className="kit-vs-thumb" src={cover.src} />
              ) : (
                <span className="kit-vs-thumb kit-vs-empty">
                  <PlayGlyph size={28} />
                  <small>
                    {it.url.trim()
                      ? media?.kind === "embed"
                        ? `${media.title} não manda capa: em "Capa do cartão", escolha uma imagem`
                        : 'Em "Capa do cartão", escolha uma imagem'
                      : "Cole o link do vídeo"}
                  </small>
                </span>
              )}
              <i aria-hidden="true" className="kit-vs-go">
                <svg
                  aria-hidden="true"
                  fill="none"
                  height="14"
                  stroke="currentColor"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth="2.4"
                  viewBox="0 0 24 24"
                  width="14"
                >
                  <path d="M7 17 17 7M8 7h9v9" />
                </svg>
              </i>
              <span aria-hidden="true" className="kit-vs-play">
                <PlayGlyph size={26} />
              </span>
              {showTitles === "yes" && it.title ? (
                <span className="kit-vs-title">{it.title}</span>
              ) : null}
            </a>
          );
        })}
      </div>
      {layout === "row" ? (
        <button
          aria-label="Avançar"
          className="kit-vs-arrow kit-vs-fwd"
          data-kit-scroll="1"
          type="button"
        >
          <KitIcon name="arrowRight" size={22} />
        </button>
      ) : null}
    </div>
  );
}

const kitVideoShowcase = defineBlock(
  z.object({
    allLabel: str("Destaques"),
    background: str("#000000"),
    badge: str("Em destaque"),
    buttonLabel: str("Assistir agora"),
    cardFormat: z
      .enum(["poster", "wide", "vertical"])
      .default("poster")
      .catch("poster"),
    hero: z.enum(["yes", "no"]).default("yes").catch("yes"),
    heroColor: str("#c4b5e6"),
    items: z.array(showcaseItem).default(SHOWCASE_DEMO),
    layout: z.enum(["row", "grid"]).default("row").catch("row"),
    /** Fileiras abaixo da primeira, cada uma com título e vídeos próprios. */
    rows: z
      .array(
        z.object({ items: z.array(showcaseItem).default([]), title: str() })
      )
      .default([])
      .catch([]),
    rowTitle: str(),
    showTitles: z.enum(["yes", "no"]).default("yes").catch("yes"),
    textColor: str("#ffffff"),
  }),
  {
    autoVideo: {
      item: v => ({
        category: "",
        cover: "auto",
        description: "",
        image: v.image,
        title: v.title,
        url: v.url,
      }),
      list: "items",
      max: 12,
    },
    fields: [
      {
        help: "O primeiro vídeo vira o destaque grande (com o hero ligado). Cada vídeo abre num player por cima da página.",
        itemFields: SHOWCASE_VIDEO_FIELDS,
        key: "items",
        kind: "list",
        label: "Vídeos",
      },
      {
        key: "hero",
        kind: "switch",
        label: "Destaque grande com o primeiro vídeo",
      },
      { key: "badge", kind: "text", label: "Etiqueta do destaque" },
      { key: "buttonLabel", kind: "text", label: "Botão do destaque" },
      {
        key: "heroColor",
        kind: "color",
        label: "Cor do degradê do destaque",
      },
      {
        key: "allLabel",
        kind: "text",
        label: "Botão que mostra todos (com categorias)",
      },
      {
        key: "rowTitle",
        kind: "text",
        label: "Título acima dos vídeos (opcional)",
      },
      {
        help: "Cada fileira entra logo abaixo da anterior, no mesmo espaçamento, com título e vídeos próprios.",
        itemFields: [
          { key: "title", kind: "text", label: "Título da fileira" },
          {
            itemFields: SHOWCASE_VIDEO_FIELDS,
            key: "items",
            kind: "list",
            label: "Vídeos da fileira",
          },
        ],
        key: "rows",
        kind: "list",
        label: "Mais fileiras (abaixo da primeira)",
      },
      {
        key: "cardFormat",
        kind: "select",
        label: "Formato dos cartões",
        options: [
          { label: "Pôster (em pé, 2:3, estilo streaming)", value: "poster" },
          { label: "Deitado (16:9, como o YouTube)", value: "wide" },
          { label: "Vertical (9:16, Reels e Shorts)", value: "vertical" },
        ],
      },
      {
        key: "layout",
        kind: "select",
        label: "Disposição",
        options: [
          { label: "Fileira que rola para o lado (com setas)", value: "row" },
          { label: "Grade (todos à vista)", value: "grid" },
        ],
      },
      {
        key: "showTitles",
        kind: "switch",
        label: "Título por cima de cada cartão",
      },
      { key: "background", kind: "color", label: "Cor de fundo" },
      { key: "textColor", kind: "color", label: "Cor do texto" },
    ],
    group: "kitVideo",
    label: "Vitrine de vídeos (estilo streaming)",
    render: (p, ctx) => {
      const edit = ctx.mode === "edit";
      // No site, vídeo sem link e sem capa não aparece; no editor fica, para mostrar o que falta.
      // Cada vídeo leva o campo do painel que ele é (`data-sb-field`): clicar no cartão abre aquele vídeo.
      const shown = (items: ShowcaseItem[], field: (i: number) => string) =>
        items
          .map((it, i) => ({ ...it, field: field(i) }))
          .filter(it => edit || it.url.trim() || it.image.trim());
      const all = shown(p.items, i => `items.${i}`);
      const featured = p.hero === "yes" ? all[0] : undefined;
      const rest = featured ? all.slice(1) : all;
      // A 1ª fileira (vídeos depois do destaque) e as de "Mais fileiras". No site, fileira sem vídeo não aparece; no
      // editor, aparece com o aviso (a 1ª só quando não há destaque nem outra fileira).
      // Clicar na fileira (fora dos cartões) abre a lista de vídeos e "Mais fileiras" (na 1ª) ou aquela fileira.
      const rows = [
        { field: "items rows", items: rest, title: p.rowTitle },
        ...p.rows.map((r, ri) => ({
          field: `rows.${ri}`,
          items: shown(r.items, () => `rows.${ri}`),
          title: r.title,
        })),
      ].filter(
        (r, i) =>
          r.items.length > 0 ||
          (edit && (i > 0 || (!featured && p.rows.length === 0)))
      );
      const cats = showcaseCategories(rows.flatMap(r => r.items));
      const catIndex = (c: string) =>
        cats.findIndex(x => x.toLowerCase() === c.trim().toLowerCase()) + 1;
      // Um grupo de rádios por bloco: duas vitrines (uma cópia da outra) não trocam o filtro uma da outra.
      const radio = ctx.blockId
        ? `kit-vs-${ctx.blockId}`
        : hashName("kit-vs", p.items);
      const heroCover = featured ? showcaseCover(featured) : null;
      return (
        <section
          className="kit kit-vs"
          style={
            {
              "--vs-bg": p.background || "#000000",
              "--vs-fg": p.textColor || "#ffffff",
              "--vs-hero": p.heroColor || "#c4b5e6",
            } as CSSProperties
          }
        >
          <div className="kit-vs-wrap">
            {featured ? (
              <div className="kit-vs-hero">
                {heroCover?.src ? (
                  <Img
                    alt=""
                    className={["kit-vs-hero-img", heroCover.yt && "is-yt"]
                      .filter(Boolean)
                      .join(" ")}
                    src={heroCover.src}
                  />
                ) : null}
                <div className="kit-vs-hero-top">
                  <span className="kit-vs-hero-logo">
                    <PlayGlyph size={22} />
                  </span>
                  <div>
                    {p.badge ? (
                      <span className="kit-vs-badge">{p.badge}</span>
                    ) : null}
                    {featured.category ? (
                      <strong>{featured.category}</strong>
                    ) : null}
                  </div>
                </div>
                <div className="kit-vs-hero-text">
                  {featured.title ? <h2>{featured.title}</h2> : null}
                  {featured.description ? <p>{featured.description}</p> : null}
                  {p.buttonLabel ? (
                    <a className="kit-vs-cta" {...showcaseLink(featured.url)}>
                      <PlayGlyph />
                      {p.buttonLabel}
                    </a>
                  ) : null}
                </div>
              </div>
            ) : null}
            {cats.length ? (
              <div className="kit-vs-chips">
                {["", ...cats].map((c, i) => (
                  <label className="kit-vs-chip" key={c || "*"}>
                    <input
                      defaultChecked={i === 0}
                      name={radio}
                      type="radio"
                      value={String(i)}
                    />
                    {i === 0 ? p.allLabel || "Todos" : c}
                  </label>
                ))}
              </div>
            ) : null}
            <div className="kit-vs-rows">
              {rows.map((row, r) => (
                <div
                  className="kit-vs-rowbox"
                  data-sb-field={row.field}
                  key={row.field}
                >
                  {row.title ? (
                    <h3 className="kit-vs-row-title">{row.title}</h3>
                  ) : null}
                  {row.items.length ? (
                    <ShowcaseRail
                      cardFormat={p.cardFormat}
                      catIndex={catIndex}
                      items={row.items}
                      layout={p.layout}
                      showTitles={p.showTitles}
                    />
                  ) : (
                    <p className="kit-vs-hint">
                      {r === 0
                        ? "Adicione vídeos no painel da direita."
                        : "Adicione vídeos nesta fileira no painel da direita (Mais fileiras)."}
                    </p>
                  )}
                </div>
              ))}
            </div>
          </div>
          {p.layout === "row" && rows.some(r => r.items.length) ? (
            // biome-ignore lint/security/noDangerouslySetInnerHtml: script constante
            <script dangerouslySetInnerHTML={{ __html: SHOWCASE_JS }} />
          ) : null}
        </section>
      );
    },
    type: "kitVideoShowcase",
  }
);

// ---------------------------------------------------------------- Informações e fechamento

const kitFaq = defineBlock(
  z.object({
    description: str("Não achou sua dúvida? Fale com a gente pelo WhatsApp."),
    heading: str("Perguntas frequentes"),
    items: z.array(z.object({ answer: str(), question: str() })).default([
      {
        answer:
          "Não. Você escolhe um modelo, troca textos e imagens clicando direto na página e publica.",
        question: "Preciso saber programar?",
      },
      {
        answer:
          "Sim. Você pode usar um domínio que já tem ou registrar um novo durante a publicação.",
        question: "Posso usar meu próprio domínio?",
      },
      {
        answer:
          "Todo site já sai pronto para celular, tablet e computador, sem ajuste extra.",
        question: "O site funciona no celular?",
      },
      {
        answer:
          "Sim, quando quiser, sem multa. Seus dados continuam disponíveis para exportar.",
        question: "Posso cancelar a qualquer momento?",
      },
      {
        answer:
          "Por WhatsApp, e-mail e telefone, de segunda a sábado, com gente de verdade.",
        question: "Como funciona o suporte?",
      },
    ]),
  }),
  {
    fields: [
      { key: "heading", kind: "text", label: "Título" },
      { key: "description", kind: "textarea", label: "Descrição" },
      {
        itemFields: [
          { key: "question", kind: "text", label: "Pergunta" },
          { key: "answer", kind: "textarea", label: "Resposta" },
        ],
        key: "items",
        kind: "list",
        label: "Perguntas",
      },
    ],
    group: "kitInfo",
    label: "FAQ em acordeão",
    render: p => (
      <section className="kit kit-section">
        <div className="kit-wrap kit-narrow">
          <div className="kit-head">
            <h2 className="kit-h2">{p.heading}</h2>
            {p.description ? <p className="kit-lead">{p.description}</p> : null}
          </div>
          {/* Accordion do shadcn: <details> abre e fecha sem script. */}
          <div className="kit-faq">
            {p.items.map((q, i) => (
              // biome-ignore lint/suspicious/noArrayIndexKey: a ordem é a da lista do painel
              <details key={i}>
                <summary>
                  {q.question}
                  <KitIcon name="chevronDown" size={18} />
                </summary>
                <p>{q.answer}</p>
              </details>
            ))}
          </div>
        </div>
      </section>
    ),
    type: "kitFaq",
  }
);

const kitFooter = defineBlock(
  z.object({
    columns: z.array(z.object({ links: str(), title: str() })).default([
      {
        links:
          "Recursos | #recursos\nPreços | #precos\nModelos | #\nNovidades | #",
        title: "Produto",
      },
      {
        links: "Sobre nós | #sobre\nCarreiras | #\nBlog | #\nImprensa | #",
        title: "Empresa",
      },
      {
        links: "Central de ajuda | #\nContato | #contato\nStatus | #",
        title: "Suporte",
      },
      {
        links:
          "Instagram | https://instagram.com\nLinkedIn | https://linkedin.com\nYouTube | https://youtube.com",
        title: "Redes",
      },
    ]),
    copyright: str("© 2026 Sua Marca. Todos os direitos reservados."),
    description: str(
      "Sites, lojas e páginas que ajudam pequenas empresas a vender mais na internet."
    ),
    legal: str(
      "Termos de uso | /termos-de-uso\nPrivacidade | /politica-de-privacidade"
    ),
    logoImage: str(),
    logoText: str("Sua Marca"),
    logoUrl: str("/"),
  }),
  {
    fields: [
      { key: "logoText", kind: "text", label: "Nome da marca" },
      { key: "logoImage", kind: "image", label: "Logo (opcional)" },
      { key: "logoUrl", kind: "url", label: "Link do logo" },
      { key: "description", kind: "textarea", label: "Descrição" },
      {
        itemFields: [
          { key: "title", kind: "text", label: "Título da coluna" },
          {
            help: "Um link por linha: Nome | endereço",
            key: "links",
            kind: "textarea",
            label: "Links",
          },
        ],
        key: "columns",
        kind: "list",
        label: "Colunas",
      },
      { key: "copyright", kind: "text", label: "Texto de direitos" },
      {
        help: "Um link por linha: Nome | endereço",
        key: "legal",
        kind: "textarea",
        label: "Links legais",
      },
    ],
    group: "kitInfo",
    label: "Rodapé multi-colunas",
    render: (p, ctx) => (
      <footer className="kit kit-footer">
        <div className="kit-wrap">
          <div className="kit-footer-grid">
            <div className="kit-footer-brand">
              <Logo
                ctx={ctx}
                image={p.logoImage}
                text={p.logoText}
                url={p.logoUrl}
              />
              <p>{p.description}</p>
            </div>
            {p.columns.map((c, i) => (
              // biome-ignore lint/suspicious/noArrayIndexKey: a ordem é a da lista do painel
              <div className="kit-footer-col" key={i}>
                <h3>{c.title}</h3>
                <ul>
                  {linesToLinks(c.links).map(l => (
                    <li key={`${l.label}${l.url}`}>
                      <a {...go(ctx, l.url)}>{l.label}</a>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
          <div className="kit-footer-bottom">
            <p>{p.copyright}</p>
            <ul>
              {linesToLinks(p.legal).map(l => (
                <li key={`${l.label}${l.url}`}>
                  <a {...go(ctx, l.url)}>{l.label}</a>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </footer>
    ),
    type: "kitFooter",
  }
);

export const kitBlocks = [
  kitNavMinimal,
  kitNavFull,
  kitHeroSplit,
  kitHeroSpotlight,
  kitFeatureGrid,
  kitBento,
  kitLogoMarquee,
  kitTestimonials,
  kitPricing,
  kitCtaLead,
  kitVideoList,
  kitVideoShowcase,
  kitFaq,
  kitFooter,
];
