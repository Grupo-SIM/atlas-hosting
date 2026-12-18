import {
  findNetwork,
  SOCIAL_NETWORKS,
  type SocialNetwork,
  type StrokePart,
} from "./social-networks.js";

/**
 * Galeria de ícones dos botões da página de links (Linktree): as redes de `social-networks.ts` (Instagram, YouTube,
 * TikTok…) e mais ícones gerais de traço (Lucide, ISC) para o que não é rede — agenda, loja, documento, fotos,
 * localização. O painel mostra tudo numa grade com busca (campo `icon` do `FieldInput`); o valor guardado é o `id`.
 * Vazio = automático (a rede pelo endereço do link); `none` = sem ícone.
 */

const p = (d: string): StrokePart => ({ d, tag: "path" });
const c = (cx: number, cy: number, r: number): StrokePart => ({
  cx,
  cy,
  r,
  tag: "circle",
});
const rect = (
  x: number,
  y: number,
  width: number,
  height: number,
  rx = 2
): StrokePart => ({ height, rx, tag: "rect", width, x, y });

const line = (
  id: string,
  label: string,
  stroke: StrokePart[],
  aliases: string[] = []
): SocialNetwork => ({
  aliases,
  color: "#475569",
  hint: "https://...",
  hosts: [],
  id,
  label,
  on: "#ffffff",
  stroke,
});

