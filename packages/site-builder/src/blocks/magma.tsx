import { Fragment, type ReactNode } from "react";
import { z } from "zod";
import { MAGMA_ASSETS } from "../renderer/magma.js";
import { defineBlock } from "./define.js";
import { href, newTab } from "./helpers.js";
import type { BlockDefinition, RenderContext } from "./types.js";

/**
 * Bloco do template Magma: a página inteira do portfólio (o `index.html` e as seções do pacote original: barra, hero,
 * pé, etiqueta, case, todos os projetos, menu e contato). Todo texto, link, imagem e o personagem 3D são props; o
 * visual vem de `renderer/magma.ts` (escopo `.sb-mm`) e o movimento do runtime de `runtime/magma/`, que lê os
 * projetos e o personagem do JSON `.mm-dados` que este render grava. No editor e nas miniaturas a cena não roda: a
 * home aparece parada sobre a imagem da cena acesa e as janelas vêm abertas embaixo, para editar.
 */
const str = (d = "") => z.string().default(d);
const num = (min: number, max: number, d: number) =>
  z.coerce.number().min(min).max(max).default(d).catch(d);
const yesNo = (d: "yes" | "no") => z.enum(["yes", "no"]).default(d).catch(d);

/** Só imagem http(s), caminho do site ou `data:image/`: o valor vai para `src` e para o JSON do runtime. */
const imgSrc = (url: string) =>
  /^(https?:\/\/|\/|data:image\/)/i.test(url.trim()) ? url.trim() : "";
