import { randomBytes, randomUUID, timingSafeEqual } from "node:crypto";
import type {
  PresenceCursor,
  PresenceEvent,
  PresencePeer,
  PresenceView,
} from "@repo/site-builder/editor";
import {
  LIVE_CURSORS_OFF,
  type LiveCursorsSettings,
  liveCursorsFor,
} from "./live-cursors";

/** O que o servidor manda pelo canal, além dos eventos do editor: o `hello` com a chave das posições. */
export type PresenceWire =
  | PresenceEvent
  | { id: string; t: "hello"; token: string };

/** Cores bem diferentes entre si; cada conexão sorteia uma que ninguém da sala está usando. */
export const PRESENCE_COLORS = [
  "#e5484d",
  "#0090ff",
  "#30a46c",
  "#f76b15",
  "#8e4ec6",
  "#d6409f",
  "#12a594",
  "#ffb224",
  "#3e63dd",
  "#ad7f58",
  "#e54666",
  "#46a758",
];

/** Menor intervalo entre duas posições aceitas de uma conexão (o editor manda no máximo ~14 por segundo). */
const MOVE_MIN_MS = 40;
/**
 * Maior texto que vai para os outros enquanto a pessoa escreve (o campo inteiro, que eles desenham no lugar). Maior
 * que isso não vai: os outros veem só "está escrevendo…". O mesmo limite de `TYPING_TEXT_MAX` no editor.
 */
export const ACTIVITY_TEXT_MAX = 4000;
/** O mesmo para o que a pessoa está vendo (rolar a tela manda no máximo ~8 por segundo). */
const VIEW_MIN_MS = 80;

export interface PresenceUser {
  email: string;
  id: string;
  isAdmin: boolean | null;
}

interface Conn {
  color: string;
  cursor: PresenceCursor | null;
  id: string;
  lastMove: number;
  lastView: number;
  name: string;
  on: boolean;
  room: string;
  send: (event: PresenceWire) => void;
  token: string;
  user: PresenceUser;
  view: PresenceView | null;
}

const DEVICES = new Set(["desktop", "mobile", "tablet"]);
const num = (v: unknown, min: number, max: number): number | null =>
  typeof v === "number" && Number.isFinite(v)
    ? Math.min(max, Math.max(min, v))
    : null;

/** Confere e limpa uma posição vinda do navegador; `null` se não serve. */
export function sanitizeCursor(input: unknown): PresenceCursor | null {
  if (!input || typeof input !== "object") return null;
  const c = input as Record<string, unknown>;
  const x = num(c.x, -100_000, 100_000);
  const y = num(c.y, -100_000, 1_000_000);
  if (x === null || y === null) return null;
  if (typeof c.d !== "string" || !DEVICES.has(c.d)) return null;
  if (typeof c.p !== "string" || c.p.length > 300) return null;
  const out: PresenceCursor = {
    d: c.d as PresenceCursor["d"],
    p: c.p,
    x: Math.round(x * 10) / 10,
    y: Math.round(y * 10) / 10,
  };
  if (typeof c.b === "string" && /^[\w:.-]{1,120}$/.test(c.b)) {
    const fx = num(c.fx, -1, 2);
    const fy = num(c.fy, -1, 2);
    if (fx !== null && fy !== null) {
      out.b = c.b;
      out.fx = Math.round(fx * 10_000) / 10_000;
      out.fy = Math.round(fy * 10_000) / 10_000;
    }
  }
  return out;
}

