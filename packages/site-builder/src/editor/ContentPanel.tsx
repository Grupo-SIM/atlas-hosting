"use client";

import { type ReactNode, useEffect, useRef, useState } from "react";
import type { Page, Post, Site } from "../model/index.js";
import type { ConfirmRequest } from "./ConfirmDialog.js";
import { FieldInput } from "./fields.js";
import { Icon } from "./icons.js";
import { findLinkRefs, relinkSite } from "./links.js";
import { menuPlaces, type OwnLink, ownLinks } from "./menu-places.js";
import { PostList } from "./PostList.js";
import {
  addCategory,
  addPage,
  addPost,
  duplicatePage,
  removeCategory,
  removePage,
  removePost,
  renameCategory,
  setHomePage,
  setMenu,
  updatePage,
  updatePost,
} from "./site-ops.js";
import { type SharedPart, updateBlockProps } from "./tree.js";
import type { EditMeta } from "./types.js";

type Section = "categorias" | "menu" | "modelos" | "paginas" | "posts";

const SECTIONS: { id: Section; label: string }[] = [
  { id: "paginas", label: "Páginas" },
  { id: "posts", label: "Posts" },
  { id: "categorias", label: "Categorias" },
  { id: "modelos", label: "Modelos" },
  { id: "menu", label: "Menu" },
];

interface Props {
  confirm: (request: ConfirmRequest) => void;
  /** Categoria aberta no editor (rota `/category/…`), para marcar na lista. */
  currentCategoryId?: string;
  currentPage?: Page;
  currentPost?: Post;
  edit: (next: Site, meta?: EditMeta) => void;
  goTo: (path: string) => void;
  /** Abre uma parte que se repete no canvas (aba Modelos). */
  onOpenPart: (part: SharedPart) => void;
  onUploadImage?: (file: File) => Promise<string>;
  /** Partes que se repetem (cabeçalho, rodapé, layout dos posts e das categorias). */
  parts: SharedPart[];
  setPath: (path: string) => void;
  site: Site;
}

