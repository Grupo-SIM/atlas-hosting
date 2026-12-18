import { describe, expect, mock, test } from "bun:test";
import { getTemplate } from "@repo/site-builder";

const site = () => {
  const s = getTemplate("margem")?.site;
  if (!s) throw new Error("sem template");
  return s;
};

let published: { at?: Date; content: unknown; templateId: string }[] = [];
let drafts: { draft: unknown; templateId: string }[] = [];
let failDrafts = false;
/** Leituras do conteúdo publicado (o que custa caro): o cache não pode reler o que não mudou. */
let contentReads = 0;

// Cada coluna pedida sai da linha pelo nome no banco (`pg_column_size` vira o tamanho do JSON).
const pick = (cols: Record<string, unknown>, row: Record<string, unknown>) =>
  Object.fromEntries(
    Object.entries(cols).map(([key, col]) => {
      const name = (col as { name?: string }).name;
      if (name === "updated_at" || name === "draft_updated_at")
        return [key, row.at ?? new Date(0)];
      if (name === "content") return [key, row.content];
      if (name === "draft_content") return [key, row.draft];
      if (name === "template_id") return [key, row.templateId];
      return [key, JSON.stringify(row.content ?? null).length];
    })
  );

mock.module("@/lib/db", () => ({
  db: {
    select: (cols: Record<string, unknown>) => {
      const wantsDraft = Object.values(cols).some(
        c => (c as { name?: string }).name === "draft_content"
      );
      if (
        Object.values(cols).some(
          c => (c as { name?: string }).name === "content"
        )
      )
        contentReads++;
      const rows = () =>
        wantsDraft
          ? failDrafts
            ? Promise.reject(new Error('column "draft_content" does not exist'))
            : Promise.resolve(drafts.map(d => pick(cols, d)))
          : Promise.resolve(published.map(p => pick(cols, p)));
      // Só consulta quando alguém espera (com ou sem `.where`), como o drizzle.
      return {
        from: () => ({
          then: (ok: (v: unknown) => unknown, fail?: (e: unknown) => unknown) =>
            rows().then(ok, fail),
          where: rows,
        }),
      };
    },
  },
}));

const {
  getEffectiveTemplate,
  getTemplateDraft,
  getTemplateDrafts,
  getTemplateOverrides,
  readTemplateDraftState,
} = await import("./templates");

describe("versão publicada x rascunho", () => {
  test("linha só com rascunho (content nulo) não conta como publicada: vale o template do código", async () => {
    published = [{ content: null, templateId: "margem" }];
    expect(await getTemplateOverrides()).toEqual({});
    const t = await getEffectiveTemplate("margem");
    expect(t?.site.name).toBe(site().name);
  });

  test("a versão publicada vale para quem usa o template", async () => {
    const edited = { ...site(), name: "Editado pelo Dev" };
    published = [{ content: edited, templateId: "margem" }];
    expect((await getTemplateOverrides()).margem?.name).toBe(
      "Editado pelo Dev"
    );
    expect((await getEffectiveTemplate("margem"))?.site.name).toBe(
      "Editado pelo Dev"
    );
  });

  test("o rascunho NÃO aparece para quem usa o template", async () => {
    published = [];
    drafts = [
      { draft: { ...site(), name: "Só rascunho" }, templateId: "margem" },
    ];
    expect((await getEffectiveTemplate("margem"))?.site.name).not.toBe(
      "Só rascunho"
    );
    expect((await getTemplateDrafts()).margem?.name).toBe("Só rascunho");
    expect((await getTemplateDraft("margem"))?.name).toBe("Só rascunho");
  });

  test("se as colunas do rascunho não existem, os publicados continuam valendo", async () => {
    published = [
      { content: { ...site(), name: "Publicado" }, templateId: "margem" },
    ];
    failDrafts = true;
    expect(await getTemplateDrafts()).toEqual({});
    expect((await getTemplateOverrides()).margem?.name).toBe("Publicado");
    failDrafts = false;
  });
});

describe("galeria: versões publicadas em cache", () => {
  test("relê o conteúdo só do que mudou (data ou tamanho); publicação desfeita sai", async () => {
    const at = new Date(1_765_000_000_000);
    published = [
      { at, content: { ...site(), name: "Versão 1" }, templateId: "margem" },
    ];
    expect((await getTemplateOverrides()).margem?.name).toBe("Versão 1");
    contentReads = 0;
    expect((await getTemplateOverrides()).margem?.name).toBe("Versão 1");
    expect(contentReads).toBe(0);
    // Publicou de novo: data nova, conteúdo relido.
    published = [
      {
        at: new Date(at.getTime() + 1),
        content: { ...site(), name: "Versão 2" },
        templateId: "margem",
      },
    ];
    expect((await getTemplateOverrides()).margem?.name).toBe("Versão 2");
    expect(contentReads).toBe(1);
    // Regravado à mão sem mudar a data: o tamanho mudou, relê também.
    published = [
      {
        at: new Date(at.getTime() + 1),
        content: { ...site(), name: "Versão 2 corrigida" },
        templateId: "margem",
      },
    ];
    expect((await getTemplateOverrides()).margem?.name).toBe(
      "Versão 2 corrigida"
    );
    published = [];
    expect(await getTemplateOverrides()).toEqual({});
  });
});

describe("abrir o editor do template", () => {
  test("com rascunho, a versão publicada (pesada) nem é lida; rascunho inválido cai na publicada", async () => {
    published = [
      { content: { ...site(), name: "Publicado" }, templateId: "margem" },
    ];
    drafts = [{ draft: { ...site(), name: "Rascunho" }, templateId: "margem" }];
    contentReads = 0;
    const state = await readTemplateDraftState("margem");
    expect(state.site?.name).toBe("Rascunho");
    expect(state.draft).toBe(true);
    expect(contentReads).toBe(0);
    drafts = [{ draft: { quebrado: true }, templateId: "margem" }];
    expect((await readTemplateDraftState("margem")).site?.name).toBe(
      "Publicado"
    );
    expect(contentReads).toBe(1);
    drafts = [];
    published = [];
  });
});
