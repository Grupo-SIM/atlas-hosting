import type { Block, Category, Post, Site } from "../model/index.js";

export type SaveResult =
  | {
      /**
       * Posts (e as categorias deles) que outra pessoa criou ou editou — outra conta no editor, a Produção de
       * Conteúdo — enquanto este editor estava aberto, e os que ela excluiu (`removidos`): o servidor manteve a
       * versão do banco e o editor junta ao estado local.
       */
      mesclar?: { categories: Category[]; posts: Post[]; removidos?: string[] };
      ok: true;
      /** O servidor consertou algo inválido antes de gravar (ex.: um estilo com `;`): o editor avisa o quê. */
      aviso?: string;
      /** Versão gravada agora (editor com `initialRev`, ex.: o do template no modo Dev): vai no próximo salvamento. */
      rev?: string;
    }
  | {
      /**
       * Outra pessoa salvou depois da versão que este editor mandou: nada foi gravado. Vem o site de agora e a versão
       * dele; o editor junta com o que fez (`mergeSites`) e salva de novo.
       */
      conflito?: { rev: string; site: Site };
      error: string;
      ok: false;
    };

/**
 * Comandos do editor para quem o embrulha (ex.: a faixa do modo Dev): com o salvamento automático desligado, o que
 * lê o rascunho do servidor (publicar, prévia) precisa salvar antes.
 */
export interface EditorControl {
  /** Esquece as alterações não salvas (sem aviso ao sair nem cópia para recuperar): antes de descartar e recarregar. */
  forget: () => void;
  /** Salva agora; `false` se não deu (o editor já mostra o erro). */
  save: () => Promise<boolean>;
}

// ---------- Cursores ao vivo (como no Figma) ----------

export type PresenceDevice = "desktop" | "mobile" | "tablet";

/**
 * Onde está o cursor de alguém. Preso ao bloco embaixo dele (`b`, com a fração da largura e da altura do bloco), para
 * cair no mesmo ponto mesmo se o site de cada um estiver um pouco diferente; `x`/`y` (px do site) fora de bloco.
 */
export interface PresenceCursor {
  b?: string;
  d: PresenceDevice;
  fx?: number;
  fy?: number;
  /** Página aberta no editor (`path`): só aparece para quem está na mesma. */
  p: string;
  x: number;
  y: number;
}

/** Item selecionado por alguém: o bloco, o caminho do elemento nele (vazio = o bloco todo) e o nome dele na lista. */
export interface PresenceSelection {
  b: string;
  e: string;
  n: string;
}

/**
 * O que a pessoa está fazendo agora num item (`b` = bloco, `e` = caminho do elemento nele): escrevendo um texto (`t`,
 * o texto até aqui; `del` quando está apagando) ou trocando uma imagem. Os outros veem ao vivo, antes de salvar.
 */
export interface PresenceActivity {
  b: string;
  del?: boolean;
  e: string;
  k: "image" | "typing";
  /** Onde está o cursor de texto dela dentro de `t` (os outros desenham o cursor ali). */
  o?: number;
  /** O texto inteiro do campo, como está agora (ausente se for grande demais). */
  t?: string;
}

/**
 * O que a pessoa está vendo e mexendo: o centro da área visível do canvas (preso ao bloco, como o cursor — traz a
 * página e o aparelho) e o item selecionado. É o que "Ir até" e "Seguir" usam. `a`: o que ela está fazendo agora;
 * `r`: a última versão que ela salvou (quem edita junto busca na hora, sem esperar a busca de 3 s).
 */
export interface PresenceView {
  a?: PresenceActivity | null;
  c: PresenceCursor;
  r?: string;
  s?: PresenceSelection | null;
}

export interface PresencePeer {
  color: string;
  cursor?: PresenceCursor | null;
  id: string;
  /** "Anônimo" para os admins do Atlas; o nome para os demais. */
  name: string;
  view?: PresenceView | null;
}

export type PresenceEvent =
  | { me: { color: string; name: string }; peers: PresencePeer[]; t: "on" }
  | { t: "off" }
  | { peer: PresencePeer; t: "join" }
  | { id: string; t: "leave" }
  | { c: PresenceCursor | null; id: string; t: "move" }
  | { id: string; t: "view"; v: PresenceView | null };

