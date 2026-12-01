import { describe, expect, test } from "bun:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import type { Site } from "../model/index.js";
import { SiteRenderer } from "../renderer/SiteRenderer.js";
import { getTemplate } from "../templates/index.js";
import { SocialIcon } from "./helpers.js";
import { findNetwork, SOCIAL_NETWORKS } from "./social-networks.js";

describe("redes sociais", () => {
  test("cada rede tem desenho, cor e nome únicos", () => {
    const ids = new Set(SOCIAL_NETWORKS.map(n => n.id));
    expect(ids.size).toBe(SOCIAL_NETWORKS.length);
    expect(SOCIAL_NETWORKS.length).toBeGreaterThanOrEqual(40);
    for (const n of SOCIAL_NETWORKS) {
      expect(Boolean(n.path) !== Boolean(n.stroke?.length)).toBe(true);
      expect(n.color).toMatch(/^#[0-9a-f]{6}$/i);
    }
  });

  test("acha pelo nome, apelido ou link", () => {
    expect(findNetwork("Instagram")?.id).toBe("instagram");
    expect(findNetwork("twitter")?.id).toBe("x");
    expect(findNetwork("Zap")?.id).toBe("whatsapp");
    expect(findNetwork("Localização")?.id).toBe("local");
    expect(findNetwork("Meu canal", "https://t.me/canal")?.id).toBe("telegram");
    expect(findNetwork("Contato", "mailto:a@b.com")?.id).toBe("email");
    expect(findNetwork("Qualquer", "#")).toBeUndefined();
  });

  test("SocialIcon dos rodapés desenha as redes novas (antes só a inicial)", () => {
    for (const label of [
      "TikTok",
      "Telegram",
      "WhatsApp",
      "LinkedIn",
      "Site",
    ]) {
      expect(
        renderToStaticMarkup(createElement(SocialIcon, { label }))
      ).toContain("<svg");
    }
    expect(
      renderToStaticMarkup(createElement(SocialIcon, { label: "Outra" }))
    ).toBe("O");
  });

  test("o bloco desenha cada rede, em cada estilo", () => {
    const base = getTemplate("portal-noticias")?.site as Site;
    for (const look of ["outline", "filled", "square", "solid", "plain"]) {
      const site: Site = {
        ...base,
        pages: base.pages.map(p =>
          p.slug === ""
            ? {
                ...p,
                blocks: [
                  {
                    id: "soc",
                    props: {
                      items: SOCIAL_NETWORKS.map(n => ({
                        network: n.id,
                        url: `https://exemplo.com/${n.id}`,
                      })),
                      look,
                    },
                    type: "kitSocialIcons",
                  },
                ],
              }
            : p
        ),
      };
      const html = renderToStaticMarkup(
        createElement(SiteRenderer, { mode: "view", path: "/", site })
      );
      expect(html).toContain(`sb-soc-${look}`);
      expect(html.split('class="sb-soc-i"').length - 1).toBe(
        SOCIAL_NETWORKS.length
      );
      expect(html).toContain('aria-label="TikTok"');
      expect(html).toContain('target="_blank"');
    }
  });
});
