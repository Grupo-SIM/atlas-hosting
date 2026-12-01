/**
 * Modo manutenção do site publicado: com o switch "Manutenção" ligado no editor, o endereço do site mostra uma
 * página só (fundo branco, tema azul, a logo do site, um ícone de manutenção e a mensagem) no lugar do site.
 * O estado fica no próprio site (`theme.maintenance` = "on", `theme.maintenanceText` = a mensagem; vazia = a do
 * template). A página é gerada aqui para a prévia do editor e para o servidor, que a publica no lugar do site.
 */
import { getBlockDefinition } from "./blocks/registry.js";
import type { Block, Site } from "./model/index.js";

/** Mensagem quando o template não tem uma própria. */
export const MAINTENANCE_DEFAULT_TEXT =
  "Em breve estaremos começando uma nova jornada.";

/** Tamanho máximo da mensagem (a página tem uma frase de destaque, não um texto longo). */
export const MAINTENANCE_TEXT_MAX = 180;

/** Mensagem de cada template (o id do template; as cópias `wp-…` usam a do original). */
const TEMPLATE_TEXT: Record<string, string> = {
  "academia-do-corte":
    "A cadeira está sendo preparada. Em breve, de volta com novos cortes.",
  areaflix:
    "Estamos preparando novos conteúdos para você. Em breve, de volta com tudo.",
  "atlas-hosting":
    "Estamos trabalhando em melhorias. Em breve, de volta e ainda melhor.",
  "blog-viagens":
    "Fazendo as malas para uma nova jornada. Em breve, novas histórias por aqui.",
  "central-marketing": MAINTENANCE_DEFAULT_TEXT,
  "consultoria-financeira":
    "Estamos organizando tudo por aqui. Em breve, de volta para ajudar você.",
  "controle-motorista":
    "Estamos atualizando o sistema. Em breve, de volta para a estrada.",
  "controle-patrimonial":
    "Estamos atualizando o sistema. Em breve, de volta com tudo em ordem.",
  "diario-aberto":
    "Estou reorganizando o diário. Em breve, novas páginas por aqui.",
  "fundacao-semente-viva":
    "Estamos cuidando de cada detalhe. Em breve, voltamos a semear o futuro juntos.",
  "gatilhos-mentais": MAINTENANCE_DEFAULT_TEXT,
  "grana-na-hora":
    "Estamos preparando novidades para você. Em breve, as inscrições voltam.",
  "habilidades-comunicacao":
    "Estamos preparando novidades para você. Em breve, as inscrições voltam.",
  holofote:
    "Os bastidores estão em reforma. Em breve, de volta com tudo dos famosos.",
  "igreja-comunidade-viva":
    "Nossa casa está sendo preparada. Em breve, de portas abertas para você.",
  "instafan-fortune":
    "Estamos preparando novidades para você. Em breve, de volta com tudo.",
  margem:
    "Estamos montando um novo portfólio. Em breve, novos trabalhos por aqui.",
  "marketing-raiz": MAINTENANCE_DEFAULT_TEXT,
  marketplace:
    "Nossa vitrine está sendo renovada. Em breve, novidades e ofertas por aqui.",
  "outro-lado-internet":
    "Estamos preparando novidades para você. Em breve, de volta com tudo.",
  pagatg: "Estamos fazendo melhorias. Em breve, de volta para você.",
  "portal-noticias":
    "Estamos preparando uma nova edição. Em breve, as notícias estão de volta.",
  "pousada-vereda-viva":
    "Estamos preparando a pousada para receber você. Em breve, reservas abertas.",
  "presets-757": "Novos presets em produção. Em breve, de volta com tudo.",
  resolvit:
    "Estamos atualizando nosso atendimento online. Em breve, de volta para cuidar de você.",
  "saut-marketing": MAINTENANCE_DEFAULT_TEXT,
  "seguidores-em-alta": MAINTENANCE_DEFAULT_TEXT,
  seopack: "Estamos otimizando tudo por aqui. Em breve, de volta e melhor.",
  "sim-intermediacoes":
    "Estamos fazendo melhorias. Em breve, de volta para atender você.",
  "sorveteria-frescor":
    "Preparando novos sabores. Em breve, de volta para refrescar o seu dia.",
  spyhacker: "Sistema em atualização. Em breve, de volta online.",
  "universo-lucas-acre":
    "Um novo universo está sendo criado. Em breve, de volta.",
  "viral-pack": MAINTENANCE_DEFAULT_TEXT,
  "vsl-milionario":
    "Estamos preparando novidades para você. Em breve, de volta com tudo.",
  zyrion:
    "O portal está em manutenção. Em breve, de volta com as últimas notícias.",
};

/** Mensagem padrão do template do site (a pessoa pode trocar no editor). */
export function maintenanceDefaultText(templateId?: string | null): string {
  const id = (templateId ?? "").replace(/^wp-/, "");
  return TEMPLATE_TEXT[id] ?? MAINTENANCE_DEFAULT_TEXT;
}

export const isMaintenanceOn = (site: Pick<Site, "theme">): boolean =>
  site.theme.maintenance === "on";