/** Páginas, posts, categorias e menu do site (o que não é bloco da página aberta). */
export function ContentPanel({
  currentCategoryId,
  currentPage,
  currentPost,
  confirm,
  edit,
  goTo,
  onOpenPart,
  onUploadImage,
  parts,
  setPath,
  site,
}: Props) {
  const [section, setSection] = useState<Section>("paginas");

  /** Confirma e exclui o post; se ele é usado como link, pergunta o que pôr no lugar. */
  const askRemovePost = (post: Post) => {
    const references = findLinkRefs(site, post.slug);
    const remove = (from: Site) => {
      edit(removePost(from, post.id), {
        kind: "Removido",
        label: `Post · ${post.title}`,
      });
      if (post.id === currentPost?.id) goTo("/blogs/");
    };
    confirm({
      confirmLabel: "Excluir",
      message:
        references.length > 0
          ? `O post sairá do site, mas ele é usado como link em ${references.length} ${references.length > 1 ? "lugares" : "lugar"}:`
          : "O post sairá do site.",
      onConfirm: () => remove(site),
      relink:
        references.length > 0
          ? {
              onConfirm: href => remove(relinkSite(site, post.slug, href)),
              pages: site.pages
                .filter(p => p.slug !== "404")
                .map(p => ({
                  href: p.slug ? `/${p.slug}/` : "/",
                  label: p.title,
                })),
              references,
            }
          : undefined,
      title: `Excluir o post "${post.title}"?`,
    });
  };

  return (
    <div className="sbe-pad">
      <div className="sbe-tabs2">
        {SECTIONS.map(s => (
          <button
            className={section === s.id ? "on" : ""}
            key={s.id}
            onClick={() => setSection(s.id)}
            type="button"
          >
            {s.label}
          </button>
        ))}
      </div>

      {section === "paginas" && (
        <>
          <NewItem
            label="Nova página"
            onCreate={title => {
              const res = addPage(site, title);
              edit(res.site, { kind: "Novo", label: `Página · ${title}` });
              goTo(`/${res.page.slug}/`);
            }}
          />
          <ul className="sbe-items">
            {site.pages.map(p => (
              <ItemRow
                active={currentPage?.id === p.id}
                key={p.id}
                name={p.title}
                onOpen={() => goTo(p.slug ? `/${p.slug}/` : "/")}
                onRename={title =>
                  edit(updatePage(site, p.id, { title }), {
                    label: `Renomeou a página · ${p.title} → ${title}`,
                  })
                }
              >
                {p.slug === "" ? <em> inicial</em> : null}
                {p.status === "draft" ? <em> rascunho</em> : null}
              </ItemRow>
            ))}
          </ul>
          {site.categories.length ? (
            <>
              <h4 className="sbe-h sbe-items-h">Páginas das categorias</h4>
              <p className="sbe-hint">
                As abas de notícias do menu (cada categoria tem a sua página,
                com os posts dela). O visual de todas é o Layout das categorias
                (aba Modelos); nome e endereço, na aba Categorias.
              </p>
              <ul className="sbe-items">
                {site.categories.map(c => (
                  <ItemRow
                    active={currentCategoryId === c.id}
                    key={c.id}
                    name={c.name}
                    onOpen={() => goTo(`/category/${c.slug}/`)}
                    onRename={name =>
                      edit(renameCategory(site, c.id, name), {
                        label: `Renomeou a categoria · ${c.name} → ${name}`,
                      })
                    }
                  >
                    <em> categoria</em>
                  </ItemRow>
                ))}
              </ul>
            </>
          ) : null}
          {currentPage && (
            <Drop title="Configurações da página">
              <FieldInput
                field={{ key: "title", kind: "text", label: "Título" }}
                onChange={v =>
                  edit(updatePage(site, currentPage.id, { title: String(v) }), {
                    key: `pt-${currentPage.id}`,
                    label: `Título da página · ${currentPage.title}`,
                  })
                }
                value={currentPage.title}
              />
              {currentPage.slug !== "" && (
                <label className="sbe-field">
                  <span>Endereço (slug)</span>
                  <input
                    defaultValue={currentPage.slug}
                    key={currentPage.id + currentPage.slug}
                    onBlur={e => {
                      const next = updatePage(site, currentPage.id, {
                        slug: e.target.value,
                      });
                      const page = next.pages.find(
                        p => p.id === currentPage.id
                      );
                      edit(next, {
                        label: `Endereço · ${currentPage.title}`,
                      });
                      if (page) setPath(`/${page.slug}/`);
                    }}
                    type="text"
                  />
                </label>
              )}
              <FieldInput
                field={{
                  key: "status",
                  kind: "select",
                  label: "Situação",
                  options: [
                    { label: "Publicada", value: "published" },
                    { label: "Rascunho", value: "draft" },
                  ],
                }}
                onChange={v =>
                  edit(
                    updatePage(site, currentPage.id, {
                      status: v as "draft" | "published",
                    }),
                    { label: `Situação · ${currentPage.title}` }
                  )
                }
                value={currentPage.status}
              />
              {currentPage.slug === "" ? (
                <p className="sbe-hint">
                  Esta é a página inicial do site (endereço /).
                </p>
              ) : currentPage.slug !== "404" ? (
                <button
                  className="sbe-btn"
                  onClick={() => {
                    const oldHome = site.pages.find(p => p.slug === "");
                    const links = findLinkRefs(site, currentPage.slug).length;
                    confirm({
                      confirmLabel: "Definir como inicial",
                      message: [
                        `O endereço / passa a abrir "${currentPage.title}".`,
                        oldHome
                          ? `"${oldHome.title}" continua no site, num endereço próprio.`
                          : "",
                        currentPage.status === "draft"
                          ? "A página será publicada."
                          : "",
                        links > 0
                          ? `Os links para /${currentPage.slug}/ (${links} ${links > 1 ? "lugares" : "lugar"}) passam a levar para /.`
                          : "",
                      ]
                        .filter(Boolean)
                        .join(" "),
                      onConfirm: () => {
                        edit(setHomePage(site, currentPage.id), {
                          label: `Página inicial · ${currentPage.title}`,
                        });
                        goTo("/");
                      },
                      title: `Usar "${currentPage.title}" como página inicial?`,
                    });
                  }}
                  type="button"
                >
                  Definir como página inicial
                </button>
              ) : null}
              <button
                className="sbe-btn"
                onClick={() => {
                  const res = duplicatePage(site, currentPage.id);
                  if (!res) return;
                  edit(res.site, {
                    kind: "Novo",
                    label: `Duplicou a página · ${currentPage.title}`,
                  });
                  goTo(`/${res.page.slug}/`);
                }}
                title="Cria uma cópia desta página (rascunho, com endereço próprio) logo abaixo dela"
                type="button"
              >
                <Icon name="copy" size={13} />
                Duplicar página
              </button>
              {currentPage.slug !== "" && (
                <div className="sbe-list-row">
                  <button
                    onClick={() => {
                      const href = `/${currentPage.slug}/`;
                      if (site.menu.some(m => m.href === href)) return;
                      edit(
                        setMenu(site, [
                          ...site.menu,
                          { href, label: currentPage.title },
                        ]),
                        { label: `Menu · ${currentPage.title}` }
                      );
                    }}
                    type="button"
                  >
                    Adicionar ao menu
                  </button>
                  <button
                    className="sbe-btn danger"
                    onClick={() => {
                      const references = findLinkRefs(site, currentPage.slug);
                      const remove = (from: Site) => {
                        edit(removePage(from, currentPage.id), {
                          kind: "Removido",
                          label: `Página · ${currentPage.title}`,
                        });
                        goTo("/");
                      };
                      confirm({
                        confirmLabel: "Excluir",
                        message:
                          references.length > 0
                            ? `A página sairá do site, mas ela é usada como link em ${references.length} ${references.length > 1 ? "lugares" : "lugar"}:`
                            : "A página sairá do site.",
                        onConfirm: () => remove(site),
                        relink:
                          references.length > 0
                            ? {
                                onConfirm: href =>
                                  remove(
                                    relinkSite(site, currentPage.slug, href)
                                  ),
                                pages: site.pages
                                  .filter(
                                    p =>
                                      p.id !== currentPage.id &&
                                      p.slug !== "404"
                                  )
                                  .map(p => ({
                                    href: p.slug ? `/${p.slug}/` : "/",
                                    label: p.title,
                                  })),
                                references,
                              }
                            : undefined,
                        title: `Excluir a página "${currentPage.title}"?`,
                      });
                    }}
                    type="button"
                  >
                    Excluir
                  </button>
                </div>
              )}
            </Drop>
          )}
        </>
      )}

      {section === "posts" && (
        <>
          <NewItem
            label="Novo post"
            onCreate={title => {
              const res = addPost(site, title, site.categories[0]?.id ?? null);
              edit(res.site, { kind: "Novo", label: `Post · ${title}` });
              goTo(`/${res.post.slug}/`);
            }}
          />
          <PostList
            currentId={currentPost?.id}
            onOpen={p => goTo(`/${p.slug}/`)}
            onRemove={askRemovePost}
            site={site}
          />
          {currentPost && (
            <Drop title="Configurações do post">
              <FieldInput
                field={{ key: "title", kind: "text", label: "Título" }}
                onChange={v =>
                  edit(updatePost(site, currentPost.id, { title: String(v) }), {
                    key: `ot-${currentPost.id}`,
                    label: `Título do post · ${currentPost.title}`,
                  })
                }
                value={currentPost.title}
              />
              <label className="sbe-field">
                <span>Endereço (slug)</span>
                <input
                  defaultValue={currentPost.slug}
                  key={currentPost.id + currentPost.slug}
                  onBlur={e => {
                    const next = updatePost(site, currentPost.id, {
                      slug: e.target.value,
                    });
                    const post = next.posts.find(p => p.id === currentPost.id);
                    edit(next, { label: `Endereço · ${currentPost.title}` });
                    if (post) setPath(`/${post.slug}/`);
                  }}
                  type="text"
                />
              </label>
              <FieldInput
                field={{
                  key: "categoryId",
                  kind: "select",
                  label: "Categoria",
                  options: [
                    { label: "Sem categoria", value: "" },
                    ...site.categories.map(c => ({
                      label: c.name,
                      value: c.id,
                    })),
                  ],
                }}
                onChange={v =>
                  edit(
                    updatePost(site, currentPost.id, {
                      categoryId: v ? String(v) : null,
                    }),
                    { label: `Categoria · ${currentPost.title}` }
                  )
                }
                value={currentPost.categoryId ?? ""}
              />
              <FieldInput
                field={{
                  key: "coverImage",
                  kind: "image",
                  label: "Imagem de capa",
                }}
                onChange={v =>
                  edit(
                    updatePost(site, currentPost.id, {
                      coverImage: v ? String(v) : null,
                    }),
                    {
                      key: `oc-${currentPost.id}`,
                      label: `Capa · ${currentPost.title}`,
                    }
                  )
                }
                onUpload={onUploadImage}
                value={currentPost.coverImage ?? ""}
              />
              <FieldInput
                field={{ key: "excerpt", kind: "textarea", label: "Resumo" }}
                onChange={v =>
                  edit(
                    updatePost(site, currentPost.id, { excerpt: String(v) }),
                    {
                      key: `oe-${currentPost.id}`,
                      label: `Resumo · ${currentPost.title}`,
                    }
                  )
                }
                value={currentPost.excerpt}
              />
              <label className="sbe-field">
                <span>Data de publicação</span>
                <input
                  onChange={e =>
                    edit(
                      updatePost(site, currentPost.id, {
                        publishedAt: e.target.value || null,
                      }),
                      { label: `Data · ${currentPost.title}` }
                    )
                  }
                  type="date"
                  value={currentPost.publishedAt ?? ""}
                />
              </label>
              <FieldInput
                field={{
                  key: "status",
                  kind: "select",
                  label: "Situação",
                  options: [
                    { label: "Publicado", value: "published" },
                    { label: "Rascunho", value: "draft" },
                  ],
                }}
                onChange={v =>
                  edit(
                    updatePost(site, currentPost.id, {
                      status: v as "draft" | "published",
                    }),
                    { label: `Situação · ${currentPost.title}` }
                  )
                }
                value={currentPost.status}
              />
              <button
                className="sbe-btn danger"
                onClick={() => askRemovePost(currentPost)}
                type="button"
              >
                Excluir post
              </button>
            </Drop>
          )}
        </>
      )}

      {section === "modelos" && (
        <>
          <p className="sbe-models-intro">
            Partes que se repetem: o que você muda nelas muda em todas as
            páginas onde aparecem. Uma página comum tem conteúdo próprio; o que
            deve aparecer em todas vai no Cabeçalho ou no Rodapé.
          </p>
          <ul className="sbe-models">
            {parts.map(part => (
              <li key={part.key}>
                <span>
                  <b>{part.label}</b>
                  <small>Igual {part.scope}.</small>
                </span>
                <button
                  className="sbe-btn"
                  onClick={() => onOpenPart(part)}
                  type="button"
                >
                  Editar
                </button>
              </li>
            ))}
          </ul>
        </>
      )}

      {section === "categorias" && (
        <>
          <NewItem
            label="Nova categoria"
            onCreate={name =>
              edit(addCategory(site, name), {
                kind: "Novo",
                label: `Categoria · ${name}`,
              })
            }
          />
          {site.categories.map(c => (
            <div className="sbe-list-row" key={c.id}>
              <input
                onChange={e =>
                  edit(renameCategory(site, c.id, e.target.value), {
                    key: `cn-${c.id}`,
                    label: `Categoria · ${c.name}`,
                  })
                }
                type="text"
                value={c.name}
              />
              <button
                onClick={() => goTo(`/category/${c.slug}/`)}
                type="button"
              >
                Ver
              </button>
              <button
                className="sbe-btn danger"
                onClick={() =>
                  confirm({
                    confirmLabel: "Excluir",
                    message: "Os posts ficam sem categoria.",
                    onConfirm: () =>
                      edit(removeCategory(site, c.id), {
                        kind: "Removido",
                        label: `Categoria · ${c.name}`,
                      }),
                    title: `Excluir a categoria "${c.name}"?`,
                  })
                }
                type="button"
              >
                ×
              </button>
            </div>
          ))}
        </>
      )}

      {section === "menu" && <MenuSection edit={edit} site={site} />}
    </div>
  );
}

