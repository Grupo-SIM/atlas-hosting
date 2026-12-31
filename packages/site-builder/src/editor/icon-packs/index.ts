/**
 * Coleções grandes da biblioteca de ícones (Font Awesome Free 6: 2.048 desenhos). Pesam perto de 1,5 MB, então só são
 * baixadas quando a biblioteca abre. O item guarda o desenho inteiro (`packValue`): o site publicado não precisa delas.
 */
export type PackRow = [
  label: string,
  name: string,
  width: number,
  path: string,
];

export type PackId = "brands" | "regular" | "solid";

export const packValue = ([, , width, path]: PackRow): string =>
  `fa:${width}|${path}`;

let packs: Promise<Record<PackId, PackRow[]>> | null = null;

export function loadIconPacks(): Promise<Record<PackId, PackRow[]>> {
  packs ??= Promise.all([
    import("./solid.js"),
    import("./regular.js"),
    import("./brands.js"),
  ])
    .then(([solid, regular, brands]) => ({
      brands: brands.ROWS,
      regular: regular.ROWS,
      solid: solid.ROWS,
    }))
    .catch(error => {
      // Falhou (sem internet): a próxima vez que abrir tenta de novo.
      packs = null;
      throw error;
    });
  return packs;
}
