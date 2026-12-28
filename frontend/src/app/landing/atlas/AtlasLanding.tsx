"use client";

import { Search, ShieldCheck } from "lucide-react";
import { Inter } from "next/font/google";
import Image from "next/image";
import Link from "next/link";
import { type FormEvent, useEffect, useRef, useState } from "react";
import {
  FaFacebookF,
  FaInstagram,
  FaThreads,
  FaTiktok,
  FaVideo,
  FaXTwitter,
  FaYoutube,
} from "react-icons/fa6";
import { CHAT_PLACE_EVENT } from "@/components/chat-dock";
import { getOptionalUser } from "@/lib/auth";
import { useCartItems } from "@/lib/cart/store";
import { OfferModal } from "../components/OfferModal";
import { SmoothScroll } from "../components/SmoothScroll";
import { cleanName, Dominio, PLACEHOLDER } from "./Dominio";
import { Ideia } from "./Ideia";
import { Linha } from "./Linha";
import {
  startLayout,
  startNav,
  startNumbers,
  startReveal,
} from "./motion/effects";
import { Planos } from "./Planos";
import { useVpsPrices } from "./useVpsPrices";
import "./atlas.css";

const inter = Inter({
  display: "swap",
  subsets: ["latin"],
  variable: "--al-fonte",
});

const MENU = [
  { href: "/vps", label: "VPS" },
  { href: "/#planos", label: "Planos" },
  { href: "/#dominio", label: "Domínios" },
  { href: "/#depoimentos", label: "Depoimentos" },
];

const SOCIAIS = [
  {
    href: "https://www.instagram.com/hostingatlas/",
    icon: FaInstagram,
    name: "Instagram",
  },
  {
    href: "https://www.youtube.com/@hostingatlas",
    icon: FaYoutube,
    name: "YouTube",
  },
  { href: "https://x.com/hostingatlasbr", icon: FaXTwitter, name: "X" },
  {
    href: "https://www.threads.com/@hostingatlas",
    icon: FaThreads,
    name: "Threads",
  },
  {
    href: "https://www.tiktok.com/@hostingatlas",
    icon: FaTiktok,
    name: "TikTok",
  },
  { href: "https://kwai.com/@atlashosting", icon: FaVideo, name: "Kwai" },
  {
    href: "https://www.facebook.com/hostingatlasbr/",
    icon: FaFacebookF,
    name: "Facebook",
  },
];

const RODAPE_MENU = [
  { href: "/vps", label: "VPS em nuvem" },
  { href: "/vds", label: "Cloud VDS" },
  { href: "/vps-armazenamento", label: "VPS de armazenamento" },
  { href: "/vps-windows", label: "VPS Windows" },
  { href: "/#planos", label: "Nossos Planos" },
  { href: "/#depoimentos", label: "Depoimentos" },
];

const BLOGS = [
  { href: "https://007spyhacker.com/", label: "007SpyHacker" },
  { href: "https://centraldomarketing.com/", label: "Central do Marketing" },
  { href: "https://seguidoresemalta.com/", label: "Seguidores em Alta" },
  { href: "https://marketingraiz.com/", label: "Marketing Raiz" },
  { href: "https://zyrionbrazil.com/", label: "Zyrion Brazil" },
];

const DEPOIMENTOS = [
  {
    image: "/landing/testimonials/julia.jpg",
    name: "Júlia Alba",
    role: "Empreendedora digital",
    text: "Sempre achei difícil entender termos técnicos, mas o suporte do Atlas é diferente. Gente real, explicação simples. Me senti segura desde o primeiro contato.",
  },
  {
    image: "/landing/testimonials/fernando.jpg",
    name: "Fernando Collins",
    role: "Criador de conteúdo",
    text: "O cashback mensal foi um diferencial que eu nunca vi em outras hospedagens. Já recuperei parte do valor e continuo com performance altíssima no meu site.",
  },
  {
    image: "/landing/testimonials/fabricio.jpg",
    name: "Fabricio dos Santos",
    role: "Gestor de projetos web",
    text: "Estou há 2 anos com o Atlas. Nunca precisei abrir chamado por instabilidade. Me surpreendeu.",
  },
];

const STATS = [
  { label: "países alcançados", value: "190" },
  { label: "clientes ao redor do mundo", value: "225K+" },
  { label: "anos de experiência no mercado", value: "22+" },
  { label: "servidores rodando", value: "450K+" },
];

/** Abre o chat da Atlas IA (a bolha do canto, montada no layout). */
function openChat() {
  const toggle = document.querySelector<HTMLElement>(
    "#n8n-chat-bubble .chat-window-toggle"
  );
  if (toggle) toggle.click();
  else window.location.href = "/#atendimento";
}

