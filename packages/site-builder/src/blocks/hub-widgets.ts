/**
 * Dados automáticos do bloco "Economia, agenda e horóscopo" (`hubWidgets`, Portal), de APIs públicas:
 * - Economia: AwesomeAPI (`economia.awesomeapi.com.br`, cotações do dólar, euro e bitcoin, sem chave);
 * - Agenda: placar público da ESPN (`site.api.espn.com`, jogos do dia por liga, sem chave);
 * - Horóscopo: freehoroscopeapi.com (em inglês), traduzido pelo MyMemory.
 * O Atlas busca e guarda em cache (`/api/site-builder/widgets`); esta parte é pura (sem rede): as listas de signos e
 * ligas e a leitura das respostas.
 */

export interface WidgetsEconomy {
  /** Variação do dólar no dia, em % (positivo = subiu). */
  change: number;
  headline: string;
  rows: { label: string; value: string }[];
  sub: string;
}

export interface WidgetsGame {
  league: string;
  live: boolean;
  match: string;
}

export interface WidgetsData {
  agenda?: { games: WidgetsGame[] };
  at: string;
  economia?: WidgetsEconomy;
  horoscopo?: { dates: string; sign: string; text: string };
}

export const SIGNS = [
  { dates: "21/03 a 19/04", en: "aries", label: "Áries", value: "aries" },
  { dates: "20/04 a 20/05", en: "taurus", label: "Touro", value: "touro" },
  { dates: "21/05 a 20/06", en: "gemini", label: "Gêmeos", value: "gemeos" },
  { dates: "21/06 a 22/07", en: "cancer", label: "Câncer", value: "cancer" },
  { dates: "23/07 a 22/08", en: "leo", label: "Leão", value: "leao" },
  { dates: "23/08 a 22/09", en: "virgo", label: "Virgem", value: "virgem" },
  { dates: "23/09 a 22/10", en: "libra", label: "Libra", value: "libra" },
  {
    dates: "23/10 a 21/11",
    en: "scorpio",
    label: "Escorpião",
    value: "escorpiao",
  },
  {
    dates: "22/11 a 21/12",
    en: "sagittarius",
    label: "Sagitário",
    value: "sagitario",
  },
  {
    dates: "22/12 a 19/01",
    en: "capricorn",
    label: "Capricórnio",
    value: "capricornio",
  },
  {
    dates: "20/01 a 18/02",
    en: "aquarius",
    label: "Aquário",
    value: "aquario",
  },
  { dates: "19/02 a 20/03", en: "pisces", label: "Peixes", value: "peixes" },
] as const;

export type SignValue = (typeof SIGNS)[number]["value"];

/** Ligas do placar da ESPN que a agenda pode mostrar (código da ESPN → nome). */
export const LEAGUES = [
  { label: "Brasileirão Série A", value: "bra.1" },
  { label: "Brasileirão Série B", value: "bra.2" },
  { label: "Copa do Brasil", value: "bra.copa_do_brazil" },
  { label: "Libertadores", value: "conmebol.libertadores" },
  { label: "Premier League", value: "eng.1" },
  { label: "La Liga", value: "esp.1" },
  { label: "Champions League", value: "uefa.champions" },
] as const;

export const isSign = (v: string): v is SignValue =>
  SIGNS.some(s => s.value === v);
export const isLeague = (v: string) => LEAGUES.some(l => l.value === v);

/** "R$ 5,57" (até 2 casas; valores grandes, como o bitcoin, sem centavos). */
export function brl(n: number): string {
  if (!Number.isFinite(n)) return "";
  return n.toLocaleString("pt-BR", {
    currency: "BRL",
    maximumFractionDigits: n >= 1000 ? 0 : 2,
    minimumFractionDigits: n >= 1000 ? 0 : 2,
    style: "currency",
  });
}

/** "▲ +0,21%" / "▼ −0,75%". */
export function pctLabel(change: number): string {
  const v = Math.abs(change).toLocaleString("pt-BR", {
    maximumFractionDigits: 2,
    minimumFractionDigits: 2,
  });
  return change < 0 ? `▼ −${v}%` : `▲ +${v}%`;
}

