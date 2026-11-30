import type { Block, MenuItem, Site } from "../model/index.js";

/**
 * Listas de links que o cabeçalho e o rodapé mostram de verdade (aba Páginas → Menu):
 * - `menu`: o menu do site (`site.menu`) — menu do cabeçalho e do celular e, sem lista própria, a coluna Menu do
 *   rodapé e a faixa do topo;
 * - `topLinks`: a faixa do topo do cabeçalho, quando ela está em "Lista própria" (`topBar: "own"`);
 * - `footerLinks`: a coluna Menu do rodapé, quando foi personalizada (`menuLinks` com itens).
 * Sem lista própria em nenhum dos dois, sobra só `menu` e o painel mostra uma lista; com alguma, uma por lugar.
 */
export type MenuPlace =
  | { kind: "menu"; note: string; title: string }
  | {
      blockId: string;
      kind: "footerLinks" | "topLinks";
      note: string;
      title: string;
    };

/** Link de uma lista própria (faixa do topo, coluna do rodapé). */
export interface OwnLink {
  label: string;
  url: string;
}

const firstOfType = (blocks: Block[], type: string) =>
  blocks.find(b => b.type === type);

/** Itens de uma lista própria guardada nas props do bloco (o que não tiver a forma certa é ignorado). */
export function ownLinks(block: Block | undefined, key: string): OwnLink[] {
  const raw = block?.props[key];
  if (!Array.isArray(raw)) return [];
  return raw.flatMap(item =>
    item && typeof item === "object"
      ? [
          {
            label: String((item as Record<string, unknown>).label ?? ""),
            url: String((item as Record<string, unknown>).url ?? ""),
          },
        ]
      : []
  );
}

export function menuPlaces(site: Site): MenuPlace[] {
  const header = firstOfType(site.header, "header");
  const footer = firstOfType(site.footer, "footer");
  const topOwn = header?.props.topBar === "own";
  const footerOwn = ownLinks(footer, "menuLinks").length > 0;

  const places: MenuPlace[] = [
    footerOwn
      ? {
          kind: "menu",
          note: "Menu do cabeçalho e do menu do celular.",
          title: "Cabeçalho",
        }
      : {
          kind: "menu",
          note: "Menu do cabeçalho, do menu do celular e da coluna Menu do rodapé (com os submenus).",
          title: "Cabeçalho e rodapé",
        },
  ];
  if (header && topOwn)
    places.push({
      blockId: header.id,
      kind: "topLinks",
      note: "Faixa de links do topo do cabeçalho, com lista própria.",
      title: "Cabeçalho · faixa do topo",
    });
  if (footer && footerOwn)
    places.push({
      blockId: footer.id,
      kind: "footerLinks",
      note: "Coluna Menu do rodapé, com lista própria.",
      title: "Rodapé",
    });
  return places;
}

/** Endereço comparável: sem `?`/`#` e sem barra no fim ("/" continua "/"). */
export const menuPath = (href: string) =>
  (href.split(/[?#]/)[0] ?? "").replace(/\/+$/, "") || "/";

/** Item do menu que aparece na lista de Páginas: onde está no menu (`at`: item e, se for subitem, a posição dele). */
export interface MenuOnlyItem {
  at: [number, number | null];
  href: string;
  label: string;
}

/**
 * Itens do menu (e subitens) que levam a algo do próprio site que não é uma das páginas — as abas de categoria, por
 * exemplo. A aba Páginas os lista junto das páginas, para mostrar tudo o que o menu do site abre. Links para outros
 * sites e âncoras ficam de fora; endereços repetidos entram uma vez.
 */
export function menuOnlyItems(site: Site): MenuOnlyItem[] {
  const pages = new Set(site.pages.map(p => menuPath(`/${p.slug}`)));
  const seen = new Set<string>();
  const out: MenuOnlyItem[] = [];
  const add = (href: string, label: string, at: MenuOnlyItem["at"]) => {
    if (!(href.startsWith("/") && !href.startsWith("//"))) return;
    const path = menuPath(href);
    if (pages.has(path) || seen.has(path)) return;
    seen.add(path);
    out.push({ at, href: path === "/" ? "/" : `${path}/`, label });
  };
  site.menu.forEach((item, i) => {
    add(item.href, item.label, [i, null]);
    item.children?.forEach((c, j) => {
      add(c.href, c.label, [i, j]);
    });
  });
  return out;
}

/** Menu com o texto do item (ou subitem) em `at` trocado. */
export function renameMenuAt(
  menu: MenuItem[],
  at: MenuOnlyItem["at"],
  label: string
): MenuItem[] {
  const [i, j] = at;
  return menu.map((item, k) =>
    k !== i
      ? item
      : j === null
        ? { ...item, label }
        : {
            ...item,
            children: item.children?.map((c, n) =>
              n === j ? { ...c, label } : c
            ),
          }
  );
}

/** Menu sem o item (ou subitem) em `at`; tirar um item tira também os subitens dele. */
export function removeMenuAt(
  menu: MenuItem[],
  at: MenuOnlyItem["at"]
): MenuItem[] {
  const [i, j] = at;
  if (j === null) return menu.filter((_, k) => k !== i);
  return menu.map((item, k) =>
    k !== i
      ? item
      : { ...item, children: item.children?.filter((_, n) => n !== j) }
  );
}
