import { normalizeHex } from "./color-math.js";

/** Degradê de duas cores do seletor (aba "Gradiente"): `linear-gradient(<ângulo>deg, <de>, <para>)`. */
export interface Gradient {
  angle: number;
  from: string;
  to: string;
}

export const DEFAULT_GRADIENT: Gradient = {
  angle: 135,
  from: "#6a5ad8",
  to: "#38b6ff",
};

const GRADIENT =
  /^linear-gradient\(\s*(-?\d+(?:\.\d+)?)deg\s*,\s*(#[0-9a-f]{3,8})(?:\s+0%)?\s*,\s*(#[0-9a-f]{3,8})(?:\s+100%)?\s*\)$/i;

/** Lê um degradê que o seletor sabe editar (duas cores hex e um ângulo); outro valor = null. */
export function parseGradient(value: string): Gradient | null {
  const m = GRADIENT.exec(value.trim());
  if (!m) return null;
  const from = normalizeHex(m[2] ?? "");
  const to = normalizeHex(m[3] ?? "");
  if (!(from && to)) return null;
  const angle = ((Math.round(Number(m[1])) % 360) + 360) % 360;
  return { angle, from, to };
}

export const gradientCss = (g: Gradient) =>
  `linear-gradient(${g.angle}deg, ${g.from}, ${g.to})`;
