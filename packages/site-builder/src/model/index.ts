import { z } from "zod";
import type { ByDevice } from "./device.js";
import { type Fx, fxMapSchema } from "./fx.js";
import { type Place, placeSchema } from "./place.js";
import { type Seats, seatsSchema } from "./seat.js";
import { ELEMENT_PATH, isValidStyle, STYLE_PATH } from "./style.js";

/** Âncora de bloco (`id` no HTML, alvo de links `#nome`): letra inicial, depois letras, números, `-` e `_`. */
export const BLOCK_ANCHOR = /^[A-Za-z][\w-]{0,59}$/;

// O tamanho de cada valor é conferido em `isValidStyle`: só o ícone da biblioteca, que leva o traço, pode ser longo.
const styleSchema = z
  .record(z.union([z.string(), z.number()]))
  .refine(isValidStyle, "Estilo inválido");
const elStylesSchema = z
  .record(styleSchema)
  .refine(
    o => Object.keys(o).every(k => STYLE_PATH.test(k)),
    "Caminho inválido"
  );
const deviceStylesSchema = z.object({
  elStyles: elStylesSchema.optional(),
  style: styleSchema.optional(),
});

/** Nó da árvore de blocos de uma página. `props` é validado pelo schema do tipo. */
const postSourceSchema = z.object({
  category: z.string().max(200).optional(),
  paging: z.enum(["more", "pages"]).optional(),
  per: z.number().int().min(1).max(60).optional(),
  skip: z.number().int().min(0).max(500).optional(),
});

export const blockSchema: z.ZodType<Block> = z.lazy(() =>
  z.object({
    anchor: z.string().regex(BLOCK_ANCHOR).optional(),
    byDevice: z
      .object({
        desktop: deviceStylesSchema.optional(),
        mobile: deviceStylesSchema.optional(),
        tablet: deviceStylesSchema.optional(),
      })
      .optional(),
    children: z.array(blockSchema).optional(),
    elStyles: elStylesSchema.optional(),
    fx: fxMapSchema.optional(),
    groups: z
      .array(z.array(z.string().regex(ELEMENT_PATH)).min(2).max(50))
      .max(50)
      .optional(),
    hidden: z.boolean().optional(),
    id: z.string(),
    links: z
      .record(z.string().max(2000))
      .refine(
        o => Object.keys(o).every(k => ELEMENT_PATH.test(k)),
        "Caminho inválido"
      )
      .optional(),
    origin: z
      .string()
      .regex(/^[a-z0-9-]{1,40}$/)
      .optional(),
    place: placeSchema.optional(),
    posts: postSourceSchema.optional(),
    postsByCategory: z
      .record(postSourceSchema)
      .refine(
        o =>
          Object.keys(o).length <= 200 &&
          Object.keys(o).every(k => k.length <= 200),
        "Categoria inválida"
      )
      .optional(),
    props: z.record(z.unknown()),
    reserve: z
      .object({
        add: z.number().min(0).max(4000),
        path: z.string().regex(ELEMENT_PATH),
        px: z.number().min(0).max(4000),
      })
      .optional(),
    seats: seatsSchema.optional(),
    style: styleSchema.optional(),
    type: z.string(),
  })
);

/** Origem dos posts de um bloco (ver `Block.posts`): `category` = endereço da categoria; `skip` = pular os N mais recentes. */
export interface PostSource {
  category?: string;
  /**
   * Paginação dos posts do bloco: "more" = botão "Carregar mais"; "pages" = páginas numeradas (1, 2, 3…). Ver
   * `renderer/pager.ts`.
   */
  paging?: "more" | "pages";
  /** Posts por página: quantos o bloco mostra de uma vez (o editor conta ao ligar a paginação). */
  per?: number;
  skip?: number;
}

