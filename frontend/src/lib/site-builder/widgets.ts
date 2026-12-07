import {
  agendaLeagues,
  type Block,
  chunkText,
  horoscopeDate,
  horoscopeLink,
  isLeague,
  isSign,
  LEAGUES,
  parseEconomy,
  parseHoroscope,
  parseScoreboard,
  pickGames,
  SIGNS,
  type Site,
  spDay,
  type WidgetsData,
  widgetsKey,
  yahooCurrencies,
} from "@repo/site-builder";

/**
 * Dados do bloco "Economia, agenda e horóscopo" (Portal) de APIs públicas, com cache em memória — os sites publicados
 * pedem a cada visita, e as APIs gratuitas têm limite:
 * - economia: Ibovespa do Yahoo Finance (com o gráfico do dia), 1 min, + dólar, euro, libra e bitcoin da AwesomeAPI,
 *   10 min (uma das duas basta). A AwesomeAPI tem cota por IP: com 429 ela fica 30 min em pausa e as moedas vêm do
 *   Yahoo Finance (`yahooCurrencies`);
 * - jogos: placar da ESPN por liga (`site.web.api.espn.com`; o `site.api.espn.com` recusa o IP do servidor com 403 e
 *   fica só de reserva), um dia por vez (a ESPN não aceita período no futebol): hoje (1 min) e, se não
 *   der 4 jogos, os próximos dias (10 min cada), até 6 dias à frente;
 * - horóscopo: freehoroscopeapi.com (inglês) + tradução do MyMemory, uma vez por signo por dia (a grade de signos do
 *   site pede cada um quando clicado). Se o tradutor recusar (limite diário), sai o texto em inglês e ele só é
 *   tentado de novo depois de 30 min.
 * Falha numa fonte: devolve o último valor bom dela (ou nada) e as outras seguem.
 */
const CURRENCIES_URL =
  "https://economia.awesomeapi.com.br/json/last/USD-BRL,EUR-BRL,GBP-BRL,BTC-BRL";
const IBOVESPA_URL =
  "https://query1.finance.yahoo.com/v8/finance/chart/%5EBVSP?interval=5m&range=1d";
/** Jogos que o card mostra; menos que isso hoje, completa com os próximos dias. */
const GAMES_WANTED = 4;
const DAYS_AHEAD = 6;
/** O Yahoo recusa pedidos sem User-Agent de navegador. */
const BROWSER_UA =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36";
/** Placar da ESPN: o `site.web` responde do servidor; o `site.api` (bloqueado para o IP do servidor) é a reserva. */
const scoreboardUrls = (league: string, day: string) =>
  ["site.web.api.espn.com", "site.api.espn.com"].map(
    host =>
      `https://${host}/apis/site/v2/sports/soccer/${league}/scoreboard?dates=${day}`
  );
const yahooChartUrl = (symbol: string) =>
  `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(symbol)}?interval=1d&range=1d`;
const horoscopeUrl = (sign: string) =>
  `https://freehoroscopeapi.com/api/v1/get-horoscope/daily?sign=${sign}&day=TODAY`;
const translateUrl = (text: string) =>
  `https://api.mymemory.translated.net/get?q=${encodeURIComponent(text)}&langpair=en|pt-BR`;

const cache = new Map<string, { at: number; value: unknown }>();

async function cached<T>(
  key: string,
  ttl: number,
  load: () => Promise<T>
): Promise<T | undefined> {
  const hit = cache.get(key);
  if (hit && Date.now() - hit.at < ttl) return hit.value as T;
  try {
    const value = await load();
    cache.set(key, { at: Date.now(), value });
    return value;
  } catch (error) {
    console.warn(`[widgets] ${key}:`, error);
    return hit?.value as T | undefined;
  }
}