/** Confere e limpa o que a pessoa está vendo (o centro da tela e o item selecionado); `null` se não serve. */
export function sanitizeView(input: unknown): PresenceView | null {
  if (!input || typeof input !== "object") return null;
  const v = input as Record<string, unknown>;
  const c = sanitizeCursor(v.c);
  if (!c) return null;
  const out: PresenceView = { c };
  const s = v.s as Record<string, unknown> | null | undefined;
  if (
    s &&
    typeof s === "object" &&
    typeof s.b === "string" &&
    /^[\w:.-]{1,120}$/.test(s.b) &&
    typeof s.e === "string" &&
    /^(\d{1,4}(\.\d{1,4}){0,40})?$/.test(s.e) &&
    typeof s.n === "string"
  )
    out.s = { b: s.b, e: s.e, n: s.n.replace(/\s+/g, " ").trim().slice(0, 60) };
  // O que está fazendo agora (escrevendo, com o texto até aqui, ou trocando uma imagem) e a última versão salva.
  const a = v.a as Record<string, unknown> | null | undefined;
  if (
    a &&
    typeof a === "object" &&
    (a.k === "typing" || a.k === "image") &&
    typeof a.b === "string" &&
    /^[\w:.-]{1,120}$/.test(a.b) &&
    typeof a.e === "string" &&
    /^(\d{1,4}(\.\d{1,4}){0,40})?$/.test(a.e)
  ) {
    out.a = { b: a.b, e: a.e, k: a.k };
    // Texto cortado ficaria errado na tela dos outros: grande demais, não vai.
    if (
      a.k === "typing" &&
      typeof a.t === "string" &&
      a.t.length <= ACTIVITY_TEXT_MAX
    ) {
      out.a.t = a.t;
      // Onde está o cursor de texto dela, dentro do texto.
      if (
        typeof a.o === "number" &&
        Number.isInteger(a.o) &&
        a.o >= 0 &&
        a.o <= a.t.length
      )
        out.a.o = a.o;
    }
    if (a.del === true) out.a.del = true;
  }
  if (typeof v.r === "string" && /^\d{1,16}$/.test(v.r)) out.r = v.r;
  return out;
}

const sameToken = (a: string, b: string) => {
  const x = Buffer.from(a);
  const y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
};

/**
 * Salas de cursores ao vivo (`template:<id>`, `site:<uuid>`), na memória do processo: o app roda num container só.
 * Cada editor aberto é uma conexão (canal SSE); as posições chegam por POST com a chave do `hello`.
 */
export class PresenceHub {
  private conns = new Map<string, Conn>();
  private rooms = new Map<string, Set<Conn>>();
  private settings: LiveCursorsSettings = LIVE_CURSORS_OFF;

  /** Gente na sala com os cursores ligados (sem a própria conexão). */
  private peersOf(conn: Conn): Conn[] {
    return [...(this.rooms.get(conn.room) ?? [])].filter(
      c => c !== conn && c.on
    );
  }

  private peer(conn: Conn): PresencePeer {
    return {
      color: conn.color,
      cursor: conn.cursor,
      id: conn.id,
      name: conn.name,
      view: conn.view,
    };
  }

  private pickColor(room: string): string {
    const used = new Set([...(this.rooms.get(room) ?? [])].map(c => c.color));
    const free = PRESENCE_COLORS.filter(c => !used.has(c));
    const pool = free.length ? free : PRESENCE_COLORS;
    return pool[Math.floor(Math.random() * pool.length)] ?? "#0090ff";
  }

  private turnOn(conn: Conn) {
    conn.on = true;
    conn.send({
      me: { color: conn.color, name: conn.name },
      peers: this.peersOf(conn).map(c => this.peer(c)),
      t: "on",
    });
    const peer = this.peer(conn);
    for (const c of this.peersOf(conn)) c.send({ peer, t: "join" });
  }

  private turnOff(conn: Conn, notifySelf: boolean) {
    if (conn.on)
      for (const c of this.peersOf(conn)) c.send({ id: conn.id, t: "leave" });
    conn.on = false;
    conn.cursor = null;
    conn.view = null;
    if (notifySelf) conn.send({ t: "off" });
  }

