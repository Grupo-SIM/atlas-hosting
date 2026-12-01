"use client";

import type { PostSource, Site } from "../model/index.js";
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

/**
 * "De onde vêm os posts" de um bloco que lista posts (painel da direita e barra do item): a categoria e quantos dos
 * mais recentes pular. Vale para qualquer bloco de posts (`Block.posts`, aplicado pelo renderer).
 */
export function PostSourceControls({
  item,
  onChange,
  site,
  value,
}: {
  /** Coluna (item) selecionada de um bloco com colunas por categoria: muda só ela (`BlockDefinition.itemPosts`). */
  item?: string;
  onChange: (next: PostSource | undefined) => void;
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
                "Vale para este bloco: ele só mostra os posts da origem escolhida.",
                "Se o bloco também escolhe categoria no Conteúdo, as duas valem juntas.",
                "“A categoria da página aberta” serve para elementos do Layout das categorias; “Todas, sem seguir…” faz um desses virar comum.",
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
