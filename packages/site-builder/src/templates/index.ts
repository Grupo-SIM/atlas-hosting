import type { SiteTemplate, TemplateMeta } from "../model/index.js";
import { academiaDoCorte } from "./academia-do-corte/index.js";
import { areaflix } from "./areaflix/index.js";
import { atlasHosting } from "./atlas-hosting/index.js";
import { blogViagens } from "./blog-viagens/index.js";
import { centralMarketing } from "./central-marketing/index.js";
import { consultoriaFinanceira } from "./consultoria-financeira/index.js";
import { controleMotorista } from "./controle-motorista/index.js";
import { controlePatrimonial } from "./controle-patrimonial/index.js";
import { diarioAberto } from "./diario-aberto/index.js";
import { fundacaoSementeViva } from "./fundacao-semente-viva/index.js";
import { gatilhosMentais } from "./gatilhos-mentais/index.js";
import { granaNaHora } from "./grana-na-hora/index.js";
import { habilidadesComunicacao } from "./habilidades-comunicacao/index.js";
import { holofote } from "./holofote/index.js";
import { igrejaComunidadeViva } from "./igreja-comunidade-viva/index.js";
import { instafanFortune } from "./instafan-fortune/index.js";
import { magma } from "./magma/index.js";
import { margem } from "./margem/index.js";
import { marketingRaiz } from "./marketing-raiz/index.js";
import { marketplace } from "./marketplace/index.js";
import { outroLadoInternet } from "./outro-lado-internet/index.js";
import { pagatg } from "./pagatg/index.js";
import { portalNoticias } from "./portal-noticias/index.js";
import { pousadaVeredaViva } from "./pousada-vereda-viva/index.js";
import { presets757 } from "./presets-757/index.js";
import { resolvit } from "./resolvit/index.js";
import { sautMarketing } from "./saut-marketing/index.js";
import { seguidoresEmAlta } from "./seguidores-em-alta/index.js";
import { seopack } from "./seopack/index.js";
import { simIntermediacoes } from "./sim-intermediacoes/index.js";
import { sorveteriaFrescor } from "./sorveteria-frescor/index.js";
import { spyhacker } from "./spyhacker/index.js";
import { universoLucasAcre } from "./universo-lucas-acre/index.js";
import { viralPack } from "./viral-pack/index.js";
import { vslMilionario } from "./vsl-milionario/index.js";
import { zyrion } from "./zyrion/index.js";

/** Aparecem na tela de escolha de template. */
const templates: SiteTemplate[] = [
  blogViagens,
  portalNoticias,
  centralMarketing,
  marketplace,
  seguidoresEmAlta,
  marketingRaiz,
  margem,
  magma,
  areaflix,
  resolvit,
  controlePatrimonial,
  controleMotorista,
  simIntermediacoes,
  pagatg,
  outroLadoInternet,
  habilidadesComunicacao,
  presets757,
  instafanFortune,
  vslMilionario,
  gatilhosMentais,
  academiaDoCorte,
  viralPack,
  granaNaHora,
  consultoriaFinanceira,
  seopack,
  zyrion,
  holofote,
  diarioAberto,
  pousadaVeredaViva,
  atlasHosting,
  universoLucasAcre,
  sautMarketing,
  sorveteriaFrescor,
  igrejaComunidadeViva,
  fundacaoSementeViva,
];

/**
 * Só contas admin veem na galeria, na prévia e na criação (a checagem é do servidor). Fora de `listTemplates`, mas
 * resolvidos por `getTemplate`: o editor usa o template original para "restaurar" sites já criados.
 */
const adminTemplates: SiteTemplate[] = [spyhacker];

export const isAdminTemplate = (id: string): boolean =>
  adminTemplates.some(t => t.id === id);

/** Prefixo do id das cópias para sites importados do WordPress (`wp-<id do original>`). */
export const WORDPRESS_PREFIX = "wp-";

export const isWordpressTemplate = (id: string): boolean =>
  id.startsWith(WORDPRESS_PREFIX);

/** Id do template original de uma cópia do WordPress (ou o próprio id, se não for cópia). */
export const wordpressSourceId = (id: string): string =>
  isWordpressTemplate(id) ? id.slice(WORDPRESS_PREFIX.length) : id;

/**
 * Uma cópia de cada template da lista, para sites importados do WordPress. Fica **fora** de `listTemplates`: só
 * quem recebeu a permissão "Editar templates" do admin master a vê (a checagem é do servidor). Começa igual ao
 * original e passa a ter vida própria: as edições do modo Dev gravam no id `wp-…`, sem mexer no original.
 * O `site` é o mesmo objeto do original (leitura); quem cria site usa `getTemplate`, que clona.
 */
const wordpressTemplates: SiteTemplate[] = templates.map(t => ({
  ...t,
  id: `${WORDPRESS_PREFIX}${t.id}`,
  name: `${t.name} (WordPress)`,
  tags: [...t.tags, "WordPress"],
}));

const metaOf = ({
  description,
  id,
  name,
  preview,
  site,
  tags,
}: SiteTemplate): TemplateMeta => ({
  description,
  id,
  name,
  pageCount: site.pages.length,
  preview,
  tags,
});

export const listTemplates = (): TemplateMeta[] => templates.map(metaOf);

/** As cópias para sites importados do WordPress (não liste para quem não tem permissão). */
export const listWordpressTemplates = (): TemplateMeta[] =>
  wordpressTemplates.map(metaOf);

/** Os templates de admin (não liste para quem não é admin). */
export const listAdminTemplates = (): TemplateMeta[] =>
  adminTemplates.map(metaOf);

const everything = () => [
  ...templates,
  ...wordpressTemplates,
  ...adminTemplates,
];

/**
 * O template como está no código, **sem clonar**: só para leitura (miniaturas, cor de fundo). Não altere o que
 * volta daqui; para criar site use `getTemplate`.
 */
export function peekTemplate(id: string): SiteTemplate | undefined {
  return everything().find(t => t.id === id);
}

/** Cópia profunda — o site do usuário nunca compartilha referência com o seed. */
export function getTemplate(id: string): SiteTemplate | undefined {
  const found = everything().find(t => t.id === id);
  return found ? structuredClone(found) : undefined;
}
