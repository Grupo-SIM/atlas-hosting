import { flushSync } from "react-dom";
import { createRoot } from "react-dom/client";
import { getBlockDefinition } from "../blocks/registry.js";
import type { FieldDef } from "../blocks/types.js";
import type { Block, Site } from "../model/index.js";
import type { SiteMetrics } from "../renderer/metrics.js";
import { SiteRenderer } from "../renderer/SiteRenderer.js";
import type { InlineTarget } from "./inline-text.js";
import { allRoots, findBlock } from "./tree.js";

/**
 * Sonda do texto clicado no canvas: quando o texto na tela não é igual a nenhum campo (o "190" de um "190K+", uma
 * linha de um campo "uma por linha", um de três botões "Assinar" iguais, a etiqueta por baixo do link do card), a
 * sonda descobre de onde ele vem desenhando o bloco fora da tela com cada candidato trocado (letras e números trocados
 * por outros, a mesma quantidade) e vendo qual muda aquele texto.
 */

/** Onde fica guardado um texto que a tela mostra. */
export type TextSlot =
  /** `num`: campo de número (o texto da tela é o número escrito). */
  | { kind: "block"; key: string; index?: number; num?: boolean; sub?: string }
  | { kind: "post"; id: string; key: "excerpt" | "title" }
  | { kind: "page"; id: string }
  /** Configuração global do site (`site.theme`): endereço, e-mail de contato, nome da igreja… */
  | { kind: "theme"; key: string }
  | { kind: "category"; id: string }
  | { kind: "menu"; i: number; j?: number }
  | { kind: "site" };

/**
 * O trecho `value.slice(at, at + len)` do texto guardado em `slot` é o que a tela mostra — com `lead`/`trail` em volta
 * quando a tela junta sinais que não estão no campo (o "+" de "+10", o "%" de "50%").
 */
export interface ProbeHit {
  at: number;
  lead?: string;
  len: number;
  slot: TextSlot;
  trail?: string;
  value: string;
}

const isText = (f: FieldDef) => f.kind === "text" || f.kind === "textarea";

/** Valor do campo como a tela o escreve: texto, ou número (o contador "190" do "190K+"). */
const asText = (f: FieldDef, v: unknown) =>
  isText(f) && typeof v === "string"
    ? v
    : f.kind === "number" && typeof v === "number" && Number.isFinite(v)
      ? String(v)
      : undefined;

/** Os textos que o bloco pode mostrar: os campos de texto dele (inclusive dos itens das listas) e os do site. */
export function textSlots(
  site: Site,
  block: Block
): { slot: TextSlot; value: string }[] {
  const out: { slot: TextSlot; value: string }[] = [];
  const scan = (fields: FieldDef[]) => {
    for (const f of fields) {
      const v = block.props[f.key];
      // Campos que abrem num modal são do próprio bloco.
      const text = asText(f, v);
      const num = f.kind === "number" || undefined;
      if (f.kind === "modal") scan(f.itemFields ?? []);
      else if (text !== undefined)
        out.push({ slot: { key: f.key, kind: "block", num }, value: text });
      else if (f.kind === "list" && Array.isArray(v))
        v.forEach((item, index) => {
          for (const s of f.itemFields ?? []) {
            const sv = asText(
              s,
              (item as Record<string, unknown> | null)?.[s.key]
            );
            if (sv !== undefined)
              out.push({
                slot: {
                  index,
                  key: f.key,
                  kind: "block",
                  num: s.kind === "number" || undefined,
                  sub: s.key,
                },
                value: sv,
              });
          }
        });
    }
  };
  scan(getBlockDefinition(block.type)?.fields ?? []);
  for (const p of site.posts) {
    out.push({
      slot: { id: p.id, key: "title", kind: "post" },
      value: p.title,
    });
    if (p.excerpt)
      out.push({
        slot: { id: p.id, key: "excerpt", kind: "post" },
        value: p.excerpt,
      });
  }
  for (const c of site.categories)
    out.push({ slot: { id: c.id, kind: "category" }, value: c.name });
  // Título das páginas: os links do rodapé ("Termos de Uso") e listas de páginas.
  for (const p of site.pages)
    out.push({ slot: { id: p.id, kind: "page" }, value: p.title });
  site.menu.forEach((m, i) => {
    out.push({ slot: { i, kind: "menu" }, value: m.label });
    (m.children ?? []).forEach((c, j) => {
      out.push({ slot: { i, j, kind: "menu" }, value: c.label });
    });
  });
  out.push({ slot: { kind: "site" }, value: site.name });
  for (const [key, value] of Object.entries(site.theme))
    if (typeof value === "string" && /\p{L}/u.test(value))
      out.push({ slot: { key, kind: "theme" }, value });
  return out;
}

