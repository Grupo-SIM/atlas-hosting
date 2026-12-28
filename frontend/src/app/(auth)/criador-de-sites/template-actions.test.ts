import { beforeEach, describe, expect, mock, test } from "bun:test";
import { getTemplate } from "@repo/site-builder";

let editor: { email?: string; id: string; isAdmin?: boolean } | null = {
  id: "u1",
};
const inserted: {
  conflict?: Record<string, unknown>;
  values?: Record<string, unknown>;
}[] = [];
const updates: Record<string, unknown>[] = [];
let draftRow:
  | { at?: Date | null; content?: unknown; draft: unknown }
  | undefined;

// Quem está na sessão de verdade (só o admin master coloca espaços de anúncio).
const real = { email: "cliente@x.com", id: "u1", isAdmin: false };
mock.module("@/lib/auth", () => ({
  getOptionalUser: async () => real,
  getRealUser: async () => real,
  getUser: async () => real,
  hasSession: async () => true,
}));
mock.module("next/cache", () => ({ revalidatePath: () => undefined }));
mock.module("@/lib/site-builder/access", () => ({
  canUseWordpressTemplates: async () => false,
  FORBIDDEN_MESSAGE: "Recurso disponível apenas para usuários autorizados.",
  getTemplateEditor: async () => editor,
}));
mock.module("@/lib/db", () => {
  const rows = () => {
    const list = draftRow ? [draftRow] : [];
    return Object.assign(Promise.resolve(list), {
      for: () => Promise.resolve(list),
    });
  };
  const update = () => ({
    set: (v: Record<string, unknown>) => {
      updates.push(v);
      return { where: () => Promise.resolve() };
    },
  });
  const tx = {
    // Garante a linha antes do FOR UPDATE (salvamento do rascunho).
    insert: () => ({
      values: (values: Record<string, unknown>) => {
        inserted.push({ values });
        return { onConflictDoNothing: () => Promise.resolve() };
      },
    }),
    select: () => ({ from: () => ({ where: rows }) }),
    update,
  };
  return {
    db: {
      delete: () => ({ where: () => Promise.resolve() }),
      insert: () => ({
        values: (values: Record<string, unknown>) => {
          const entry: (typeof inserted)[number] = { values };
          inserted.push(entry);
          return {
            onConflictDoUpdate: (o: { set: Record<string, unknown> }) => {
              entry.conflict = o.set;
              return Promise.resolve();
            },
          };
        },
      }),
      transaction: async (fn: (t: typeof tx) => Promise<unknown>) => fn(tx),
      update,
    },
  };
});

const { discardTemplateDraft, publishTemplateDraft, saveTemplateDraft } =
  await import("./template-actions");

const site = () => {
  const s = getTemplate("margem")?.site;
  if (!s) throw new Error("sem template");
  return s;
};

beforeEach(() => {
  editor = { id: "u1" };
  inserted.length = 0;
  updates.length = 0;
  draftRow = undefined;
});

describe("saveTemplateDraft", () => {
  test("quem não pode editar template é recusado e nada é gravado", async () => {
    editor = null;
    const r = await saveTemplateDraft("margem", site());
    expect(r.ok).toBe(false);
    expect(inserted).toHaveLength(0);
    expect(updates).toHaveLength(0);
  });

  test("grava só o rascunho: a versão publicada (content) nunca é tocada", async () => {
    const r = await saveTemplateDraft("margem", site());
    expect(r.ok).toBe(true);
    expect(inserted[0]?.values).toEqual({ templateId: "margem" });
    const [u] = updates;
    expect(Object.keys(u ?? {})).toContain("draftContent");
    expect(Object.keys(u ?? {})).not.toContain("content");
    // A versão nova é o instante gravado.
    const at = u?.draftUpdatedAt as Date | undefined;
    expect(r.ok && r.rev).toBe(String(at?.getTime()));
  });

  test("template inexistente e conteúdo inválido são recusados", async () => {
    expect((await saveTemplateDraft("nao-existe", site())).ok).toBe(false);
    expect((await saveTemplateDraft("margem", { lixo: true })).ok).toBe(false);
    expect(inserted).toHaveLength(0);
    expect(updates).toHaveLength(0);
  });
});

