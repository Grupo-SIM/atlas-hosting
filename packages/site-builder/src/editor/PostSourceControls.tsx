"use client";

import type { PostSource, Site } from "../model/index.js";

/** Frase do que o bloco está mostrando com esta origem. */
export function describePostSource(site: Site, value?: PostSource): string {
  const cat = value?.category
    ? site.categories.find(c => c.slug === value.category)
    : undefined;
  const skip = value?.skip ?? 0;
  return `Mostra os posts mais recentes ${cat ? `da categoria ${cat.name}` : "de todas as categorias"}${
    skip ? `, pulando os ${skip} mais novos` : ""
  }.`;
}

/**
 * "De onde vêm os posts" de um bloco que lista posts (painel da direita e barra do item): a categoria e quantos dos
 * mais recentes pular. Vale para qualquer bloco de posts (`Block.posts`, aplicado pelo renderer).
 */
export function PostSourceControls({
  onChange,
  site,
  value,
}: {
  onChange: (next: PostSource | undefined) => void;
  site: Site;
  value?: PostSource;
}) {
  const category = value?.category ?? "";
  const skip = value?.skip ?? 0;
  const known = site.categories.some(c => c.slug === category);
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
          <option value="">Todas as categorias ({site.posts.length})</option>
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
        {describePostSource(site, value)} Se o bloco também escolhe categoria no
        Conteúdo, as duas valem juntas.
      </small>
      {value ? (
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
