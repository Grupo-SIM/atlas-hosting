import {
  type Block,
  chunkText,
  isLeague,
  isSign,
  LEAGUES,
  parseEconomy,
  parseHoroscope,
  parseScoreboard,
  SIGNS,
  type Site,
  type WidgetsData,
} from "@repo/site-builder";

/**
 * Dados do bloco "Economia, agenda e horóscopo" (Portal) de APIs públicas, com cache em memória — os sites publicados
 * pedem a cada visita, e as APIs gratuitas têm limite:
 * - economia: Ibovespa do Yahoo Finance + dólar e euro da AwesomeAPI, 5 min (uma das duas basta);
 * - jogos do dia: placar da ESPN por liga (data de Brasília), 2 min;
 * - horóscopo: freehoroscopeapi.com (inglês) + tradução do MyMemory, uma vez por signo por dia (a grade de signos do
 *   site pede cada um quando clicado). Se o tradutor recusar (limite diário), sai o texto em inglês e ele só é
 *   tentado de novo depois de 30 min.
 * Falha numa fonte: devolve o último valor bom dela (ou nada) e as outras seguem.
 */
const CURRENCIES_URL =
  "https://economia.awesomeapi.com.br/json/last/USD-BRL,EUR-BRL";
const IBOVESPA_URL =
  "https://query1.finance.yahoo.com/v8/finance/chart/%5EBVSP?interval=1d&range=1d";
/** O Yahoo recusa pedidos sem User-Agent de navegador. */
const BROWSER_UA =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36";
const scoreboardUrl = (league: string, day: string) =>
  `https://site.api.espn.com/apis/site/v2/sports/soccer/${league}/scoreboard?dates=${day}`;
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
    headers: { Accept: "application/json", ...headers },
    redirect: "follow",
    signal: AbortSignal.timeout(8000),
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.json();
}

/** Data de hoje em Brasília, como a ESPN quer (AAAAMMDD). */
const todaySp = () =>
  new Intl.DateTimeFormat("en-CA", {
    day: "2-digit",
    month: "2-digit",
    timeZone: "America/Sao_Paulo",
    year: "numeric",
  })
    .format(new Date())
    .replaceAll("-", "");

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
  const leagues = (
    query.leagues.filter(isLeague).length
      ? query.leagues.filter(isLeague)
      : ["bra.1"]
  ).slice(0, 3);
  const day = todaySp();
  const [economia, lists, horo] = await Promise.all([
    cached("economia", 5 * 60_000, async () => {
      const [currencies, ibovespa] = await Promise.all([
        getJson(CURRENCIES_URL).catch(() => null),
        getJson(IBOVESPA_URL, { "User-Agent": BROWSER_UA }).catch(() => null),
      ]);
      const eco = parseEconomy(currencies, ibovespa);
      if (!eco) throw new Error("cotação sem dados");
      return eco;
    }),
    Promise.all(
      leagues.map(league =>
        cached(`jogos:${league}:${day}`, 2 * 60_000, async () =>
          parseScoreboard(
            await getJson(scoreboardUrl(league, day)),
            LEAGUES.find(l => l.value === league)?.label ?? league
          )
        )
      )
    ),
    (async () => {
      const en = await cached(
        `horoscopo-en:${sign.value}:${day}`,
        24 * 60 * 60_000,
        async () => {
          const text = parseHoroscope(await getJson(horoscopeUrl(sign.en)));
          if (!text) throw new Error("horóscopo vazio");
          return text;
        }
      );
      if (!en) return undefined;
      const pt = await cached(
        `horoscopo:${sign.value}:${day}`,
        24 * 60 * 60_000,
        () => translate(en)
      );
      return pt
        ? {
            source: "fonte: Free Horoscope API · tradução automática",
            text: pt,
          }
        : { source: "fonte: Free Horoscope API", text: en };
    })(),
  ]);
  const games = lists.filter(l => l !== undefined);
  return {
    ...(games.length ? { agenda: { games: games.flat() } } : {}),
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

/** Parâmetros válidos da rota (signo e até 3 ligas). */
export function widgetsQuery(params: URLSearchParams) {
  const sign = params.get("sign") ?? "";
  return {
    leagues: (params.get("leagues") ?? "")
      .split(",")
      .map(l => l.trim())
      .filter(isLeague)
      .slice(0, 3),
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
    if (block.type !== "hubWidgets" || block.props.auto !== "yes") continue;
    const query = {
      leagues: Array.isArray(block.props.leagues)
        ? (block.props.leagues as string[])
        : [],
      sign: String(block.props.sign ?? "aries"),
    };
    try {
      const data = await loadWidgets(query);
      const key = `${query.sign}|${(query.leagues.length ? query.leagues : ["bra.1"]).join(",")}`;
      block.props = {
        ...block.props,
        feed: { ...(block.props.feed as object), ...data, key },
      };
    } catch (error) {
      console.warn("[widgets] não atualizou antes de publicar:", error);
    }
  }
  return next;
}