/**
 * Aba Menu: as listas que o cabeçalho e o rodapé mostram de verdade (`menuPlaces`). Com os dois no menu do site,
 * uma lista só; quando um deles tem lista própria (faixa do topo em "Lista própria", rodapé personalizado), uma por
 * lugar, cada uma com o botão de voltar ao menu do site.
 */
function MenuSection({
  edit,
  site,
}: {
  edit: (next: Site, meta?: EditMeta) => void;
  site: Site;
}) {
  const places = menuPlaces(site);
  const single = places.length === 1;
  return (
    <>
      <p className="sbe-models-intro">
        {single
          ? "Este menu aparece no cabeçalho (e no menu do celular), na faixa de links do topo quando ela segue o menu e na coluna Menu do rodapé, com os submenus. Mudou aqui, muda em todos."
          : "O cabeçalho e o rodapé estão com listas diferentes: cada lugar mostra a sua, e cada uma se edita no seu grupo."}
      </p>
      {places.map(place => {
        if (place.kind === "menu")
          return (
            <section className="sbe-menu-place" key={place.kind}>
              {single ? null : (
                <>
                  <h4 className="sbe-h">{place.title}</h4>
                  <p className="sbe-hint">{place.note}</p>
                </>
              )}
              <LinkListEditor
                addLabel="+ Item de menu"
                get={m => ({ label: m.label, url: m.href })}
                items={site.menu}
                make={() => ({ href: "/", label: "Novo item" })}
                name="Menu"
                onChange={(next, meta) => edit(setMenu(site, next), meta)}
                set={(m, v) => ({ ...m, href: v.url, label: v.label })}
              />
            </section>
          );
        const key = place.kind === "topLinks" ? "topLinks" : "menuLinks";
        const block = [...site.header, ...site.footer].find(
          b => b.id === place.blockId
        );
        const name = place.kind === "topLinks" ? "Faixa do topo" : "Rodapé";
        return (
          <section className="sbe-menu-place" key={place.kind}>
            <h4 className="sbe-h">{place.title}</h4>
            <p className="sbe-hint">{place.note}</p>
            <LinkListEditor
              addLabel="+ Link"
              get={l => l}
              items={ownLinks(block, key)}
              make={() => ({ label: "Novo item", url: "/" })}
              name={name}
              onChange={(next, meta) =>
                edit(
                  updateBlockProps(site, place.blockId, { [key]: next }),
                  meta
                )
              }
              set={(_, v) => v}
            />
            <button
              className="sbe-btn"
              onClick={() =>
                edit(
                  updateBlockProps(
                    site,
                    place.blockId,
                    place.kind === "topLinks"
                      ? { topBar: "menu" }
                      : { menuLinks: [] }
                  ),
                  { label: `${name} · volta ao menu do site` }
                )
              }
              title="A lista própria deixa de valer e este lugar passa a mostrar o menu do site"
              type="button"
            >
              Usar o menu do site aqui
            </button>
          </section>
        );
      })}
    </>
  );
}