export interface Block {
  /** `id` do bloco no HTML, para links `#ancora` (ver `BLOCK_ANCHOR`). Não é copiado ao duplicar. */
  anchor?: string;
  /**
   * Ajustes só de um aparelho (computador, tablet ou celular), por cima de `style` e `elStyles`: valem só na faixa
   * de largura dele. Ver `model/device.ts`.
   */
  byDevice?: ByDevice;
  children?: Block[];
  /** Estilos por elemento interno do bloco, indexados por caminho `nth-child` (ver `ELEMENT_PATH`). */
  elStyles?: Record<string, Record<string, string | number>>;
  /** Efeitos (entrada, hover, parallax, contador) por item: chave `""` = bloco, senão caminho do elemento. */
  fx?: Record<string, Fx>;
  /** Grupos de elementos que se movem juntos no editor (caminhos de `elStyles`); ver `editor/groups.ts`. */
  groups?: string[][];
  /** Oculto no site publicado e no preview; continua listado nas camadas do editor. */
  hidden?: boolean;
  id: string;
  /**
   * Template de onde o bloco veio (elemento salvo em "Meus elementos"): em outro template, o bloco leva o visual
   * de origem (`lookOf` no renderer), sem mudar o resto da página.
   */
  origin?: string;
  /**
   * De onde o bloco puxa os posts ("De onde vêm os posts", no painel e na barra do item): só os de uma categoria e/ou
   * pulando os N mais recentes. Vale para qualquer bloco que liste posts (o renderer entrega a ele só esses posts).
   */
  posts?: PostSource;
  /**
   * "De onde vêm os posts" de um bloco do Layout das categorias, por categoria (endereço → origem): a escolha feita
   * na página de uma categoria vale só nela; as outras seguem `posts`. Ver `blockPostSource`.
   */
  postsByCategory?: Record<string, PostSource>;
  /**
   * Link próprio de um item de dentro do bloco (texto, ícone, imagem que não tem campo de link): caminho `nth-child`
   * (como `elStyles`) → endereço. No site publicado o `links-runtime` torna o item clicável. Ver `safeLink`.
   */
  links?: Record<string, string>;
  /** Item solto (imagem ou vídeo) por cima do bloco pai, na posição dada; ver `model/place.ts`. */
  place?: Place;
  props: Record<string, unknown>;
  /**
   * Cópia solta recém-duplicada que ainda não saiu do lugar: o espaço aberto embaixo do original (`path`, no bloco
   * pai) para ela caber sem cobrir nada — tudo o que vem depois desce. `px` = margem de baixo do original com o
   * espaço; `add` = quanto ela abriu. Só em tela larga (onde o item solto fica por cima do bloco). Arrastar a cópia
   * para outro lugar tira o espaço (`releaseReserve`).
   */
  reserve?: { add: number; path: string; px: number };
  /** Item solto: o lugar dele no tablet e no celular (a sugestão aceita no editor). Ver `model/seat.ts`. */
  seats?: Seats;
  /** Sobrescritas de CSS aplicadas ao contêiner do bloco (ver `BLOCK_STYLE_KEYS`). */
  style?: Record<string, string | number>;
  type: string;
}

export type PublishStatus = "draft" | "published";

export interface Page {
  /** Página "solta": sem cabeçalho nem rodapé do site (ex.: link na bio). */
  bare?: boolean;
  blocks: Block[];
  /**
   * Cores só desta página (painel "Cores desta página"): fundo e letras de tudo nela, por cima da cor do site inteiro
   * (`theme.allBg`/`allText`) e por baixo da cor própria de cada bloco ou item. Ver `colorsCss`.
   */
  colors?: PageColors;
  id: string;
  slug: string;
  status: PublishStatus;
  title: string;
  /** Texto corrido (termos, políticas): coluna mais estreita no centro. */
  prose?: boolean;
  /** Conteúdo em largura quase total (listas e arquivos), em vez da coluna centralizada. */
  wide?: boolean;
}

/** Fundo e letras que valem para tudo numa página (ou, no tema, no site inteiro). */
export interface PageColors {
  bg?: string;
  text?: string;
}