/** Endereço dentro de `url("…")` no CSS: aspas, parênteses, `<`, `>`, `\\` e espaços saem codificados. */
const cssUrl = (url: string) =>
  url.replace(
    /["'()<>\\\s]/g,
    c => `%${c.charCodeAt(0).toString(16).padStart(2, "0").toUpperCase()}`
  );
/** O modelo 3D: só http(s) ou caminho do site. */
const fileSrc = (url: string) =>
  /^(https?:\/\/|\/)/i.test(url.trim()) ? url.trim() : "";

/** Só no editor: de qual campo é o elemento (`chave` ou `lista.N`), para o clique abrir o campo certo. */
const field = (ctx: RenderContext, spec: string) =>
  ctx.mode === "edit" ? { "data-sb-field": spec } : {};

/** `*palavra*` vira `<em>` (Zodiak itálica), como as palavras de destaque do pacote. */
function emText(text: string): ReactNode {
  return text.split(/\*([^*]+)\*/).map((part, i) =>
    i % 2 ? (
      // biome-ignore lint/suspicious/noArrayIndexKey: os pedaços do texto não têm id; a posição é estável
      <em key={i}>{part}</em>
    ) : (
      // biome-ignore lint/suspicious/noArrayIndexKey: idem
      <Fragment key={i}>{part}</Fragment>
    )
  );
}

/** Texto do projeto: cada linha não vazia do campo é um parágrafo. */
const paragraphs = (text: string) =>
  text
    .split("\n")
    .map(t => t.trim())
    .filter(Boolean);

const projectSchema = z.object({
  card: str(),
  cardSmall: str(),
  cover: str(),
  name: str("Projeto"),
  print1: str(),
  print2: str(),
  role: str(),
  text: str(),
  type: str(),
  year: str(),
});
type Project = z.infer<typeof projectSchema>;

/** As imagens de um projeto, com a troca para a mais próxima quando uma falta (uma capa só já serve). */
function projectImages(p: Project) {
  const cover = imgSrc(p.cover);
  const card = imgSrc(p.card) || cover;
  return {
    capa: cover || card,
    card,
    cardP: imgSrc(p.cardSmall) || card,
    prints: [imgSrc(p.print1), imgSrc(p.print2)],
  };
}

/**
 * Primeira pintura (o `<script>` do `<head>` do pacote): marca o `<html>` antes de a página aparecer (`mm-site`,
 * `mm-js` e, com movimento reduzido, `mm-reduzido`), pinta o fundo e a barra do navegador no grafite e solta a
 * página inteira se o runtime não subir em 4 s. Põe também o `viewport-fit=cover` do pacote (as margens seguras do
 * iPhone, `env(safe-area-inset-*)`).
 */
const BOOT = `(function(){var d=document.documentElement,s=document.currentScript,r=s&&s.closest(".sb-mm");d.classList.add("mm-site","mm-js");if(matchMedia("(prefers-reduced-motion: reduce)").matches)d.classList.add("mm-reduzido");if(r){var g=getComputedStyle(r).getPropertyValue("--grafite").trim();if(g){d.style.background=g;var m=document.querySelector('meta[name="theme-color"]');if(!m){m=document.createElement("meta");m.name="theme-color";document.head.appendChild(m)}m.content=g}}var v=document.querySelector('meta[name="viewport"]');if(v&&!/viewport-fit/.test(v.content))v.content+=", viewport-fit=cover";setTimeout(function(){if(!window.__magmaViva)d.classList.remove("mm-js")},4000)})();`;

/** A Zodiak itálica variável pelo CSS do Fontshare (a licença não deixa redistribuir o arquivo). */
const ZODIAK = "https://api.fontshare.com/v2/css?f[]=zodiak@2&display=swap";

const DEFAULT_SOCIALS = [
  { label: "Behance", url: "https://www.behance.net/" },
  { label: "Instagram", url: "https://www.instagram.com/" },
  { label: "LinkedIn", url: "https://www.linkedin.com/" },
];

const DEFAULT_SERVICES = [
  "Sites institucionais e landing pages",
  "Direção de arte e motion para a web",
  "3D ao vivo e WebGL",
  "Design system e acompanhamento depois do lançamento",
].map(text => ({ text }));

const schema = z.object({
  agenda: str("Agenda aberta a partir de fevereiro"),
  agendaDot: yesNo("yes"),
  allLabel: str("Todos os projetos"),
  avatar: str(`${MAGMA_ASSETS}modelo/caio.glb`),
  avatarClips: str("parado, olhando"),
  avatarHeight: num(0.3, 4, 1.78),
  avatarMobile: str(`${MAGMA_ASSETS}modelo/caio-celular.glb`),
  avatarTurn: num(-360, 360, 0),
  bio: str(
    "Sou o Caio, web designer. Desenho e construo sites para marcas, startups e agências: do rabisco ao site no ar, com motion e 3D quando a ideia pede."
  ),
  brandLogo: str(),
  brandName: str("magma"),
  closeLabel: str("Fechar"),
  contactText: str(
    "Respondo em até um dia útil, com uma ideia de prazo e de investimento. Um site leva de quatro a oito semanas, do rabisco ao ar."
  ),
  contactTitle: str("Me conta do *seu* projeto."),
  copiedLabel: str("E-mail copiado"),
  copyLabel: str("Copiar e-mail"),
  ctaLabel: str("Vamos conversar"),
  email: str("oi@magma.exemplo"),
  leftText: str(
    "Designer independente, com anos de casa em fintech, SaaS, saúde e marcas de consumo."
  ),
  menuContact: str("Contato"),
  menuHome: str("Início"),
  menuLabel: str("Menu"),
  menuRoom: str("Meu espaço"),
  menuWork: str("Projetos"),
  nextLabel: str("Próximos projetos"),
  poster: str(`${MAGMA_ASSETS}poster.webp`),
  posterMobile: str(`${MAGMA_ASSETS}poster-celular.webp`),
  projects: z.array(projectSchema).default([]),
  rightText: str(
    "Do primeiro rabisco ao site no ar. Um designer só, do começo ao fim, sem repasse."
  ),
  roleLabel: str("O que fiz"),
  services: z.array(z.object({ text: str() })).default(DEFAULT_SERVICES),
  skipLabel: str("Pular para a lista de projetos"),
  socials: z
    .array(z.object({ label: str(), url: str("#") }))
    .default(DEFAULT_SOCIALS),
  socialsLabel: str("Me acha nas redes"),
  titleLine1: str("Prazer, *Caio*."),
  titleLine2: str("*Web* designer."),
  yearLabel: str("Ano"),
});
type Props = z.infer<typeof schema>;

/** O ícone de quatro quadradinhos da pílula "Todos os projetos". */
const GRID_ICON = (
  <svg aria-hidden="true" height="16" viewBox="0 0 16 16" width="16">
    <rect height="5" rx="1.4" width="5" x="1.5" y="1.5" />
    <rect height="5" rx="1.4" width="5" x="9.5" y="1.5" />
    <rect height="5" rx="1.4" width="5" x="1.5" y="9.5" />
    <rect height="5" rx="1.4" width="5" x="9.5" y="9.5" />
  </svg>
);

/** A marca: o nome em minúsculas com o ponto de brasa, ou o logo enviado (mesma altura). */
function Brand({
  ctx,
  label,
  p,
  ...rest
}: {
  ctx: RenderContext;
  label: string;
  p: Props;
  "data-case"?: string;
  "data-vai"?: string;
}) {
  const logo = imgSrc(p.brandLogo);
  return (
    <a
      aria-label={label}
      className="marca"
      // biome-ignore lint/a11y/useValidAnchor: o runtime do Magma intercepta o clique (data-vai/data-abre/data-case), como no original
      href="#"
      {...rest}
      {...field(ctx, "brandName brandLogo")}
    >
      {logo ? (
        <img alt="" className="marca-logo" src={logo} />
      ) : (
        <>
          {p.brandName}
          <span aria-hidden="true" className="marca-ponto" />
        </>
      )}
    </a>
  );
}

function Socials({ ctx, p }: { ctx: RenderContext; p: Props }) {
  return (
    <ul className="pe-redes">
      {p.socials.map((s, i) => (
        <li key={`${s.label}-${i}`}>
          <a
            className="pilula pilula-contorno"
            href={href(ctx, s.url)}
            {...newTab(s.url)}
            {...field(ctx, `socials.${i}`)}
          >
            <span aria-hidden="true">→</span> {s.label}
          </a>
        </li>
      ))}
    </ul>
  );
}

function Title({ ctx, p }: { ctx: RenderContext; p: Props }) {
  return (
    <h1 className="hero-titulo">
      <span className="hero-linha" {...field(ctx, "titleLine1")}>
        {emText(p.titleLine1)}
      </span>
      <span className="hero-linha" {...field(ctx, "titleLine2")}>
        {emText(p.titleLine2)}
      </span>
    </h1>
  );
}

function MenuBody({ ctx, p }: { ctx: RenderContext; p: Props }) {
  const mail = p.email.trim();
  return (
    <div className="menu-miolo">
      <nav aria-label="Menu" className="menu-links">
        {/* biome-ignore lint/a11y/useValidAnchor: o runtime do Magma intercepta o clique (data-vai/data-abre/data-case), como no original */}
        <a data-vai="topo" href="#" {...field(ctx, "menuHome")}>
          {p.menuHome}
        </a>
        {/* biome-ignore lint/a11y/useValidAnchor: o runtime do Magma intercepta o clique (data-vai/data-abre/data-case), como no original */}
        <a data-vai="sala" href="#" {...field(ctx, "menuRoom")}>
          {p.menuRoom}
        </a>
        {/* biome-ignore lint/a11y/useValidAnchor: o runtime do Magma intercepta o clique (data-vai/data-abre/data-case), como no original */}
        <a data-abre="obras" href="#" {...field(ctx, "menuWork")}>
          {p.menuWork}
        </a>
        {/* biome-ignore lint/a11y/useValidAnchor: o runtime do Magma intercepta o clique (data-vai/data-abre/data-case), como no original */}
        <a data-abre="contato" href="#" {...field(ctx, "menuContact")}>
          {p.menuContact}
        </a>
      </nav>
      <div className="menu-sobre">
        <p className="menu-bio" {...field(ctx, "bio")}>
          {p.bio}
        </p>
        <ul className="menu-servicos">
          {p.services.map((s, i) => (
            <li key={`${s.text}-${i}`} {...field(ctx, `services.${i}`)}>
              {s.text}
            </li>
          ))}
        </ul>
        {mail ? (
          <a
            className="menu-email"
            href={`mailto:${mail}`}
            {...field(ctx, "email")}
          >
            {mail}
          </a>
        ) : null}
      </div>
    </div>
  );
}

function ContactBody({ ctx, p }: { ctx: RenderContext; p: Props }) {
  const mail = p.email.trim();
  return (
    <>
      <h2
        className="contato-titulo"
        id={ctx.mode === "edit" ? undefined : "contato-titulo"}
        {...field(ctx, "contactTitle")}
      >
        {emText(p.contactTitle)}
      </h2>
      <p className="contato-texto" {...field(ctx, "contactText")}>
        {p.contactText}
      </p>
      {mail ? (
        <div className="contato-acoes">
          <a
            className="pilula pilula-brasa pilula-grande"
            href={`mailto:${mail}`}
            {...field(ctx, "email")}
          >
            {mail}
          </a>
          <button
            className="pilula pilula-contorno pilula-grande"
            data-copia={mail}
            type="button"
            {...field(ctx, "copyLabel copiedLabel")}
          >
            {p.copyLabel}
          </button>
        </div>
      ) : null}
    </>
  );
}

function Agenda({ ctx, p }: { ctx: RenderContext; p: Props }) {
  return (
    <span className="painel-rotulo" {...field(ctx, "agenda agendaDot")}>
      {p.agendaDot === "yes" ? (
        <span aria-hidden="true" className="ponto-vivo" />
      ) : null}
      {p.agenda}
    </span>
  );
}

/** O JSON que o runtime lê (`runtime/magma/dados.js`), com `<` escapado para não fechar o `<script>`. */
function runtimeData(p: Props) {
  const clips = p.avatarClips
    .split(",")
    .map(c => c.trim())
    .filter(Boolean);
  const data = {
    avatar: {
      altura: p.avatarHeight,
      arquivo: fileSrc(p.avatar) || null,
      celular: fileSrc(p.avatarMobile) || fileSrc(p.avatar) || null,
      clipes: clips,
      giro: p.avatarTurn,
    },
    projetos: p.projects.map(pr => ({
      ...projectImages(pr),
      ano: pr.year,
      nome: pr.name,
      papel: pr.role,
      texto: paragraphs(pr.text),
      tipo: pr.type,
    })),
    rotulos: { copiado: p.copiedLabel },
  };
  return JSON.stringify(data).replace(/</g, "\\u003c");
}

/** A página viva (site publicado e prévia): o `index.html` e as seções do pacote, na mesma ordem. */
function Live({ ctx, p }: { ctx: RenderContext; p: Props }) {
  const brandHome = `${p.brandName}, voltar ao início`;
  return (
    <div className="mm-cena" data-mm="portfolio">
      <script
        // biome-ignore lint/security/noDangerouslySetInnerHtml: script fixo da primeira pintura (BOOT), sem dado do usuário
        dangerouslySetInnerHTML={{ __html: BOOT }}
      />
      <script
        className="mm-dados"
        // biome-ignore lint/security/noDangerouslySetInnerHtml: JSON com `<` escapado (runtimeData)
        dangerouslySetInnerHTML={{ __html: runtimeData(p) }}
        type="application/json"
      />
      <link href={ZODIAK} rel="stylesheet" />
      <a className="pular" data-abre="obras" href="#obras-titulo">
        {p.skipLabel}
      </a>
      {/* biome-ignore lint/a11y/noAriaHiddenOnFocusable: o canvas da cena não recebe foco; os cards têm equivalente na lista de projetos */}
      <canvas aria-hidden="true" className="palco" />

      <header className="barra">
        <Brand ctx={ctx} data-vai="topo" label={brandHome} p={p} />
        <nav aria-label="Principal" className="barra-acoes">
          <button
            className="pilula pilula-brasa"
            data-abre="contato"
            type="button"
          >
            {p.ctaLabel}
          </button>
          <button
            aria-haspopup="dialog"
            className="pilula pilula-clara"
            data-abre="menu"
            type="button"
          >
            {p.menuLabel}
          </button>
        </nav>
      </header>

      <div className="trilho">
        <section aria-label="Apresentação" className="hero">
          <Title ctx={ctx} p={p} />
          <p className="hero-lado hero-esq">{p.leftText}</p>
          <p className="hero-lado hero-dir">{p.rightText}</p>
        </section>
      </div>

      <div className="pe">
        <button
          className="pilula pilula-vidro pe-obras"
          data-abre="obras"
          type="button"
        >
          {GRID_ICON}
          {p.allLabel}
        </button>
        <p className="pe-rotulo">{p.socialsLabel}</p>
        <Socials ctx={ctx} p={p} />
      </div>

      <div aria-hidden="true" className="etiqueta">
        <img alt="" className="etiqueta-img" height="37" width="64" />
        <span className="etiqueta-txt">
          <strong className="etiqueta-nome" />
          <span className="etiqueta-tipo" />
        </span>
      </div>

      <div
        aria-labelledby="case-nome"
        aria-modal="true"
        className="case"
        data-lenis-prevent=""
        hidden
        role="dialog"
      >
        {/* biome-ignore lint/a11y/noAriaHiddenOnFocusable: fundo decorativo, não recebe foco */}
        <canvas aria-hidden="true" className="case-fundo" />
        <div className="case-topo">
          <Brand
            ctx={ctx}
            data-case="fecha"
            label={`${p.brandName}, voltar ao poço`}
            p={p}
          />
          <div className="case-acoes">
            <button
              aria-label="Projeto anterior"
              className="redondo"
              data-case="anterior"
              type="button"
            >
              <span aria-hidden="true">←</span>
            </button>
            <button
              aria-label="Próximo projeto"
              className="redondo"
              data-case="proximo"
              type="button"
            >
              <span aria-hidden="true">→</span>
            </button>
            <button
              className="pilula pilula-clara"
              data-case="fecha"
              type="button"
            >
              {p.closeLabel}
            </button>
          </div>
        </div>
        <div className="case-rolagem" tabIndex={-1}>
          <article className="case-miolo">
            <figure className="case-capa moldura">
              <img alt="" height="920" width="1600" />
            </figure>
            <div className="case-info">
              <div className="case-cabeca">
                {/* biome-ignore lint/a11y/useHeadingContent: o runtime escreve o nome do projeto ao abrir a página dele */}
                <h2 className="case-nome" id="case-nome" />
                <p className="case-tipo" />
                <dl className="case-ficha">
                  <div>
                    <dt>{p.yearLabel}</dt>
                    <dd className="case-ano" />
                  </div>
                  <div>
                    <dt>{p.roleLabel}</dt>
                    <dd className="case-papel" />
                  </div>
                </dl>
              </div>
              <div className="case-texto" />
            </div>
            <figure className="case-print moldura">
              <img alt="" height="1000" loading="lazy" width="1600" />
            </figure>
            <figure className="case-print moldura">
              <img alt="" height="1000" loading="lazy" width="1600" />
            </figure>
            <nav aria-labelledby="case-mais-titulo" className="case-mais">
              <h3 className="case-mais-titulo" id="case-mais-titulo">
                {p.nextLabel}
              </h3>
              <ul className="case-mais-lista">
                {[0, 1, 2].map(n => (
                  <li key={n}>
                    {/* biome-ignore lint/a11y/useValidAnchor: o runtime do Magma intercepta o clique (data-vai/data-abre/data-case), como no original */}
                    <a className="case-mais-item" data-case="ir" href="#">
                      <span className="case-mais-img moldura">
                        <img alt="" height="589" loading="lazy" width="1024" />
                      </span>
                      <span className="case-mais-nome" />
                      <span className="case-mais-tipo" />
                    </a>
                  </li>
                ))}
              </ul>
            </nav>
          </article>
        </div>
      </div>

      <div
        aria-labelledby="obras-titulo"
        aria-modal="true"
        className="obras painel"
        data-lenis-prevent=""
        hidden
        role="dialog"
      >
        <div className="painel-topo">
          <h2 className="painel-titulo" id="obras-titulo">
            {p.allLabel} <span className="obras-total" />
          </h2>
          <button className="pilula pilula-clara" data-fecha="" type="button">
            {p.closeLabel}
          </button>
        </div>
        <ul className="obras-grade" />
      </div>

      <div
        aria-label={p.menuLabel}
        aria-modal="true"
        className="menu painel"
        data-lenis-prevent=""
        hidden
        role="dialog"
      >
        <div className="painel-topo">
          <Brand ctx={ctx} data-vai="topo" label={brandHome} p={p} />
          <button className="pilula pilula-clara" data-fecha="" type="button">
            {p.closeLabel}
          </button>
        </div>
        <MenuBody ctx={ctx} p={p} />
      </div>

      <div
        aria-labelledby="contato-titulo"
        aria-modal="true"
        className="contato painel"
        data-lenis-prevent=""
        hidden
        role="dialog"
      >
        <div className="painel-topo">
          <Agenda ctx={ctx} p={p} />
          <button className="pilula pilula-clara" data-fecha="" type="button">
            {p.closeLabel}
          </button>
        </div>
        <ContactBody ctx={ctx} p={p} />
      </div>
    </div>
  );
}

/** Editor e miniaturas: a home parada sobre a imagem da cena acesa e as três janelas abertas embaixo. */
function Still({ ctx, p }: { ctx: RenderContext; p: Props }) {
  const poster = imgSrc(p.poster);
  const posterMobile = imgSrc(p.posterMobile) || poster;
  return (
    <div className="mm-e" data-mm-still="">
      <div
        className="mm-e-tela"
        style={
          poster ? { backgroundImage: `url("${cssUrl(poster)}")` } : undefined
        }
        {...field(ctx, "poster posterMobile")}
      >
        {posterMobile && posterMobile !== poster ? (
          <style>{`.sb-mm.sb-narrow .mm-e-tela{background-image:url("${cssUrl(posterMobile)}")!important}`}</style>
        ) : null}
        <div className="mm-e-barra">
          <Brand ctx={ctx} label={p.brandName} p={p} />
          <div className="barra-acoes">
            <span className="pilula pilula-brasa" {...field(ctx, "ctaLabel")}>
              {p.ctaLabel}
            </span>
            <span className="pilula pilula-clara" {...field(ctx, "menuLabel")}>
              {p.menuLabel}
            </span>
          </div>
        </div>
        <div className="mm-e-hero">
          <Title ctx={ctx} p={p} />
          <p className="hero-lado hero-esq" {...field(ctx, "leftText")}>
            {p.leftText}
          </p>
          <p className="hero-lado hero-dir" {...field(ctx, "rightText")}>
            {p.rightText}
          </p>
        </div>
        <div className="mm-e-pe">
          <span
            className="pilula pilula-vidro pe-obras"
            {...field(ctx, "allLabel")}
          >
            {GRID_ICON}
            {p.allLabel}
          </span>
          <p className="pe-rotulo" {...field(ctx, "socialsLabel")}>
            {p.socialsLabel}
          </p>
          <Socials ctx={ctx} p={p} />
        </div>
      </div>
      {/* na miniatura da galeria só o começo da lista de projetos, que preenche a faixa abaixo da cena */}
      <section className="mm-e-janela">
        {ctx.thumbnail ? null : (
          <p className="mm-e-nota">
            Janela “{p.allLabel}” · no site, cada projeto também é um card do
            poço 3D e abre a página dele
          </p>
        )}
        <div className="painel-topo">
          <h2 className="painel-titulo">
            {p.allLabel}{" "}
            <span className="obras-total">{p.projects.length}</span>
          </h2>
        </div>
        <ul className="obras-grade">
          {(ctx.thumbnail ? p.projects.slice(0, 4) : p.projects).map(
            (pr, i) => {
              const img = projectImages(pr).cardP;
              return (
                <li key={`${pr.name}-${i}`}>
                  <span className="obra" {...field(ctx, `projects.${i}`)}>
                    {img ? (
                      <span className="obra-img">
                        <img
                          alt=""
                          loading={ctx.thumbnail ? undefined : "lazy"}
                          src={img}
                        />
                      </span>
                    ) : (
                      <span className="mm-e-vazio">Sem imagem</span>
                    )}
                    <span className="obra-nome">{pr.name}</span>
                    <span className="obra-tipo">{pr.type}</span>
                  </span>
                </li>
              );
            }
          )}
        </ul>
      </section>
      {ctx.thumbnail ? null : (
        <>
          <section className="mm-e-janela">
            <p className="mm-e-nota">Janela “{p.menuLabel}”</p>
            <MenuBody ctx={ctx} p={p} />
          </section>
          <section className="mm-e-janela">
            <p className="mm-e-nota">Janela “{p.ctaLabel}”</p>
            <div className="painel-topo">
              <Agenda ctx={ctx} p={p} />
            </div>
            <ContactBody ctx={ctx} p={p} />
          </section>
        </>
      )}
    </div>
  );
}

const mmPortfolio = defineBlock(schema, {
  fields: [
    { key: "brandName", kind: "text", label: "Marca (nome em minúsculas)" },
    {
      key: "brandLogo",
      kind: "image",
      label: "Logo no lugar do nome (SVG ou PNG; vazio = o nome com o ponto)",
    },
    {
      help: "Palavra entre *asteriscos* sai em itálico (Zodiak). Duas linhas curtas: o título mora no buraco do anel; mais de ~22 letras por linha encosta nos cards.",
      key: "titleLine1",
      kind: "text",
      label: "Título — 1ª linha",
    },
    { key: "titleLine2", kind: "text", label: "Título — 2ª linha" },
    {
      help: "Até ~110 caracteres.",
      key: "leftText",
      kind: "textarea",
      label: "Texto à esquerda do título",
    },
    {
      help: "Até ~110 caracteres. No celular não aparece.",
      key: "rightText",
      kind: "textarea",
      label: "Texto à direita do título",
    },
    {
      guide: [
        {
          items: [
            "Capa: a primeira tela do site (ou a imagem principal do trabalho), horizontal, na proporção 1,74 : 1 (ex.: 1600 × 920). Outra proporção é cortada do alto.",
            "Card: a mesma capa menor (1024 px) e Card do celular (512 px). Vazios, usam a capa.",
            "Imagem 1 e 2: duas outras partes do site, mostradas inteiras na página do projeto.",
            "De 3 a 30 projetos: o poço tem sempre 30 cards (3 fileiras de 10); com menos, eles se repetem; com mais, os que passam ficam só na lista e nos “Próximos projetos”.",
            "A ordem da lista é a ordem no poço (de cima para baixo) e nos “Próximos projetos”.",
          ],
          title: "As imagens de cada projeto",
        },
      ],
      itemFields: [
        { key: "name", kind: "text", label: "Nome" },
        { key: "type", kind: "text", label: "Tipo (o nicho ou o que é)" },
        { key: "year", kind: "text", label: "Ano" },
        { key: "role", kind: "text", label: "O que fiz" },
        {
          key: "text",
          kind: "textarea",
          label: "Texto da página do projeto (cada linha é um parágrafo)",
        },
        { key: "cover", kind: "image", label: "Capa (1600 × 920)" },
        { key: "card", kind: "image", label: "Card (1024 px; vazio = capa)" },
        {
          key: "cardSmall",
          kind: "image",
          label: "Card do celular (512 px; vazio = card)",
        },
        { key: "print1", kind: "image", label: "Imagem 1 do projeto" },
        { key: "print2", kind: "image", label: "Imagem 2 do projeto" },
      ],
      key: "projects",
      kind: "list",
      label: "Projetos (cada um é um card do poço e abre a página dele)",
    },
    {
      itemFields: [
        { key: "ctaLabel", kind: "text", label: "Botão de contato (brasa)" },
        { key: "menuLabel", kind: "text", label: "Botão do menu" },
        { key: "allLabel", kind: "text", label: "Botão “Todos os projetos”" },
        { key: "socialsLabel", kind: "text", label: "Rótulo das redes" },
        { key: "closeLabel", kind: "text", label: "Botão de fechar" },
        {
          key: "skipLabel",
          kind: "text",
          label: "Link de pular (aparece no primeiro Tab)",
        },
      ],
      key: "buttons",
      kind: "modal",
      label: "Textos dos botões",
    },
    {
      help: "Até três: mais que isso não cabe em uma linha no canto. No celular as redes não aparecem.",
      itemFields: [
        { key: "label", kind: "text", label: "Nome" },
        { key: "url", kind: "url", label: "Link" },
      ],
      key: "socials",
      kind: "list",
      label: "Redes (canto de baixo)",
    },
    {
      itemFields: [
        { key: "yearLabel", kind: "text", label: "Rótulo do ano" },
        { key: "roleLabel", kind: "text", label: "Rótulo do “O que fiz”" },
        {
          key: "nextLabel",
          kind: "text",
          label: "Título do fim (“Próximos projetos”)",
        },
      ],
      key: "caseLabels",
      kind: "modal",
      label: "Página do projeto (rótulos)",
    },
    {
      itemFields: [
        { key: "menuHome", kind: "text", label: "Link 1 (volta ao alto)" },
        { key: "menuRoom", kind: "text", label: "Link 2 (desce até a sala)" },
        {
          key: "menuWork",
          kind: "text",
          label: "Link 3 (abre todos os projetos)",
        },
        { key: "menuContact", kind: "text", label: "Link 4 (abre o contato)" },
        { key: "bio", kind: "textarea", label: "Quem sou (bio)" },
      ],
      key: "menuTexts",
      kind: "modal",
      label: "Menu (links e bio)",
    },
    {
      itemFields: [{ key: "text", kind: "text", label: "Serviço" }],
      key: "services",
      kind: "list",
      label: "Serviços (no menu)",
    },
    {
      help: "Vai no menu, no botão do contato e no “Copiar e-mail”.",
      key: "email",
      kind: "text",
      label: "E-mail",
    },
    {
      itemFields: [
        { key: "agenda", kind: "text", label: "Rótulo da agenda" },
        {
          key: "agendaDot",
          kind: "switch",
          label: "Ponto verde aceso ao lado da agenda",
        },
        {
          help: "Palavra entre *asteriscos* sai em itálico.",
          key: "contactTitle",
          kind: "text",
          label: "Título",
        },
        { key: "contactText", kind: "textarea", label: "Texto" },
        { key: "copyLabel", kind: "text", label: "Botão “Copiar e-mail”" },
        {
          key: "copiedLabel",
          kind: "text",
          label: "Depois de copiar (“E-mail copiado”)",
        },
      ],
      key: "contactTexts",
      kind: "modal",
      label: "Contato (janela “Vamos conversar”)",
    },
    {
      guide: [
        {
          items: [
            "O personagem é um arquivo .glb (modelo 3D). O da demo é o Caio, um avatar gratuito da coleção Microsoft Rocketbox (licença MIT).",
            "Qualquer modelo serve: ele é escalado para a altura, posto com os pés na pedra e centrado. Até ~3 MB no computador e ~1 MB no celular, senão a luz da abertura demora.",
            "Giro: 180 vira um modelo que chega de costas; 90, um de lado.",
            "Respirações: os nomes das animações dentro do arquivo, separados por vírgula. Se nenhum bater, revezam todas; sem animação, o modelo fica parado.",
            "Arquivo vazio tira o personagem: a pedra fica vazia no meio da sala.",
          ],
          title: "O personagem na pedra",
        },
      ],
      itemFields: [
        {
          key: "avatar",
          kind: "url",
          label: "Arquivo .glb (computador; vazio = sem personagem)",
        },
        {
          key: "avatarMobile",
          kind: "url",
          label: "Arquivo .glb do celular (texturas menores; vazio = o mesmo)",
        },
        {
          key: "avatarHeight",
          kind: "number",
          label: "Altura em metros (da sola ao topo da cabeça)",
        },
        { key: "avatarTurn", kind: "number", label: "Giro extra (graus)" },
        {
          key: "avatarClips",
          kind: "text",
          label: "Respirações (nomes das animações, separados por vírgula)",
        },
      ],
      key: "avatarFields",
      kind: "modal",
      label: "Personagem 3D na sala",
    },
    {
      help: "Só no editor e nas miniaturas, onde a cena 3D não roda. No site a cena é desenhada ao vivo.",
      itemFields: [
        { key: "poster", kind: "image", label: "Imagem da cena (computador)" },
        {
          key: "posterMobile",
          kind: "image",
          label: "Imagem da cena (celular, em pé)",
        },
      ],
      key: "posterFields",
      kind: "modal",
      label: "Imagem da cena parada (editor)",
    },
  ],
  group: "content",
  label: "Portfólio em poço 3D (Magma)",
  render: (p, ctx) =>
    ctx.mode === "edit" || ctx.thumbnail ? (
      <Still ctx={ctx} p={p} />
    ) : (
      <Live ctx={ctx} p={p} />
    ),
  type: "mmPortfolio",
});

export const magmaBlocks: BlockDefinition[] = [mmPortfolio];
