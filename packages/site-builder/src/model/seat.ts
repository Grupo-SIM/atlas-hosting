import { z } from "zod";
import { ELEMENT_PATH } from "./style.js";

/**
 * Lugar de um item solto (`Block.place`) no tablet ou no celular, escolhido na sugestão do editor. Sem ele, o item solto
 * entra antes ou depois do bloco inteiro (ver `model/place.ts`); com ele, encosta num item do bloco:
 * - `before`/`after`: logo acima ou abaixo do item `at` (caminho `nth-child` no bloco), que abre o espaço para ele;
 * - `over`: por cima dele (um selo na foto); `x` e `y` = canto de cima, em % da largura e da altura do item.
 * `w` = largura em % do espaço do item `at` (ou dele, em `over`). Quem aplica é o `renderer/seat-runtime.ts`.
 */
export interface Seat {
  align: "center" | "left" | "right";
  at: string;
  /** Cor das letras da caixa de texto ali, quando a dela não se leria no fundo daquele lugar. */
  color?: string;
  side: "after" | "before" | "over";
  w: number;
  x?: number;
  y?: number;
}

/** Aparelhos que podem ter lugar próprio (no computador vale a posição livre). */
export type SeatDevice = "mobile" | "tablet";
export const SEAT_DEVICES: readonly SeatDevice[] = ["tablet", "mobile"];

export type Seats = Partial<Record<SeatDevice, Seat>>;

const seatSchema = z.object({
  align: z.enum(["center", "left", "right"]),
  at: z.string().regex(ELEMENT_PATH),
  color: z
    .string()
    .regex(/^#[0-9a-f]{6}$/i)
    .optional(),
  side: z.enum(["after", "before", "over"]),
  w: z.number().min(5).max(100),
  x: z.number().min(-50).max(150).optional(),
  y: z.number().min(-50).max(150).optional(),
});

export const seatsSchema = z.object({
  mobile: seatSchema.optional(),
  tablet: seatSchema.optional(),
});

/** Só os lugares válidos; `undefined` = nenhum. */
export function cleanSeats(raw: unknown): Seats | undefined {
  if (!(raw && typeof raw === "object")) return undefined;
  const out: Seats = {};
  for (const d of SEAT_DEVICES) {
    const seat = seatSchema.safeParse((raw as Record<string, unknown>)[d]);
    if (seat.success) out[d] = seat.data;
  }
  return Object.keys(out).length ? out : undefined;
}