function Seta() {
  return (
    <span aria-hidden className="al-seta">
      <span>→</span>
      <span>→</span>
    </span>
  );
}

function Rotulo({ children }: { children: string }) {
  return (
    <span className="al-botao__rotulo" data-r={children}>
      <span>{children}</span>
    </span>
  );
}

function Nav({ authed }: { authed: boolean }) {
  const [open, setOpen] = useState(false);
  const count = useCartItems().length;
  const close = () => setOpen(false);
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("keydown", onKey);
    document.documentElement.classList.add("al-menu-aberto");
    return () => {
      document.removeEventListener("keydown", onKey);
      document.documentElement.classList.remove("al-menu-aberto");
    };
  }, [open]);
  const carrinho = count > 0 ? `Carrinho (${count})` : "Carrinho";
  return (
    <header className="al-nav" data-aberto={open ? "1" : undefined}>
      <nav aria-label="Principal" className="al-nav__barra">
        <ul className="al-nav__links">
          {MENU.map(m => (
            <li key={m.href}>
              <Link className="al-link" href={m.href}>
                {m.label}
              </Link>
            </li>
          ))}
        </ul>
        <Link
          aria-label="Atlas Hosting, início"
          className="al-nav__marca"
          href="/"
        >
          <Image
            alt="Atlas Hosting"
            className="al-nav__logo"
            height={42}
            priority
            src="/Logo%20Atlas%20Hosting.svg"
            unoptimized
            width={224}
          />
        </Link>
        <div className="al-nav__conta">
          {authed ? null : (
            <Link className="al-link" href="/login">
              Entrar
            </Link>
          )}
          <Link className="al-link" href="/carrinho">
            {carrinho}
          </Link>
          <Link className="al-pilula" href={authed ? "/home" : "/signup"}>
            {authed ? "Voltar para dashboard" : "Cadastre-se"}
          </Link>
        </div>
        <button
          aria-controls="al-menu"
          aria-expanded={open}
          aria-label={open ? "Fechar menu" : "Abrir menu"}
          className="al-nav__menu"
          onClick={() => setOpen(o => !o)}
          type="button"
        >
          <span />
          <span />
          <span />
        </button>
      </nav>
      <div className="al-menu" hidden={!open} id="al-menu">
        <ul>
          {[
            ...MENU,
            { href: "/vds", label: "Cloud VDS" },
            { href: "/carrinho", label: carrinho },
          ].map((m, i) => (
            <li key={m.href} style={{ ["--i" as string]: i }}>
              <Link href={m.href} onClick={close}>
                {m.label}
              </Link>
            </li>
          ))}
        </ul>
        <div className="al-menu__pe">
          {authed ? (
            <Link className="al-botao" href="/home" onClick={close}>
              <Rotulo>Voltar para dashboard</Rotulo>
            </Link>
          ) : (
            <>
              <Link className="al-link" href="/login" onClick={close}>
                Entrar
              </Link>
              <Link className="al-botao" href="/signup" onClick={close}>
                <Rotulo>Cadastre-se</Rotulo>
              </Link>
            </>
          )}
        </div>
      </div>
    </header>
  );
}

function Hero({ from }: { from: string }) {
  const [offer, setOffer] = useState(false);
  const [query, setQuery] = useState("");
  const search = (e: FormEvent) => {
    e.preventDefault();
    const q = query.trim();
    if (!q) return;
    window.location.href = `/domains/search?q=${encodeURIComponent(q)}`;
  };
  return (
    <section className="al-hero" data-al-hero="" id="topo">
      <form className="al-hero__busca" onSubmit={search}>
        <Search aria-hidden className="al-hero__lupa" size={16} />
        <label className="al-oculto" htmlFor="al-busca-topo">
          Encontre um domínio
        </label>
        <input
          autoComplete="off"
          id="al-busca-topo"
          onChange={e => setQuery(e.target.value)}
          placeholder="Encontre um domínio"
          type="text"
          value={query}
        />
        <button
          className="al-botao al-botao--azul al-botao--mini"
          type="submit"
        >
          <Rotulo>Buscar</Rotulo>
        </button>
      </form>

      <div aria-hidden className="al-hero__palavra-caixa">
        <span
          className="al-hero__palavra"
          data-fit="0.78"
          data-fit-h="0.36"
          data-fit-m="0.98"
        >
          Online
        </span>
      </div>

      <div className="al-hero__texto" data-revela="">
        <h1 className="al-hero__titulo">
          <Linha>Receba até</Linha>
          <Linha>R$ 250,00 de volta.</Linha>
        </h1>
        <p className="al-hero__sub al-sobe">
          A única hospedagem do Brasil com cashback.
        </p>
        <p className="al-hero__garantia al-sobe">
          <ShieldCheck aria-hidden size={14} />
          Garantia de 30 dias
        </p>
        <p className="al-hero__preco-curto al-sobe">
          Cloud VPS a partir de <strong>{from}/mês</strong>
        </p>
      </div>

      <p className="al-hero__preco" data-revela="">
        <Linha>Cloud VPS a partir de</Linha>
        <Linha>{from} por mês</Linha>
      </p>

      <div className="al-hero__globo" data-ga="hero">
        <div className="al-hero__acoes al-sobe-hero">
          <button
            className="al-botao"
            onClick={() => setOffer(true)}
            type="button"
          >
            <Rotulo>Ganhar agora</Rotulo>
            <Seta />
          </button>
        </div>
      </div>
      <OfferModal onOpenChange={setOffer} open={offer} />
    </section>
  );
}