/** O texto guardado agora em `slot` (`undefined` se não existe mais). */
export function slotValue(
  site: Site,
  blockId: string,
  slot: TextSlot
): string | undefined {
  const str = (v: unknown) =>
    typeof v === "string"
      ? v
      : typeof v === "number" && Number.isFinite(v)
        ? String(v)
        : undefined;
  switch (slot.kind) {
    case "block": {
      const v = findBlock(site, blockId)?.props[slot.key];
      if (slot.sub === undefined) return str(v);
      const item = Array.isArray(v) ? v[slot.index ?? -1] : undefined;
      return str((item as Record<string, unknown> | undefined)?.[slot.sub]);
    }
    case "post":
      return str(site.posts.find(p => p.id === slot.id)?.[slot.key]);
    case "category":
      return site.categories.find(c => c.id === slot.id)?.name;
    case "page":
      return site.pages.find(p => p.id === slot.id)?.title;
    case "theme":
      return str(site.theme[slot.key]);
    case "menu": {
      const m = site.menu[slot.i];
      return slot.j === undefined ? m?.label : m?.children?.[slot.j]?.label;
    }
    default:
      return site.name;
  }
}

const mapBlocks = (list: Block[], fn: (b: Block) => Block): Block[] =>
  list.map(b =>
    fn(b.children ? { ...b, children: mapBlocks(b.children, fn) } : b)
  );

/** O site com `value` em `slot` (sem copiar o resto: só para desenhar). */
export function withSlot(
  site: Site,
  blockId: string,
  slot: TextSlot,
  value: string
): Site {
  switch (slot.kind) {
    case "block": {
      const v = slot.num ? Number(value) : value;
      const set = (b: Block): Block => {
        if (b.id !== blockId) return b;
        const cur = b.props[slot.key];
        const next =
          slot.sub === undefined
            ? v
            : Array.isArray(cur)
              ? cur.map((it, i) =>
                  i === slot.index && slot.sub
                    ? { ...(it as object), [slot.sub]: v }
                    : it
                )
              : cur;
        return { ...b, props: { ...b.props, [slot.key]: next } };
      };
      return {
        ...site,
        categoryLayout: mapBlocks(site.categoryLayout, set),
        footer: mapBlocks(site.footer, set),
        header: mapBlocks(site.header, set),
        pages: site.pages.map(p => ({
          ...p,
          blocks: mapBlocks(p.blocks, set),
        })),
        postLayout: mapBlocks(site.postLayout, set),
        posts: site.posts.map(p =>
          p.blocks ? { ...p, blocks: mapBlocks(p.blocks, set) } : p
        ),
      };
    }
    case "post":
      return {
        ...site,
        posts: site.posts.map(p =>
          p.id === slot.id ? { ...p, [slot.key]: value } : p
        ),
      };
    case "category":
      return {
        ...site,
        categories: site.categories.map(c =>
          c.id === slot.id ? { ...c, name: value } : c
        ),
      };
    case "page":
      return {
        ...site,
        pages: site.pages.map(p =>
          p.id === slot.id ? { ...p, title: value } : p
        ),
      };
    case "theme":
      return { ...site, theme: { ...site.theme, [slot.key]: value } };
    case "menu":
      return {
        ...site,
        menu: site.menu.map((m, i) => {
          if (i !== slot.i) return m;
          if (slot.j === undefined) return { ...m, label: value };
          return {
            ...m,
            children: (m.children ?? []).map((c, j) =>
              j === slot.j ? { ...c, label: value } : c
            ),
          };
        }),
      };
    default:
      return { ...site, name: value };
  }
}

/**
 * O que vem depois do bloco na página não muda o que ele mostra (um bloco pode pular os posts que os de cima já
 * mostraram, então os de cima ficam): esses saem do desenho da sonda, que fica mais rápido.
 */
