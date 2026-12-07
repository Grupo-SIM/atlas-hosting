/**
 * Dados automáticos do bloco "Economia, agenda e horóscopo" (`hubWidgets`, Portal), de APIs públicas:
 * - Economia: Ibovespa do Yahoo Finance (`query1.finance.yahoo.com/v8/finance/chart/^BVSP`, sem chave), com o gráfico
 *   do dia (5 em 5 min), e dólar, euro, libra e bitcoin da AwesomeAPI (`economia.awesomeapi.com.br`, sem chave) ou,
 *   quando ela não responde (cota esgotada), do Yahoo Finance (`yahooCurrencies`);
 * - Agenda: placar público da ESPN (`site.api.espn.com`, um dia por vez por liga, sem chave), com o escudo de cada time
 *   (`team.logo`, redimensionado pelo CDN da ESPN): os jogos de hoje e, faltando, os dos próximos dias;
 * - Horóscopo: freehoroscopeapi.com (em inglês, com a data), traduzido pelo MyMemory; "Leia a previsão completa" vai
 *   para a página do signo na Personare.
 * O Atlas busca e guarda em cache (`/api/site-builder/widgets`); esta parte é pura (sem rede): as listas de signos e
 * ligas e a leitura das respostas.
 */

export interface WidgetsEconomyRow {
  /** Variação no dia, em %. */
  change?: number;
  /** Símbolo do ícone ("US$", "€", "£", "BTC"; o ₿ falta em muitas fontes). */
  code?: string;
  label: string;
  value: string;
}

export interface WidgetsEconomy {
  /** Variação do destaque no dia, em % (positivo = subiu). */
  change: number;
  /** "Ibovespa" (ou "Dólar hoje", quando o Yahoo não respondeu). */
  headline: string;
  /** Moedas com o valor de compra e a variação do dia. */
  rows: WidgetsEconomyRow[];
  /** Gráfico do dia do destaque: os fechamentos de 5 em 5 min (no máximo 60 pontos). */
  spark?: number[];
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
  /** Jogo em andamento: o minuto ("67'", "Intervalo"). */
  clock?: string;
  /** Início, em ISO (para ordenar hoje e os próximos dias). */
  start?: string;
  /** Jogo de outro dia: "sáb 05/12" (hoje fica vazio). */
  when?: string;
  /** O meio da linha: o placar ("5 × 0") ou, antes do jogo, o horário de Brasília ("19:30"). */
  center?: string;
  home?: WidgetsTeam;
  league: string;
  live: boolean;
  /** O jogo numa linha só ("CAM 2 × 1 BAH"), para quem não tem os times separados. */
  match: string;
}

export interface WidgetsHoroscope {
  /** Dia da previsão: "terça, 02/12". */
  date?: string;
  dates: string;
  /** "Leia a previsão completa": a página do signo (Personare). */
  link?: string;
  /** Nome do signo em português ("Leão"). */
  sign: string;
  /** Não é mais enviado nem mostrado (o card do horóscopo não tem rodapé de fonte); só em dados salvos antigos. */
  source?: string;
  text: string;
  /** O signo (`SIGNS[].value`), para marcar o ícone na grade. */
  value?: string;
}

export interface WidgetsData {
  /** `today`: algum dos jogos é hoje (senão o título vira "Próximos jogos"). */
  agenda?: { games: WidgetsGame[]; today?: boolean };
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

/** Ligas da agenda: as marcadas (válidas); nenhuma marcada ("Todas") = todos os campeonatos da lista. */
export const agendaLeagues = (picked: readonly string[]): string[] => {
  const valid = picked.filter(isLeague);
  return valid.length ? valid : LEAGUES.map(l => l.value);
};

/** Chave do feed guardado no bloco (signo + ligas): mudou, o editor busca de novo (`widgetsStale`). */
export const widgetsKey = (sign: string, picked: readonly string[]) =>
  `${sign}|${agendaLeagues(picked).join(",")}`;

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

const WEEKDAYS = [
  "domingo",
  "segunda",
  "terça",
  "quarta",
  "quinta",
  "sexta",
  "sábado",
];

/** Dia "AAAA-MM-DD" em Brasília. */
export function spDay(ms: number): string {
  return new Intl.DateTimeFormat("en-CA", {
    day: "2-digit",
    month: "2-digit",
    timeZone: "America/Sao_Paulo",
    year: "numeric",
  }).format(new Date(ms));
}

/** "AAAA-MM-DD" → "terça, 02/12" (`short`: "ter 02/12"). */
export function dayLabel(day: string, short = false): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(day);
  if (!m) return "";
  const week =
    WEEKDAYS[new Date(Date.UTC(+m[1], +m[2] - 1, +m[3])).getUTCDay()] ?? "";
  return short
    ? `${week.slice(0, 3)} ${m[3]}/${m[2]}`
    : `${week}, ${m[3]}/${m[2]}`;
}

