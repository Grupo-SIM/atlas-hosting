/** Tipos e opções da tela Admin → Histórico dos posts, sem acesso ao banco (o componente de cliente importa daqui). */

export type HistoryPeriod = "hoje" | "7d" | "30d";
export const HISTORY_PERIODS: { label: string; value: HistoryPeriod }[] = [
  { label: "Hoje", value: "hoje" },
  { label: "Últimos 7 dias", value: "7d" },
  { label: "Últimos 30 dias", value: "30d" },
];

export interface HistoryEvent {
  action: string;
  /** ISO, para ordenar e comparar. */
  at: string;
  /** `04/12/2026`. */
  day: string;
  detail: Record<string, unknown>;
  id: string;
  postId: string | null;
  siteId: string;
  slug: string | null;
  /** `16:51:03`, horário de Brasília. */
  time: string;
  title: string | null;
  user: { email: string; key: string; name: string; role: string };
  weekday: string;
}

export interface HistorySite {
  id: string;
  label: string;
}

export interface PostHistory {
  /** Endereços que existem hoje no site escolhido (vazio em "Todos os sites"). */
  current: { slug: string; title: string }[];
  events: HistoryEvent[];
  /** Mais de `LIMIT` registros no período: a lista mostra só os mais novos. */
  truncated: boolean;
  sites: HistorySite[];
}