export interface Category {
  id: string;
  name: string;
  slug: string;
}

/** Anúncios dentro do texto de um post: ao lado do 1º parágrafo e no meio do texto (no máximo `count`, a cada `every`). */
export interface PostAds {
  count: number;
  every: number;
  side: boolean;
}

/** Tamanho máximo da legenda da capa de um post. */
export const POST_CAPTION_MAX = 300;
/** Tamanho máximo do subtítulo de um post (a linha embaixo do título). */
export const POST_SUBTITLE_MAX = 300;

export interface Post {
  blocks: Block[];
  categoryId: string | null;
  coverImage: string | null;
  /** Legenda da capa (crédito, descrição da foto): aparece embaixo da capa, na página do post. */
  coverCaption?: string;
  excerpt: string;
  /**
   * Mais imagens do post para o destaque em slide (Vitrine do portal): a capa e estas passam uma a uma no destaque,
   * com o título do post. Vazio = só a capa.
   */
  gallery?: string[];
  id: string;
  /**
   * Modelo do post nas páginas com Manchete: vazio = foto completa (entra no destaque, pelo mais recente); `small` =
   * foto pequena (a Manchete pula ele, e ele entra na lista de cards de foto pequena, pela data).
   */
  layout?: "small";
  /** Alinhamento do texto do post (barra do texto no modal do post); vazio = justificado. */
  textAlign?: "center" | "left" | "right";
  /** Regra própria dos anúncios dentro deste post (modal Anúncios → Dentro dos posts); sem isto, a regra de todos. */
  ads?: PostAds;
  /** Post que veio da Produção de Conteúdo (PDC): id lá e quando chegou (ISO). */
  origem?: { em: string; pdc: string };
  publishedAt: string | null;
  slug: string;
  status: PublishStatus;
  /**
   * Subtítulo (opcional): a linha logo embaixo do título, na página do post, antes da foto (Título → Subtítulo → Foto
   * → Texto). Quem preferir continua pondo o subtítulo no começo do texto (botão Subtítulo da barra), embaixo da foto.
   */
  subtitle?: string;
  title: string;
}

export interface MenuItem {
  /** Subitens do dropdown. */
  children?: { href: string; label: string }[];
  /** `categories`: os subitens são as categorias do site (sempre atualizadas). */
  dynamic?: "categories";
  href: string;
  label: string;
}

export interface Site {
  categories: Category[];
  /** Layout de cada arquivo de categoria (`/category/:slug`). */
  categoryLayout: Block[];
  footer: Block[];
  header: Block[];
  menu: MenuItem[];
  name: string;
  pages: Page[];
  /** Layout de cada post (`/:slug`). */
  postLayout: Block[];
  posts: Post[];
  /** Tokens de tema: `bg`, `fg`, `accent`, `card`, `muted`, `fontHeading`, `fontBody`. */
  theme: Record<string, string>;
}

export interface TemplateMeta {
  description: string;
  id: string;
  name: string;
  /** Quantidade de páginas do template. */
  pageCount: number;
  preview: string;
  /** Filtros da galeria (ex.: "Blog", "Loja"). */
  tags: string[];
}

export interface SiteTemplate extends Omit<TemplateMeta, "pageCount"> {
  /**
   * Como o template é editado no modo Dev. `chat`: conversa com a Atlas IA ao lado do site funcionando (para templates
   * em que o editor de blocos não mostra o site como ele é, como a cena 3D do Magma). Sem isso, o editor de blocos.
   */
  editor?: "chat";
  site: Site;
}

export {
  ENTER_EFFECTS,
  ENTER_LABELS,
  ENTER_SCREEN_VALUES,
  type EnterEffect,
  type EnterScreen,
  type Fx,
  HOVER_EFFECTS,
  HOVER_LABELS,
  HOVER_MS,
  type HoverEffect,
  TILT,
} from "./fx.js";
