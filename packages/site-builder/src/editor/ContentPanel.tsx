"use client";

import {
  type ReactNode,
  type PointerEvent as ReactPointerEvent,
  useEffect,
  useRef,
  useState,
} from "react";
import type { Page, Post, Site } from "../model/index.js";
import type { ConfirmRequest } from "./ConfirmDialog.js";
import { type DragRowProps, useDragList } from "./drag-list.js";
import { FieldInput, Tip } from "./fields.js";
import { Icon } from "./icons.js";
import { LinkInput } from "./LinkInput.js";
import { findLinkRefs, relinkSite } from "./links.js";
import {
  applyMenuDrop,
  dropZone,
  type MenuDrop,
  type MenuSpot,
} from "./menu-drag.js";
import {
  menuOnlyItems,
  menuPath,
  menuPlaces,
  type OwnLink,
  ownLinks,
  removeMenuAt,
  renameMenuAt,
  targetForLabel,
  targetOf,
} from "./menu-places.js";
import { PostList } from "./PostList.js";
import {
  moveItem,
  orderEntries,
  readPagesOrder,
  setPagesOrder,
} from "./panel-order.js";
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
  currentPage?: Page;
  /** Endereço aberto no editor, para marcar na lista o item do menu aberto. */
  currentPath?: string;
  /** Endereço do site publicado (ex.: https://meusite.com), para "Copiar link"; sem ele, copia só o caminho. */
  siteUrl?: string;
  currentPost?: Post;
  edit: (next: Site, meta?: EditMeta) => void;
  goTo: (path: string) => void;
  /** Abre uma parte que se repete no canvas (aba Modelos). */
  onOpenPart: (part: SharedPart) => void;
  onUploadImage?: (file: File) => Promise<string>;
  /** Partes que se repetem (cabeçalho, rodapé, layout dos posts e das categorias). */
  parts: SharedPart[];
  /** Subconta "só posts": abre direto em Posts, sem as abas de páginas, categorias e partes do site. */
  postsOnly?: boolean;
  setPath: (path: string) => void;
  site: Site;
}

