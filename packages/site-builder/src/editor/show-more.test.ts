import { expect, test } from "bun:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { SiteRenderer } from "../renderer/SiteRenderer.js";
import { getTemplate } from "../templates/index.js";

const page = (id: string, mode: "edit" | "view") => {
  const t = getTemplate(id);
  if (!t) throw new Error(id);
  return renderToStaticMarkup(
    createElement(SiteRenderer, {
      basePath: "",
      mode,
      path: "/",
      site: t.site,
    } as never)
  );
};
const count = (html: string, what: RegExp) => (html.match(what) ?? []).length;

test("lista com Ver mais: o editor recolhe os mesmos cartões que o site", () => {
  const folded = / data-sg-hide=/g;
  expect(count(page("diario-aberto", "view"), folded)).toBeGreaterThan(0);
  expect(count(page("diario-aberto", "edit"), folded)).toBe(
    count(page("diario-aberto", "view"), folded)
  );
  const hf = /class="hf-card" hidden/g;
  expect(count(page("holofote", "view"), hf)).toBeGreaterThan(0);
  expect(count(page("holofote", "edit"), hf)).toBe(
    count(page("holofote", "view"), hf)
  );
});

test("SIM: cartões de um aparelho só saem marcados também no editor", () => {
  const on = /data-on="(tablet|notTablet)"/g;
  expect(count(page("sim-intermediacoes", "view"), on)).toBeGreaterThan(0);
  expect(count(page("sim-intermediacoes", "edit"), on)).toBe(
    count(page("sim-intermediacoes", "view"), on)
  );
});