describe("várias pessoas no mesmo template", () => {
  test("outra pessoa salvou depois da versão do editor: nada é gravado e volta o rascunho de agora", async () => {
    const deles = { ...site(), name: "Rascunho de outra pessoa" };
    draftRow = { at: new Date(5000), content: null, draft: deles };
    const r = await saveTemplateDraft("margem", site(), "1000");
    expect(r.ok).toBe(false);
    if (r.ok) return;
    expect(r.conflito?.rev).toBe("5000");
    expect(r.conflito?.site.name).toBe("Rascunho de outra pessoa");
    expect(updates).toHaveLength(0);
  });

  test("na versão de agora grava, e a versão nova vem sempre depois da anterior", async () => {
    const at = new Date(Date.now() + 60_000);
    draftRow = { at, content: null, draft: site() };
    const r = await saveTemplateDraft("margem", site(), String(at.getTime()));
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(Number(r.rev)).toBeGreaterThan(at.getTime());
  });

  test("publicado ou descartado (sem rascunho): a versão é vazia e volta a versão publicada", async () => {
    const publicado = { ...site(), name: "Publicado" };
    draftRow = { at: null, content: publicado, draft: null };
    const r = await saveTemplateDraft("margem", site(), "5000");
    expect(!r.ok && r.conflito?.rev).toBe("");
    expect(!r.ok && r.conflito?.site.name).toBe("Publicado");
    expect((await saveTemplateDraft("margem", site(), "")).ok).toBe(true);
  });

  test("editor aberto antes desta regra (sem versão) grava como antes", async () => {
    draftRow = { at: new Date(5000), content: null, draft: site() };
    expect((await saveTemplateDraft("margem", site())).ok).toBe(true);
    expect(updates).toHaveLength(1);
  });
});

describe("publishTemplateDraft", () => {
  test("copia o rascunho para a versão publicada e limpa o rascunho", async () => {
    draftRow = { draft: site() };
    const r = await publishTemplateDraft("margem");
    expect(r.ok).toBe(true);
    const [u] = updates;
    expect(u?.content).toBeTruthy();
    expect(u?.draftContent).toBeNull();
    expect(u?.draftUpdatedAt).toBeNull();
  });

  test("sem rascunho não há o que publicar", async () => {
    draftRow = undefined;
    const r = await publishTemplateDraft("margem");
    expect(r.ok).toBe(false);
    expect(updates).toHaveLength(0);
  });

  test("quem não pode editar template não publica", async () => {
    editor = null;
    draftRow = { draft: site() };
    expect((await publishTemplateDraft("margem")).ok).toBe(false);
    expect(updates).toHaveLength(0);
  });
});

describe("discardTemplateDraft", () => {
  test("limpa só as colunas do rascunho e recusa quem não pode", async () => {
    expect((await discardTemplateDraft("margem")).ok).toBe(true);
    const [u] = updates;
    expect(u).toEqual({
      draftContent: null,
      draftUpdatedAt: null,
      draftUpdatedBy: null,
    });
    editor = null;
    expect((await discardTemplateDraft("margem")).ok).toBe(false);
  });
});

describe("templates do WordPress (modo Dev, lado WordPress)", () => {
  const master = {
    email: "contatosimintermediacoes@gmail.com",
    id: "m1",
    isAdmin: true,
  };

  test('quem tem "Editar templates" mas não é o admin master não salva, não publica nem descarta a cópia wp-…', async () => {
    editor = { email: "equipe@example.com", id: "u1", isAdmin: false };
    draftRow = { draft: site() };
    expect((await saveTemplateDraft("wp-margem", site())).ok).toBe(false);
    expect((await publishTemplateDraft("wp-margem")).ok).toBe(false);
    expect((await discardTemplateDraft("wp-margem")).ok).toBe(false);
    expect(inserted).toHaveLength(0);
    expect(updates).toHaveLength(0);
  });

  test("a mesma pessoa continua editando os templates dos clientes", async () => {
    editor = { email: "equipe@example.com", id: "u1", isAdmin: false };
    expect((await saveTemplateDraft("margem", site())).ok).toBe(true);
  });

  test("o admin master salva e publica a cópia wp-…", async () => {
    editor = master;
    const r = await saveTemplateDraft("wp-margem", site());
    expect(r.ok).toBe(true);
    expect(inserted[0]?.values).toEqual({ templateId: "wp-margem" });
    draftRow = { draft: site() };
    expect((await publishTemplateDraft("wp-margem")).ok).toBe(true);
  });

  test("quem está na lista dos admins master dos templates edita a cópia wp-… mesmo sem ser admin", async () => {
    editor = { email: "Hyoretsu@gmail.com ", id: "a2", isAdmin: false };
    expect((await saveTemplateDraft("wp-margem", site())).ok).toBe(true);
    draftRow = { draft: site() };
    expect((await publishTemplateDraft("wp-margem")).ok).toBe(true);
  });

  test("outro admin completo (não master) também não mexe na cópia wp-…", async () => {
    editor = { email: "admin@example.com", id: "a1", isAdmin: true };
    expect((await saveTemplateDraft("wp-margem", site())).ok).toBe(false);
  });
});
