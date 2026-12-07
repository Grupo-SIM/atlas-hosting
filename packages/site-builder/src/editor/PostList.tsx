"use client";

import {
  type CSSProperties,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { createPortal } from "react-dom";
import type { Post, Site } from "../model/index.js";
import { Icon } from "./icons.js";
import { MoreButton, usePaged } from "./paged.js";

const NONE = "__none__";

const dateLabel = (iso: string | null) => {
  const m = iso ? /^(\d{4})-(\d{2})-(\d{2})/.exec(iso) : null;
  return m ? `${m[3]}/${m[2]}/${m[1]}` : "sem data";
};

/** Sem acento e minúsculo, para a busca achar "acao" em "Ação". */
const fold = (text: string) =>
  text
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();

/**
 * Lista de posts da aba Páginas → Posts: busca, filtro por categoria e grupos por categoria (do mais novo para o
 * mais antigo), cada post com a capa, a data e os selos de rascunho e de origem (Produção de Conteúdo).
 * Os grupos começam recolhidos; com busca ou filtro, os que têm resultado abrem. Cada grupo mostra 20 posts por vez
 * ("Mostrar mais"), para não desenhar centenas de linhas de uma vez. Cada linha tem os três pontinhos: Trocar de
 * categoria (`onMove`) e Excluir post (`onRemove`).
 */
export function PostList({
  currentId,
  onMove,
  onOpen,
  onRemove,
  site,
}: {
  currentId?: string;
  /** "Trocar de categoria" no menu do post (`null` = sem categoria). */
  onMove?: (post: Post, categoryId: string | null) => void;
  onOpen: (post: Post) => void;
  /** "Excluir post" no menu do post (pede a confirmação de quem chama). */
  onRemove?: (post: Post) => void;
  site: Site;
}) {
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("");
  // Grupos que a pessoa abriu ou fechou (o resto segue o padrão).
  const [toggled, setToggled] = useState<Record<string, boolean>>({});

  const groups = useMemo(() => {
    const q = fold(query.trim());
    const sorted = [...site.posts].sort((a, b) =>
      (b.publishedAt ?? "").localeCompare(a.publishedAt ?? "")
    );
    const known = new Set(site.categories.map(c => c.id));
    const keyOf = (p: Post) =>
      p.categoryId && known.has(p.categoryId) ? p.categoryId : NONE;
    const list = [
      ...site.categories.map(c => ({ id: c.id, name: c.name })),
      { id: NONE, name: "Sem categoria" },
    ];
    return list
      .map(g => ({
        ...g,
        all: sorted.filter(p => keyOf(p) === g.id).length,
        posts: sorted.filter(
          p =>
            keyOf(p) === g.id &&
            (!category || category === g.id) &&
            (!q || fold(p.title).includes(q))
        ),
      }))
      .filter(g => g.all > 0);
  }, [site.posts, site.categories, query, category]);

  const searching = Boolean(query.trim()) || Boolean(category);
  const shown = groups.filter(g => g.posts.length > 0);
  // Recolhidos até a pessoa abrir; buscando ou filtrando, os grupos com resultado abrem.
  const isOpen = (id: string) => toggled[id] ?? searching;
  // 20 posts por grupo; outra busca ou outro filtro volta para os 20 primeiros.
  const paged = usePaged(`${query.trim()}|${category}`);

  return (
    <div className="sbe-postlist">
      <div className="sbe-postlist-tools">
        <label className="sbe-search">
          <Icon name="search" size={14} />
          <input
            aria-label="Buscar post pelo título"
            onChange={e => setQuery(e.target.value)}
            placeholder={`Buscar entre ${site.posts.length} posts`}
            type="search"
            value={query}
          />
        </label>
        <select
          aria-label="Filtrar por categoria"
          onChange={e => setCategory(e.target.value)}
          value={category}
        >
          <option value="">Todas as categorias</option>
          {groups.map(g => (
            <option key={g.id} value={g.id}>
              {g.name} ({g.all})
            </option>
          ))}
        </select>
      </div>
      {shown.length === 0 ? (
        <p className="sbe-postlist-empty">Nenhum post encontrado.</p>
      ) : (
        shown.map(g => (
          <section className="sbe-postgroup" key={g.id}>
            <button
              aria-expanded={isOpen(g.id)}
              className="sbe-postgroup-head"
              onClick={() => setToggled(t => ({ ...t, [g.id]: !isOpen(g.id) }))}
              type="button"
            >
              <span aria-hidden="true">{isOpen(g.id) ? "▾" : "▸"}</span>
              <b>{g.name}</b>
              <small>
                {g.posts.length === g.all
                  ? g.all
                  : `${g.posts.length} de ${g.all}`}
              </small>
            </button>
            {isOpen(g.id) ? (
              <ul>
                {paged.slice(g.id, g.posts).map(p => (
                  <li
                    className={onRemove || onMove ? "sbe-postitem" : undefined}
                    key={p.id}
                  >
                    <button
                      aria-current={p.id === currentId ? "page" : undefined}
                      className={
                        p.id === currentId ? "sbe-postrow on" : "sbe-postrow"
                      }
                      onClick={() => onOpen(p)}
                      title={p.title}
                      type="button"
                    >
                      {p.coverImage ? (
                        <img alt="" loading="lazy" src={p.coverImage} />
                      ) : (
                        <i aria-hidden="true" />
                      )}
                      <span>
                        <strong>{p.title || "Sem título"}</strong>
                        <small>
                          {dateLabel(p.publishedAt)}
                          {p.status === "draft" ? (
                            <em className="draft">rascunho</em>
                          ) : null}
                          {p.origem ? (
                            p.origem.pdc.startsWith("video:") ? (
                              <em title="Criado pelo robô de vídeos (botão Vídeos → Automático)">
                                Robô
                              </em>
                            ) : (
                              <em title="Veio da Produção de Conteúdo">PDC</em>
                            )
                          ) : null}
                        </small>
                      </span>
                    </button>
                    {onRemove || onMove ? (
                      <PostMenu
                        onMove={onMove}
                        onRemove={onRemove}
                        post={p}
                        site={site}
                      />
                    ) : null}
                  </li>
                ))}
                {g.posts.length > paged.slice(g.id, g.posts).length ? (
                  <li>
                    <MoreButton
                      onMore={() => paged.more(g.id)}
                      shown={paged.slice(g.id, g.posts).length}
                      total={g.posts.length}
                    />
                  </li>
                ) : null}
              </ul>
            ) : null}
          </section>
        ))
      )}
    </div>
  );
}

/**
 * Três pontinhos na linha do post: Trocar de categoria (a lista de categorias abre no próprio menu, com a atual
 * marcada) e Excluir post. O menu flutua por cima da lista, sem empurrar nada: é desenhado fora do grupo (que tem
 * rolagem própria e cortaria o menu), colado nos pontinhos, e abre para cima quando não cabe embaixo. Fecha com Esc,
 * clicando fora ou rolando a lista.
 */
function PostMenu({
  onMove,
  onRemove,
  post,
  site,
}: {
  onMove?: (post: Post, categoryId: string | null) => void;
  onRemove?: (post: Post) => void;
  post: Post;
  site: Site;
}) {
  const [open, setOpen] = useState<false | "menu" | "move">(false);
  const root = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const [place, setPlace] = useState<CSSProperties | null>(null);

  // Posição do menu na tela, a partir dos pontinhos: embaixo e alinhado à direita; sem espaço embaixo, em cima.
  useLayoutEffect(() => {
    if (!(open && button.current)) {
      setPlace(null);
      return;
    }
    const b = button.current.getBoundingClientRect();
    const width = Math.min(260, window.innerWidth - 16);
    const left = Math.max(
      8,
      Math.min(b.right - width, window.innerWidth - width - 8)
    );
    const below = window.innerHeight - b.bottom - 12;
    const above = b.top - 12;
    const want = root.current?.scrollHeight ?? 0;
    const up = want > below && above > below;
    setPlace({
      left,
      maxHeight: Math.max(120, up ? above : below),
      width,
      ...(up
        ? { bottom: window.innerHeight - b.top + 4 }
        : { top: b.bottom + 4 }),
    });
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const inside = (t: EventTarget | null) =>
      Boolean(
        t instanceof Node &&
          (root.current?.contains(t) || button.current?.contains(t))
      );
    const down = (e: PointerEvent) => {
      if (!inside(e.target)) setOpen(false);
    };
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    // Rolar a lista (ou a página) tiraria o menu de perto do post: fecha. Rolar dentro do menu não.
    const scroll = (e: Event) => {
      if (!inside(e.target)) setOpen(false);
    };
    const resize = () => setOpen(false);
    window.addEventListener("pointerdown", down);
    window.addEventListener("keydown", key);
    window.addEventListener("scroll", scroll, true);
    window.addEventListener("resize", resize);
    return () => {
      window.removeEventListener("pointerdown", down);
      window.removeEventListener("keydown", key);
      window.removeEventListener("scroll", scroll, true);
      window.removeEventListener("resize", resize);
    };
  }, [open]);

  // O menu vai para a raiz do editor (as cores e estilos dele valem lá), fora da caixa do grupo.
  const host =
    typeof document === "undefined"
      ? null
      : (button.current?.closest<HTMLElement>(".sbe") ?? document.body);

  const current = post.categoryId ?? null;
  const choices = [
    ...site.categories.map(c => ({ id: c.id as string | null, name: c.name })),
    { id: null, name: "Sem categoria" },
  ];

  return (
    <>
      <button
        aria-expanded={Boolean(open)}
        aria-label={`Opções do post "${post.title}"`}
        className={open ? "sbe-postmore on" : "sbe-postmore"}
        onClick={() => setOpen(o => (o ? false : "menu"))}
        ref={button}
        title="Opções"
        type="button"
      >
        <Icon name="more-horizontal" size={16} />
      </button>
      {open && host
        ? createPortal(
            <div
              className="sbe-postmenu"
              ref={root}
              role="menu"
              style={place ?? { left: -9999, top: 0, visibility: "hidden" }}
            >
              {open === "menu" ? (
                <>
                  {onMove ? (
                    <button
                      onClick={() => setOpen("move")}
                      role="menuitem"
                      type="button"
                    >
                      <Icon name="layers" size={14} />
                      <span>Trocar de categoria</span>
                      <Icon name="chevron-right" size={14} />
                    </button>
                  ) : null}
                  {onRemove ? (
                    <button
                      className="danger"
                      onClick={() => {
                        setOpen(false);
                        onRemove(post);
                      }}
                      role="menuitem"
                      type="button"
                    >
                      <Icon name="trash-2" size={14} />
                      <span>Excluir post</span>
                    </button>
                  ) : null}
                </>
              ) : (
                <>
                  <small className="sbe-postmenu-h">
                    Mover para a categoria
                  </small>
                  {choices.map(c => (
                    <button
                      aria-checked={c.id === current}
                      className={c.id === current ? "on" : undefined}
                      key={c.id ?? NONE}
                      onClick={() => {
                        setOpen(false);
                        if (c.id !== current) onMove?.(post, c.id);
                      }}
                      role="menuitemradio"
                      type="button"
                    >
                      <span>{c.name}</span>
                      {c.id === current ? (
                        <Icon name="check" size={14} />
                      ) : null}
                    </button>
                  ))}
                </>
              )}
            </div>,
            host
          )
        : null}
    </>
  );
}
