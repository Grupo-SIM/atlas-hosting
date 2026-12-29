import type { BlockGroup } from "../blocks/types.js";
import type { SavedElement } from "./types.js";

/**
 * Categorias do painel Elementos. As prontas são os grupos do catálogo (`blocks/kit.tsx`): só elas aparecem no
 * painel (os blocos antigos continuam existindo, mas o catálogo cresce conforme a necessidade, sem poluir).
 */
export const ELEMENT_GROUPS: { id: BlockGroup; label: string }[] = [
  { id: "kitHeader", label: "Cabeçalho" },
  { id: "kitHero", label: "Hero" },
  { id: "kitVideo", label: "Vídeo" },
  { id: "kitImage", label: "Imagens" },
  { id: "kitFeatures", label: "Recursos" },
  { id: "kitSocial", label: "Prova social" },
  { id: "kitConversion", label: "Conversão e preços" },
  { id: "kitInfo", label: "Informações e fechamento" },
  { id: "kitNews", label: "Notícias" },
  { id: "kitSocialIcons", label: "Redes sociais" },
  { id: "kitLinktree", label: "Linktree" },
  { id: "kitFloat", label: "Botões flutuantes" },
];

/** Nome da categoria padrão de um elemento salvo (sem categoria). */
export const MINE_LABEL = "Meus elementos";

/** Onde ficam os elementos padrão (salvos pelo admin master para todos) que não têm categoria. */
export const STANDARD_LABEL = "Elementos padrão";

/** Tamanho máximo do nome de uma categoria criada pela pessoa. */
export const CATEGORY_MAX = 40;

const plain = (s: string) =>
  s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

/** Nome limpo (sem quebra de linha nem espaço sobrando, até `CATEGORY_MAX` letras). */
export const cleanCategory = (name: unknown): string =>
  String(name ?? "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, CATEGORY_MAX);

const presetById = (id: string) => ELEMENT_GROUPS.find(g => g.id === id);

/**
 * Categoria a gravar para o que a pessoa escolheu ou digitou: o id de uma pronta (pelo id ou pelo nome, sem
 * diferença de acento e maiúscula), o nome de uma criada por ela, ou `undefined` para "Meus elementos".
 * `existing` são as categorias que ela já criou: digitar "noticias especiais" cai em "Notícias especiais".
 */
export function resolveCategory(
  input: string | undefined,
  existing: string[] = []
): string | undefined {
  const name = cleanCategory(input);
  if (!name) return undefined;
  if (presetById(name)) return name;
  const key = plain(name);
  if (key === plain(MINE_LABEL)) return undefined;
  const preset = ELEMENT_GROUPS.find(g => plain(g.label) === key);
  if (preset) return preset.id;
  return existing.find(c => plain(c) === key) ?? name;
}

/** A categoria é uma das prontas? */
export const isPresetCategory = (category: string | undefined) =>
  Boolean(category && presetById(category));

/** Nome para mostrar (o da pronta, o criado pela pessoa ou "Meus elementos"). */
export const categoryLabel = (category: string | undefined, global = false) =>
  !category
    ? global
      ? STANDARD_LABEL
      : MINE_LABEL
    : (presetById(category)?.label ?? category);

/** Categorias criadas pela pessoa (as dos elementos salvos que não são prontas), em ordem alfabética. */
export function customCategories(elements: SavedElement[]): string[] {
  const seen = new Map<string, string>();
  for (const el of elements) {
    const c = cleanCategory(el.category);
    if (c && !isPresetCategory(c) && !seen.has(plain(c))) seen.set(plain(c), c);
  }
  return [...seen.values()].sort((a, b) => a.localeCompare(b, "pt-BR"));
}

/** Os elementos salvos numa categoria (`undefined` = "Meus elementos", os sem categoria). */
export function elementsIn(
  elements: SavedElement[],
  category: string | undefined
): SavedElement[] {
  const want = category ? plain(category) : "";
  return elements.filter(el => {
    const c = cleanCategory(el.category);
    return want ? plain(c) === want : !c;
  });
}