/** A mensagem que vale: a escrita pela pessoa ou, vazia, a do template. */
export function maintenanceText(
  site: Pick<Site, "theme">,
  templateId?: string | null
): string {
  const own = cleanMaintenanceText(site.theme.maintenanceText ?? "");
  return own || maintenanceDefaultText(templateId);
}

/** Uma linha só, sem espaços sobrando, até `MAINTENANCE_TEXT_MAX` caracteres. */
export function cleanMaintenanceText(text: string): string {
  return text.replace(/\s+/g, " ").trim().slice(0, MAINTENANCE_TEXT_MAX);
}

/** Endereço de imagem que a página pode usar: absoluto (http/https) ou `data:image/…`. */
const IMAGE_SRC = /^(https?:\/\/|data:image\/)/i;
/** Campos de logo dos cabeçalhos dos templates, na ordem de preferência (a versão clara vem depois: fundo branco). */
const LOGO_KEYS = ["logo", "logoImage", "logoUrl", "logoWhite"];

/**
 * Logo do site: a primeira imagem nos campos de logo do cabeçalho (com os padrões do bloco); templates sem cabeçalho
 * compartilhado têm o cabeçalho dentro da página inicial, que é procurada depois. `null` quando só há logo de texto:
 * a página mostra o nome do site.
 */
export function siteLogo(
  site: Pick<Site, "header"> & Partial<Pick<Site, "pages">>
): string | null {
  const visit = (blocks: Block[]): string | null => {
    for (const block of blocks) {
      if (block.hidden) continue;
      const props: Record<string, unknown> = {
        ...getBlockDefinition(block.type)?.defaults,
        ...block.props,
      };
      for (const key of LOGO_KEYS) {
        const value = props[key];
        if (typeof value === "string" && IMAGE_SRC.test(value.trim()))
          return value.trim();
      }
      const inner = visit(block.children ?? []);
      if (inner) return inner;
    }
    return null;
  };
  const home = site.pages?.find(p => p.slug === "") ?? site.pages?.[0];
  return visit(site.header ?? []) ?? visit(home?.blocks ?? []);
}

const escapeHtml = (s: string) =>
  s
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");

/** Ícone de manutenção (chave inglesa, do lucide, ISC) no círculo azul claro. */
const ICON = `<svg aria-hidden="true" viewBox="0 0 24 24" width="52" height="52" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z"/></svg>`;

export interface MaintenancePageInput {
  /** Logo do site (`siteLogo`); sem ela, o nome do site vai no lugar. */
  logo: string | null;
  siteName: string;
  text: string;
}

/** Os dados da página a partir do site salvo. */
export function maintenancePageInput(
  site: Pick<Site, "header" | "name" | "theme"> & Partial<Pick<Site, "pages">>,
  templateId?: string | null
): MaintenancePageInput {
  return {
    logo: siteLogo(site),
    siteName: site.name,
    text: maintenanceText(site, templateId),
  };
}

/**
 * Página de manutenção completa (um `index.html` sozinho, sem arquivos externos além da logo): fundo branco, tema
 * azul, logo, ícone e a mensagem no meio. Todo texto do usuário é escapado.
 */
export function maintenancePageHtml(input: MaintenancePageInput): string {
  const name = escapeHtml(input.siteName.trim() || "Site");
  const text = escapeHtml(
    cleanMaintenanceText(input.text) || MAINTENANCE_DEFAULT_TEXT
  );
  const logo =
    input.logo && IMAGE_SRC.test(input.logo)
      ? `<img class="logo" src="${escapeHtml(input.logo)}" alt="${name}">`
      : `<div class="name">${name}</div>`;
  return `<!doctype html>
<html lang="pt-BR">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex">
<title>${name} · Em manutenção</title>
<style>
*{box-sizing:border-box}
html,body{margin:0;min-height:100%;background:#fff}
body{min-height:100vh;display:flex;align-items:center;justify-content:center;padding:32px 20px;color:#0f172a;font-family:system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;text-align:center}
main{width:100%;max-width:560px;display:flex;flex-direction:column;align-items:center;gap:22px}
.logo{display:block;max-width:min(240px,70vw);max-height:84px;object-fit:contain}
.name{font-size:24px;font-weight:700;letter-spacing:-.01em;color:#1d4ed8}
.icon{display:flex;align-items:center;justify-content:center;width:112px;height:112px;border-radius:50%;background:#eff6ff;color:#2563eb;box-shadow:0 0 0 10px #f5f9ff}
.tag{display:inline-block;padding:6px 14px;border-radius:999px;background:#2563eb;color:#fff;font-size:13px;font-weight:600;letter-spacing:.02em}
h1{margin:0;font-size:clamp(22px,5vw,30px);line-height:1.3;font-weight:700;color:#0f172a}
p{margin:0;font-size:15px;line-height:1.6;color:#475569}
.bar{width:64px;height:4px;border-radius:2px;background:#2563eb}
</style>
</head>
<body>
<main>
${logo}
<div class="icon">${ICON}</div>
<span class="tag">Site em manutenção</span>
<h1>${text}</h1>
<div class="bar"></div>
<p>Obrigado pela paciência. Voltamos em breve.</p>
</main>
</body>
</html>
`;
}