const num = (v: unknown) => Number.parseFloat(String(v ?? ""));

/** Resposta da AwesomeAPI (`/json/last/USD-BRL,EUR-BRL,BTC-BRL`) → o card de Economia. */
export function parseEconomy(json: unknown): WidgetsEconomy | undefined {
  const d = (json ?? {}) as Record<string, Record<string, unknown> | undefined>;
  const usd = d.USDBRL;
  const bid = num(usd?.bid);
  if (!(usd && Number.isFinite(bid))) return undefined;
  const rows = [
    ["Dólar comercial", d.USDBRL],
    ["Euro", d.EURBRL],
    ["Bitcoin", d.BTCBRL],
  ]
    .map(([label, q]) => ({
      label: label as string,
      value: brl(num((q as Record<string, unknown> | undefined)?.bid)),
    }))
    .filter(r => r.value);
  return {
    change: num(usd.pctChange) || 0,
    headline: "Dólar hoje",
    rows,
    sub: brl(bid),
  };
}

interface EspnCompetitor {
  homeAway?: string;
  score?: string;
  team?: { abbreviation?: string; shortDisplayName?: string };
}

/** Placar da ESPN (`/sports/soccer/<liga>/scoreboard`) → jogos do dia; horário em Brasília antes de começar. */
export function parseScoreboard(json: unknown, league: string): WidgetsGame[] {
  const events = ((json ?? {}) as { events?: unknown[] }).events ?? [];
  return events.flatMap(raw => {
    const e = raw as {
      competitions?: { competitors?: EspnCompetitor[] }[];
      date?: string;
      status?: { type?: { state?: string } };
    };
    const teams = e.competitions?.[0]?.competitors ?? [];
    const home = teams.find(t => t.homeAway === "home") ?? teams[0];
    const away = teams.find(t => t.homeAway === "away") ?? teams[1];
    const name = (t?: EspnCompetitor) =>
      t?.team?.abbreviation || t?.team?.shortDisplayName || "";
    if (!(name(home) && name(away))) return [];
    const state = e.status?.type?.state;
    const time = e.date
      ? new Date(e.date).toLocaleTimeString("pt-BR", {
          hour: "2-digit",
          minute: "2-digit",
          timeZone: "America/Sao_Paulo",
        })
      : "";
    const match =
      state === "pre"
        ? `${name(home)} × ${name(away)}${time ? ` · ${time}` : ""}`
        : `${name(home)} ${home?.score ?? 0} × ${away?.score ?? 0} ${name(away)}`;
    return [{ league, live: state === "in", match }];
  });
}

/** Texto do horóscopo (`{ data: { horoscope } }` da freehoroscopeapi.com), ainda em inglês. */
export function parseHoroscope(json: unknown): string {
  const text = (json as { data?: { horoscope?: unknown } } | null)?.data
    ?.horoscope;
  return typeof text === "string" ? text.trim() : "";
}

/** Corta o texto em pedaços de até `max` letras, nas frases (o tradutor aceita até ~500 por vez). */
export function chunkText(text: string, max = 450): string[] {
  const sentences = text.match(/[^.!?]+[.!?]*\s*/g) ?? [text];
  const out: string[] = [];
  let cur = "";
  for (const s of sentences) {
    if (cur && (cur + s).length > max) {
      out.push(cur.trim());
      cur = "";
    }
    cur += s.length > max ? s.slice(0, max) : s;
  }
  if (cur.trim()) out.push(cur.trim());
  return out;
}

/** Guardado há mais de 10 min, ou com outro signo ou ligas: o editor busca de novo. */
export function widgetsStale(
  feed: (Partial<WidgetsData> & { key?: string }) | undefined,
  key: string,
  now = Date.now()
): boolean {
  if (!feed || feed.key !== key) return true;
  const at = Date.parse(feed.at ?? "");
  return Number.isNaN(at) || now - at > 10 * 60 * 1000;
}