function untilBlock(site: Site, blockId: string): Site {
  const roots = allRoots(site);
  const at = roots.findIndex(([, list]) => findIn(list, blockId));
  if (at < 0) return site;
  const key = roots[at]?.[0];
  const cut = (list: Block[]): Block[] => {
    let after = false;
    return list.map(b => {
      if (after) return { ...b, hidden: true };
      if (b.id === blockId) {
        after = true;
        return b;
      }
      if (b.children && findIn(b.children, blockId)) {
        after = true;
        return { ...b, children: cut(b.children) };
      }
      return b;
    });
  };
  const hide = (list: Block[]) => list.map(b => ({ ...b, hidden: true }));
  if (key === "header")
    return { ...site, footer: hide(site.footer), header: cut(site.header) };
  if (key === "footer") return { ...site, footer: cut(site.footer) };
  const page = (k: string, list: Block[]) => (k === key ? cut(list) : list);
  return {
    ...site,
    categoryLayout: page("categoryLayout", site.categoryLayout),
    footer: hide(site.footer),
    pages: site.pages.map(p => ({
      ...p,
      blocks: page(`page:${p.id}`, p.blocks),
    })),
    postLayout: page("postLayout", site.postLayout),
    posts: site.posts.map(p =>
      p.blocks ? { ...p, blocks: page(`post:${p.id}`, p.blocks) } : p
    ),
  };
}

const findIn = (list: Block[], id: string): boolean =>
  list.some(b => b.id === id || (b.children ? findIn(b.children, id) : false));

/** Textos que aparecem no elemento, na ordem (sem `<style>`/`<script>` nem o que o editor põe por cima). */
export function textNodes(root: Element): Text[] {
  const out: Text[] = [];
  const walk = root.ownerDocument.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  for (let n = walk.nextNode(); n; n = walk.nextNode()) {
    const t = n as Text;
    const p = t.parentElement;
    // Só dentro do bloco: o canvas do editor em volta também tem classes `sbe-`.
    const editor = p?.closest('[class^="sbe-"],[class*=" sbe-"]');
    if (
      !t.data.trim() ||
      !p ||
      p.closest("style,script,noscript,template") ||
      (editor && root.contains(editor))
    )
      continue;
    out.push(t);
  }
  return out;
}

export interface ProbeView {
  basePath: string;
  metrics?: SiteMetrics;
  path: string;
}

/** Desenha a página fora da tela e devolve os textos do bloco (`null` se ele não aparece). */
function textsOf(
  site: Site,
  view: ProbeView,
  blockId: string
): string[] | null {
  const host = document.createElement("div");
  const root = createRoot(host);
  try {
    flushSync(() =>
      root.render(
        <SiteRenderer
          basePath={view.basePath}
          frameQueries
          metrics={view.metrics}
          mode="edit"
          path={view.path}
          site={site}
          skipFonts
          skipFxRuntime
        />
      )
    );
    const el = [...host.querySelectorAll<HTMLElement>("[data-block-id]")].find(
      b => b.dataset.blockId === blockId && !b.dataset.sbPage
    );
    return el ? textNodes(el).map(t => t.data) : null;
  } catch {
    return null;
  } finally {
    root.unmount();
  }
}

/** Troca cada letra e número por outro (a→b, Z→A, 9→0): mesmo tamanho e mesmo tipo de caractere. */
export const rotate = (s: string) =>
  s
    .replace(/[a-z]/g, c =>
      c === "z" ? "a" : String.fromCharCode(c.charCodeAt(0) + 1)
    )
    .replace(/[A-Z]/g, c =>
      c === "Z" ? "A" : String.fromCharCode(c.charCodeAt(0) + 1)
    )
    .replace(/[0-9]/g, d => String((Number(d) + 1) % 10));

const escapeRe = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** Trechos dos textos guardados iguais ao texto da tela (os espaços podem ser quebras de linha no valor). */
export function candidates(
  slots: { slot: TextSlot; value: string }[],
  want: string
): ProbeHit[] {
  // Palavra (ou número) inteira: "em" não é o de dentro de "sempre"; o "190" de "190K+" vale (número junto de letra).
  const kind = (c = "") =>
    /\p{L}/u.test(c) ? "l" : /\p{N}/u.test(c) ? "n" : "";
  const glued = (a?: string, b?: string) =>
    kind(a) !== "" && kind(a) === kind(b);
  const whole = (v: string, at: number, len: number) =>
    !glued(want[0], v[at - 1]) && !glued(want.at(-1), v[at + len]);
  const find = (flags: string) => {
    const re = new RegExp(escapeRe(want).replace(/\s+/g, "\\s+"), flags);
    return slots.flatMap(s =>
      [...s.value.matchAll(re)]
        .filter(m => whole(s.value, m.index ?? 0, m[0].length))
        .map(m => ({
          at: m.index ?? 0,
          len: m[0].length,
          slot: s.slot,
          value: s.value,
        }))
    );
  };
  const exact = find("g");
  // O tema pode mostrar em maiúsculas (pelo código, não pelo CSS): vale sem diferenciar.
  return exact.length ? exact : find("gi");
}

