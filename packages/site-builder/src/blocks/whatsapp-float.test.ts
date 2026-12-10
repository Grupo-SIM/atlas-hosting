import { describe, expect, test } from "bun:test";
import { renderToStaticMarkup } from "react-dom/server";
import { insertBlockCopyAt } from "../editor/tree.js";
import { getBlockDefinition, listBlockDefinitions } from "./registry.js";
import type { RenderContext } from "./types.js";
import { whatsappFloatLink, whatsappNumber } from "./whatsapp-float.js";

const ctx = {
  basePath: "",
  current: {},
  mode: "view",
  query: {},
} as never as RenderContext;
const draw = (props: Record<string, unknown>) => {
  const def = getBlockDefinition("kitWhatsapp");
  if (!def) throw new Error("kitWhatsapp");
  return renderToStaticMarkup(
    def.render({ ...def.defaults, ...props }, ctx, []) as never
  );
};

describe("WhatsApp flutuante", () => {
  test("número: só dígitos, com o 55 quando falta o código do país", () => {
    expect(whatsappNumber("(11) 99999-8888")).toBe("5511999998888");
    expect(whatsappNumber("11 3333-4444")).toBe("551133334444");
    expect(whatsappNumber("55 11 99999-8888")).toBe("5511999998888");
    expect(whatsappNumber("+1 415 555 2671")).toBe("14155552671");
    expect(whatsappNumber("  ")).toBe("");
  });

  test("leva à conversa com a mensagem pronta; sem número, ao link colado", () => {
    expect(
      whatsappFloatLink({
        message: "Olá, tudo bem?",
        phone: "11999998888",
        url: "",
      })
    ).toBe("https://wa.me/5511999998888?text=Ol%C3%A1%2C%20tudo%20bem%3F");
    expect(
      whatsappFloatLink({ message: " ", phone: "11999998888", url: "" })
    ).toBe("https://wa.me/5511999998888");
    expect(
      whatsappFloatLink({
        message: "x",
        phone: "",
        url: "https://chat.whatsapp.com/abc",
      })
    ).toBe("https://chat.whatsapp.com/abc");
    expect(whatsappFloatLink({ message: "", phone: "", url: "" })).toBe("#");
  });

  test("bolinha só com o ícone (com nome para leitor de tela); com texto mostra o texto", () => {
    const round = draw({ phone: "11999998888", shape: "round" });
    expect(round).toContain('class="sb-wa sb-wa-round"');
    expect(round).toContain('aria-label="Conversar no WhatsApp"');
    expect(round).toContain('target="_blank"');
    expect(round).not.toContain("<span>");
    const pill = draw({
      color: "#123456",
      label: "Entrar em contato",
      pulse: "yes",
      shape: "pill",
      side: "left",
    });
    expect(pill).toContain("sb-wa-pill sb-wa-left sb-wa-pulse");
    expect(pill).toContain("<span>Entrar em contato</span>");
    expect(pill).toContain("--wa-bg:#123456");
    expect(pill).not.toContain("aria-label");
  });

  test("é flutuante e está na categoria Botões flutuantes", () => {
    const def = getBlockDefinition("kitWhatsapp");
    expect(def?.floating).toBe(true);
    expect(def?.group).toBe("kitFloat");
    expect(
      listBlockDefinitions()
        .filter(d => d.floating)
        .map(d => d.type)
    ).toEqual(["kitWhatsapp"]);
    // A árvore aceita o rodapé do site como destino (é para lá que o editor manda o botão).
    const site = { footer: [], header: [], pages: [], posts: [] } as never;
    const res = insertBlockCopyAt(
      site,
      { id: "x", props: { shape: "round" }, type: "kitWhatsapp" },
      { end: true, root: "footer" }
    );
    expect(
      (res.site as { footer: { type: string }[] }).footer.map(b => b.type)
    ).toEqual(["kitWhatsapp"]);
  });
});