/** Páginas, posts, categorias e menu do site (o que não é bloco da página aberta). */
export function ContentPanel({
  currentPage,
  currentPath,
  currentPost,
  confirm,
  edit,
  goTo,
  onOpenPart,
  onUploadImage,
  parts,
  postsOnly = false,
  setPath,
  site,
  siteUrl,
}: Props) {
  const [section, setSection] = useState<Section>(
    postsOnly ? "posts" : "paginas"
  );

  /** Endereço completo para "Copiar link": com o domínio do site quando ele está publicado, senão só o caminho. */
  const linkTo = (path: string) => (siteUrl ? `${siteUrl}${path}` : path);

  /** Confirma e faz da página a inicial (endereço /), contando o que muda; abre a nova inicial. */
  const askSetHome = (page: Page) => {
    if (page.slug === "" || page.slug === "404") return;
    const oldHome = site.pages.find(p => p.slug === "");
    const links = findLinkRefs(site, page.slug).length;
    confirm({
      confirmLabel: "Definir como inicial",
      message: [
        `O endereço / passa a abrir "${page.title}".`,
        oldHome
          ? `"${oldHome.title}" continua no site, num endereço próprio.`
          : "",
        page.status === "draft" ? "A página será publicada." : "",
        links > 0
          ? `Os links para /${page.slug}/ (${links} ${links > 1 ? "lugares" : "lugar"}) passam a levar para /.`
          : "",
      ]
        .filter(Boolean)
        .join(" "),
      onConfirm: () => {
        edit(setHomePage(site, page.id), {
          label: `Página inicial · ${page.title}`,
        });
        goTo("/");
      },
      title: `Usar "${page.title}" como página inicial?`,
    });
  };

  /** Confirma e exclui a página; se ela é usada como link, pergunta o que pôr no lugar. A inicial não sai. */
  const askRemovePage = (page: Page) => {
    if (page.slug === "") return;
    const references = findLinkRefs(site, page.slug);
    const remove = (from: Site) => {
      edit(removePage(from, page.id), {
        kind: "Removido",
        label: `Página · ${page.title}`,
      });
      if (page.id === currentPage?.id) goTo("/");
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
              onConfirm: href => remove(relinkSite(site, page.slug, href)),
              pages: site.pages
                .filter(p => p.id !== page.id && p.slug !== "404")
                .map(p => ({
                  href: p.slug ? `/${p.slug}/` : "/",
                  label: p.title,
                })),
              references,
            }
          : undefined,
      title: `Excluir a página "${page.title}"?`,
    });
  };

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

  // Lista de Páginas: as páginas e as abas do menu juntas, na ordem que a pessoa deixou arrastando.
  const pageEntries = orderEntries(
    [
      ...site.pages.map(page => ({ key: `p:${page.id}`, page })),
      ...menuOnlyItems(site).map(menu => ({
        key: `m:${menuPath(menu.href)}`,
        menu,
      })),
    ] as {
      key: string;
      menu?: ReturnType<typeof menuOnlyItems>[number];
      page?: Site["pages"][number];
    }[],
    readPagesOrder(site.theme)
  );
  const pageDrag = useDragList((from, to) => {
    const moved = pageEntries[from];
    const keys = moveItem(
      pageEntries.map(e => e.key),
      from,
      to
    );
    edit(setPagesOrder(site, keys), {
      label: `Ordem das páginas · ${moved?.page?.title ?? moved?.menu?.label ?? ""}`,
    });
  });
  const categoryDrag = useDragList((from, to) => {
    const moved = site.categories[from];
    edit(
      { ...site, categories: moveItem(site.categories, from, to) },
      { label: `Ordem das categorias · ${moved?.name ?? ""}` }
    );
  });

  const pageRow = (p: Page, index: number, key: string) => (
    <ItemRow
      active={currentPage?.id === p.id}
      drag={pageDrag.rowProps(index)}
      home={
        p.slug === ""
          ? "current"
          : p.slug === "404"
            ? undefined
            : () => askSetHome(p)
      }
      key={key}
      link={linkTo(p.slug ? `/${p.slug}/` : "/")}
      name={p.title}
      noDelete={
        p.slug === ""
          ? "A página inicial não pode ser excluída (defina outra como inicial antes)."
          : undefined
      }
      onDelete={() => askRemovePage(p)}
      onOpen={() => goTo(p.slug ? `/${p.slug}/` : "/")}
      onRename={title =>
        edit(updatePage(site, p.id, { title }), {
          label: `Renomeou a página · ${p.title} → ${title}`,
        })
      }
    >
      {p.slug === "" ? <em> inicial</em> : null}
      {p.status === "draft" ? (
        <em title="Rascunho: não vai para o site publicado. Mude a Situação para Publicada.">
          {" "}
          rascunho
        </em>
      ) : null}
    </ItemRow>
  );
  // O que o menu abre e não é uma das páginas (as abas de categoria…): aparece junto, como no cabeçalho.
  const menuRow = (
    m: ReturnType<typeof menuOnlyItems>[number],
    index: number,
    key: string
  ) => (
    <ItemRow
      active={menuPath(currentPath ?? "") === menuPath(m.href)}
      deleteLabel="Remover do menu"
      drag={pageDrag.rowProps(index)}
      key={key}
      link={linkTo(m.href)}
      name={m.label}
      onDelete={() =>
        confirm({
          confirmLabel: "Remover",
          message:
            "O item sai do menu (cabeçalho, menu do celular e rodapé). O que ele abre, como a categoria e os posts dela, continua no site.",
          onConfirm: () =>
            edit(setMenu(site, removeMenuAt(site.menu, m.at)), {
              kind: "Removido",
              label: `Menu · ${m.label}`,
            }),
          title: `Remover "${m.label}" do menu?`,
        })
      }
      onOpen={() => goTo(m.href)}
      onRename={label =>
        edit(setMenu(site, renameMenuAt(site.menu, m.at, label)), {
          label: `Renomeou no menu · ${m.label} → ${label}`,
        })
      }
    />
  );

  return (
    <div className="sbe-pad">
      <div className="sbe-tabs2" hidden={postsOnly}>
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
            {pageEntries.map((entry, index) =>
              entry.page
                ? pageRow(entry.page, index, entry.key)
                : entry.menu
                  ? menuRow(entry.menu, index, entry.key)
                  : null
            )}
          </ul>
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
              {currentPage.status === "draft" ? (
                <>
                  <p className="sbe-hint">
                    Rascunho: não aparece no site publicado.
                  </p>
                  <Tip>
                    Quem abrir o endereço dela vê “página não encontrada”. Mude
                    para Publicada e publique o site.
                  </Tip>
                </>
              ) : null}
              <FieldInput
                field={{
                  help: "Página solta, como um link na bio: o menu do topo e o rodapé do site (e o que mora nele, como o WhatsApp flutuante) não aparecem nela.",
                  key: "bare",
                  kind: "switch",
                  label: "Sem cabeçalho e rodapé do site",
                }}
                onChange={v =>
                  edit(
                    updatePage(site, currentPage.id, {
                      bare: v === "yes" ? true : undefined,
                    }),
                    { label: `Cabeçalho e rodapé · ${currentPage.title}` }
                  )
                }
                value={currentPage.bare ? "yes" : "no"}
              />
              {currentPage.slug === "" ? (
                <p className="sbe-hint">
                  Esta é a página inicial do site (endereço /).
                </p>
              ) : currentPage.slug !== "404" ? (
                <button
                  className="sbe-btn"
                  onClick={() => askSetHome(currentPage)}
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
                    onClick={() => askRemovePage(currentPage)}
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
            onMove={(p, categoryId) =>
              edit(updatePost(site, p.id, { categoryId }), {
                label: `Categoria · ${p.title} → ${
                  site.categories.find(c => c.id === categoryId)?.name ??
                  "Sem categoria"
                }`,
              })
            }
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
                field={{
                  itemFields: [{ key: "src", kind: "image", label: "Imagem" }],
                  key: "gallery",
                  kind: "list",
                  label: "Mais imagens para o destaque (slide)",
                }}
                onChange={v =>
                  edit(
                    updatePost(site, currentPost.id, {
                      // Item vazio fica (acabou de ser adicionado e ainda não tem imagem); o slide ignora.
                      gallery: (Array.isArray(v) ? v : [])
                        .map(item =>
                          String((item as { src?: unknown })?.src ?? "").trim()
                        )
                        .slice(0, 12),
                    }),
                    {
                      key: `og-${currentPost.id}`,
                      label: `Imagens do destaque · ${currentPost.title}`,
                    }
                  )
                }
                onUpload={onUploadImage}
                value={(currentPost.gallery ?? []).map(src => ({ src }))}
              />
              <Tip
                items={[
                  "Na Vitrine do portal, quando este post está no destaque, a capa e estas imagens passam em slide, com o título do post.",
                  "Para vários posts passarem no destaque, selecione a Vitrine e aumente “Posts no destaque”.",
                ]}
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
          <Tip
            items={[
              "Partes que se repetem: o que você muda nelas muda em todas as páginas onde aparecem.",
              "Uma página comum tem conteúdo próprio; o que deve aparecer em todas vai no Cabeçalho ou no Rodapé.",
            ]}
          />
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
          {site.categories.map((c, index) => (
            <div
              className="sbe-list-row"
              key={c.id}
              {...categoryDrag.rowProps(index)}
            >
              <DragGrip />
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

/** Subitens do menu do site (submenu do cabeçalho); o item automático "Categorias" usa as categorias. */
const MENU_SUBS: SubLinks<Site["menu"][number]> = {
  from: l => ({ href: l.url, label: l.label }),
  get: m =>
    m.dynamic
      ? null
      : (m.children ?? []).map(c => ({ label: c.label, url: c.href })),
  set: (m, kids) => {
    const { children: _, ...rest } = m;
    return kids.length
      ? { ...rest, children: kids.map(k => ({ href: k.url, label: k.label })) }
      : rest;
  },
};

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
      <Tip
        items={
          single
            ? [
                "Este menu aparece no cabeçalho, no menu do celular, na faixa de links do topo (quando ela segue o menu) e na coluna Menu do rodapé, com os submenus.",
                "Mudou aqui, muda em todos esses lugares.",
              ]
            : [
                "O cabeçalho e o rodapé estão com listas diferentes: cada lugar mostra a sua.",
                "Cada uma se edita no seu grupo; “Usar o menu do site aqui” junta de novo.",
              ]
        }
      />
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
                onChange={(next, meta, base) =>
                  edit(setMenu(base ?? site, next), meta)
                }
                set={(m, v) => ({ ...m, href: v.url, label: v.label })}
                site={site}
                subs={MENU_SUBS}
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
              onChange={(next, meta, base) =>
                edit(
                  updateBlockProps(base ?? site, place.blockId, {
                    [key]: next,
                  }),
                  meta
                )
              }
              set={(_, v) => v}
              site={site}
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

/**
 * Para onde o item do menu leva. Normal: a lista "Abre" com as páginas e categorias do site (o endereço o sistema monta
 * sozinho). Com o switch "Link externo" ligado: um campo para colar o endereço de fora (outro site, WhatsApp…).
 * Desligar volta para a página ou categoria com o mesmo nome do item (ou a inicial).
 */
/** Dá para criar uma categoria com o texto do item: tem nome e ainda não existe categoria com ele. */
function canCreateCategory(site: Site, label: string): boolean {
  const norm = (v: string) =>
    v
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .trim()
      .toLowerCase();
  const name = norm(label);
  return (
    Boolean(name) &&
    name !== "novo item" &&
    !site.categories.some(c => norm(c.name) === name)
  );
}

/** Valor da opção "+ Criar categoria" no select do link. */
const NEW_CATEGORY = "__nova-categoria__";

function LinkField({
  label,
  onChange,
  onCreateCategory,
  site,
  value,
}: {
  /** Texto do item: ao ligar o switch, o sistema acha a página ou categoria com esse nome. */
  label: string;
  onChange: (href: string) => void;
  /**
   * Item sem página nem categoria com o nome dele ("XPTO"): a opção "+ Criar categoria" cria a categoria e aponta o
   * item para ela — a aba vira uma categoria de verdade (aparece no Novo post e no Trocar de categoria).
   */
  onCreateCategory?: (name: string) => void;
  site: Site;
  value: string;
}) {
  const create =
    onCreateCategory && canCreateCategory(site, label)
      ? [
          {
            label: `+ Criar a categoria “${label.trim()}”`,
            value: NEW_CATEGORY,
          },
        ]
      : undefined;
  return (
    <div className="sbe-field sbe-linkfield">
      <span>Abre</span>
      {/* Mesmo controle de todo link do editor: ligado = página ou categoria do site; desligado = link externo. */}
      <LinkInput
        autoTarget={() => {
          const href = targetForLabel(site, label);
          return targetOf(site, href) && href !== "/" ? href : undefined;
        }}
        extraOptions={create}
        onChange={onChange}
        onExtra={() => onCreateCategory?.(label.trim())}
        placeholder="https://… (outro site, WhatsApp, Instagram…)"
        value={value}
      />
    </div>
  );
}

/** Nova posição do item `i` depois de mover o item `from` para `to` (como `moveItem`). */
function movedIndex(i: number, from: number, to: number): number {
  if (i === from) return to;
  if (from < to && i > from && i <= to) return i - 1;
  if (to < from && i >= to && i < from) return i + 1;
  return i;
}

/** Como ler e gravar os subitens de um item da lista (só o menu do site tem submenu). */
interface SubLinks<T> {
  /** Subitem que vira item principal. */
  from: (link: OwnLink) => T;
  /** Subitens do item; `null` = automáticos (o item "Categorias" mostra as categorias do site). */
  get: (item: T) => OwnLink[] | null;
  set: (item: T, kids: OwnLink[]) => T;
}

/** Arrasto em andamento no editor do menu: o que, para onde e onde está o ponteiro (para a etiqueta que o segue). */
interface MenuDragState {
  drop: MenuDrop | null;
  from: MenuSpot;
  label: string;
  x: number;
  y: number;
}

interface MenuDrag {
  start: (
    e: ReactPointerEvent<HTMLElement>,
    from: MenuSpot,
    label: string,
    nestable: boolean
  ) => void;
  state: MenuDragState | null;
}

/** O primeiro ancestral que rola (o painel), para rolar sozinho quando o arrasto chega perto da borda. */
function scrollParent(el: HTMLElement | null): HTMLElement | null {
  for (let at = el?.parentElement; at; at = at.parentElement) {
    const { overflowY } = getComputedStyle(at);
    if (/(auto|scroll)/.test(overflowY) && at.scrollHeight > at.clientHeight)
      return at;
  }
  return null;
}

/**
 * Arrastar itens e subitens do menu pelo puxador (como no menu do WordPress): solto entre dois itens, muda a ordem; no
 * meio de um item, vira subitem dele; um subitem solto entre os itens principais volta a ser item principal. A caixa de
 * destino mostra onde vai cair (linha em cima/embaixo, ou contorno quando vira subitem); Esc cancela.
 */
function useMenuDrag(
  list: string,
  onDrop: (from: MenuSpot, drop: MenuDrop) => void
): MenuDrag {
  const [state, setState] = useState<MenuDragState | null>(null);
  const start: MenuDrag["start"] = (e, from, label, nestable) => {
    if (e.button !== 0) return;
    e.preventDefault();
    e.stopPropagation();
    const scroller = scrollParent(e.currentTarget);
    let x = e.clientX;
    let y = e.clientY;
    let cur: MenuDragState = { drop: null, from, label, x, y };
    setState(cur);
    document.body.style.userSelect = "none";
    const locate = () => {
      const el = document
        .elementFromPoint(x, y)
        ?.closest<HTMLElement>(`[data-menu-list="${CSS.escape(list)}"]`);
      let drop: MenuDrop | null = null;
      const i = Number(el?.dataset.menuI);
      const k =
        el?.dataset.menuK === undefined ? undefined : Number(el.dataset.menuK);
      // Em cima dele mesmo: sem destino.
      if (el && Number.isInteger(i) && !(i === from.i && k === from.k)) {
        const zone = dropZone(
          el.getBoundingClientRect(),
          y,
          k === undefined ? "item" : "sub",
          k === undefined &&
            nestable &&
            el.dataset.menuNest === "1" &&
            !(from.k === undefined && from.i === i)
        );
        drop =
          zone === "inside"
            ? { at: "inside", i }
            : { at: zone, i, ...(k === undefined ? {} : { k }) };
      }
      cur = { ...cur, drop, x, y };
      setState(cur);
    };
    // Perto da borda do painel, rola sozinho (e recalcula o destino, que andou junto).
    let raf = 0;
    const tick = () => {
      if (scroller) {
        const r = scroller.getBoundingClientRect();
        const by =
          y < r.top + 48
            ? -(r.top + 48 - y) / 3
            : y > r.bottom - 48
              ? (y - (r.bottom - 48)) / 3
              : 0;
        if (by) {
          scroller.scrollTop += by;
          locate();
        }
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    const move = (ev: PointerEvent) => {
      ev.preventDefault();
      x = ev.clientX;
      y = ev.clientY;
      locate();
    };
    const finish = (ok: boolean) => {
      cancelAnimationFrame(raf);
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
      window.removeEventListener("pointercancel", cancel);
      window.removeEventListener("keydown", key, true);
      document.body.style.userSelect = "";
      setState(null);
      if (ok && cur.drop) onDrop(cur.from, cur.drop);
    };
    const up = () => finish(true);
    const cancel = () => finish(false);
    const key = (ev: KeyboardEvent) => {
      if (ev.key !== "Escape") return;
      ev.preventDefault();
      ev.stopPropagation();
      finish(false);
    };
    window.addEventListener("pointermove", move, { passive: false });
    window.addEventListener("pointerup", up);
    window.addEventListener("pointercancel", cancel);
    window.addEventListener("keydown", key, true);
  };
  return { start, state };
}

/** Onde a caixa `spot` aparece no arrasto: é a arrastada, ou o destino (linha antes/depois, ou "vira subitem"). */
function dropAttrs(drag: MenuDrag, spot: MenuSpot) {
  const st = drag.state;
  if (!st) return {};
  const self = st.from.i === spot.i && st.from.k === spot.k;
  const d = st.drop;
  const here =
    d &&
    d.i === spot.i &&
    (d.at === "inside" ? spot.k === undefined : d.k === spot.k);
  return {
    "data-drag-self": self ? "" : undefined,
    "data-drop": here ? d.at : undefined,
  };
}

/** Puxador de uma caixa do menu (no toque também: não rola a tela). */
function MenuGrip({
  onPointerDown,
}: {
  onPointerDown: (e: ReactPointerEvent<HTMLElement>) => void;
}) {
  return (
    <span
      aria-hidden="true"
      className="sbe-menu-grip"
      onPointerDown={onPointerDown}
      title="Arraste: entre dois itens muda a ordem; no meio de um item vira subitem dele"
    >
      <Icon name="grip-vertical" size={14} />
    </span>
  );
}

/**
 * Lista de links editável (texto, link, ordem, remover, adicionar), para o menu do site e para as listas próprias.
 * Cada item começa fechado, só com o texto (e "N subitens"): clicar abre os campos; item novo já abre. A ordem muda
 * pelo puxador (arrastar entre dois itens; no meio de um item vira subitem dele) ou com ↑ ↓ no item aberto.
 */
function LinkListEditor<T>({
  addLabel,
  get,
  items,
  make,
  name,
  onChange,
  set,
  site,
  subs,
}: {
  addLabel: string;
  get: (item: T) => OwnLink;
  items: T[];
  make: () => T;
  /** Nome da lista no histórico ("Menu", "Rodapé"…). */
  name: string;
  /** `base`: site já com outra mudança junto (ex.: a categoria nova criada pelo item), aplicado numa edição só. */
  onChange: (next: T[], meta: EditMeta, base?: Site) => void;
  set: (item: T, value: OwnLink) => T;
  site: Site;
  /** Com isto cada item ganha a lista de subitens (submenu) e os botões de virar subitem / item principal. */
  subs?: SubLinks<T>;
}) {
  // Itens abertos (por posição): começam fechados; reordenar, remover e virar subitem levam o aberto junto.
  const [open, setOpen] = useState<Set<number>>(() => new Set());
  const reindex = (map: (i: number) => number | null) =>
    setOpen(prev => {
      const next = new Set<number>();
      for (const i of prev) {
        const j = map(i);
        if (j !== null) next.add(j);
      }
      return next;
    });
  const toggle = (i: number) =>
    setOpen(prev => {
      const next = new Set(prev);
      if (next.has(i)) next.delete(i);
      else next.add(i);
      return next;
    });
  const move = (i: number, by: -1 | 1) => {
    onChange(moveItem(items, i, i + by), { label: `${name} · ordem` });
    reindex(j => movedIndex(j, i, i + by));
  };
  const labelAt = (spot: MenuSpot) => {
    const it = items[spot.i];
    if (it === undefined) return "";
    return spot.k === undefined
      ? get(it).label
      : (subs?.get(it)?.[spot.k]?.label ?? "");
  };
  const drag = useMenuDrag(name, (from, drop) => {
    const next = applyMenuDrop(items, get, subs, from, drop);
    if (!next) return;
    const what = labelAt(from);
    const into = items[drop.i];
    onChange(next, {
      label:
        drop.at === "inside" && into !== undefined
          ? `${name} · “${what}” virou subitem de “${get(into).label}”`
          : `${name} · “${what}” mudou de lugar`,
    });
    // Arrastar pode mudar as posições de vários itens (e subitens): fecha todos, para nenhum abrir no lugar errado.
    setOpen(new Set());
  });
  const st = drag.state;
  const into = st?.drop?.at === "inside" ? items[st.drop.i] : undefined;
  return (
    <>
      {items.map((item, i) => {
        const v = get(item);
        const patch = (value: OwnLink) =>
          items.map((m, j) => (j === i ? set(m, value) : m));
        const kids = subs ? subs.get(item) : null;
        const isOpen = open.has(i);
        return (
          <div
            className={
              isOpen
                ? "sbe-box sbe-menu-box sbe-menu-item open"
                : "sbe-box sbe-menu-box sbe-menu-item"
            }
            data-menu-i={i}
            data-menu-list={name}
            data-menu-nest={kids !== null ? "1" : undefined}
            // biome-ignore lint/suspicious/noArrayIndexKey: itens de menu não têm id
            key={i}
            {...dropAttrs(drag, { i })}
          >
            <MenuGrip
              onPointerDown={e =>
                drag.start(
                  e,
                  { i },
                  v.label,
                  Boolean(subs) && kids !== null && kids.length === 0
                )
              }
            />
            <button
              aria-expanded={isOpen}
              className="sbe-sec-head sbe-menu-head"
              onClick={() => toggle(i)}
              type="button"
            >
              <span className="sbe-menu-label">
                {v.label.trim() || "Sem texto"}
                {kids?.length ? (
                  <small>
                    {kids.length} {kids.length === 1 ? "subitem" : "subitens"}
                  </small>
                ) : null}
              </span>
              <Icon
                name={isOpen ? "chevron-down" : "chevron-right"}
                size={14}
              />
            </button>
            {isOpen ? (
              <div className="sbe-menu-body">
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
                <LinkField
                  label={v.label}
                  onChange={url =>
                    onChange(patch({ ...v, url }), {
                      key: `${name}-u-${i}`,
                      label: `${name} · ${v.label}`,
                    })
                  }
                  onCreateCategory={categoryName => {
                    const withCat = addCategory(site, categoryName);
                    const cat =
                      withCat.categories[withCat.categories.length - 1];
                    if (!cat) return;
                    onChange(
                      patch({ ...v, url: `/category/${cat.slug}/` }),
                      { kind: "Novo", label: `Categoria · ${categoryName}` },
                      withCat
                    );
                  }}
                  site={site}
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
                    onClick={() => {
                      onChange(
                        items.filter((_, j) => j !== i),
                        { kind: "Removido", label: `${name} · ${v.label}` }
                      );
                      reindex(j => (j === i ? null : j > i ? j - 1 : j));
                    }}
                    type="button"
                  >
                    Remover
                  </button>
                </div>
                {subs ? (
                  <SubLinkList
                    drag={drag}
                    index={i}
                    item={item}
                    items={items}
                    name={name}
                    onChange={onChange}
                    onReindex={reindex}
                    site={site}
                    subs={subs}
                    value={v}
                    view={get}
                  />
                ) : null}
              </div>
            ) : null}
          </div>
        );
      })}
      <button
        className="sbe-btn"
        onClick={() => {
          onChange([...items, make()], {
            kind: "Novo",
            label: `${name} · novo item`,
          });
          // O item novo já vem aberto, para escrever o texto e o link.
          setOpen(prev => new Set(prev).add(items.length));
        }}
        type="button"
      >
        {addLabel}
      </button>
      {st ? (
        <div
          aria-hidden="true"
          className="sbe-menu-ghost"
          style={{ left: st.x + 14, top: st.y + 10 }}
        >
          <b>{labelAt(st.from) || "Item"}</b>
          {into !== undefined ? (
            <span>→ subitem de “{get(into).label}”</span>
          ) : null}
        </div>
      ) : null}
    </>
  );
}

/**
 * Subitens de um item do menu (o submenu que abre no cabeçalho): texto, link, ordem, remover, "+ Subitem" e
 * "← Virar item principal". Num item sem subitens que não é o primeiro, "→ Virar subitem de “anterior”" o põe
 * dentro do item de cima (como arrastar para a direita no menu do WordPress). Um nível só. Cada subitem também
 * começa fechado e arrasta pelo puxador.
 */
function SubLinkList<T>({
  drag,
  index,
  item,
  items,
  name,
  onChange,
  onReindex,
  site,
  subs,
  value,
  view,
}: {
  drag: MenuDrag;
  index: number;
  item: T;
  items: T[];
  name: string;
  onChange: (next: T[], meta: EditMeta, base?: Site) => void;
  /** Itens do menu mudaram de posição (subitem virou item, item virou subitem): leva junto quais estão abertos. */
  onReindex: (map: (i: number) => number | null) => void;
  site: Site;
  subs: SubLinks<T>;
  value: OwnLink;
  view: (item: T) => OwnLink;
}) {
  const kids = subs.get(item);
  // Subitens abertos (por posição): também começam fechados.
  const [open, setOpen] = useState<Set<number>>(() => new Set());
  const reindex = (map: (k: number) => number | null) =>
    setOpen(prev => {
      const next = new Set<number>();
      for (const k of prev) {
        const j = map(k);
        if (j !== null) next.add(j);
      }
      return next;
    });
  const toggle = (k: number) =>
    setOpen(prev => {
      const next = new Set(prev);
      if (next.has(k)) next.delete(k);
      else next.add(k);
      return next;
    });
  if (kids === null)
    return (
      <p className="sbe-hint">
        Subitens: as categorias do site (entram sozinhas no submenu).
      </p>
    );
  const prev = index > 0 ? items[index - 1] : undefined;
  const prevKids = prev === undefined ? null : subs.get(prev);
  const withKids = (next: OwnLink[]) =>
    items.map((m, j) => (j === index ? subs.set(m, next) : m));
  const moveKid = (k: number, by: -1 | 1) => {
    onChange(withKids(moveItem(kids, k, k + by)), {
      label: `${name} · ${value.label} · ordem`,
    });
    reindex(j => movedIndex(j, k, k + by));
  };
  const dropKid = (k: number) =>
    reindex(j => (j === k ? null : j > k ? j - 1 : j));
  return (
    <div className="sbe-subitems">
      {kids.length ? (
        <span className="sbe-subitems-h">Subitens (submenu)</span>
      ) : null}
      {kids.map((k, ki) => {
        const patch = (next: OwnLink) =>
          withKids(kids.map((x, j) => (j === ki ? next : x)));
        const isOpen = open.has(ki);
        return (
          <div
            className="sbe-box sbe-subbox sbe-menu-box sbe-menu-item"
            data-menu-i={index}
            data-menu-k={ki}
            data-menu-list={name}
            // biome-ignore lint/suspicious/noArrayIndexKey: subitens não têm id
            key={ki}
            {...dropAttrs(drag, { i: index, k: ki })}
          >
            <MenuGrip
              onPointerDown={e =>
                drag.start(e, { i: index, k: ki }, k.label, true)
              }
            />
            <button
              aria-expanded={isOpen}
              className="sbe-sec-head sbe-menu-head"
              onClick={() => toggle(ki)}
              type="button"
            >
              <span className="sbe-menu-label">
                {k.label.trim() || "Sem texto"}
              </span>
              <Icon
                name={isOpen ? "chevron-down" : "chevron-right"}
                size={14}
              />
            </button>
            {isOpen ? (
              <div className="sbe-menu-body">
                <FieldInput
                  field={{ key: "label", kind: "text", label: "Texto" }}
                  onChange={x =>
                    onChange(patch({ ...k, label: String(x) }), {
                      key: `${name}-sl-${index}-${ki}`,
                      label: `${name} · ${value.label} › ${k.label}`,
                    })
                  }
                  value={k.label}
                />
                <LinkField
                  label={k.label}
                  onChange={url =>
                    onChange(patch({ ...k, url }), {
                      key: `${name}-su-${index}-${ki}`,
                      label: `${name} · ${value.label} › ${k.label}`,
                    })
                  }
                  site={site}
                  value={k.url}
                />
                <div className="sbe-list-row">
                  <button
                    disabled={ki === 0}
                    onClick={() => moveKid(ki, -1)}
                    type="button"
                  >
                    ↑
                  </button>
                  <button
                    disabled={ki === kids.length - 1}
                    onClick={() => moveKid(ki, 1)}
                    type="button"
                  >
                    ↓
                  </button>
                  <button
                    className="sbe-btn"
                    onClick={() => {
                      const next = withKids(kids.filter((_, j) => j !== ki));
                      next.splice(index + 1, 0, subs.from(k));
                      onChange(next, {
                        label: `${name} · “${k.label}” virou item principal`,
                      });
                      dropKid(ki);
                      onReindex(j => (j > index ? j + 1 : j));
                    }}
                    title="Sai do submenu e vira um item do menu, logo depois deste"
                    type="button"
                  >
                    ← Item principal
                  </button>
                  <button
                    className="sbe-btn danger"
                    onClick={() => {
                      onChange(withKids(kids.filter((_, j) => j !== ki)), {
                        kind: "Removido",
                        label: `${name} · ${value.label} › ${k.label}`,
                      });
                      dropKid(ki);
                    }}
                    type="button"
                  >
                    Remover
                  </button>
                </div>
              </div>
            ) : null}
          </div>
        );
      })}
      <div className="sbe-list-row">
        <button
          className="sbe-btn"
          onClick={() => {
            onChange(withKids([...kids, { label: "Novo subitem", url: "/" }]), {
              kind: "Novo",
              label: `${name} · ${value.label} › novo subitem`,
            });
            setOpen(prev => new Set(prev).add(kids.length));
          }}
          title={`Abre um submenu em “${value.label}” no cabeçalho`}
          type="button"
        >
          + Subitem
        </button>
        {prev !== undefined && prevKids !== null && kids.length === 0 ? (
          <button
            className="sbe-btn"
            onClick={() => {
              const next = items
                .map((m, j) =>
                  j === index - 1 ? subs.set(m, [...prevKids, value]) : m
                )
                .filter((_, j) => j !== index);
              onChange(next, {
                label: `${name} · “${value.label}” virou subitem de “${view(prev).label}”`,
              });
              onReindex(j => (j === index ? null : j > index ? j - 1 : j));
            }}
            title={`Vai para dentro do submenu de “${view(prev).label}” (o item de cima)`}
            type="button"
          >
            → Subitem de “{view(prev).label}”
          </button>
        ) : null}
      </div>
    </div>
  );
}

/** Copia o texto para a área de transferência (com o jeito antigo de reserva, para navegador sem permissão). */
async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    const area = document.createElement("textarea");
    area.value = text;
    area.style.position = "fixed";
    area.style.opacity = "0";
    document.body.append(area);
    area.select();
    const ok = document.execCommand("copy");
    area.remove();
    return ok;
  }
}

/**
 * Linha da lista de Páginas: clique abre; os três pontinhos abrem o menu com Copiar link, Renomear (vira um campo ali
 * mesmo: Enter ou clicar fora salva, Esc cancela; nome vazio não salva) e Excluir. Dois cliques no nome também
 * renomeiam.
 */
/** Puxador de arrastar (no toque é por ele; com o mouse, a linha inteira arrasta). */
const DragGrip = () => (
  <span
    aria-hidden="true"
    className="sbe-drag-grip"
    data-drag-grip=""
    title="Arraste para mudar a ordem"
  >
    <Icon name="grip-vertical" size={12} />
  </span>
);

function ItemRow({
  active,
  children,
  deleteLabel = "Excluir",
  drag,
  home,
  link,
  name,
  noDelete,
  onDelete,
  onOpen,
  onRename,
}: {
  active: boolean;
  /** Selos depois do nome ("inicial", "rascunho"…). */
  children?: ReactNode;
  deleteLabel?: string;
  /** Arrastar para mudar a ordem da lista (`useDragList`). */
  drag?: DragRowProps;
  /**
   * Página do site: "Definir como página inicial" no menu (`"current"` = já é a inicial, a opção fica desativada).
   * Sem isso (itens do menu que são categorias, 404), a opção não aparece.
   */
  home?: "current" | (() => void);
  /** Endereço que "Copiar link" copia. */
  link: string;
  name: string;
  /** Por que não dá para excluir (ex.: a página inicial): a opção aparece desativada com o motivo. */
  noDelete?: string;
  onDelete: () => void;
  onOpen: () => void;
  onRename: (name: string) => void;
}) {
  const [editing, setEditing] = useState(false);
  const [value, setValue] = useState(name);
  const [menu, setMenu] = useState(false);
  const [copied, setCopied] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const root = useRef<HTMLLIElement>(null);
  // Ref (não o estado): o Enter fecha o campo e o navegador ainda dispara o blur dele; sem isso salvaria duas vezes.
  const open = useRef(false);
  useEffect(() => {
    if (editing) input.current?.select();
  }, [editing]);
  useEffect(() => {
    if (!menu) return;
    const down = (e: PointerEvent) => {
      if (!root.current?.contains(e.target as Node)) setMenu(false);
    };
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape") setMenu(false);
    };
    window.addEventListener("pointerdown", down);
    window.addEventListener("keydown", key);
    return () => {
      window.removeEventListener("pointerdown", down);
      window.removeEventListener("keydown", key);
    };
  }, [menu]);
  const start = () => {
    setMenu(false);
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
    <li {...drag} className={active ? "on sbe-item" : "sbe-item"} ref={root}>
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
            {copied ? <em className="ok"> link copiado</em> : null}
          </button>
          <button
            aria-expanded={menu}
            aria-label={`Opções de ${name}`}
            className={menu ? "sbe-item-more on" : "sbe-item-more"}
            onClick={() => setMenu(m => !m)}
            title="Opções"
            type="button"
          >
            <Icon name="more-horizontal" size={16} />
          </button>
          {menu ? (
            <div className="sbe-item-menu" role="menu">
              {home ? (
                <button
                  disabled={home === "current"}
                  onClick={() => {
                    setMenu(false);
                    if (home !== "current") home();
                  }}
                  role="menuitem"
                  title={
                    home === "current"
                      ? "Já é a página inicial (abre no endereço /)."
                      : "A página passa a abrir no endereço / do site"
                  }
                  type="button"
                >
                  <Icon name="house" size={14} />
                  {home === "current"
                    ? "Já é a página inicial"
                    : "Definir como página inicial"}
                </button>
              ) : null}
              <button
                onClick={() => {
                  setMenu(false);
                  void copyText(link).then(ok => {
                    if (!ok) return;
                    setCopied(true);
                    setTimeout(() => setCopied(false), 1600);
                  });
                }}
                role="menuitem"
                title={link}
                type="button"
              >
                <Icon name="link" size={14} />
                Copiar link
              </button>
              <button onClick={start} role="menuitem" type="button">
                <Icon name="pencil" size={14} />
                Renomear
              </button>
              <button
                className="danger"
                disabled={Boolean(noDelete)}
                onClick={() => {
                  setMenu(false);
                  onDelete();
                }}
                role="menuitem"
                title={noDelete}
                type="button"
              >
                <Icon name="trash-2" size={14} />
                {deleteLabel}
              </button>
            </div>
          ) : null}
          {drag ? <DragGrip /> : null}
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
