/**
 * Ajustes por aparelho. O estilo de um bloco (`style`) e dos itens dele (`elStyles`) vale em todas as telas, e o
 * template continua se adaptando sozinho do computador ao celular. Por cima disso, `byDevice` guarda o que é só de
 * um aparelho (o modo "Só neste aparelho" do editor): as mesmas chaves, que valem só na faixa de largura dele e
 * vencem o estilo geral ali. Sem ajuste, nada muda.
 */
export type DeviceId = "desktop" | "mobile" | "tablet";

export const DEVICE_IDS: readonly DeviceId[] = ["desktop", "tablet", "mobile"];

export const isDeviceId = (v: unknown): v is DeviceId =>
  v === "desktop" || v === "tablet" || v === "mobile";

type StyleRecord = Record<string, string | number>;

/** O que um aparelho muda: estilo do bloco e/ou dos itens (caminhos como os de `elStyles`). */
export interface DeviceStyles {
  elStyles?: Record<string, StyleRecord>;
  style?: StyleRecord;
}

export type ByDevice = Partial<Record<DeviceId, DeviceStyles>>;

/**
 * Faixa de largura de cada aparelho (as dos templates: tablet até 1024px, celular até 767px). Sem sobreposição: o
 * ajuste do tablet não vale no celular, nem o do computador no tablet.
 */
export const DEVICE_MEDIA: Record<DeviceId, string> = {
  desktop: "(min-width:1025px)",
  mobile: "(max-width:767px)",
  tablet: "(min-width:768px) and (max-width:1024px)",
};

/** Nome do aparelho no texto ("Só no celular"). */
export const DEVICE_NAMES: Record<DeviceId, string> = {
  desktop: "computador",
  mobile: "celular",
  tablet: "tablet",
};

const some = <T extends object>(o: T | undefined): T | undefined =>
  o && Object.keys(o).length ? o : undefined;

/** O bloco como aparece no aparelho: o estilo geral com os ajustes dele por cima. Sem ajuste, o mesmo objeto. */
export function styleOnDevice<
  B extends {
    byDevice?: ByDevice;
    elStyles?: Record<string, StyleRecord>;
    style?: StyleRecord;
  },
>(block: B, device: DeviceId): B {
  const layer = block.byDevice?.[device];
  if (!(layer?.style || layer?.elStyles)) return block;
  const elStyles = { ...(block.elStyles ?? {}) };
  for (const [path, st] of Object.entries(layer.elStyles ?? {}))
    elStyles[path] = { ...(elStyles[path] ?? {}), ...st };
  return {
    ...block,
    elStyles: some(elStyles),
    style: some({ ...(block.style ?? {}), ...(layer.style ?? {}) }),
  };
}

/** O item (`path`; vazio = o bloco) tem ajuste só deste aparelho? */
export function hasDeviceStyle(
  block: { byDevice?: ByDevice } | undefined,
  device: DeviceId,
  path = ""
): boolean {
  const layer = block?.byDevice?.[device];
  if (!layer) return false;
  return path
    ? Boolean(layer.elStyles?.[path])
    : Boolean(layer.style || layer.elStyles);
}

/** Aparelhos em que o bloco tem algum ajuste próprio. */
export const devicesWithStyle = (block: { byDevice?: ByDevice } | undefined) =>
  DEVICE_IDS.filter(d => hasDeviceStyle(block, d));

/**
 * Tira os ajustes de um aparelho: do item `path` (vazio = do bloco, só o estilo dele) ou, com `path` `undefined`, de
 * tudo no bloco. Devolve o `byDevice` novo (ou `undefined` sem nenhum ajuste).
 */
export function withoutDeviceStyle(
  byDevice: ByDevice | undefined,
  device: DeviceId,
  path?: string
): ByDevice | undefined {
  const layer = byDevice?.[device];
  if (!(byDevice && layer)) return byDevice;
  const next: DeviceStyles = { ...layer };
  if (path === undefined) {
    next.elStyles = undefined;
    next.style = undefined;
  } else if (path === "") next.style = undefined;
  else if (next.elStyles) {
    const { [path]: _gone, ...rest } = next.elStyles;
    next.elStyles = some(rest);
  }
  const out: ByDevice = { ...byDevice };
  if (next.style || next.elStyles)
    out[device] = JSON.parse(JSON.stringify(next));
  else delete out[device];
  return some(out);
}

/**
 * Grava `patch` nos ajustes do aparelho (no bloco, com `path` vazio, ou no item); `undefined`/vazio tira a chave
 * (o item volta ao estilo geral nela). `accept` filtra o que pode entrar (a mesma regra do estilo geral).
 */
export function patchDeviceStyle(
  byDevice: ByDevice | undefined,
  device: DeviceId,
  path: string,
  patch: Record<string, string | number | undefined>,
  accept: (key: string, value: unknown) => boolean
): ByDevice | undefined {
  const layer: DeviceStyles = { ...(byDevice?.[device] ?? {}) };
  const current = path ? (layer.elStyles?.[path] ?? {}) : (layer.style ?? {});
  const style: StyleRecord = { ...current };
  for (const [key, value] of Object.entries(patch)) {
    if (value === undefined || value === "") delete style[key];
    else if (accept(key, value)) style[key] = value;
  }
  if (path) {
    const all = { ...(layer.elStyles ?? {}) };
    if (Object.keys(style).length) all[path] = style;
    else delete all[path];
    layer.elStyles = some(all);
  } else layer.style = some(style);
  const out: ByDevice = { ...(byDevice ?? {}) };
  if (layer.style || layer.elStyles) out[device] = layer;
  else delete out[device];
  return some(out);
}

/**
 * Leva os caminhos dos ajustes por aparelho junto com os de `elStyles` quando os itens mudam de lugar (dividir
 * seções, recortar): `map` devolve o caminho novo, ou `null` para descartar o ajuste daquele item.
 */
export function mapDevicePaths(
  byDevice: ByDevice | undefined,
  map: (path: string) => string | null
): ByDevice | undefined {
  if (!byDevice) return undefined;
  const out: ByDevice = {};
  for (const d of DEVICE_IDS) {
    const layer = byDevice[d];
    if (!layer) continue;
    const el: Record<string, StyleRecord> = {};
    for (const [path, st] of Object.entries(layer.elStyles ?? {})) {
      const to = map(path);
      if (to) el[to] = { ...st };
    }
    const next: DeviceStyles = {
      elStyles: some(el),
      style: layer.style ? { ...layer.style } : undefined,
    };
    if (next.style || next.elStyles) out[d] = next;
  }
  return some(out);
}
