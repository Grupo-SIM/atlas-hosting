import type { ReactNode } from "react";
import type { z } from "zod";
import type { AltOptions } from "../model/color-mode.js";
import type { Block, Category, Post, Site } from "../model/index.js";
import type { SiteMetrics } from "../renderer/metrics.js";
import type { AutoVideoSpec } from "./auto-videos.js";

export interface RenderContext {
  /** Site com os dois modos de cor: o CSS dos blocos leva a camada do outro modo (`model/color-mode.ts`). */
  alt?: AltOptions;
  /** Bloco sendo desenhado (o renderer põe em cada um): identifica os espaços de anúncio dele (`adSpotId`). */
  blockId?: string;
  /** Post/categoria da rota atual — usados pelos blocos de layout. */
  current: { category?: Category; post?: Post };
  /** Prefixo das URLs internas (ex.: `/criador-de-sites/preview/spyhacker`). */
  basePath: string;
  /** Ranking dos posts por métrica (mais lidos…); ausente = os blocos automáticos usam os mais recentes. */
  metrics?: SiteMetrics;
  mode: "edit" | "view";
  /** Caminho da rota atual dentro do site (`/`, `/produtos/`…), para marcar o item ativo do menu. */
  path?: string;
  query: Record<string, string>;
  renderBlocks: (blocks: Block[]) => ReactNode;
  site: Site;
  /** Miniatura (galeria de templates, "Meus sites"): iframes saem sem player (`frameProps`). */
  thumbnail?: boolean;
  /** Preview do editor: o CSS responde à largura da moldura do aparelho (ver `renderer/preview-css.ts`). */
  frameQueries?: boolean;
}

export type FieldKind =
  /** Várias opções marcáveis (lista de `value`); vazio = "todas" (`allLabel`). */
  | "checklist"
  | "color"
  | "image"
  | "list"
  | "media"
  /** Botão que abre um modal com outros campos do bloco (`itemFields`) e explicações (`guide`). */
  | "modal"
  | "number"
  | "select"
  /** Galeria de ícones (redes e ícones gerais, `blocks/link-icons.ts`): guarda o id; vazio = automático pelo link. */
  | "icon"
  /** Liga/desliga: guarda "yes" ou "no". */
  | "switch"
  | "text"
  | "textarea"
  | "url"
  | "youtubeChannel";

/** Descreve como o painel de propriedades edita cada prop do bloco. */
export interface FieldDef {
  /** Checklist: nome da caixa que vale "todas as opções" (marcada quando a lista está vazia). */
  allLabel?: string;
  itemFields?: FieldDef[];
  /** Select: nome da opção extra que aparece quando o valor guardado não é nenhuma das listadas (ex.: um corte feito arrastando). */
  customLabel?: string;
  /** Modal: blocos de explicação ("onde está", "o que colocar"), mostrados acima dos campos. */
  guide?: { items: string[]; title: string }[];
  key: string;
  kind: FieldKind;
  label: string;
  options?: { label: string; value: string }[];
  /**
   * Fixo no topo do painel da direita sempre que o bloco, ou um item dele, está selecionado (fora das seções, que
   * começam fechadas): o controle principal do bloco, como o "Automático" do "Vídeos em alta".
   * `"style"`: o campo é de visual e fica na aba Estilo, com os controles dela (`editor/StyleFields.tsx`).
   */
  pin?: boolean | "style";
  /** Número na aba Estilo (`pin: "style"`): vira uma barra com estes limites. */
  range?: { max: number; min: number; unit?: string };
  /** Clicar no elemento deste campo também abre estes campos no painel (ex.: a foto do hover junto da foto). */
  related?: string[];
  /** Só mostra o campo quando o campo `key` (do item da lista, ou do bloco) vale `equals` (ou um dos valores da lista). */
  showWhen?: { equals: string | string[]; key: string };
  /** Texto de ajuda embaixo do campo. */
  help?: string;
  /** Select: explicação da opção escolhida, numa caixa "Como funciona" embaixo do campo. */
  optionHelp?: Record<string, string>;
}

/** O campo aparece com estes valores? (`showWhen`) */
export function fieldVisible(
  field: FieldDef,
  values: Record<string, unknown>
): boolean {
  if (!field.showWhen) return true;
  const v = String(values[field.showWhen.key] ?? "");
  const eq = field.showWhen.equals;
  return Array.isArray(eq) ? eq.includes(v) : v === eq;
}