/** Ligação com o servidor dos cursores ao vivo; quem hospeda o editor implementa. Sem isso, nada de cursores. */
export interface PresenceConfig {
  connect: (onEvent: (event: PresenceEvent) => void) => {
    close: () => void;
    move: (cursor: PresenceCursor | null) => void;
    /** O que estou vendo e o item selecionado (para quem quiser ir até mim ou me seguir). */
    view?: (view: PresenceView | null) => void;
  };
}

export type ChangeKind = "Editado" | "Novo" | "Oculto" | "Removido" | "Tema";

/** Linha da lista "Revisar e publicar". */
export interface ChangeEntry {
  /** Bloco para selecionar ao clicar na linha. */
  id?: string;
  kind: ChangeKind;
  label: string;
}

/** Descreve uma edição: `key` junta edições seguidas do mesmo campo num passo de desfazer. */
export interface EditMeta {
  id?: string;
  key?: string;
  kind?: ChangeKind;
  label?: string;
}

// ---------- Atlas IA (aba "IA") ----------

/** Conexão da assinatura Claude do usuário. */
export type AiStatus =
  | { available: false }
  | { available: true; connected: false }
  | { available: true; connected: true; email?: string; plan?: string };

export interface AiFailure {
  error: string;
  ok: false;
}

/** Imagem anexada a uma mensagem (colada, escolhida ou arrastada). */
export interface AiImage {
  /** Base64 sem o prefixo `data:`. */
  data: string;
  mediaType: string;
  /** URL pública, se o arquivo já foi enviado ao site (a IA pode usá-la nos blocos). */
  url?: string;
}

export interface AiMessage {
  role: "assistant" | "user";
  text: string;
}

/** O que o editor sabe do momento, enviado à IA junto com o site. */
export interface AiChatContext {
  currentRoot?: string;
  currentTitle?: string;
  selected?: { id: string; type: string };
}

/** Evento do chat em andamento (o servidor manda um por linha). */
export type AiChatEvent =
  | { text: string; type: "delta" }
  | { reading: boolean; type: "tool" }
  | { change?: string; site: Site; type: "site" }
  | { message: string; type: "error" }
  | { type: "done" };

/** Ligação do editor com a Atlas IA; quem hospeda o editor (o Atlas) implementa. Sem isso a aba fica "em breve". */
export interface AiConfig {
  chat: (
    input: {
      context: AiChatContext;
      /** Anexos da última mensagem do usuário. */
      images?: AiImage[];
      messages: AiMessage[];
      site: Site;
    },
    onEvent: (event: AiChatEvent) => void,
    signal: AbortSignal
  ) => Promise<void>;
  disconnect: () => Promise<{ ok: true } | AiFailure>;
  finishLogin: (
    loginId: string,
    code: string
  ) => Promise<{ email?: string; ok: true; plan?: string } | AiFailure>;
  startLogin: () => Promise<
    { loginId: string; ok: true; url: string } | AiFailure
  >;
  status: () => Promise<AiFailure | AiStatus>;
}

// ---------- Minhas mídias (aba "Mídia") ----------

/** Um arquivo da biblioteca da conta. */
export interface MediaItem {
  /** Quando foi enviado (ISO). */
  at: string;
  /** Foto de um banco que ainda não é da conta: ao ser usada, entra na biblioteca (`StockSource.copy`). */
  copy?: boolean;
  /** Identificador no armazenamento (para excluir). */
  key: string;
  kind: "image" | "video";
  /** Nome do arquivo como a pessoa enviou (sem a extensão). */
  name: string;
  size: number;
  url: string;
}

/**
 * Biblioteca de imagens e vídeos da conta (cada conta vê só os dela). O editor só chama: quem guarda é o app.
 * `upload` e `remove` lançam `Error` com uma mensagem que a pessoa entende.
 */
export interface MediaLibrary {
  list: () => Promise<MediaItem[]>;
  remove: (key: string) => Promise<void>;
  /** Bancos de fotos (as grátis e, com chave, Pexels e Unsplash) na mesma aba. */
  stock?: StockLibrary;
  upload: (file: File) => Promise<MediaItem>;
}

/** Um banco de fotos. */
export interface StockSource {
  /** De onde as fotos vêm, se não for o próprio `label`. */
  by?: string;
  /** A foto usada é copiada para a biblioteca da conta (o Unsplash proíbe: lá vale o endereço dele). */
  copy?: boolean;
  id: "livres" | "pexels" | "unsplash";
  label: string;
  url: string;
}