/** Convite do Criador com IA: o globo desce do hero e para ao lado (no celular, atrás do cartão). */
function CriadorIa() {
  return (
    <section className="al-ia" id="criador-ia">
      <div aria-hidden className="al-ia__globo" data-ga="ia" />
      <div className="al-ia__conteudo" data-revela="">
        <h2 className="al-titulo al-ia__titulo">
          <Linha>Descreva sua ideia e veja</Linha>
          <Linha>a IA criar sua ideia</Linha>
        </h2>
        <Ideia>
          <Rotulo>Criar agora</Rotulo>
          <Seta />
        </Ideia>
      </div>
    </section>
  );
}

function Performance() {
  return (
    <section className="al-perf" id="performance">
      <div className="al-perf__a" data-revela="">
        <p className="al-olho al-sobe">Velocidade e segurança</p>
        <h2 className="al-titulo">
          <Linha>Performance</Linha>
          <Linha>garantida.</Linha>
        </h2>
        <p className="al-corpo al-sobe">
          Você trabalha muito, seu negócio merece um lugar que valorize isso!
        </p>
      </div>
      <div aria-hidden className="al-perf__globo" data-ga="perf" />
      <div className="al-perf__b" data-revela="">
        <h2 className="al-titulo">
          <Linha>Preço justo,</Linha>
          <Linha>retorno real.</Linha>
        </h2>
        <dl className="al-stats">
          {STATS.map(s => (
            <div className="al-sobe" key={s.label}>
              <dt>{s.value}</dt>
              <dd>{s.label}</dd>
            </div>
          ))}
        </dl>
      </div>
    </section>
  );
}

