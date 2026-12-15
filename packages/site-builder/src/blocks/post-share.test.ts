import { describe, expect, test } from "bun:test";
import type { Block, Post } from "../model/index.js";
import {
  postLead,
  postShareImage,
  postShareText,
  postSummary,
  whatsappShareUrl,
} from "./post-share.js";

const block = (type: string, props: Record<string, unknown>): Block => ({
  id: `b-${type}-${Math.random().toString(36).slice(2, 7)}`,
  props,
  type,
});

const post = (over: Partial<Post> = {}): Post => ({
  blocks: [],
  categoryId: null,
  coverImage: null,
  excerpt: "",
  id: "p1",
  publishedAt: "2026-12-02",
  slug: "chuva-forte",
  status: "published",
  title: "Chuva forte",
  ...over,
});

describe("divulgação do post", () => {
  test("primeiro parágrafo: pula subtítulo e imagem, tira a formatação", () => {
    const p = post({
      blocks: [
        block("heading", { text: "Não é este" }),
        block("text", {
          text: "## Subtítulo\n![foto](https://x.com/a.jpg)\nA **Defesa Civil** emitiu [alerta](https://dc.gov.br).\nSegundo parágrafo.",
        }),
      ],
    });
    expect(postLead(p)).toBe("A Defesa Civil emitiu alerta.");
  });

  test("texto do bloco Post e, sem texto, o resumo", () => {
    expect(
      postLead(
        post({ blocks: [block("postItem", { description: "Corpo *aqui*." })] })
      )
    ).toBe("Corpo aqui.");
    expect(postLead(post({ excerpt: "Só o resumo." }))).toBe("Só o resumo.");
    expect(
      postLead(
        post({
          blocks: [
            block("text", { text: "Escondido" }),
            { ...block("text", { text: "Visível" }) },
          ].map((b, i) => (i === 0 ? { ...b, hidden: true } : b)),
        })
      )
    ).toBe("Visível");
  });

  test("resumo da prévia do link: o do post ou o começo do texto", () => {
    expect(postSummary(post({ excerpt: "Resumo **curto**" }))).toBe(
      "Resumo curto"
    );
    const long = "palavra ".repeat(80).trim();
    const s = postSummary(post({ blocks: [block("text", { text: long })] }));
    expect(s.endsWith("...")).toBe(true);
    expect(s.length).toBeLessThan(long.length);
  });

  test("matéria no formato do WhatsApp: título, subtítulo e link (sem o primeiro parágrafo)", () => {
    const p = post({
      blocks: [block("text", { text: "Primeiro parágrafo.\nSegundo." })],
      title: "Chuva *forte* em SP",
    });
    expect(postShareText(p, "https://site.com.br/chuva-forte/")).toBe(
      "*Chuva forte em SP*\n\nhttps://site.com.br/chuva-forte/"
    );
    expect(
      postShareText(
        { ...p, subtitle: "Alerta  vale até domingo" },
        "https://site.com.br/chuva-forte/"
      )
    ).toBe(
      "*Chuva forte em SP*\n\nAlerta vale até domingo\n\nhttps://site.com.br/chuva-forte/"
    );
    expect(postShareText(post({ title: "Só título" }), "")).toBe("*Só título*");
    expect(whatsappShareUrl("*A* b\n\nhttps://x.com/?a=1&b=2")).toBe(
      "https://wa.me/?text=*A*%20b%0A%0Ahttps%3A%2F%2Fx.com%2F%3Fa%3D1%26b%3D2"
    );
  });

  test("imagem: capa sem a marca do recorte; sem capa, a miniatura do vídeo do YouTube", () => {
    expect(
      postShareImage(
        post({ coverImage: "https://cdn/x.webp?wrap=0#sbf=030,060" })
      )
    ).toBe("https://cdn/x.webp?wrap=0");
    expect(
      postShareImage(
        post({
          blocks: [
            block("postItem", {
              media: "https://www.youtube.com/watch?v=dQw4w9WgXcQ",
            }),
          ],
        })
      )
    ).toBe("https://i.ytimg.com/vi/dQw4w9WgXcQ/hqdefault.jpg");
    expect(
      postShareImage(post({ blocks: [block("image", { src: "abcdefghijk" })] }))
    ).toBeNull();
  });

  test("post sem o campo Subtítulo: usa o subtítulo do começo do texto (###)", () => {
    const comSub = post({
      blocks: [
        block("postItem", {
          description:
            "![foto](https://x.com/a.jpg)\n### Moeda **acumula** alta\nO dólar fechou em alta.",
        }),
      ],
      title: "Dólar sobe",
    });
    expect(postShareText(comSub, "https://s.com/d/")).toBe(
      "*Dólar sobe*\n\nMoeda acumula alta\n\nhttps://s.com/d/"
    );
    // Subtítulo no meio do texto não é o do post; o campo vale mais que o texto.
    const meio = post({
      blocks: [block("text", { text: "Abertura.\n### Seção" })],
      title: "T",
    });
    expect(postShareText(meio, "")).toBe("*T*");
    expect(postShareText({ ...comSub, subtitle: "Do campo" }, "")).toBe(
      "*Dólar sobe*\n\nDo campo"
    );
  });
});
