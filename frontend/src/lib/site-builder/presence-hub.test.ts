import { expect, mock, test } from "bun:test";

mock.module("@/lib/db", () => ({ db: {} }));

const { PresenceHub, sanitizeCursor, sanitizeView } = await import(
  "./presence-hub"
);
const { liveCursorsFor, presenceName } = await import("./live-cursors");

const admin = { email: "a@x.com", id: "u-a", isAdmin: true };
const client = { email: "b@x.com", id: "u-b", isAdmin: false };
const master = {
  email: "contatosimintermediacoes@gmail.com",
  id: "u-m",
  isAdmin: true,
};

function join(
  hub: InstanceType<typeof PresenceHub>,
  user: typeof admin,
  room = "template:x"
) {
  const events: { t: string; [k: string]: unknown }[] = [];
  const conn = hub.join({
    name: presenceName({ ...user, name: user.id }),
    room,
    send: e => events.push(e as never),
    user,
  });
  return { ...conn, events };
}

test("admin aparece como Anônimo; cliente com o nome", () => {
  expect(presenceName({ isAdmin: true, name: "Lucas" })).toBe("Anônimo");
  expect(presenceName({ isAdmin: false, name: " Breno " })).toBe("Breno");
  expect(presenceName({ isAdmin: null, name: "" })).toBe("Usuário");
});

test("só alguns: o master participa sempre", () => {
  const some = { mode: "some" as const, userIds: ["u-b"] };
  expect(liveCursorsFor(some, client)).toBe(true);
  expect(liveCursorsFor(some, admin)).toBe(false);
  expect(liveCursorsFor(some, master)).toBe(true);
  expect(liveCursorsFor({ mode: "off", userIds: ["u-b"] }, client)).toBe(false);
  expect(liveCursorsFor({ mode: "all", userIds: [] }, admin)).toBe(true);
});

test("desligado não manda nada; ligar e desligar vale na hora", () => {
  const hub = new PresenceHub();
  const a = join(hub, admin);
  const b = join(hub, client);
  expect(a.events.map(e => e.t)).toEqual(["hello", "off"]);
  expect(hub.move(a.id, a.token, { d: "desktop", p: "/", x: 1, y: 2 })).toBe(
    true
  );
  expect(b.events.some(e => e.t === "move")).toBe(false);

  hub.setSettings({ mode: "all", userIds: [] });
  expect(a.events.at(-1)?.t).toBe("join");
  expect(b.events.find(e => e.t === "on")).toMatchObject({
    peers: [{ id: a.id, name: "Anônimo" }],
  });
  hub.move(a.id, a.token, { d: "desktop", p: "/", x: 10, y: 20 }, 1_000);
  expect(b.events.at(-1)).toEqual({
    c: { d: "desktop", p: "/", x: 10, y: 20 },
    id: a.id,
    t: "move",
  });

  hub.setSettings({ mode: "some", userIds: ["u-b"] });
  expect(a.events.at(-1)?.t).toBe("off");
  expect(b.events.at(-1)).toEqual({ id: a.id, t: "leave" });
});

test("chave errada não mexe no cursor de ninguém; sala diferente não vê", () => {
  const hub = new PresenceHub();
  hub.setSettings({ mode: "all", userIds: [] });
  const a = join(hub, admin);
  const b = join(hub, client);
  const c = join(hub, client, "site:outro");
  expect(
    hub.move(a.id, "chave-errada", { d: "desktop", p: "/", x: 1, y: 1 })
  ).toBe(false);
  expect(b.events.some(e => e.t === "move")).toBe(false);
  hub.move(a.id, a.token, { d: "desktop", p: "/", x: 1, y: 1 }, 5_000);
  expect(c.events.some(e => e.t === "move" || e.t === "join")).toBe(false);
  hub.leave(a.id, "chave-errada");
  expect(hub.size()).toBe(3);
  hub.leave(a.id, a.token);
  expect(b.events.at(-1)).toEqual({ id: a.id, t: "leave" });
  expect(hub.move(a.id, a.token, null)).toBe(false);
});

test("posição vinda do navegador é conferida", () => {
  expect(sanitizeCursor({ d: "desktop", p: "/", x: 1, y: 2 })).toEqual({
    d: "desktop",
    p: "/",
    x: 1,
    y: 2,
  });
  expect(sanitizeCursor({ d: "tv", p: "/", x: 1, y: 2 })).toBeNull();
  expect(sanitizeCursor({ d: "mobile", p: "/", x: "1", y: 2 })).toBeNull();
  expect(
    sanitizeCursor({
      b: "tpl-1",
      d: "mobile",
      fx: 0.5,
      fy: 9,
      p: "/a",
      x: 1,
      y: 2,
    })
  ).toEqual({ b: "tpl-1", d: "mobile", fx: 0.5, fy: 2, p: "/a", x: 1, y: 2 });
  expect(
    sanitizeCursor({
      b: "<script>",
      d: "mobile",
      fx: 0.5,
      fy: 0.5,
      p: "/",
      x: 1,
      y: 2,
    })
  ).toEqual({ d: "mobile", p: "/", x: 1, y: 2 });
});