function Depoimentos() {
  return (
    <section className="al-dep" id="depoimentos">
      <span className="al-ancora" id="testimonials" />
      <figure className="al-foto al-dep__foto">
        <img
          alt=""
          decoding="async"
          height={1301}
          loading="lazy"
          src="/landing/atlas/depoimentos-2.jpg"
          width={1209}
        />
      </figure>
      <div className="al-dep__conteudo" data-revela="">
        <p className="al-olho al-sobe">Depoimentos</p>
        <h2 className="al-titulo">
          <Linha>Feedback &amp;</Linha>
          <Linha>Avaliações.</Linha>
        </h2>
        <p className="al-estrelas al-sobe">
          <span aria-hidden>★★★★★</span>
          <span className="al-oculto">Nota 5 de 5</span>
        </p>
        <ul className="al-dep__lista">
          {DEPOIMENTOS.map(d => (
            <li className="al-sobe" key={d.name}>
              <blockquote>{d.text}</blockquote>
              <p className="al-dep__autor">
                <img
                  alt=""
                  height={36}
                  loading="lazy"
                  src={d.image}
                  width={36}
                />
                <span>
                  <strong>{d.name}</strong>
                  <small>{d.role}</small>
                </span>
              </p>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

function Numeros() {
  return (
    <section aria-label="Números" className="al-num">
      <div className="al-num__a">
        <p className="al-num__valor" data-borrao="1">
          99,9<span className="al-azul">%</span>
        </p>
        <p className="al-num__leg" data-revela="">
          <span className="al-sobe">de uptime.</span>
          <span className="al-sobe">
            Proteção DDoS e firewall inclusos em todos os planos.
          </span>
        </p>
      </div>
      <div className="al-num__b">
        <p className="al-num__valor" data-borrao="2">
          R$ 250
        </p>
        <p className="al-num__leg" data-revela="">
          <span className="al-sobe">de cashback por transação, no máximo.</span>
          <span className="al-sobe">
            O valor volta como crédito no Vale Bônus.
          </span>
        </p>
      </div>
      <svg aria-hidden className="al-filtros" focusable="false">
        <title>Desfoque dos números</title>
        <filter id="al-borrao-1" x="-30%" y="0">
          <feGaussianBlur stdDeviation="70 0" />
        </filter>
        <filter id="al-borrao-2" x="-30%" y="0">
          <feGaussianBlur stdDeviation="70 0" />
        </filter>
      </svg>
    </section>
  );
}

function Atendimento() {
  return (
    <section className="al-ate" id="atendimento">
      <figure className="al-foto al-ate__foto">
        <img
          alt=""
          decoding="async"
          height={1374}
          loading="lazy"
          src="/landing/atlas/atendimento-2.jpg"
          width={1145}
        />
      </figure>
      <div className="al-ate__conteudo" data-revela="">
        <h2 className="al-titulo al-titulo--grande">
          <Linha>Ficou com alguma</Linha>
          <Linha>
            dúvida? <em>Converse</em>
          </Linha>
          <Linha>
            <em>conosco.</em>
          </Linha>
        </h2>
        <p className="al-corpo al-sobe">
          Tire suas dúvidas sobre planos, domínios e cashback em tempo real.
        </p>
        <ul className="al-ate__lista">
          {[
            "Resposta em segundos",
            "Disponível 24/7",
            "Sem espera em filas",
          ].map(t => (
            <li className="al-sobe" key={t}>
              {t}
            </li>
          ))}
        </ul>
        <button className="al-botao al-sobe" onClick={openChat} type="button">
          <Rotulo>Conversar com a Atlas</Rotulo>
          <Seta />
        </button>
      </div>
    </section>
  );
}

function Fecho({
  domain,
  from,
  href,
}: {
  domain: string;
  from: string;
  href: string;
}) {
  return (
    <section aria-label="Comece agora" className="al-fecho">
      <p className="al-fecho__dominio">
        <span aria-hidden className="al-fecho__ponto" />
        <span className="al-fecho__nome" data-fit="0.92" data-fit-h="0.15">
          {domain}
        </span>
      </p>
      <div className="al-fecho__linha" data-revela="">
        <p className="al-fecho__texto al-sobe">
          no ar hoje, a partir de {from} por mês.
        </p>
        <Link className="al-botao al-botao--azul al-sobe" href={href}>
          <Rotulo>Começar agora</Rotulo>
          <Seta />
        </Link>
      </div>
    </section>
  );
}

function Rodape() {
  return (
    <footer className="al-rodape">
      <div className="al-rodape__grade">
        <div className="al-rodape__marca">
          <Link aria-label="Atlas Hosting, início" href="/">
            <Image
              alt="Atlas Hosting"
              className="al-rodape__logo"
              height={30}
              src="/Logo%20Atlas%20Hosting.svg"
              unoptimized
              width={160}
            />
          </Link>
          <p>Feito pra quem quer mais do que só “estar no ar”</p>
          <ul aria-label="Redes sociais" className="al-sociais">
            {SOCIAIS.map(s => (
              <li key={s.href}>
                <a
                  aria-label={s.name}
                  href={s.href}
                  rel="noreferrer"
                  target="_blank"
                >
                  <s.icon aria-hidden />
                </a>
              </li>
            ))}
          </ul>
        </div>
        <nav aria-label="Menu" className="al-rodape__col">
          <p className="al-olho al-olho--sem-ponto">Menu</p>
          <ul>
            {RODAPE_MENU.map(l => (
              <li key={l.label}>
                <Link className="al-link" href={l.href}>
                  {l.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
        <nav aria-label="Blogs recomendados" className="al-rodape__col">
          <p className="al-olho al-olho--sem-ponto">Blogs recomendados</p>
          <ul>
            {BLOGS.map(l => (
              <li key={l.label}>
                <a
                  className="al-link"
                  href={l.href}
                  rel="noreferrer"
                  target="_blank"
                >
                  {l.label}
                </a>
              </li>
            ))}
          </ul>
        </nav>
      </div>
      <div className="al-rodape__legal">
        <p>
          Copyright © 2026 Sim Intermediações. Todos os direitos reservados.
        </p>
        <a className="al-link" href="#topo">
          Voltar ao topo ↑
        </a>
      </div>
      <div aria-hidden className="al-rodape__palavra-caixa">
        <span className="al-rodape__palavra" data-fit="0.94">
          Atlas Hosting
        </span>
      </div>
    </footer>
  );
}

/**
 * Landing page da Atlas Hosting ("uma noite só"): o globo 3D atrás do conteúdo, o hero "Online", performance,
 * domínio, planos, depoimentos, números, atendimento e o fecho com o domínio digitado. Modelo visual em
 * `Atlas-Hosting-modelo-site.pdf`; regras de movimento como as da referência Norte.
 */
export function AtlasLanding() {
  const rootRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const refitRef = useRef<() => void>(() => undefined);
  const [authed, setAuthed] = useState(false);
  const [backup, setBackup] = useState(false);
  const [name, setName] = useState("");
  const [tld, setTld] = useState(".com.br");
  const { cheapest, plans } = useVpsPrices(backup);
  const from = cheapest?.price.full ?? "R$ 54,14";
  const clean = cleanName(name);
  const domain = `${clean || PLACEHOLDER}${tld}`;

  // O balão do chat (do layout) tem outro canto padrão aqui (`--atlas-chat-bottom` no CSS): avisa ao entrar e ao sair.
  useEffect(() => {
    window.dispatchEvent(new Event(CHAT_PLACE_EVENT));
    return () => {
      setTimeout(() => window.dispatchEvent(new Event(CHAT_PLACE_EVENT)), 0);
    };
  }, []);

  useEffect(() => {
    let alive = true;
    getOptionalUser()
      .then(u => alive && setAuthed(Boolean(u)))
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, []);

  useEffect(() => {
    const root = rootRef.current;
    const canvas = canvasRef.current;
    if (!(root && canvas)) return;
    const reduced = window.matchMedia(
      "(prefers-reduced-motion: reduce)"
    ).matches;
    const layout = startLayout(root);
    refitRef.current = layout.refit;
    const stops = [
      layout.stop,
      startReveal(root),
      startNumbers(root, reduced),
      startNav(root),
    ];
    // O hero entra quando as fontes chegam (ou logo, se demorarem).
    const show = () => {
      root.dataset.pronto = "1";
    };
    const fallback = window.setTimeout(show, 900);
    document.fonts?.ready.then(show).catch(show);

    // O Three.js e o globo vêm depois da página, num pedaço próprio.
    let alive = true;
    let stopScene: (() => void) | null = null;
    let dispose: (() => void) | null = null;
    Promise.all([import("./motion/globe"), import("./motion/scene")])
      .then(([{ Globe }, { REGIONS, startScene }]) => {
        if (!alive) return;
        let globe: InstanceType<typeof Globe>;
        try {
          globe = new Globe(canvas, REGIONS, {
            base: "/landing/atlas",
            light: window.innerWidth < 760,
          });
        } catch {
          return; // Sem WebGL: a página segue sem o globo.
        }
        dispose = () => globe.dispose();
        stopScene = startScene({ globe, reduced, root });
        globe.load().catch(() => undefined);
      })
      .catch(() => undefined);

    return () => {
      alive = false;
      window.clearTimeout(fallback);
      for (const s of stops) s();
      stopScene?.();
      dispose?.();
    };
  }, []);

  // O domínio do fecho muda de tamanho com o nome digitado.
  // biome-ignore lint/correctness/useExhaustiveDependencies: roda de novo a cada domínio novo
  useEffect(() => {
    refitRef.current();
  }, [domain]);

  return (
    <SmoothScroll>
      {/* data-local-feedback="off": sem o escurecimento de toque do app (2 s na linha que o dedo tocou ao rolar). */}
      <div
        className={`al ${inter.variable}`}
        data-local-feedback="off"
        ref={rootRef}
      >
        {/* Antes da primeira pintura: os textos começam escondidos para subir da máscara. */}
        <script
          // biome-ignore lint/security/noDangerouslySetInnerHtml: uma linha fixa, sem dado de fora
          dangerouslySetInnerHTML={{
            __html: "document.documentElement.classList.add('al-js')",
          }}
        />
        <canvas aria-hidden className="al-globo" ref={canvasRef} />
        <span aria-hidden className="al-voo" />
        <Nav authed={authed} />
        <main>
          <Hero from={from} />
          <CriadorIa />
          <Performance />
          <Dominio name={name} onName={setName} onTld={setTld} tld={tld} />
          <Planos backup={backup} onBackup={setBackup} plans={plans} />
          <Depoimentos />
          <Numeros />
          <Atendimento />
          <Fecho
            domain={domain}
            from={from}
            href={
              clean
                ? `/domains/search?q=${encodeURIComponent(domain)}`
                : "/#planos"
            }
          />
        </main>
        <Rodape />
      </div>
    </SmoothScroll>
  );
}
