/** Telas da prévia: a mesma largura padrão do canvas do editor (`screen-sizes.ts` do pacote). */
export const PREVIEW_SCREENS = {
  celular: { label: "Celular", width: 390 },
  computador: { label: "Computador", width: 0 },
  tablet: { label: "Tablet", width: 820 },
} as const;

export type PreviewScreen = keyof typeof PREVIEW_SCREENS;

type Raw = Record<string, string | string[] | undefined>;

/** `?tela=celular&largura=412` → a tela em que a prévia abre. Valor desconhecido = computador. */
export function previewScreen(raw: Raw): {
  screen: PreviewScreen;
  width?: number;
} {
  const screen =
    raw.tela === "celular" || raw.tela === "tablet" ? raw.tela : "computador";
  const width = Number(raw.largura);
  return {
    screen,
    ...(screen !== "computador" && width >= 280 && width <= 1024
      ? { width: Math.round(width) }
      : {}),
  };
}

/** Parâmetros da própria prévia: não vão para o site (busca, página…). */
const OWN = new Set(["embed", "largura", "tela", "v"]);

export const siteQuery = (raw: Raw): Record<string, string> =>
  Object.fromEntries(
    Object.entries(raw).flatMap(([k, v]) =>
      typeof v === "string" && !OWN.has(k) ? [[k, v]] : []
    )
  );

/**
 * O pedido veio de dentro do iframe da prévia? Pelo `?embed=1` ou pelo próprio navegador (`Sec-Fetch-Dest`): os links
 * do site não levam o `embed`, e sem isso a página seguinte abria com a barra da prévia dentro do celular.
 */
export const isEmbedded = (raw: Raw, headers: Headers): boolean =>
  raw.embed === "1" || headers.get("sec-fetch-dest") === "iframe";

/** `?v=` do endereço ou, num link clicado dentro do iframe, o da página de onde ele veio. */
export function previewVersion(raw: Raw, headers: Headers): string | undefined {
  if (typeof raw.v === "string") return raw.v;
  if (raw.embed === "1" || headers.get("sec-fetch-dest") !== "iframe")
    return undefined;
  try {
    return (
      new URL(headers.get("referer") ?? "").searchParams.get("v") ?? undefined
    );
  } catch {
    return undefined;
  }
}

/** Endereço do site sozinho para o iframe da prévia. */
export function frameSrc(base: string, path: string[], raw: Raw): string {
  const q = new URLSearchParams(siteQuery(raw));
  q.set("embed", "1");
  if (typeof raw.v === "string") q.set("v", raw.v);
  return `${base}${path.length ? `/${path.map(encodeURIComponent).join("/")}` : ""}?${q}`;
}