/** Ícones gerais (não são redes): o que um salão, uma loja, um curso ou um artista põe nos botões. */
export const GENERAL_ICONS: SocialNetwork[] = [
  line(
    "agenda",
    "Agenda",
    [p("M8 2v4"), p("M16 2v4"), rect(3, 4, 18, 18), p("M3 10h18")],
    ["agendamento", "calendario", "data", "horario"]
  ),
  line(
    "documento",
    "Documento",
    [
      p("M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z"),
      p("M14 2v4a2 2 0 0 0 2 2h4"),
      p("M10 9H8"),
      p("M16 13H8"),
      p("M16 17H8"),
    ],
    ["procedimentos", "lista", "arquivo", "pdf"]
  ),
  line(
    "fotos",
    "Fotos",
    [
      rect(3, 3, 18, 18),
      c(9, 9, 2),
      p("m21 15-3.086-3.086a2 2 0 0 0-2.828 0L6 21"),
    ],
    ["imagem", "galeria", "resultados", "portfolio"]
  ),
  line(
    "camera",
    "Câmera",
    [
      p(
        "M14.5 4h-5L7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3l-2.5-3z"
      ),
      c(12, 13, 3),
    ],
    ["foto", "ensaio"]
  ),
  line(
    "video",
    "Vídeo",
    [
      p(
        "m16 13 5.223 3.482a.5.5 0 0 0 .777-.416V7.87a.5.5 0 0 0-.752-.432L16 10.5"
      ),
      rect(2, 6, 14, 12),
    ],
    ["filme", "aula", "live"]
  ),
  line(
    "play",
    "Play",
    [c(12, 12, 10), p("m10 8 6 4-6 4Z")],
    ["assistir", "player"]
  ),
  line(
    "musica",
    "Música",
    [p("M9 18V5l12-2v13"), c(6, 18, 3), c(18, 16, 3)],
    ["som", "musica", "album", "show"]
  ),
  line(
    "fone",
    "Fone de ouvido",
    [
      p(
        "M3 14h3a2 2 0 0 1 2 2v3a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-7a9 9 0 0 1 18 0v7a2 2 0 0 1-2 2h-1a2 2 0 0 1-2-2v-3a2 2 0 0 1 2-2h3"
      ),
    ],
    ["podcast", "audio", "ouvir"]
  ),
  line(
    "microfone",
    "Microfone",
    [
      p("M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3Z"),
      p("M19 10v2a7 7 0 0 1-14 0v-2"),
      p("M12 19v3"),
    ],
    ["mic", "podcast", "palestra"]
  ),
  line(
    "loja",
    "Loja",
    [
      p("M6 2 3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4Z"),
      p("M3 6h18"),
      p("M16 10a4 4 0 0 1-8 0"),
    ],
    ["shop", "sacola", "comprar", "produtos", "colecao"]
  ),
  line(
    "carrinho",
    "Carrinho",
    [
      c(8, 21, 1),
      c(19, 21, 1),
      p(
        "M2.05 2.05h2l2.66 12.42a2 2 0 0 0 2 1.58h9.78a2 2 0 0 0 1.95-1.57l1.65-7.43H5.12"
      ),
    ],
    ["compra", "pedido", "checkout"]
  ),
  line(
    "etiqueta",
    "Etiqueta",
    [
      p(
        "M12.586 2.586A2 2 0 0 0 11.172 2H4a2 2 0 0 0-2 2v7.172a2 2 0 0 0 .586 1.414l8.704 8.704a2.426 2.426 0 0 0 3.42 0l6.58-6.58a2.426 2.426 0 0 0 0-3.42z"
      ),
      c(7.5, 7.5, 0.5),
    ],
    ["preco", "promocao", "cupom", "desconto"]
  ),
  line(
    "presente",
    "Presente",
    [
      rect(3, 8, 18, 4, 1),
      p("M12 8v13"),
      p("M19 12v7a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2v-7"),
      p(
        "M7.5 8a2.5 2.5 0 0 1 0-5A4.8 8 0 0 1 12 8a4.8 8 0 0 1 4.5-5 2.5 2.5 0 0 1 0 5"
      ),
    ],
    ["brinde", "sorteio", "gift"]
  ),
  line(
    "ingresso",
    "Ingresso",
    [
      p(
        "M2 9a3 3 0 0 1 0 6v2a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-2a3 3 0 0 1 0-6V7a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2Z"
      ),
      p("M13 5v2"),
      p("M13 17v2"),
      p("M13 11v2"),
    ],
    ["ticket", "evento", "turne", "shows"]
  ),
  line(
    "livro",
    "Livro",
    [
      p("M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z"),
      p("M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z"),
    ],
    ["ebook", "leitura", "blog", "guia"]
  ),
  line(
    "curso",
    "Curso",
    [
      p(
        "M21.42 10.922a1 1 0 0 0-.019-1.838L12.83 5.18a2 2 0 0 0-1.66 0L2.6 9.08a1 1 0 0 0 0 1.832l8.57 3.908a2 2 0 0 0 1.66 0z"
      ),
      p("M22 10v6"),
      p("M6 12.5V16a6 3 0 0 0 12 0v-3.5"),
    ],
    ["formatura", "aula", "mentoria", "escola"]
  ),
  line(
    "maleta",
    "Trabalho",
    [p("M16 20V4a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16"), rect(2, 6, 20, 14)],
    ["maleta", "servicos", "empresa", "consultoria"]
  ),
  line(
    "casa",
    "Casa",
    [
      p("M15 21v-8a1 1 0 0 0-1-1h-4a1 1 0 0 0-1 1v8"),
      p(
        "M3 10a2 2 0 0 1 .709-1.528l7-5.999a2 2 0 0 1 2.582 0l7 5.999A2 2 0 0 1 21 10v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"
      ),
    ],
    ["inicio", "home", "imovel"]
  ),
  line(
    "pessoa",
    "Pessoa",
    [p("M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2"), c(12, 7, 4)],
    ["sobre", "perfil", "quem sou"]
  ),
  line(
    "conversa",
    "Conversa",
    [p("M7.9 20A9 9 0 1 0 4 16.1L2 22Z")],
    ["fale conosco", "chat", "mensagem", "contato"]
  ),
  line(
    "relogio",
    "Relógio",
    [p("M12 6v6l4 2"), c(12, 12, 10)],
    ["hora", "horario", "funcionamento"]
  ),
  line(
    "estrela",
    "Estrela",
    [
      p(
        "M11.53 2.3a.53.53 0 0 1 .95 0l2.31 4.68a2.12 2.12 0 0 0 1.6 1.16l5.17.76a.53.53 0 0 1 .29.9l-3.74 3.64a2.12 2.12 0 0 0-.61 1.88l.88 5.14a.53.53 0 0 1-.77.56l-4.62-2.43a2.12 2.12 0 0 0-1.97 0L6.4 21.01a.53.53 0 0 1-.77-.56l.88-5.14a2.12 2.12 0 0 0-.61-1.88L2.16 9.8a.53.53 0 0 1 .3-.9l5.16-.76a2.12 2.12 0 0 0 1.6-1.16z"
      ),
    ],
    ["avaliacoes", "depoimentos", "favorito", "destaque"]
  ),
  line(
    "coracao",
    "Coração",
    [
      p(
        "M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z"
      ),
    ],
    ["amor", "favoritos", "doacao", "saude"]
  ),
  line(
    "brilho",
    "Brilho",
    [
      p(
        "M9.94 15.5A2 2 0 0 0 8.5 14.06l-6.13-1.58a.5.5 0 0 1 0-.96L8.5 9.94A2 2 0 0 0 9.94 8.5l1.58-6.13a.5.5 0 0 1 .96 0L14.06 8.5A2 2 0 0 0 15.5 9.94l6.13 1.58a.5.5 0 0 1 0 .96L15.5 14.06a2 2 0 0 0-1.44 1.44l-1.58 6.13a.5.5 0 0 1-.96 0z"
      ),
    ],
    ["novidade", "beleza", "estetica", "magia"]
  ),
  line(
    "tesoura",
    "Tesoura",
    [
      c(6, 6, 3),
      p("M8.12 8.12 12 12"),
      p("M20 4 8.12 15.88"),
      c(6, 18, 3),
      p("M14.8 14.8 20 20"),
    ],
    ["salao", "cabelo", "barbearia", "corte"]
  ),
  line(
    "cafe",
    "Café",
    [
      p("M10 2v2"),
      p("M14 2v2"),
      p(
        "M16 8a1 1 0 0 1 1 1v8a4 4 0 0 1-4 4H7a4 4 0 0 1-4-4V9a1 1 0 0 1 1-1h14a4 4 0 1 1 0 8h-1"
      ),
      p("M6 2v2"),
    ],
    ["cafeteria", "restaurante", "cardapio", "menu"]
  ),
  line(
    "trofeu",
    "Troféu",
    [
      p("M6 9H4.5a2.5 2.5 0 0 1 0-5H6"),
      p("M18 9h1.5a2.5 2.5 0 0 0 0-5H18"),
      p("M4 22h16"),
      p("M10 14.66V17c0 .55-.47.98-.97 1.21C7.85 18.75 7 20.24 7 22"),
      p("M14 14.66V17c0 .55.47.98.97 1.21C16.15 18.75 17 20.24 17 22"),
      p("M18 2H6v7a6 6 0 0 0 12 0V2Z"),
    ],
    ["premio", "conquista", "campeonato"]
  ),
  line(
    "baixar",
    "Baixar",
    [
      p("M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"),
      p("m7 10 5 5 5-5"),
      p("M12 15V3"),
    ],
    ["download", "material", "gratis"]
  ),
  line(
    "seta",
    "Seta",
    [p("M7 7h10v10"), p("M7 17 17 7")],
    ["acessar", "abrir", "externo"]
  ),
];