/** Página com a previsão completa do signo (Personare). */
export const horoscopeLink = (sign: string) =>
  `https://www.personare.com.br/horoscopo-do-dia/${sign}`;

/** No máximo `max` pontos, pegando de espaço em espaço (o último sempre entra). */
function thin(points: number[], max: number): number[] {
  if (points.length <= max) return points;
  const step = (points.length - 1) / (max - 1);
  return Array.from(
    { length: max },
    (_, i) => points[Math.round(i * step)] as number
  );
}

/** Gráfico do Yahoo Finance (`/v8/finance/chart/^BVSP`) → pontos, variação no dia, hora do último negócio e o gráfico. */
export function parseIbovespa(json: unknown):
  | {
      change: number;
      closes: number[];
      diff: number;
      points: number;
      time: number;
    }
  | undefined {
  const result = (
    json as {
      chart?: {
        result?: {
          indicators?: { quote?: { close?: (number | null)[] }[] };
          meta?: Record<string, unknown>;
        }[];
      };
    } | null
  )?.chart?.result?.[0];
  const meta = result?.meta;
  const points = num(meta?.regularMarketPrice);
  const prev = num(meta?.chartPreviousClose ?? meta?.previousClose);
  if (!(Number.isFinite(points) && Number.isFinite(prev) && prev > 0))
    return undefined;
  const diff = points - prev;
  const closes = (result?.indicators?.quote?.[0]?.close ?? []).filter(
    (v): v is number => typeof v === "number" && Number.isFinite(v)
  );
  return {
    change: (diff / prev) * 100,
    closes: thin(closes, 60),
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
  ibovespa?: unknown,
  /** Quem deu as moedas, para o rodapé ("AwesomeAPI" ou, na reserva, "Yahoo Finance"). */
  currencySource = "AwesomeAPI"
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
  const rows: WidgetsEconomyRow[] = (
    [
      ["Dólar Comercial", "US$", d.USDBRL],
      ["Euro", "€", d.EURBRL],
      ["Libra", "£", d.GBPBRL],
      ["Bitcoin", "BTC", d.BTCBRL],
    ] as const
  ).flatMap(([label, code, q]) => {
    const value = num(q?.bid);
    if (!Number.isFinite(value)) return [];
    const change = num(q?.pctChange);
    return [
      {
        ...(Number.isFinite(change) ? { change } : {}),
        code,
        label,
        // Bitcoin vale milhares: sem centavos.
        value: value >= 1000 ? `R$ ${fmt(value, 0)}` : quote(value),
      },
    ];
  });
  const times = [
    ibov?.time ?? 0,
    hasUsd ? (num(usd?.timestamp) || 0) * 1000 : 0,
  ].filter(t => t > 0);
  const sources = [
    ...new Set(
      [ibov ? "Yahoo Finance" : "", rows.length ? currencySource : ""].filter(
        Boolean
      )
    ),
  ];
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
    ...(ibov && ibov.closes.length > 1 ? { spark: ibov.closes } : {}),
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

/**
 * Placar da ESPN (`/sports/soccer/<liga>/scoreboard?dates=`) → jogos; horário de Brasília antes de começar, minuto
 * durante, placar depois. Jogo de outro dia que não `today` ("AAAA-MM-DD", Brasília) leva o dia ("sáb 05/12").
 */
export function parseScoreboard(
  json: unknown,
  league: string,
  today?: string
): WidgetsGame[] {
  const events = ((json ?? {}) as { events?: unknown[] }).events ?? [];
  return events.flatMap(raw => {
    const e = raw as {
      competitions?: { competitors?: EspnCompetitor[] }[];
      date?: string;
      status?: {
        displayClock?: string;
        type?: { shortDetail?: string; state?: string };
      };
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
    const day = e.date ? spDay(Date.parse(e.date)) : "";
    const live = state === "in";
    const detail = e.status?.type?.shortDetail ?? "";
    const clock = live
      ? /^HT$|half/i.test(detail)
        ? "Intervalo"
        : (e.status?.displayClock ?? "").replace(/\s+/g, "")
      : "";
    return [
      {
        away: team(away),
        center,
        ...(clock ? { clock } : {}),
        home: team(home),
        league,
        live,
        match,
        ...(e.date ? { start: e.date } : {}),
        ...(today && day && day !== today ? { when: dayLabel(day, true) } : {}),
      },
    ];
  });
}

/**
 * Os jogos do card: ao vivo primeiro, depois por horário (hoje antes dos próximos dias), até `max`. `lists` são as
 * ligas, cada uma já com os seus dias.
 */
export function pickGames(lists: WidgetsGame[][], max = 12): WidgetsGame[] {
  return lists
    .flat()
    .sort(
      (a, b) =>
        Number(b.live) - Number(a.live) ||
        (a.start ?? "").localeCompare(b.start ?? "")
    )
    .slice(0, max);
}

/** Data da previsão (`{ data: { date: "2026-12-02" } }`) → "terça, 02/12". */
export function horoscopeDate(json: unknown): string {
  const date = (json as { data?: { date?: unknown } } | null)?.data?.date;
  return typeof date === "string" ? dayLabel(date) : "";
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

/** Preço, fechamento anterior e hora (s) de um gráfico do Yahoo Finance (`/v8/finance/chart/<símbolo>`). */
function yahooQuote(
  json: unknown
): { prev: number; price: number; time: number } | null {
  const meta = (
    json as {
      chart?: { result?: { meta?: Record<string, unknown> }[] | null };
    }
  )?.chart?.result?.[0]?.meta;
  const price = num(meta?.regularMarketPrice);
  const prev = num(meta?.chartPreviousClose ?? meta?.previousClose);
  if (!(Number.isFinite(price) && price > 0)) return null;
  return { prev, price, time: num(meta?.regularMarketTime) || 0 };
}

/**
 * Reserva das moedas quando a AwesomeAPI não responde (cota esgotada para o IP do servidor): os gráficos do Yahoo
 * Finance de `USDBRL=X`, `EURBRL=X`, `GBPBRL=X` e `BTC-USD` (o bitcoin em reais = em dólar × dólar), no mesmo formato
 * da AwesomeAPI, para o `parseEconomy`. Sem o dólar, `null`.
 */
export function yahooCurrencies(charts: {
  btcUsd?: unknown;
  eur?: unknown;
  gbp?: unknown;
  usd?: unknown;
}): Record<
  string,
  { bid: string; pctChange: string; timestamp: string }
> | null {
  const usd = yahooQuote(charts.usd);
  if (!usd) return null;
  const row = (
    q: { prev: number; price: number; time: number },
    factor = 1
  ) => ({
    bid: String(q.price * factor),
    pctChange:
      Number.isFinite(q.prev) && q.prev > 0
        ? String((q.price / q.prev - 1) * 100)
        : "",
    timestamp: String(q.time),
  });
  const out: Record<
    string,
    { bid: string; pctChange: string; timestamp: string }
  > = {
    USDBRL: row(usd),
  };
  const eur = yahooQuote(charts.eur);
  if (eur) out.EURBRL = row(eur);
  const gbp = yahooQuote(charts.gbp);
  if (gbp) out.GBPBRL = row(gbp);
  const btc = yahooQuote(charts.btcUsd);
  if (btc) out.BTCBRL = row(btc, usd.price);
  return out;
}
