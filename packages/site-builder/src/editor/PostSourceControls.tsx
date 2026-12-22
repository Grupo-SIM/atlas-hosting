"use client";

import type { PostSource, Site } from "../model/index.js";
import { type PagingMode, PER_MAX, PER_MIN } from "../renderer/pager.js";
import { NO_CATEGORY, PAGE_CATEGORY } from "../renderer/post-source.js";
import { Tip } from "./fields.js";

/** Frase do que o bloco está mostrando com esta origem. */
export function describePostSource(site: Site, value?: PostSource): string {
  const category = value?.category;
  const cat = category
    ? site.categories.find(c => c.slug === category)
    : undefined;
  const from =
    category === PAGE_CATEGORY
      ? "da categoria da página aberta (numa página que não é de categoria, de todas)"
      : category === NO_CATEGORY
        ? "de todas as categorias, sem seguir a categoria da página"
        : cat
          ? `da categoria ${cat.name}`
          : "do padrão do bloco";
  const skip = value?.skip ?? 0;
  return `Mostra os posts mais recentes ${from}${
    skip ? `, pulando os ${skip} mais novos` : ""
  }.`;
}

const PAGING: { label: string; value: PagingMode | "" }[] = [
  { label: "Nenhuma", value: "" },
  { label: "Carregar mais", value: "more" },
  { label: "Páginas 1, 2, 3…", value: "pages" },
];

/**
 * "De onde vêm os posts" de um bloco que lista posts (painel da direita e barra do item): a categoria, quantos dos
 * mais recentes pular e a paginação ("Carregar mais" ou páginas numeradas). Vale para qualquer bloco de posts
 * (`Block.posts`, aplicado pelo renderer).
 */
export function PostSourceControls({
  item,
  onChange,
  pages,
  scope,
  shown,
  site,
  value,
}: {
  /** Coluna (item) selecionada de um bloco com colunas por categoria: muda só ela (`BlockDefinition.itemPosts`). */
  item?: string;
  onChange: (next: PostSource | undefined) => void;
  /** Páginas que a paginação deu no canvas (a barra `.sb-paging` do bloco). */
  pages?: number;
  /** Categoria aberta, num bloco do Layout das categorias: a escolha vale só para ela (`Block.postsByCategory`). */
  scope?: string;
  /** Quantos posts o bloco mostra agora no canvas (vira "Posts por página" ao ligar a paginação). */
  shown?: number;
  site: Site;
  value?: PostSource;
}) {
  const category = value?.category ?? "";
  const skip = value?.skip ?? 0;
  const known =
    category === PAGE_CATEGORY ||
    category === NO_CATEGORY ||
    site.categories.some(c => c.slug === category);
  const count = (id: string) =>
    site.posts.filter(p => p.categoryId === id).length;
  return (
    <div className="sbe-postsrc">
      <label className="sbe-field">
        <span>Categoria</span>
        <select
          onChange={e =>
            onChange({ ...value, category: e.target.value || undefined })
          }
          value={category}
        >
          {item ? (
            <option value="">Todas as categorias ({site.posts.length})</option>
          ) : (
            <>
              <option value="">Padrão do bloco</option>
              <option value={PAGE_CATEGORY}>
                A categoria da página aberta (layout de categoria)
              </option>
              <option value={NO_CATEGORY}>
                Todas ({site.posts.length}), sem seguir a categoria da página
              </option>
            </>
          )}
          {site.categories.map(c => (
            <option key={c.id} value={c.slug}>
              {c.name} ({count(c.id)})
            </option>
          ))}
          {category && !known ? (
            <option value={category}>Categoria removida (mostra todas)</option>
          ) : null}
        </select>
      </label>
      <label className="sbe-field">
        <span>Pular os mais recentes</span>
        <input
          max={500}
          min={0}
          onChange={e =>
            onChange({
              ...value,
              skip: Math.max(0, Number(e.target.value) || 0),
            })
          }
          type="number"
          value={skip}
        />
      </label>
      {item ? null : (
        <div className="sbe-field">
          <span>Paginação</span>
          <div className="sbe-seg mini">
            {PAGING.map(o => (
              <button
                className={(value?.paging ?? "") === o.value ? "on" : ""}
                key={o.value}
                onClick={() =>
                  onChange({
                    ...value,
                    paging: o.value || undefined,
                    // Posts por página: o que o bloco mostra de uma vez (contado no canvas ao ligar).
                    per: o.value
                      ? value?.paging && value.per
                        ? value.per
                        : shown || value?.per || 6
                      : undefined,
                  })
                }
                type="button"
              >
                {o.label}
              </button>
            ))}
          </div>
        </div>
      )}
      {!item && value?.paging ? (
        <label className="sbe-field">
          <span>
            Posts por página
            {pages && pages > 1 ? ` · ${pages} páginas` : ""}
          </span>
          <input
            max={PER_MAX}
            min={PER_MIN}
            onChange={e =>
              onChange({
                ...value,
                per: Math.min(
                  PER_MAX,
                  Math.max(PER_MIN, Number(e.target.value) || PER_MIN)
                ),
              })
            }
            type="number"
            value={value.per ?? shown ?? 6}
          />
        </label>
      ) : null}
      <small className="sbe-hint">
        {item
          ? describePostSource(site, value)
              .replace("Mostra", `A coluna “${item}” mostra`)
              .replace("do padrão do bloco", "de todas as categorias")
          : describePostSource(site, value)}
      </small>
      <Tip
        items={
          item
            ? [
                `Vale só para a coluna “${item}”: as outras colunas continuam com a categoria delas.`,
                "Para mudar outra coluna, clique nela no canvas.",
                "Quando faltam posts na categoria, a coluna completa com os mais recentes das outras.",
              ]
            : [
                scope
                  ? `Vale só para a categoria “${scope}”: as outras categorias do layout continuam com a escolha delas (o resto do bloco, como textos e cores, continua igual em todas).`
                  : "Vale para este bloco: ele só mostra os posts da origem escolhida.",
                "Se o bloco também escolhe categoria no Conteúdo, as duas valem juntas.",
                "“A categoria da página aberta” serve para elementos do Layout das categorias; “Todas, sem seguir…” faz um desses virar comum.",
                "Paginação: “Carregar mais” acrescenta os próximos posts embaixo; “Páginas” mostra 1, 2, 3… e troca os posts no mesmo lugar. O número de páginas sai sozinho da quantidade de posts da origem.",
                "Posts por página é quantos o bloco mostra de uma vez (contado ao ligar). Para paginar uma categoria, escolha-a em Categoria, acima.",
                "No editor aparece só a 1ª página com a barra; a troca de página funciona no site e na pré-visualização.",
              ]
        }
      />
      {value && !item ? (
        <button
          className="sbe-link"
          onClick={() => onChange(undefined)}
          type="button"
        >
          Voltar ao padrão do bloco
        </button>
      ) : null}
    </div>
  );
}