/** Todos os ícones da galeria: as redes primeiro, depois os gerais. */
export const LINK_ICONS: SocialNetwork[] = [
  ...SOCIAL_NETWORKS,
  ...GENERAL_ICONS,
];

const BY_ID = new Map(LINK_ICONS.map(i => [i.id, i]));

/** Grupos da grade do painel. */
export const LINK_ICON_GROUPS: { icons: SocialNetwork[]; label: string }[] = [
  { icons: SOCIAL_NETWORKS, label: "Redes e contato" },
  { icons: GENERAL_ICONS, label: "Geral" },
];

/** Valor do campo para "sem ícone". */
export const NO_ICON = "none";

/**
 * O ícone a desenhar: o escolhido na galeria; vazio = automático (a rede reconhecida pelo endereço do link, ou nada);
 * `none` = sem ícone.
 */
export function linkIconFor(icon: string, url = ""): SocialNetwork | undefined {
  const id = icon.trim();
  if (id === NO_ICON) return undefined;
  if (id) return BY_ID.get(id) ?? findNetwork(id, url);
  return findNetwork(null, url);
}

const plain = (s: string) =>
  s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

/** Busca da galeria: pelo nome, pelos apelidos ("zap", "agendamento") ou pelo id. */
export function iconMatches(icon: SocialNetwork, query: string): boolean {
  const q = plain(query.trim());
  if (!q) return true;
  return [icon.id, icon.label, ...icon.aliases].some(k => plain(k).includes(q));
}