  /** Configuração nova (o master mudou, ou foi relida ao conectar): liga e desliga quem mudou, na hora. */
  setSettings(settings: LiveCursorsSettings) {
    this.settings = settings;
    const all = [...this.conns.values()];
    // Primeiro quem sai, depois quem entra: cada um que entra recebe a lista já certa.
    for (const c of all)
      if (c.on && !liveCursorsFor(settings, c.user)) this.turnOff(c, true);
    for (const c of all)
      if (!c.on && liveCursorsFor(settings, c.user)) this.turnOn(c);
  }

  /** Editor abriu: devolve a conexão (id e chave) e já manda o estado (ligado ou não). */
  join(input: {
    name: string;
    room: string;
    send: (event: PresenceWire) => void;
    user: PresenceUser;
  }): { id: string; token: string } {
    const conn: Conn = {
      color: this.pickColor(input.room),
      cursor: null,
      id: randomUUID(),
      lastMove: 0,
      lastView: 0,
      name: input.name,
      on: false,
      room: input.room,
      send: input.send,
      token: randomBytes(24).toString("base64url"),
      user: input.user,
      view: null,
    };
    this.conns.set(conn.id, conn);
    const room = this.rooms.get(conn.room) ?? new Set<Conn>();
    this.rooms.set(conn.room, room);
    room.add(conn);
    conn.send({ id: conn.id, t: "hello", token: conn.token });
    if (liveCursorsFor(this.settings, conn.user)) this.turnOn(conn);
    else conn.send({ t: "off" });
    return { id: conn.id, token: conn.token };
  }

  leave(id: string, token?: string) {
    const conn = this.conns.get(id);
    if (!conn || (token !== undefined && !sameToken(token, conn.token))) return;
    this.turnOff(conn, false);
    this.conns.delete(id);
    const room = this.rooms.get(conn.room);
    room?.delete(conn);
    if (room && !room.size) this.rooms.delete(conn.room);
  }

  /** Posição nova (ou `null`: o cursor saiu do site). `false` se a conexão não existe mais (o editor reconecta). */
  move(
    id: string,
    token: string,
    cursor: PresenceCursor | null,
    now = Date.now()
  ): boolean {
    const conn = this.conns.get(id);
    if (!(conn && sameToken(token, conn.token))) return false;
    if (!conn.on) return true;
    if (cursor && now - conn.lastMove < MOVE_MIN_MS) return true;
    conn.lastMove = now;
    conn.cursor = cursor;
    for (const c of this.peersOf(conn))
      c.send({ c: cursor, id: conn.id, t: "move" });
    return true;
  }

  /**
   * O que a pessoa está vendo e o item selecionado (ou `null`: saiu do canvas). Repassa para a sala, que mostra na
   * lista de pessoas e usa em "Ir até" e "Seguir". `false` se a conexão não existe mais.
   */
  look(
    id: string,
    token: string,
    view: PresenceView | null,
    now = Date.now()
  ): boolean {
    const conn = this.conns.get(id);
    if (!(conn && sameToken(token, conn.token))) return false;
    if (!conn.on) return true;
    // O intervalo mínimo vale para rolar a tela; mudança no que a pessoa está fazendo (a última letra escrita, parou de
    // escrever) ou na versão salva sempre passa, senão o balão dos outros ficava com o texto velho.
    const changed =
      JSON.stringify([view?.a ?? null, view?.r ?? null]) !==
      JSON.stringify([conn.view?.a ?? null, conn.view?.r ?? null]);
    if (view && !changed && now - conn.lastView < VIEW_MIN_MS) return true;
    conn.lastView = now;
    conn.view = view;
    for (const c of this.peersOf(conn))
      c.send({ id: conn.id, t: "view", v: view });
    return true;
  }

  /** Para testes e diagnóstico. */
  size(): number {
    return this.conns.size;
  }
}

const holder = globalThis as { __atlasPresenceHub?: PresenceHub };
/** Um só por processo (sobrevive ao recarregamento de módulos em desenvolvimento). */
holder.__atlasPresenceHub ??= new PresenceHub();
export const presenceHub: PresenceHub = holder.__atlasPresenceHub;