/** Lista de links editável (texto, link, ordem, remover, adicionar), para o menu do site e para as listas próprias. */
function LinkListEditor<T>({
  addLabel,
  get,
  items,
  make,
  name,
  onChange,
  set,
}: {
  addLabel: string;
  get: (item: T) => OwnLink;
  items: T[];
  make: () => T;
  /** Nome da lista no histórico ("Menu", "Rodapé"…). */
  name: string;
  onChange: (next: T[], meta: EditMeta) => void;
  set: (item: T, value: OwnLink) => T;
}) {
  const move = (i: number, by: -1 | 1) => {
    const copy = [...items];
    const [moved] = copy.splice(i, 1);
    if (moved !== undefined) copy.splice(i + by, 0, moved);
    onChange(copy, { label: `${name} · ordem` });
  };
  return (
    <>
      {items.map((item, i) => {
        const v = get(item);
        const patch = (value: OwnLink) =>
          items.map((m, j) => (j === i ? set(m, value) : m));
        return (
          // biome-ignore lint/suspicious/noArrayIndexKey: itens de menu não têm id
          <div className="sbe-box" key={i}>
            <FieldInput
              field={{ key: "label", kind: "text", label: "Texto" }}
              onChange={x =>
                onChange(patch({ ...v, label: String(x) }), {
                  key: `${name}-l-${i}`,
                  label: `${name} · ${v.label}`,
                })
              }
              value={v.label}
            />
            <FieldInput
              field={{ key: "href", kind: "url", label: "Link" }}
              onChange={x =>
                onChange(patch({ ...v, url: String(x) }), {
                  key: `${name}-u-${i}`,
                  label: `${name} · ${v.label}`,
                })
              }
              value={v.url}
            />
            <div className="sbe-list-row">
              <button
                disabled={i === 0}
                onClick={() => move(i, -1)}
                type="button"
              >
                ↑
              </button>
              <button
                disabled={i === items.length - 1}
                onClick={() => move(i, 1)}
                type="button"
              >
                ↓
              </button>
              <button
                className="sbe-btn danger"
                onClick={() =>
                  onChange(
                    items.filter((_, j) => j !== i),
                    { kind: "Removido", label: `${name} · ${v.label}` }
                  )
                }
                type="button"
              >
                Remover
              </button>
            </div>
          </div>
        );
      })}
      <button
        className="sbe-btn"
        onClick={() =>
          onChange([...items, make()], {
            kind: "Novo",
            label: `${name} · novo item`,
          })
        }
        type="button"
      >
        {addLabel}
      </button>
    </>
  );
}

