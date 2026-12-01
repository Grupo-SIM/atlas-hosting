import { describe, expect, test } from "bun:test";
import {
  isMaintenanceOn,
  MAINTENANCE_DEFAULT_TEXT,
  MAINTENANCE_TEXT_MAX,
  maintenanceDefaultText,
  maintenancePageHtml,
  maintenancePageInput,
  maintenanceText,
  siteLogo,
} from "./maintenance.js";
import type { Site } from "./model/index.js";
import { getTemplate, listTemplates } from "./templates/index.js";

const site = (theme: Record<string, string>, header: Site["header"] = []) =>
  ({ header, name: "Alerta Capital", theme }) as Pick<
    Site,
    "header" | "name" | "theme"
  >;

describe("mensagem", () => {
  test("cada template tem a sua; desconhecido usa a padrão; cópia wp- usa a do original", () => {
    expect(maintenanceDefaultText("portal-noticias")).toContain("nova edição");
    expect(maintenanceDefaultText("wp-portal-noticias")).toBe(
      maintenanceDefaultText("portal-noticias")
    );
    expect(maintenanceDefaultText("nao-existe")).toBe(MAINTENANCE_DEFAULT_TEXT);
    expect(maintenanceDefaultText(undefined)).toBe(MAINTENANCE_DEFAULT_TEXT);
  });

  test("todo template da lista tem mensagem própria ou a padrão", () => {
    for (const t of listTemplates())
      expect(maintenanceDefaultText(t.id).length).toBeGreaterThan(10);
  });

  test("a escrita pela pessoa vale; vazia volta à do template; limpa espaços e corta no máximo", () => {
    expect(
      maintenanceText(site({ maintenanceText: "  Voltamos  logo " }))
    ).toBe("Voltamos logo");
    expect(maintenanceText(site({ maintenanceText: " " }), "holofote")).toBe(
      maintenanceDefaultText("holofote")
    );
    expect(
      maintenanceText(site({ maintenanceText: "a".repeat(500) })).length
    ).toBe(MAINTENANCE_TEXT_MAX);
  });

  test("ligado só com 'on'", () => {
    expect(isMaintenanceOn(site({ maintenance: "on" }))).toBe(true);
    expect(isMaintenanceOn(site({}))).toBe(false);
  });
});

describe("logo", () => {
  test("acha a imagem nos campos de logo do cabeçalho (inclusive em blocos filhos)", () => {
    const header = [
      {
        children: [
          {
            id: "b",
            props: { logo: "https://cdn.x/logo.png", logoUrl: "/" },
            type: "navbar",
          },
        ],
        id: "a",
        props: {},
        type: "section",
      },
    ] as unknown as Site["header"];
    expect(siteLogo(site({}, header))).toBe("https://cdn.x/logo.png");
  });

  test("link '/' e logo de texto não contam como imagem", () => {
    const header = [
      { id: "a", props: { logo: "", logoUrl: "/" }, type: "navbar" },
    ] as unknown as Site["header"];
    expect(siteLogo(site({}, header))).toBeNull();
  });

  test("templates reais: a função não quebra e, quando acha, é uma imagem", () => {
    for (const t of listTemplates()) {
      const s = getTemplate(t.id)?.site;
      if (!s) continue;
      const logo = siteLogo(s);
      if (logo) expect(logo).toMatch(/^(https?:\/\/|data:image\/)/);
    }
  });
});

describe("página", () => {
  test("fundo branco, tema azul, ícone, logo e mensagem; texto do usuário escapado", () => {
    const html = maintenancePageHtml({
      logo: "https://cdn.x/logo.png",
      siteName: 'Loja "A" <b>',
      text: "<script>alert(1)</script> Em breve",
    });
    expect(html).toContain("background:#fff");
    expect(html).toContain("#2563eb");
    expect(html).toContain("<svg");
    expect(html).toContain('src="https://cdn.x/logo.png"');
    expect(html).toContain("&lt;script&gt;alert(1)&lt;/script&gt; Em breve");
    expect(html).not.toContain("<script>");
    expect(html).toContain("Loja &quot;A&quot; &lt;b&gt;");
    expect(html).toContain('name="robots" content="noindex"');
  });

  test("sem logo de imagem, mostra o nome do site; logo com endereço estranho é ignorada", () => {
    const html = maintenancePageHtml({
      logo: "javascript:alert(1)",
      siteName: "Alerta Capital",
      text: "",
    });
    expect(html).not.toContain("javascript:");
    expect(html).toContain('<div class="name">Alerta Capital</div>');
    expect(html).toContain(MAINTENANCE_DEFAULT_TEXT);
  });

  test("monta a partir do site", () => {
    const input = maintenancePageInput(
      site({ maintenance: "on", maintenanceText: "Voltamos já" }),
      "portal-noticias"
    );
    expect(input).toEqual({
      logo: null,
      siteName: "Alerta Capital",
      text: "Voltamos já",
    });
  });
});