/** Quantos campos e, dentro do campo achado, quantos trechos iguais a sonda testa (cada um é um desenho). */
/** Campos (de 3 letras ou mais) que aparecem inteiros dentro do texto da tela, com o que vem antes e depois. */
export function framed(
  slots: { slot: TextSlot; value: string }[],
  want: string
): ProbeHit[] {
  const out: ProbeHit[] = [];
  for (const s of slots) {
    const v = s.value.trim();
    if (v.length < 3 || v.includes("\n") || !/[\p{L}\p{N}]/u.test(v)) continue;
    const at = want.indexOf(v);
    if (at < 0 || want.indexOf(v, at + 1) >= 0) continue;
    const hit = candidates([{ slot: s.slot, value: want }], v)[0];
    if (!hit) continue;
    const start = s.value.indexOf(v);
    out.push({
      at: start,
      lead: want.slice(0, at),
      len: v.length,
      slot: s.slot,
      trail: want.slice(at + v.length),
      value: s.value,
    });
  }
  return out;
}

const MAX_SLOTS = 24;
const MAX_CANDIDATES = 12;
const cache = new WeakMap<Site, Map<string, ProbeHit[] | null>>();

/** Pedaços da tela (`lead`/`trail` em volta) que não se cruzam: cada campo tem o seu. */
const apart = (hits: ProbeHit[], want: string) => {
  const spans = hits
    .map(h => [(h.lead ?? "").length, want.length - (h.trail ?? "").length])
    .sort((a, b) => (a[0] as number) - (b[0] as number));
  return spans.every(
    (sp, i) =>
      i === 0 || (sp[0] as number) >= ((spans[i - 1] as number[])[1] as number)
  );
};

/**
 * De onde vem o texto `node` (dentro do bloco `blockId`, desenhado em `liveBlock`): o único trecho de texto guardado
 * que, trocado, muda aquele texto — ou, numa frase com mais de um campo dentro ("Entre para a comunidade" + o nome
 * do site), um por pedaço. `null` se não dá para saber (texto que o template escreve sozinho, como uma data, ou que
 * vem de mais de um lugar ao mesmo tempo).
 */