export type BlockGroup =
  // Catálogo de elementos prontos (painel "Elementos"): ver `blocks/kit.tsx`.
  | "kitConversion"
  | "kitFeatures"
  | "kitFloat"
  | "kitHeader"
  | "kitHero"
  | "kitImage"
  | "kitInfo"
  | "kitLinktree"
  | "kitNews"
  | "kitSocial"
  | "kitSocialIcons"
  | "kitVideo"
  | "blog"
  | "charts"
  | "content"
  | "frames"
  | "graphics"
  | "layout"
  | "media"
  | "shapes";

/** `children` = filhos já renderizados (só blocos contêiner usam). */
export type RenderFn<P> = (
  props: P,
  ctx: RenderContext,
  children: ReactNode[]
) => ReactNode;

export interface BlockDefinition {
  /** Âncora que o bloco ganha ao ser inserido, se o site ainda não tiver uma igual (links `#…` já funcionam). */
  anchor?: string;
  /**
   * Vídeo automático do canal do YouTube (como o "Vídeos em alta"): onde o vídeo do canal entra. O schema, os campos
   * e o render já vêm com o automático; o editor e a publicação buscam os vídeos (ver `blocks/auto-videos.ts`).
   */
  autoVideo?: AutoVideoSpec;
  defaults: Record<string, unknown>;
  /**
   * Ao mudar um campo no painel: props a gravar junto (ex.: ao desligar "Usar as categorias do site", copiar as
   * categorias para a lista própria, para o visual não mudar). Recebe as props já com a mudança; `undefined` = nada.
   */
  derive?: (
    key: string,
    props: Record<string, unknown>,
    site: Site
  ) => Record<string, unknown> | undefined;
  /** Schema das props: a IA valida o que grava, porque prop inválida faz o bloco voltar aos defaults ao renderizar. */
  schema: z.ZodTypeAny;
  fields: FieldDef[];
  /**
   * Botão flutuante (fixo num canto da tela, como o do WhatsApp): o editor põe no fim do rodapé do site, onde ele
   * aparece em todas as páginas e fica preso embaixo do canvas, seja qual for o ponto em que foi solto.
   */
  floating?: boolean;
  group: BlockGroup;
  /**
   * Bloco com colunas (ou itens) que puxam posts cada uma da sua categoria: selecionar uma coluna no canvas faz o
   * "De onde vêm os posts" mudar só ela (`list`: a lista nas props; `category`/`skip`: os campos do item). O render
   * marca cada item com `data-sb-item="<índice>"`.
   */
  itemPosts?: ItemPosts;
  label: string;
  /**
   * Elemento que é uma página inteira (a página de links): clicado ou arrastado do painel, o editor cria uma página
   * nova, sem cabeçalho e rodapé do site (`bare`), com o bloco, e abre ela. Colar (Ctrl+V) põe no lugar, como os outros.
   */
  page?: { slug: string; title: string };
  /** Peça que só existe dentro de outro bloco (a coluna da seção): fica fora das listas de elementos. */
  part?: boolean;
  render: RenderFn<unknown>;
  type: string;
}

export interface ItemPosts {
  category: string;
  /** Nome de cada item pelo índice, quando o item não tem `title` (ex.: as áreas da Vitrine). */
  labels?: readonly string[];
  /**
   * De que posição da lista cada item começa no padrão (a Vitrine: destaque 0, meio 2, direita 6). Quando a categoria
   * do bloco inteiro vira categoria por item, os outros itens recebem a categoria e este "pular", e não mudam.
   */
  starts?: readonly number[];
  list: string;
  skip?: string;
}

export interface BlockSpec<S extends z.ZodTypeAny> {
  /** Ver `BlockDefinition.anchor`. */
  anchor?: string;
  /** Ver `BlockDefinition.autoVideo`. */
  autoVideo?: AutoVideoSpec;
  /** Ver `BlockDefinition.derive`. */
  derive?: BlockDefinition["derive"];
  fields: FieldDef[];
  /** Ver `BlockDefinition.floating`. */
  floating?: boolean;
  group: BlockGroup;
  /** Ver `BlockDefinition.itemPosts`. */
  itemPosts?: ItemPosts;
  label: string;
  /** Ver `BlockDefinition.page`. */
  page?: BlockDefinition["page"];
  /** Ver `BlockDefinition.part`. */
  part?: boolean;
  render: RenderFn<z.infer<S>>;
  type: string;
}
