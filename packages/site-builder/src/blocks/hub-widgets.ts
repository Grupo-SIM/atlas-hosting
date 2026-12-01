/**
 * Dados automáticos do bloco "Economia, agenda e horóscopo" (`hubWidgets`, Portal), de APIs públicas:
 * - Economia: Ibovespa do Yahoo Finance (`query1.finance.yahoo.com/v8/finance/chart/^BVSP`, sem chave) e dólar e euro
 *   comerciais da AwesomeAPI (`economia.awesomeapi.com.br`, sem chave);
 * - Agenda: placar público da ESPN (`site.api.espn.com`, jogos do dia por liga, sem chave), com o escudo de cada time
 *   (`team.logo`, redimensionado pelo CDN da ESPN);
 * - Horóscopo: freehoroscopeapi.com (em inglês), traduzido pelo MyMemory.
 * O Atlas busca e guarda em cache (`/api/site-builder/widgets`); esta parte é pura (sem rede): as listas de signos e
 * ligas e a leitura das respostas.
 */

export interface WidgetsEconomy {
  /** Variação do destaque no dia, em % (positivo = subiu). */
  change: number;
  /** "Ibovespa" (ou "Dólar hoje", quando o Yahoo não respondeu). */
  headline: string;
  /** Moedas com o valor de compra. */
  rows: { label: string; value: string }[];
  /** "fonte: Yahoo Finance · AwesomeAPI" — só as fontes que responderam. */
  source?: string;
  /** "178.348 pts (+1.775,89)". */
  sub: string;
  /** "atualizado 30/11/2026 18h00" (Brasília). */
  updated?: string;
}

export interface WidgetsTeam {
  /** Escudo (ou bandeira) do time; vazio quando a fonte não manda. */
  logo?: string;
  name: string;
}

export interface WidgetsGame {
  away?: WidgetsTeam;
  /** O meio da linha: o placar ("5 × 0") ou, antes do jogo, o horário de Brasília ("19:30"). */
  center?: string;
  home?: WidgetsTeam;
  league: string;
  live: boolean;
  /** O jogo numa linha só ("CAM 2 × 1 BAH"), para quem não tem os times separados. */
  match: string;
}

export interface WidgetsHoroscope {
  dates: string;
  /** Nome do signo em português ("Leão"). */
  sign: string;
  /** "fonte: …" do rodapé. */
  source?: string;
  text: string;
  /** O signo (`SIGNS[].value`), para marcar o ícone na grade. */
  value?: string;
}

export interface WidgetsData {
  agenda?: { games: WidgetsGame[] };
  at: string;
  economia?: WidgetsEconomy;
  horoscopo?: WidgetsHoroscope;
}

export const SIGNS = [
  {
    dates: "21/03 a 19/04",
    en: "aries",
    label: "Áries",
    symbol: "♈\ufe0e",
    value: "aries",
  },
  {
    dates: "20/04 a 20/05",
    en: "taurus",
    label: "Touro",
    symbol: "♉\ufe0e",
    value: "touro",
  },
  {
    dates: "21/05 a 20/06",
    en: "gemini",
    label: "Gêmeos",
    symbol: "♊\ufe0e",
    value: "gemeos",
  },
  {
    dates: "21/06 a 22/07",
    en: "cancer",
    label: "Câncer",
    symbol: "♋\ufe0e",
    value: "cancer",
  },
  {
    dates: "23/07 a 22/08",
    en: "leo",
    label: "Leão",
    symbol: "♌\ufe0e",
    value: "leao",
  },
  {
    dates: "23/08 a 22/09",
    en: "virgo",
    label: "Virgem",
    symbol: "♍\ufe0e",
    value: "virgem",
  },
  {
    dates: "23/09 a 22/10",
    en: "libra",
    label: "Libra",
    symbol: "♎\ufe0e",
    value: "libra",
  },
  {
    dates: "23/10 a 21/11",
    en: "scorpio",
    label: "Escorpião",
    symbol: "♏\ufe0e",
    value: "escorpiao",
  },
  {
    dates: "22/11 a 21/12",
    en: "sagittarius",
    label: "Sagitário",
    symbol: "♐\ufe0e",
    value: "sagitario",
  },
  {
    dates: "22/12 a 19/01",
    en: "capricorn",
    label: "Capricórnio",
    symbol: "♑\ufe0e",
    value: "capricornio",
  },
  {
    dates: "20/01 a 18/02",
    en: "aquarius",
    label: "Aquário",
    symbol: "♒\ufe0e",
    value: "aquario",
  },
  {
    dates: "19/02 a 20/03",
    en: "pisces",
    label: "Peixes",
    symbol: "♓\ufe0e",
    value: "peixes",
  },
] as const;

/** O signo pelo valor ou pelo nome digitado ("Leão", "leao"). */
export function findSign(v: string) {
  const key = v
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim()
    .toLowerCase();
  return SIGNS.find(s => s.value === key);
}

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

/** "▲ 1,08%" / "▼ 0,75%" (a seta já diz se subiu ou caiu). */
export function pctLabel(change: number): string {
  const v = Math.abs(change).toLocaleString("pt-BR", {
    maximumFractionDigits: 2,
    minimumFractionDigits: 2,
  });
  return change < 0 ? `▼ ${v}%` : `▲ ${v}%`;
}

const num = (v: unknown) => Number.parseFloat(String(v ?? ""));

const fmt = (n: number, digits: number) =>
  n.toLocaleString("pt-BR", {
    maximumFractionDigits: digits,
    minimumFractionDigits: digits,
  });

/** "R$ 5,568" — cotação de moeda com 3 casas, como nos portais. */
const quote = (n: number) => (Number.isFinite(n) ? `R$ ${fmt(n, 3)}` : "");

