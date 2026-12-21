/**
 * Tamanhos de tela do canvas: cada aparelho (computador, tablet, celular) tem o **Padrão** (o de sempre: no
 * computador a largura desta janela; no tablet 820 px; no celular 390 px), modelos conhecidos e uma largura
 * personalizada. A largura fica dentro da faixa do aparelho (a mesma das `@media` do site e dos ajustes "Só neste
 * aparelho"), senão o canvas mostraria o layout de outro aparelho.
 */

export type ScreenDevice = "desktop" | "mobile" | "tablet";

export interface ScreenPreset {
  /** Modelo ou tipo de tela (ex.: "iPhone 15 / 16"). */
  label: string;
  /** Largura em px de CSS, em pé no tablet e no celular. */
  width: number;
}

/** Faixa de largura de cada aparelho (igual a `DEVICE_MEDIA`: celular até 767, tablet até 1024). */
export const SCREEN_RANGE: Record<ScreenDevice, { max: number; min: number }> =
  {
    desktop: { max: 3840, min: 1025 },
    mobile: { max: 767, min: 280 },
    tablet: { max: 1024, min: 768 },
  };

/** Padrão do tablet e do celular (o de sempre); o do computador é a largura da janela. */
export const DEFAULT_WIDTH = { mobile: 390, tablet: 820 } as const;

export const SCREEN_PRESETS: Record<ScreenDevice, ScreenPreset[]> = {
  desktop: [
    { label: "Notebook HD", width: 1280 },
    { label: "Notebook comum", width: 1366 },
    { label: "MacBook Air 13″", width: 1470 },
    { label: "MacBook Pro 14″", width: 1512 },
    { label: "Notebook 15″ (Windows)", width: 1536 },
    { label: "MacBook Pro 16″", width: 1728 },
    { label: "Monitor Full HD", width: 1920 },
    { label: "Monitor 2K", width: 2560 },
  ],
  mobile: [
    { label: "Galaxy S23 / S24", width: 360 },
    { label: "iPhone SE", width: 375 },
    { label: "iPhone 12 / 13 / 14", width: 390 },
    { label: "iPhone 15 / 16", width: 393 },
    { label: "iPhone 16 Pro", width: 402 },
    { label: "Galaxy A51 / Pixel 7 / 8", width: 412 },
    { label: "iPhone Pro Max / Plus", width: 430 },
  ],
  tablet: [
    { label: "Galaxy Tab S9 / A9+", width: 800 },
    { label: "iPad (9ª geração)", width: 810 },
    { label: "iPad Air / iPad (10ª geração)", width: 820 },
    { label: "iPad Pro 11″", width: 834 },
    { label: "Surface Pro", width: 912 },
    { label: "iPad Pro 12,9″", width: 1024 },
  ],
};

/** Largura escolhida por aparelho; sem a chave, o Padrão. */
export type ScreenSizes = Partial<Record<ScreenDevice, number>>;

export const SCREEN_SIZES_KEY = "sbe-screen-sizes";

/** Leva a largura para dentro da faixa do aparelho (inteira). */
export function clampWidth(device: ScreenDevice, width: number): number {
  const { max, min } = SCREEN_RANGE[device];
  return Math.min(max, Math.max(min, Math.round(width)));
}

/** Lê o que ficou guardado no navegador, descartando o que não for uma largura válida do aparelho. */
export function readScreenSizes(raw: string | null): ScreenSizes {
  if (!raw) return {};
  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch {
    return {};
  }
  if (!data || typeof data !== "object") return {};
  const out: ScreenSizes = {};
  for (const device of ["desktop", "tablet", "mobile"] as const) {
    const w = (data as Record<string, unknown>)[device];
    if (typeof w === "number" && Number.isFinite(w))
      out[device] = clampWidth(device, w);
  }
  return out;
}

/** Largura do canvas: a escolhida ou o Padrão (`windowWidth` é o do computador). */
export function screenWidth(
  device: ScreenDevice,
  sizes: ScreenSizes,
  windowWidth: number
): number {
  return (
    sizes[device] ??
    (device === "desktop" ? windowWidth : DEFAULT_WIDTH[device])
  );
}

/** Nome do tamanho atual: o modelo da lista, "Padrão" ou "Personalizado". */
export function screenLabel(device: ScreenDevice, sizes: ScreenSizes): string {
  const w = sizes[device];
  if (w === undefined) return "Padrão";
  return (
    SCREEN_PRESETS[device].find(p => p.width === w)?.label ?? "Personalizado"
  );
}