test("o que cada um vê vai para a sala e entra no estado de quem chega depois", () => {
  const hub = new PresenceHub();
  hub.setSettings({ mode: "all", userIds: [] });
  const a = join(hub, admin);
  const b = join(hub, client);
  const view = {
    c: {
      b: "tpl-2",
      d: "mobile" as const,
      fx: 0.5,
      fy: 0.3,
      p: "/",
      x: 10,
      y: 900,
    },
    s: { b: "tpl-2", e: "1.2", n: "título · Olá" },
  };
  expect(hub.look(a.id, a.token, view, 1_000)).toBe(true);
  expect(b.events.at(-1)).toEqual({ id: a.id, t: "view", v: view });
  // Rápido demais: fica com o último aceito (o editor já espaça os envios).
  hub.look(a.id, a.token, { c: { ...view.c, y: 1 } }, 1_010);
  expect(b.events.at(-1)).toEqual({ id: a.id, t: "view", v: view });
  const c = join(hub, client);
  expect(c.events.find(e => e.t === "on")).toMatchObject({
    peers: [
      { id: a.id, view },
      { id: b.id, view: null },
    ],
  });
  expect(hub.look(a.id, "chave-errada", null)).toBe(false);
  hub.setSettings({ mode: "off", userIds: [] });
  hub.setSettings({ mode: "all", userIds: [] });
  const d = join(hub, client);
  expect(d.events.find(e => e.t === "on")).toMatchObject({
    peers: expect.arrayContaining([
      expect.objectContaining({ id: a.id, view: null }),
    ]),
  });
});

test("o que o navegador diz que vê é conferido", () => {
  const c = { d: "desktop" as const, p: "/", x: 1, y: 2 };
  expect(sanitizeView({ c })).toEqual({ c });
  expect(sanitizeView({ c: { ...c, d: "tv" } })).toBeNull();
  expect(
    sanitizeView({ c, s: { b: "tpl-1", e: "1.3.2", n: "  título\n· Olá  " } })
  ).toEqual({ c, s: { b: "tpl-1", e: "1.3.2", n: "título · Olá" } });
  expect(sanitizeView({ c, s: { b: "tpl-1", e: "1;drop", n: "x" } })).toEqual({
    c,
  });
  expect(
    sanitizeView({ c, s: { b: "tpl-1", e: "", n: "x".repeat(200) } })?.s?.n
  ).toHaveLength(60);
});

test("o que a pessoa está fazendo (escrevendo, trocando imagem) e a versão salva são conferidos", () => {
  const c = { d: "desktop" as const, p: "/", x: 1, y: 2 };
  const a = { b: "tpl-1", e: "1.2", k: "typing" as const, o: 3, t: "Olá mun" };
  expect(sanitizeView({ a, c, r: "1765900000000" })).toEqual({
    a,
    c,
    r: "1765900000000",
  });
  expect(
    sanitizeView({ a: { ...a, del: true, o: 2, t: "x".repeat(4000) }, c })?.a
  ).toEqual({ ...a, del: true, o: 2, t: "x".repeat(4000) });
  // Texto grande demais não vai (cortado ficaria errado na tela dos outros); cursor fora do texto também não.
  expect(sanitizeView({ a: { ...a, t: "x".repeat(4001) }, c })?.a).toEqual({
    b: "tpl-1",
    e: "1.2",
    k: "typing",
  });
  expect(sanitizeView({ a: { ...a, o: 99 }, c })?.a).toEqual({
    b: "tpl-1",
    e: "1.2",
    k: "typing",
    t: "Olá mun",
  });
  expect(sanitizeView({ a: { ...a, o: 1.5 }, c })?.a?.o).toBeUndefined();
  expect(
    sanitizeView({ a: { b: "tpl-1", e: "", k: "image", t: "ignorado" }, c })?.a
  ).toEqual({ b: "tpl-1", e: "", k: "image" });
  // Tipo, bloco ou caminho inválido: a atividade some, o resto fica.
  expect(sanitizeView({ a: { ...a, k: "hack" }, c })).toEqual({ c });
  expect(sanitizeView({ a: { ...a, b: "<x>" }, c })).toEqual({ c });
  expect(sanitizeView({ a: { ...a, e: "1;drop" }, c })).toEqual({ c });
  expect(sanitizeView({ c, r: "abc" })).toEqual({ c });
});

test("mudança no que a pessoa está fazendo passa mesmo rápida (a última letra nunca se perde)", () => {
  const hub = new PresenceHub();
  hub.setSettings({ mode: "all", userIds: [] });
  const a = join(hub, admin);
  const b = join(hub, client);
  const c = { d: "desktop" as const, p: "/", x: 1, y: 2 };
  const typing = (t: string) => ({
    a: { b: "tpl-1", e: "1", k: "typing" as const, t },
    c,
  });
  hub.look(a.id, a.token, typing("O"), 1_000);
  hub.look(a.id, a.token, typing("Ol"), 1_010);
  expect(b.events.at(-1)).toEqual({ id: a.id, t: "view", v: typing("Ol") });
  // Parou de escrever (sem atividade), também logo em seguida.
  hub.look(a.id, a.token, { c }, 1_020);
  expect(b.events.at(-1)).toEqual({ id: a.id, t: "view", v: { c } });
  // Só rolar a tela continua espaçado.
  hub.look(a.id, a.token, { c: { ...c, y: 50 } }, 1_030);
  expect(b.events.at(-1)).toEqual({ id: a.id, t: "view", v: { c } });
});
