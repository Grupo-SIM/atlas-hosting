"use client";

import { useMemo, useState } from "react";
import type { Post, Site } from "../model/index.js";
import { Icon } from "./icons.js";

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
 * O grupo do post aberto começa aberto; com busca, todos abrem. Cada linha tem a lixeira (`onRemove`).
 */
export function PostList({
  currentId,
  onOpen,
  onRemove,
  site,
}: {
  currentId?: string;
  onOpen: (post: Post) => void;
  /** Lixeira na linha do post (pede a confirmação de quem chama). */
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

  const current = site.posts.find(p => p.id === currentId);
  const currentGroup = current
    ? (groups.find(g => g.posts.some(p => p.id === current.id))?.id ?? null)
    : null;
  const searching = Boolean(query.trim()) || Boolean(category);
  const shown = groups.filter(g => g.posts.length > 0);
  const isOpen = (id: string) =>
    toggled[id] ??
    (searching ||
      id === currentGroup ||
      (!currentGroup && id === shown[0]?.id));

  return (
    <div className="sbe-postlist">
      <div className="sbe-postlist-tools">
        <input
          aria-label="Buscar post pelo título"
          onChange={e => setQuery(e.target.value)}
          placeholder={`Buscar entre ${site.posts.length} posts`}
          type="search"
          value={query}
        />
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
                {g.posts.map(p => (
                  <li
                    className={onRemove ? "sbe-postitem" : undefined}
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
                    {onRemove ? (
                      <button
                        aria-label={`Excluir o post "${p.title}"`}
                        className="sbe-postdel"
                        onClick={() => onRemove(p)}
                        title="Excluir post"
                        type="button"
                      >
                        <Icon name="trash-2" size={14} />
                      </button>
                    ) : null}
                  </li>
                ))}
              </ul>
            ) : null}
          </section>
        ))
      )}
    </div>
  );
}