export function probeText(
  site: Site,
  view: ProbeView,
  blockId: string,
  liveBlock: Element,
  node: Text
): ProbeHit[] | null {
  const live = textNodes(liveBlock);
  const k = live.indexOf(node);
  const want = node.data.trim();
  if (k < 0 || !/[\p{L}\p{N}]/u.test(want)) return null;
  const nth = live.slice(0, k).filter(t => t.data.trim() === want).length;
  const key = `${blockId}|${view.path}|${want}|${nth}`;
  let memo = cache.get(site);
  if (!memo) {
    memo = new Map();
    cache.set(site, memo);
  }
  const known = memo.get(key);
  if (known !== undefined) return known;
  const result = (() => {
    const block = findBlock(site, blockId);
    if (!block) return null;
    const slots = textSlots(site, block);
    let matches = candidates(slots, want);
    // Sinais em volta que o campo não tem ("+10", "50%", "(3)"): procura o miolo e guarda os sinais.
    const edges = /^([^\p{L}\p{N}]*)(.*?)([^\p{L}\p{N}]*)$/u.exec(want);
    const lead = edges?.[1] ?? "";
    const trail = edges?.[3] ?? "";
    if (!matches.length && (lead || trail) && edges?.[2])
      matches = candidates(slots, edges[2]).map(c => ({ ...c, lead, trail }));
    // Frase fixa do modelo com um campo no meio ("Entre para a comunidade <nome do site>"): o campo inteiro dentro
    // do texto; o resto fica como está.
    if (!matches.length) matches = framed(slots, want);
    const list = matches.filter(
      c =>
        rotate(c.value.slice(c.at, c.at + c.len)) !==
        c.value.slice(c.at, c.at + c.len)
    );
    // Um teste por campo (com todos os trechos iguais trocados de uma vez); depois, no campo achado, um por trecho.
    const bySlot = new Map<string, ProbeHit[]>();
    for (const c of list) {
      const k = JSON.stringify(c.slot);
      bySlot.set(k, [...(bySlot.get(k) ?? []), c]);
    }
    const groups = [...bySlot.values()];
    if (!groups.length || groups.length > MAX_SLOTS) return null;
    const base = untilBlock(site, blockId);
    const before = textsOf(base, view, blockId);
    if (!before) return null;
    // O mesmo texto, na mesma ordem, no desenho e na tela: senão não dá para saber qual é o clicado.
    const same = before.flatMap((t, i) => (t.trim() === want ? [i] : []));
    if (same.length !== live.filter(t => t.data.trim() === want).length)
      return null;
    const idx = same[nth] as number;
    const changes = (cs: ProbeHit[]) => {
      const first = cs[0];
      if (!first) return false;
      let swapped = first.value;
      for (const c of [...cs].sort((a, b) => b.at - a.at))
        swapped =
          swapped.slice(0, c.at) +
          rotate(swapped.slice(c.at, c.at + c.len)) +
          swapped.slice(c.at + c.len);
      const after = textsOf(
        withSlot(base, blockId, first.slot, swapped),
        view,
        blockId
      );
      return after?.length === before.length && after[idx] !== before[idx];
    };
    const found = groups.filter(changes);
    // Vários campos, cada um num pedaço da frase: a edição vale para o pedaço em que cair.
    const pieces = found.flatMap(g =>
      g.length === 1 && g[0]?.lead !== undefined ? [g[0]] : []
    );
    if (
      found.length > 1 &&
      pieces.length === found.length &&
      apart(pieces, want)
    )
      return pieces;
    const group = found.length === 1 ? found[0] : undefined;
    if (!group || group.length > MAX_CANDIDATES) return null;
    if (group.length === 1) return group[0] ? [group[0]] : null;
    const hits = group.filter(c => changes([c]));
    return hits.length === 1 && hits[0] ? [hits[0]] : null;
  })();
  memo.set(key, result);
  return result;
}

/** O que gravar para a tela mostrar `text` no lugar do trecho achado pela sonda. */
export function probeTarget(
  site: Site,
  blockId: string,
  hit: ProbeHit,
  text: string
): InlineTarget | null {
  const value = slotValue(site, blockId, hit.slot);
  if (value !== hit.value) return null;
  // Os sinais que a tela junta ficam fora do campo: o texto novo precisa mantê-los.
  const lead = hit.lead ?? "";
  const trail = hit.trail ?? "";
  if (!(text.startsWith(lead) && text.endsWith(trail))) return null;
  const core = text.slice(lead.length, text.length - trail.length);
  const next = value.slice(0, hit.at) + core + value.slice(hit.at + hit.len);
  const { slot } = hit;
  if (slot.kind === "block") {
    const block = findBlock(site, blockId);
    if (!block) return null;
    // Campo de número: só número (o "190" vira "250"; letras não entram).
    const v = slot.num ? Number(next.trim().replace(",", ".")) : next;
    if (slot.num && !(next.trim() && Number.isFinite(v))) return null;
    if (slot.sub === undefined)
      return { kind: "block", patch: { [slot.key]: v } };
    const items = block.props[slot.key];
    if (!Array.isArray(items)) return null;
    return {
      kind: "block",
      patch: {
        [slot.key]: items.map((it, i) =>
          i === slot.index && slot.sub
            ? { ...(it as object), [slot.sub]: v }
            : it
        ),
      },
    };
  }
  // Título de post, categoria, menu e nome do site não ficam vazios.
  if (!next.trim()) return null;
  if (slot.kind === "post")
    return {
      id: slot.id,
      kind: "post",
      patch: { [slot.key]: next },
      what: slot.key === "title" ? "Título" : "Resumo",
    };
  if (slot.kind === "category")
    return { id: slot.id, kind: "category", name: next };
  if (slot.kind === "page") return { id: slot.id, kind: "page", title: next };
  if (slot.kind === "theme")
    return { kind: "theme", patch: { [slot.key]: next } };
  if (slot.kind === "site") return { kind: "site", name: next };
  return { kind: "menu", menu: withSlot(site, blockId, slot, next).menu };
}