async function getJson(
  url: string,
  headers: Record<string, string> = {}
): Promise<unknown> {
  const res = await fetch(url, {
    // ESPN (e o Yahoo) recusam pedidos sem User-Agent de navegador em alguns ambientes.
    headers: {
      Accept: "application/json",
      "User-Agent": BROWSER_UA,
      ...headers,
    },
    redirect: "follow",
    signal: AbortSignal.timeout(8000),
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.json();
}

/** Data de hoje em Brasília, como a ESPN quer (AAAAMMDD). */
const todaySp = (ahead = 0) =>
  new Intl.DateTimeFormat("en-CA", {
    day: "2-digit",
    month: "2-digit",
    timeZone: "America/Sao_Paulo",
    year: "numeric",
  })
    .format(new Date(Date.now() + ahead * 86_400_000))
    .replaceAll("-", "");

/** Até quando não chamar a AwesomeAPI (respondeu 429: cota do IP esgotada). */
let awesomePausedUntil = 0;

/** Moedas da AwesomeAPI; cota esgotada (429) → 30 min sem tentar. `null` quando não veio. */
async function awesomeCurrencies(): Promise<unknown | null> {
  if (Date.now() < awesomePausedUntil) return null;
  try {
    return await getJson(CURRENCIES_URL);
  } catch (error) {
    if (String(error).includes("HTTP 429")) {
      awesomePausedUntil = Date.now() + 30 * 60_000;
    }
    return null;
  }
}

/** Reserva: as mesmas moedas pelos gráficos do Yahoo Finance. */
async function yahooCurrencyQuotes(): Promise<unknown | null> {
  const [usd, eur, gbp, btcUsd] = await Promise.all(
    ["USDBRL=X", "EURBRL=X", "GBPBRL=X", "BTC-USD"].map(s =>
      getJson(yahooChartUrl(s)).catch(() => null)
    )
  );
  return yahooCurrencies({ btcUsd, eur, gbp, usd });
}

/** Moedas de quem responder primeiro (AwesomeAPI, senão Yahoo), com a fonte para o rodapé. */
async function loadCurrencies(): Promise<{ data: unknown; source: string }> {
  const awesome = await awesomeCurrencies();
  if ((awesome as { USDBRL?: unknown } | null)?.USDBRL) {
    return { data: awesome, source: "AwesomeAPI" };
  }
  const yahoo = await yahooCurrencyQuotes();
  if (yahoo) return { data: yahoo, source: "Yahoo Finance" };
  throw new Error("moedas sem dados");
}

/** Até quando não tentar traduzir (o MyMemory recusou, provavelmente pelo limite diário). */
let translatePausedUntil = 0;

async function translate(text: string): Promise<string> {
  if (Date.now() < translatePausedUntil) throw new Error("tradutor em pausa");
  const parts: string[] = [];
  for (const chunk of chunkText(text)) {
    const out = (await getJson(translateUrl(chunk))) as {
      responseData?: { translatedText?: string };
      responseStatus?: number;
    };
    const pt = out.responseData?.translatedText;
    if (out.responseStatus !== 200 || !pt) {
      translatePausedUntil = Date.now() + 30 * 60_000;
      throw new Error("tradução falhou");
    }
    parts.push(pt);
  }
  return parts.join(" ");
}

export async function loadWidgets(query: {
  leagues: string[];
  sign: string;
}): Promise<WidgetsData> {
  const sign = SIGNS.find(s => s.value === query.sign) ?? SIGNS[0];
  // Nenhuma marcada ("Todas") = todos os campeonatos da lista.
  const leagues = agendaLeagues(query.leagues).slice(0, LEAGUES.length);
  const day = todaySp();
  const todayIso = spDay(Date.now());
  /** Jogos de uma liga num dia (AAAAMMDD), com cache: hoje 1 min, outros dias 10 min. */
  const gamesOf = (league: string, date: string) =>
    cached(
      `jogos:${league}:${date}`,
      date === day ? 60_000 : 10 * 60_000,
      async () =>
        parseScoreboard(
          await (async () => {
            const [main, backup] = scoreboardUrls(league, date);
            try {
              return await getJson(main);
            } catch {
              return await getJson(backup);
            }
          })(),
          LEAGUES.find(l => l.value === league)?.label ?? league,
          todayIso
        )
    );
  const agenda = async () => {
    const lists = (await Promise.all(leagues.map(l => gamesOf(l, day)))).map(
      l => l ?? []
    );
    const todayCount = lists.flat().length;
    // Poucos jogos hoje: os próximos dias, um de cada vez, até completar.
    for (let ahead = 1; ahead <= DAYS_AHEAD; ahead++) {
      if (lists.flat().length >= GAMES_WANTED) break;
      const date = todaySp(ahead);
      const more = await Promise.all(leagues.map(l => gamesOf(l, date)));
      more.forEach((g, i) => {
        lists[i]?.push(...(g ?? []));
      });
    }
    return { games: pickGames(lists), today: todayCount > 0 };
  };
  const [economia, agendaData, horo] = await Promise.all([
    cached("economia", 60_000, async () => {
      const [currencies, ibovespa] = await Promise.all([
        // Moedas mudam devagar e a AwesomeAPI tem cota por IP: 10 min de cache só para elas.
        cached("moedas", 10 * 60_000, loadCurrencies),
        getJson(IBOVESPA_URL).catch(() => null),
      ]);
      const eco = parseEconomy(
        currencies?.data ?? null,
        ibovespa,
        currencies?.source
      );
      if (!eco) throw new Error("cotação sem dados");
      return eco;
    }),
    agenda().catch(() => undefined),
    (async () => {
      const en = await cached(
        `horoscopo-en:${sign.value}:${day}`,
        24 * 60 * 60_000,
        async () => {
          const json = await getJson(horoscopeUrl(sign.en));
          const text = parseHoroscope(json);
          if (!text) throw new Error("horóscopo vazio");
          return { date: horoscopeDate(json), text };
        }
      );
      if (!en) return undefined;
      const pt = await cached(
        `horoscopo:${sign.value}:${day}`,
        24 * 60 * 60_000,
        () => translate(en.text)
      );
      // Sem "fonte: …": no card do horóscopo o rodapé não aparece (a fonte fica só na economia). Sem `source`, o script
      // dos sites já publicados também limpa o rodapé que veio no HTML antigo.
      return {
        date: en.date,
        link: horoscopeLink(sign.value),
        text: pt ?? en.text,
      };
    })(),
  ]);
  return {
    ...(agendaData ? { agenda: agendaData } : {}),
    at: new Date().toISOString(),
    ...(economia ? { economia } : {}),
    ...(horo
      ? {
          horoscopo: {
            dates: sign.dates,
            sign: sign.label,
            value: sign.value,
            ...horo,
          },
        }
      : {}),
  };
}

/** Parâmetros válidos da rota (signo e as ligas da lista; nenhuma = todas). */
export function widgetsQuery(params: URLSearchParams) {
  const sign = params.get("sign") ?? "";
  return {
    leagues: (params.get("leagues") ?? "")
      .split(",")
      .map(l => l.trim())
      .filter(isLeague)
      .slice(0, LEAGUES.length),
    sign: isSign(sign) ? sign : "aries",
  };
}

function* everyBlock(site: Site): Generator<Block> {
  const walk = function* (blocks: Block[]): Generator<Block> {
    for (const b of blocks) {
      yield b;
      if (b.children) yield* walk(b.children);
    }
  };
  for (const root of [
    site.header,
    site.footer,
    site.postLayout,
    site.categoryLayout,
  ])
    yield* walk(root ?? []);
  for (const page of site.pages) yield* walk(page.blocks);
  for (const post of site.posts) yield* walk(post.blocks);
}

/** Antes de publicar: os blocos no automático saem com os dados de agora (o script do site atualiza ao abrir). */
export async function withFreshWidgets(site: Site): Promise<Site> {
  const next = structuredClone(site);
  for (const block of everyBlock(next)) {
    // "Faixa de jogos" no automático: os mesmos jogos (só a parte da agenda).
    const strip = block.type === "scoreStrip";
    if (!(block.type === "hubWidgets" || strip) || block.props.auto !== "yes")
      continue;
    const query = {
      leagues: Array.isArray(block.props.leagues)
        ? (block.props.leagues as string[])
        : [],
      sign: String(block.props.sign ?? "aries"),
    };
    try {
      const data = await loadWidgets(query);
      const key = widgetsKey(query.sign, query.leagues);
      block.props = {
        ...block.props,
        feed: strip
          ? { agenda: data.agenda, at: data.at, key }
          : { ...(block.props.feed as object), ...data, key },
      };
    } catch (error) {
      console.warn("[widgets] não atualizou antes de publicar:", error);
    }
  }
  return next;
}