/**
 * Linha da lista de páginas (e de categorias): clique abre; o lápis, ou dois cliques no nome, vira um campo para
 * renomear ali mesmo — Enter ou clicar fora salva, Esc cancela. Nome vazio não é salvo.
 */
function ItemRow({
  active,
  children,
  name,
  onOpen,
  onRename,
}: {
  active: boolean;
  /** Selos depois do nome ("inicial", "rascunho"…). */
  children?: ReactNode;
  name: string;
  onOpen: () => void;
  onRename: (name: string) => void;
}) {
  const [editing, setEditing] = useState(false);
  const [value, setValue] = useState(name);
  const input = useRef<HTMLInputElement>(null);
  // Ref (não o estado): o Enter fecha o campo e o navegador ainda dispara o blur dele; sem isso salvaria duas vezes.
  const open = useRef(false);
  useEffect(() => {
    if (editing) input.current?.select();
  }, [editing]);
  const start = () => {
    open.current = true;
    setValue(name);
    setEditing(true);
  };
  const finish = (save: boolean) => {
    if (!open.current) return;
    open.current = false;
    setEditing(false);
    const next = value.trim().slice(0, 120);
    if (save && next && next !== name) onRename(next);
  };
  return (
    <li className={active ? "on sbe-item" : "sbe-item"}>
      {editing ? (
        <input
          aria-label={`Novo nome para ${name}`}
          className="sbe-item-name"
          maxLength={120}
          onBlur={() => finish(true)}
          onChange={e => setValue(e.target.value)}
          onKeyDown={e => {
            if (e.key === "Enter") finish(true);
            if (e.key === "Escape") finish(false);
          }}
          ref={input}
          type="text"
          value={value}
        />
      ) : (
        <>
          <button
            onClick={onOpen}
            onDoubleClick={start}
            title="Clique abre · dois cliques renomeiam"
            type="button"
          >
            {name}
            {children}
          </button>
          <button
            aria-label={`Renomear ${name}`}
            className="sbe-item-ren"
            onClick={start}
            title="Renomear"
            type="button"
          >
            <Icon name="pencil" size={13} />
          </button>
        </>
      )}
    </li>
  );
}

/** Quadro que abre e fecha (aba Páginas): o título com a setinha; começa fechado, para a lista ficar organizada. */
function Drop({ children, title }: { children: ReactNode; title: string }) {
  const [open, setOpen] = useState(false);
  return (
    <div className={open ? "sbe-box sbe-drop open" : "sbe-box sbe-drop"}>
      <button
        aria-expanded={open}
        className="sbe-sec-head"
        onClick={() => setOpen(o => !o)}
        type="button"
      >
        <h4 className="sbe-h">{title}</h4>
        <Icon name={open ? "chevron-down" : "chevron-right"} size={14} />
      </button>
      {open ? <div className="sbe-drop-body">{children}</div> : null}
    </div>
  );
}

function NewItem({
  label,
  onCreate,
}: {
  label: string;
  onCreate: (value: string) => void;
}) {
  const [value, setValue] = useState("");
  return (
    <form
      className="sbe-list-row"
      onSubmit={e => {
        e.preventDefault();
        const v = value.trim();
        if (!v) return;
        onCreate(v);
        setValue("");
      }}
    >
      <input
        onChange={e => setValue(e.target.value)}
        placeholder={label}
        type="text"
        value={value}
      />
      <button type="submit">+</button>
    </form>
  );
}