/** "atualizado 30/11/2026 18h00", em Brasília. */
export function updatedLabel(ms: number): string {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat("pt-BR", {
      day: "2-digit",
      hour: "2-digit",
      hourCycle: "h23",
      minute: "2-digit",
      month: "2-digit",
      timeZone: "America/Sao_Paulo",
      year: "numeric",
    })
      .formatToParts(new Date(ms))
      .map(p => [p.type, p.value])
  );
  return `atualizado ${parts.day}/${parts.month}/${parts.year} ${parts.hour}h${parts.minute}`;
}

/** Gráfico do Yahoo Finance (`/v8/finance/chart/^BVSP`) → pontos, variação no dia e hora do último negócio. */
export function parseIbovespa(
  json: unknown
): { change: number; diff: number; points: number; time: number } | undefined {
  const meta = (
    json as {
      chart?: { result?: { meta?: Record<string, unknown> }[] };
    } | null
  )?.chart?.result?.[0]?.meta;
  const points = num(meta?.regularMarketPrice);
  const prev = num(meta?.chartPreviousClose ?? meta?.previousClose);
  if (!(Number.isFinite(points) && Number.isFinite(prev) && prev > 0))
    return undefined;
  const diff = points - prev;
  return {
    change: (diff / prev) * 100,
    diff,
    points,
    time: (num(meta?.regularMarketTime) || 0) * 1000,
  };
}

/**
 * O card de Economia, como nos portais: Ibovespa em destaque (pontos, variação em pontos e em %), dólar e euro
 * comerciais com o valor de compra, a hora da atualização e as fontes. `currencies` é a resposta da AwesomeAPI
 * (`/json/last/USD-BRL,EUR-BRL`); `ibovespa`, a do Yahoo Finance. Sem o Yahoo, o dólar vai para o destaque.
 */
export function parseEconomy(
  currencies: unknown,
  ibovespa?: unknown
): WidgetsEconomy | undefined {
  const d = (currencies ?? {}) as Record<
    string,
    Record<string, unknown> | undefined
  >;
  const usd = d.USDBRL;
  const bid = num(usd?.bid);
  const hasUsd = Boolean(usd) && Number.isFinite(bid);
  const ibov = parseIbovespa(ibovespa);
  if (!(hasUsd || ibov)) return undefined;
  const rows = [
    ["Dólar Comercial", d.USDBRL],
    ["Euro Comercial", d.EURBRL],
  ]
    .map(([label, q]) => ({
      label: label as string,
      value: quote(num((q as Record<string, unknown> | undefined)?.bid)),
    }))
    .filter(r => r.value);
  const times = [
    ibov?.time ?? 0,
    hasUsd ? (num(usd?.timestamp) || 0) * 1000 : 0,
  ].filter(t => t > 0);
  const sources = [
    ibov ? "Yahoo Finance" : "",
    rows.length ? "AwesomeAPI" : "",
  ].filter(Boolean);
  const head = ibov
    ? {
        change: ibov.change,
        headline: "Ibovespa",
        sub: `${fmt(ibov.points, 0)} pts (${ibov.diff < 0 ? "−" : "+"}${fmt(Math.abs(ibov.diff), 2)})`,
      }
    : {
        change: num(usd?.pctChange) || 0,
        headline: "Dólar hoje",
        sub: quote(bid),
      };
  return {
    ...head,
    rows,
    source: `fonte: ${sources.join(" · ")}`,
    ...(times.length ? { updated: updatedLabel(Math.max(...times)) } : {}),
  };
}

interface EspnCompetitor {
  homeAway?: string;
  score?: string;
  team?: { abbreviation?: string; logo?: string; shortDisplayName?: string };
}

/** Escudo da ESPN em 64px (o original tem 500px), pelo redimensionador do próprio CDN. */
export function espnLogo(url?: string): string {
  if (!url) return "";
  const m = url.match(/^https:\/\/a\.espncdn\.com(\/i\/[^?]+\.png)$/);
  return m ? `https://a.espncdn.com/combiner/i?img=${m[1]}&h=64&w=64` : url;
}

/**
 * Um jogo digitado à mão ("FOR 0 × 0 ACG", "SAO × CAP · 19:00") separado em mandante, meio e visitante, para o card
 * desenhar como os automáticos. Texto em outro formato: `undefined` (o card mostra a linha como está).
 */
export function splitMatch(
  match: string
): { away: string; center: string; home: string } | undefined {
  const score = match.match(/^\s*(.+?)\s+(\d+)\s*[×xX]\s*(\d+)\s+(.+?)\s*$/);
  if (score)
    return {
      away: score[4],
      center: `${score[2]} × ${score[3]}`,
      home: score[1],
    };
  const pre = match.match(
    /^\s*(.+?)\s+[×xX]\s+(.+?)(?:\s*·\s*(\d{1,2}[:h]\d{2}))?\s*$/
  );
  return pre
    ? { away: pre[2], center: pre[3] ?? "×", home: pre[1] }
    : undefined;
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
    const center =
      state === "pre"
        ? time || "×"
        : `${home?.score ?? 0} × ${away?.score ?? 0}`;
    const match =
      state === "pre"
        ? `${name(home)} × ${name(away)}${time ? ` · ${time}` : ""}`
        : `${name(home)} ${center} ${name(away)}`;
    const team = (t?: EspnCompetitor): WidgetsTeam => ({
      logo: espnLogo(t?.team?.logo),
      name: name(t),
    });
    return [
      {
        away: team(away),
        center,
        home: team(home),
        league,
        live: state === "in",
        match,
      },
    ];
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