export interface StockPhoto {
  /** Quem leva o crédito no cartão; sem ele (domínio livre), aparece o título. */
  author?: string;
  authorUrl: string;
  id: string;
  thumb: string;
  title: string;
  /** Endereço que avisa o banco do uso da foto (regra do Unsplash). */
  track?: string;
  url: string;
}

/** `search` sem texto traz as fotos em alta; lança `Error` com uma mensagem que a pessoa entende. */
export interface StockLibrary {
  search: (
    source: StockSource["id"],
    query: string,
    page: number
  ) => Promise<{ items: StockPhoto[]; more: boolean }>;
  sources: () => Promise<StockSource[]>;
  /** A foto foi para o site. */
  used: (source: StockSource["id"], photo: StockPhoto) => void;
}

// ---------- Meus elementos (painel "Elementos") ----------

/** Um elemento salvo pela conta: um bloco (com tudo o que foi customizado) para reusar em qualquer site. */
export interface SavedElement {
  /** Quando foi salvo (ISO). */
  at: string;
  block: Block;
  /**
   * Categoria do painel Elementos onde ele aparece: o id de uma pronta (ex.: `kitHero`), o nome de uma criada pela
   * pessoa, ou nada para "Meus elementos" (ver `element-groups.ts`).
   */
  category?: string;
  /** Em "Excluídos" desde quando (ISO): só na lixeira do admin master. */
  deletedAt?: string;
  /** Identificador no armazenamento (para excluir). */
  key: string;
  name: string;
  /** `global`: elemento padrão, salvo pelo admin master para todos (os demais não editam nem excluem). */
  scope?: ElementScope;
}

/** Para quem o elemento é salvo: só a conta (`mine`) ou todos, como elemento padrão (`global`, só o admin master). */
export type ElementScope = "global" | "mine";

/** O painel Elementos inteiro de uma vez: os elementos, se pode salvar para todos e a lixeira (só do master). */
export interface ElementOverview {
  canShare: boolean;
  items: SavedElement[];
  trash: SavedElement[];
}

/**
 * Elementos salvos da conta (cada conta vê os dela) e os elementos padrão (de todos). Os métodos lançam `Error` com
 * mensagem para a pessoa.
 */
export interface ElementLibrary {
  list: () => Promise<SavedElement[]>;
  /** Como `list`, com `canShare` e a lixeira; sem isso o painel usa `list` (sem salvar para todos nem Excluídos). */
  overview?: () => Promise<ElementOverview>;
  /** Exclui. Do admin master, o elemento vai para "Excluídos" (`restore`/`removeForever`). */
  remove: (key: string) => Promise<void>;
  /** Apaga de vez um elemento que está em "Excluídos". */
  removeForever?: (key: string) => Promise<void>;
  /** Tira de "Excluídos": volta para a categoria onde estava. */
  restore?: (key: string) => Promise<SavedElement>;
  /** Troca o nome e, com `category` (`""` = "Meus elementos"), a categoria. O bloco fica igual. */
  rename?: (
    key: string,
    name: string,
    category?: string
  ) => Promise<SavedElement>;
  /** Grava na categoria escolhida (sem ela, em "Meus elementos"); `global` salva para todos (só o master). */
  save: (
    name: string,
    block: Block,
    category?: string,
    scope?: ElementScope
  ) => Promise<SavedElement>;
}

// ---------- Modo manutenção (switch "Manutenção") ----------

export type MaintenanceSetResult =
  | { applied: boolean; ok: true }
  | { error: string; needPassword?: boolean; ok: false };

/**
 * Modo manutenção dos sites do usuário (o editor de templates não passa isto: template não tem endereço). Com o
 * switch ligado, o endereço do site mostra a página de manutenção (`maintenancePageHtml`) no lugar do site.
 */
export interface MaintenanceConfig {
  /** Mensagem do template do site (vale quando a pessoa deixa o campo vazio). */
  defaultText: string;
  /** Liga/desliga no servidor e grava no site. `needPassword`: a VPS do usuário pede a senha SSH. */
  onSet: (input: {
    on: boolean;
    password?: string;
    text: string;
  }) => Promise<MaintenanceSetResult>;
}
