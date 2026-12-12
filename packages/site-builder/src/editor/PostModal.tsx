"use client";

import {
  type MouseEvent,
  useDeferredValue,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  type CoverFocus,
  postPageShowsCover,
  withCoverFocus,
} from "../blocks/post-cover.js";
import {
  POST_CAPTION_MAX,
  POST_SUBTITLE_MAX,
  type Site,
} from "../model/index.js";
import { resolveRoute } from "../renderer/routes.js";
import { SiteRenderer } from "../renderer/SiteRenderer.js";
import { mediaKindOf as fileKindOf } from "../upload-limits.js";
import {
  COVER_MARKER,
  type CoverCards,
  type CoverSlot,
  measureCoverSlots,
} from "./cover-slots.js";
import { FieldInput, Tip } from "./fields.js";
import { croppableSource, ImageCropDialog } from "./ImageCropDialog.js";
import { Icon } from "./icons.js";
import { Modal } from "./Modal.js";
import {
  PostCreatedDialog,
  PublishingLabel,
  type PublishRun,
} from "./PostCreatedDialog.js";
import {
  applyContent,
  applyDraft,
  applyPostForm,
  type ContentDraft,
  type ContentHost,
  contentError,
  contentFromBlock,
  EMPTY_CONTENT,
  frontPath,
  hasFront,
  type MediaKind,
  type PostDraft,
  type PostForm,
  type PostLayout,
  postFormError,
  postTargets,
  postToForm,
  removeContent,
} from "./post-draft.js";
import type { PostPublish } from "./publish-time.js";
import { RichTextField } from "./RichTextField.js";
import { addCategory } from "./site-ops.js";

/** Uma alteração salva pelo modal (vai para o histórico do editor). */
/** Opção "+ Nova categoria…" da lista de abas: abre o campo para criar ali mesmo. */
const NEW_CATEGORY = "__nova-categoria__";

/**
 * Campo para criar uma categoria sem sair do modal (Enter ou "Criar"; Esc cancela). Categoria com o mesmo nome de uma
 * que já existe não é criada de novo: a existente é escolhida.
 */
function NewCategoryField({
  onCancel,
  onCreate,
}: {
  onCancel: () => void;
  onCreate: (name: string) => void;
}) {
  const [name, setName] = useState("");
  const ok = name.trim().length > 0;
  return (
    <div className="sbe-newcat">
      <input
        aria-label="Nome da nova categoria"
        // biome-ignore lint/a11y/noAutofocus: o campo aparece porque a pessoa escolheu criar a categoria agora
        autoFocus
        maxLength={60}
        onChange={e => setName(e.target.value)}
        onKeyDown={e => {
          if (e.key === "Enter" && ok) {
            e.preventDefault();
            onCreate(name.trim());
          }
          if (e.key === "Escape") {
            e.stopPropagation();
            onCancel();
          }
        }}
        placeholder="Nome da categoria (ex.: Colunistas)"
        type="text"
        value={name}
      />
      <button
        className="sbe-btn dark"
        disabled={!ok}
        onClick={() => onCreate(name.trim())}
        type="button"
      >
        Criar
      </button>
      <button className="sbe-btn" onClick={onCancel} type="button">
        Cancelar
      </button>
    </div>
  );
}

export interface AppliedEdit {
  kind: "Editado" | "Novo" | "Removido";
  label: string;
  site: Site;
}

/** Id do que ainda não foi salvo na prévia (fixo: um id sorteado a cada tecla remontaria tudo). */
const PREVIEW_ID = "sbe-post-preview";

const pagePath = (slug: string) => (slug ? `/${slug}/` : "/");

const hasContent = (c: ContentDraft) =>
  Boolean(
    c.title.trim() ||
      c.text.trim() ||
      (c.mediaKind !== "none" && c.media.trim())
  );

/** Post novo de categoria a partir dos campos do modal (imagem = capa; vídeo e texto vão para o corpo). */
const toPostDraft = (
  tab: string,
  c: ContentDraft,
  layout: PostLayout
): PostDraft => ({
  align: c.align,
  caption: c.caption,
  image: c.mediaKind === "image" ? c.media : "",
  layout,
  subtitle: c.subtitle,
  target: tab,
  text: c.text,
  title: c.title,
  video: c.mediaKind === "video" ? c.media : "",
});

/** O que a prévia aplica ao site: o post novo, o post aberto (editado) ou o post solto da página. */
type PreviewDraft =
  | {
      content: ContentDraft;
      /** A prévia mostra a página do próprio post novo (falso = a pessoa está vendo outra página pelo menu). */
      drafting: boolean;
      kind: "new";
      layout: PostLayout;
      tab: string;
    }
  | { form: PostForm; kind: "post"; postId: string }
  | {
      blockId: string | null;
      content: ContentDraft;
      host: ContentHost;
      kind: "page";
    }
  | { kind: "none" };

/**
 * Modal de posts, que funciona como um navegador do site (a prévia é igual ao canvas):
 *
 * 1. Fora de um post: a aba (categoria) — no seletor ou clicando no menu da prévia, um acompanha o outro — e o post
 *    novo: título, modelo (foto completa ou pequena), mídia opcional (imagem ou vídeo) e texto. Criado, a prévia
 *    entra nele.
 * 2. Clicando num post da prévia, entra nele e **edita aquele post**: título, aba, modelo, mídia e o texto inteiro,
 *    já preenchidos.
 *
 * Cada salvar vai direto para o site (e para o desfazer do editor) e o modal continua aberto. Com o site no ar, criar
 * ou salvar um post também publica (porcentagem no rodapé); enquanto uma imagem sobe, o botão de salvar espera. Site
 * sem categorias: as abas são as páginas e o post é um bloco "Post" no fim dela (clicar num deles na prévia altera).
 */
export function PostModal({
  container,
  currentPath,
  onApply,
  onClose,
  onOpen,
  onPreviewImage,
  onUploadImage,
  postsOnly = false,
  publishPost,
  site,
  siteUrl,
}: {
  /** A coluna do meio: a janela fica do tamanho dela. Sem isso, abre no meio da tela. */
  container?: HTMLElement | null;
  /** Página aberta no editor: a prévia começa nela (o cliente reconhece o template). */
  currentPath: string;
  onApply: (edit: AppliedEdit) => void;
  /** Fecha; com `path`, a página da prévia em que algo foi salvo (o editor vai até ela). */
  onClose: (path?: string) => void;
  /** Fecha e abre um endereço do site no canvas (post com texto que só o editor edita). */
  onOpen: (path: string) => void;
  /** Foto que o navegador não abre (HEIC fora do Safari): o servidor devolve uma prévia para ajustar antes de enviar. */
  onPreviewImage?: (file: File) => Promise<Blob>;
  onUploadImage?: (file: File) => Promise<string>;
  /** Subconta "só posts": sem "+ Nova categoria…" (escolhe entre as que existem). */
  postsOnly?: boolean;
  /** Publica o site depois de criar o post (o link só aparece com ele no ar). Sem isso, o aviso pede para publicar. */
  publishPost?: PostPublish;
  site: Site;
  /** `https://dominio` do site publicado: o "Post criado" copia o link do post nele. */
  siteUrl?: string;
}) {
  const targets = postTargets(site);
  /** Post acabou de ser criado: aviso com "Copiar link" e "Ir para a página do post". */
  const [created, setCreated] = useState<{
    path: string;
    title: string;
  } | null>(null);
  /** Publicação depois do "Criar post": andamento para a porcentagem e, no fim, o link liberado. */
  const [published, setPublished] = useState<PublishRun | null>(null);
  const publishRef = useRef(publishPost);
  publishRef.current = publishPost;
  const startPublish = async () => {
    const pub = publishRef.current;
    if (!pub) return;
    const mine: PublishRun = {
      expectedMs: pub.expectedMs,
      startedAt: Date.now(),
      state: "run",
    };
    setPublished(mine);
    const result = await pub.run();
    // Só fecha a desta chamada (salvou de novo no meio: a nova continua "Publicando…").
    setPublished(p =>
      p === mine
        ? result.ok
          ? { ...p, state: "ok" }
          : { ...p, error: result.error, state: "error" }
        : p
    );
  };
  /**
   * Post alterado: vai ao ar sozinho, como o criado (com outras alterações pendentes, só pelo "Publicar agora"). Depois
   * da renderização, como o do post criado: aí o editor já tem a alteração e o salvar antes de publicar a leva junto.
   */
  const [editSaved, setEditSaved] = useState(0);
  const publishEdit = () => setEditSaved(n => n + 1);
  useEffect(() => {
    if (!editSaved) return;
    setPublished(null);
    if (publishRef.current && publishRef.current.others === 0)
      void startPublish();
  }, [editSaved]);
  // Post criado: publica sozinho (salva e publica), a não ser que haja outras alterações pendentes que iriam junto.
  const autoFor = useRef("");
  useEffect(() => {
    if (!created || autoFor.current === created.path) return;
    autoFor.current = created.path;
    setPublished(null);
    if (publishRef.current && publishRef.current.others === 0)
      void startPublish();
  }, [created]);
  /**
   * Imagem escolhida (capa, mídia ou imagem do texto) passa antes pelo "Ajustar imagem": proporção, zoom e o que
   * fica. GIF (perderia a animação), SVG e vídeo sobem direto. Cancelar não envia nada (erro sem mensagem).
   */
  const [cropping, setCropping] = useState<{
    /** Capa, em site com Manchete: os cartões em destaque e na lista (prévia dos dois). */
    cards?: CoverCards | null;
    file: File;
    reject: () => void;
    resolve: (chosen: { file: File; focus: CoverFocus | null }) => void;
    /** Capa: onde aparece e em que proporção (`null` enquanto mede; ausente na imagem do texto). */
    slots?: CoverSlot[] | null;
    src: string;
    title: string;
  } | null>(null);
  /**
   * Envios em andamento (capa, mídia, imagens do texto). Enquanto houver um, "Criar post"/"Salvar post" esperam: antes
   * o post ia sem a imagem e ela, ao chegar, caía num formulário que já tinha sido trocado.
   */
  const [sending, setSending] = useState(0);
  const send = async (upload: (file: File) => Promise<string>, file: File) => {
    setSending(n => n + 1);
    try {
      return await upload(file);
    } finally {
      setSending(n => Math.max(0, n - 1));
    }
  };
  const makeUpload = (cover: boolean) =>
    onUploadImage
      ? async (file: File): Promise<string> => {
          const skip =
            fileKindOf(file) !== "image" ||
            /gif|svg/i.test(file.type) ||
            /\.(gif|svg)$/i.test(file.name);
          const src = skip ? null : await croppableSource(file, onPreviewImage);
          if (!src) return send(onUploadImage, file);
          try {
            const chosen = await new Promise<{
              file: File;
              focus: CoverFocus | null;
            }>((resolve, reject) => {
              setCropping({
                file,
                reject: () => reject(new Error("")),
                resolve,
                slots: cover ? null : undefined,
                src,
                title: (form?.title ?? content.title).trim(),
              });
              // Capa: mede os cartões do site com o post já colocado (o modal abre antes, e as proporções chegam).
              if (cover)
                void measureCover()
                  .catch(() => ({ cards: null, slots: [] as CoverSlot[] }))
                  .then(({ cards, slots }) =>
                    setCropping(c =>
                      c && c.src === src ? { ...c, cards, slots } : c
                    )
                  );
            });
            const url = await send(onUploadImage, chosen.file);
            // Capa: o ponto escolhido para o outro cartão (ex.: o da lista) vai no endereço (`withCoverFocus`).
            return cover ? withCoverFocus(url, chosen.focus) : url;
          } finally {
            URL.revokeObjectURL(src);
          }
        }
      : undefined;
  const uploadCover = makeUpload(true);
  const uploadInline = makeUpload(false);
  // Sem categorias, as "abas" são as páginas.
  const pagesMode = targets.categories.length === 0;
  const tabs = pagesMode ? targets.pages : targets.categories;
  const front = hasFront(site);
  const coverOnPostPage = postPageShowsCover(site);

  const [path, setPath] = useState(currentPath);
  /** Criando um post: a prévia mostra outra página (clicou em Início no menu) em vez do post novo. */
  const [browsing, setBrowsing] = useState(false);
  const route = resolveRoute(site, path, "edit");
  const post = route.kind === "post" ? route.post : undefined;

  const [tab, setTab] = useState(() => {
    const first = resolveRoute(site, currentPath, "edit");
    const t =
      first.kind === "category"
        ? `cat:${first.category.id}`
        : first.kind === "post"
          ? `cat:${first.post.categoryId ?? ""}`
          : pagesMode && first.kind === "page"
            ? `page:${first.page.id}`
            : "";
    return tabs.some(o => o.value === t) ? t : (tabs[0]?.value ?? "");
  });

  /** Post novo (fora de um post) ou post solto da página (site sem categorias). */
  const [content, setContent] = useState<ContentDraft>(EMPTY_CONTENT);
  /** Post solto da página que está sendo alterado (site sem categorias). */
  const [blockId, setBlockId] = useState<string | null>(null);
  /** Modelo do post novo: foto completa (sobe para o destaque) ou foto pequena (primeiro card da lista). */
  const [layout, setLayout] = useState<PostLayout>("full");
  /** O post aberto na prévia, como está no formulário. */
  const [form, setForm] = useState<PostForm | null>(null);
  const [tried, setTried] = useState(false);
  /** Campo do título: com o erro "dê um título", o cursor vai para ele. */
  const titleRef = useRef<HTMLInputElement>(null);
  const [saved, setSaved] = useState("");
  const [savedPath, setSavedPath] = useState<string | undefined>();
  // Muda a cada formulário novo: o editor de texto recomeça com o conteúdo certo.
  const [formKey, setFormKey] = useState(0);

  const resetContent = (
    next: ContentDraft = EMPTY_CONTENT,
    id: string | null = null
  ) => {
    setContent(next);
    setBlockId(id);
    setTried(false);
    setFormKey(k => k + 1);
  };

  // Entrou num post (ou saiu dele): o formulário passa a ser aquele post, ou um post novo.
  // biome-ignore lint/correctness/useExhaustiveDependencies: recomeça só quando a página da prévia muda
  useEffect(() => {
    resetContent();
    setForm(post ? postToForm(post) : null);
  }, [path]);

  /** "+ Nova categoria…" aberto: em qual lista (a do post aberto ou a da aba do post novo). */
  const [creatingCat, setCreatingCat] = useState<"form" | "tab" | null>(null);
  /** Cria a categoria (ou acha a de mesmo nome), grava no site e devolve o valor dela na lista (`cat:<id>`). */
  const createCategory = (name: string): string => {
    const norm = (v: string) => v.trim().toLowerCase();
    const same = site.categories.find(c => norm(c.name) === norm(name));
    if (same) return `cat:${same.id}`;
    const next = addCategory(site, name);
    const cat = next.categories[next.categories.length - 1];
    onApply({ kind: "Novo", label: `Categoria · ${name}`, site: next });
    return cat ? `cat:${cat.id}` : "";
  };
  const goTab = (value: string) => {
    setTab(value);
    // Criando um post: a aba é a categoria dele, e a prévia continua mostrando o post novo.
    if (!pagesMode) {
      setBrowsing(false);
      return;
    }
    if (value.startsWith("cat:")) {
      const cat = site.categories.find(c => c.id === value.slice(4));
      if (cat) setPath(`/category/${cat.slug}/`);
    } else {
      const page = site.pages.find(p => p.id === value.slice(5));
      if (page) setPath(pagePath(page.slug));
    }
  };

  const pageHost: ContentHost | null =
    !post && pagesMode && tab.startsWith("page:")
      ? { id: tab.slice(5), kind: "page" }
      : null;

  /**
   * Onde a capa deste post aparece no site e em que proporção: aplica o post (novo, aberto ou da página) com a capa
   * marcador e mede o início, a página da categoria e a do próprio post.
   */
  const measureCover = async (): Promise<{
    cards: CoverCards | null;
    slots: CoverSlot[];
  }> => {
    const withMark = {
      ...content,
      media: COVER_MARKER,
      mediaKind: "image" as const,
    };
    const mine: PostLayout = post && form ? form.layout : layout;
    // O site com este post (no modelo `l`) e a capa marcador.
    const mark = (l: PostLayout) => {
      if (post && form)
        return {
          catId: form.category.slice(4) || null,
          postPage: path as string | undefined,
          site: applyPostForm(site, post.id, {
            ...form,
            layout: l,
            media: COVER_MARKER,
            mediaKind: "image",
          }),
        };
      if (pageHost) {
        const res = applyContent(site, pageHost, withMark, blockId);
        return res
          ? { catId: null, postPage: undefined, site: res.site }
          : null;
      }
      const res = applyDraft(site, toPostDraft(tab, withMark, l), null);
      return res
        ? {
            catId: tab.startsWith("cat:") ? tab.slice(4) : null,
            postPage: res.path as string | undefined,
            site: res.site,
          }
        : null;
    };
    const made = mark(mine);
    if (!made) return { cards: null, slots: [] };
    const cat = site.categories.find(c => c.id === made.catId);
    const pages = [
      { label: "Início", path: "/" },
      ...(cat ? [{ label: cat.name, path: `/category/${cat.slug}/` }] : []),
      ...(pageHost ? [{ label: "Esta página", path }] : []),
      ...(made.postPage
        ? [{ card: false, label: "Página do post", path: made.postPage }]
        : []),
    ];
    const slots = await measureCoverSlots(made.site, pages);
    // Site com Manchete: o cartão grande (em destaque) e o da lista, cada um medido com o post naquele modelo.
    const home = !pageHost && front ? frontPath(site) : null;
    if (!home) return { cards: null, slots };
    const biggest = async (l: PostLayout) => {
      const m = l === mine ? made : mark(l);
      if (!m) return null;
      const found = await measureCoverSlots(m.site, [
        { label: "Início", path: home },
      ]);
      return found[0] ?? null;
    };
    const full = await biggest("full");
    const small = await biggest("small");
    return { cards: { full, layout: mine, small }, slots };
  };

  const apply = (edit: AppliedEdit, message: string, nextPath?: string) => {
    onApply(edit);
    setSaved(message);
    setSavedPath(nextPath ?? path);
    if (nextPath) setPath(nextPath);
  };

  const error = (() => {
    if (post) return form ? postFormError(form) : null;
    if (!pagesMode && !content.title.trim())
      return "Dê um título ao post: é o nome dele nos cartões e no endereço.";
    return contentError(content);
  })();

  const save = () => {
    if (sending) return;
    setTried(true);
    if (error) {
      // O aviso fica ao lado do botão; o título vazio ganha o cursor (e a borda vermelha).
      if (/título/i.test(error)) {
        titleRef.current?.focus();
        titleRef.current?.scrollIntoView({
          behavior: "smooth",
          block: "center",
        });
      }
      return;
    }
    if (post && form) {
      apply(
        {
          kind: "Editado",
          label: `Post · ${form.title.trim()}`,
          site: applyPostForm(site, post.id, form),
        },
        "Post salvo."
      );
      setTried(false);
      publishEdit();
      return;
    }
    if (pageHost) {
      const res = applyContent(site, pageHost, content, blockId);
      if (!res) return;
      apply(
        {
          kind: blockId ? "Editado" : "Novo",
          label: `Post · ${content.title.trim() || "na página"}`,
          site: res.site,
        },
        blockId ? "Post salvo." : "Post adicionado no fim da página."
      );
      resetContent();
      publishEdit();
      return;
    }
    // Post novo na categoria: cria e entra nele (o formulário passa a ser ele).
    const res = applyDraft(site, toPostDraft(tab, content, layout), null);
    if (!res) return;
    apply(
      { kind: "Novo", label: `Post · ${content.title.trim()}`, site: res.site },
      "Post criado. Você está nele: ajuste o que quiser, crie outro na aba ou feche.",
      res.path
    );
    setCreated({ path: res.path, title: content.title.trim() });
  };

  const remove = () => {
    if (!(pageHost && blockId)) return;
    apply(
      {
        kind: "Removido",
        label: "Post da página",
        site: removeContent(site, pageHost, blockId),
      },
      "Post removido."
    );
    resetContent();
  };

  /** Clique na prévia: entrar num post, trocar de aba pelo menu ou (site sem categorias) alterar um post da página. */
  const pick = (target: HTMLElement) => {
    setSaved("");
    if (pageHost) {
      const id = target.closest<HTMLElement>('[data-block-type="postItem"]')
        ?.dataset.blockId;
      const block = id
        ? site.pages
            .find(p => p.id === pageHost.id)
            ?.blocks.find(b => b.id === id)
        : undefined;
      const fromBlock = block ? contentFromBlock(block) : null;
      if (block && fromBlock) {
        resetContent(fromBlock, block.id);
        return;
      }
    }
    const href = target.closest("a")?.getAttribute("href") ?? "";
    if (!href.startsWith("/")) return;
    const next = href.split(/[?#]/)[0] ?? "/";
    const r = resolveRoute(site, next, "edit");
    if (r.kind === "post") {
      setBrowsing(false);
      setPath(next);
    } else if (r.kind === "category") {
      setTab(`cat:${r.category.id}`);
      // Criando um post, a aba do menu só escolhe a categoria dele (a prévia continua no post novo).
      if (browsing || post) {
        setPath(next);
        setBrowsing(true);
      }
    } else if (r.kind === "page") {
      setPath(next);
      if (pagesMode) setTab(`page:${r.page.id}`);
      else setBrowsing(true);
    }
  };

  // Estável entre renders: a prévia só redesenha quando algo do formulário muda de verdade.
  // biome-ignore lint/correctness/useExhaustiveDependencies: `pageHost` muda junto com `tab`
  const draft: PreviewDraft = useMemo(
    () =>
      post && form
        ? { form, kind: "post", postId: post.id }
        : pageHost
          ? { blockId, content, host: pageHost, kind: "page" }
          : !post
            ? { content, drafting: !browsing, kind: "new", layout, tab }
            : { kind: "none" },
    [post?.id, form, blockId, content, layout, tab, pagesMode, browsing]
  );

  const category = post
    ? site.categories.find(c => c.id === post.categoryId)
    : undefined;
  const setF = (patch: Partial<PostForm>) =>
    setForm(f => (f ? { ...f, ...patch } : f));

  return (
    <Modal
      area={container}
      className="sbe-postdialog sbe-newpost"
      label="Posts"
      onClose={() => onClose(savedPath)}
    >
      {({ close, leave }) => (
        <>
          {created ? (
            <PostCreatedDialog
              onClose={() => setCreated(null)}
              onOpen={() => {
                setCreated(null);
                onOpen(created.path);
              }}
              onPublish={publishPost ? () => void startPublish() : undefined}
              others={publishPost?.others ?? 0}
              path={created.path}
              published={published}
              siteUrl={siteUrl}
              title={created.title}
            />
          ) : null}
          {/* "Ajustar imagem" abre por cima (portal próprio) ao escolher uma imagem. */}
          {cropping ? (
            <ImageCropDialog
              cards={cropping.cards}
              file={cropping.file}
              onCancel={() => {
                cropping.reject();
                setCropping(null);
              }}
              onConfirm={(file, focus) => {
                cropping.resolve({ file, focus });
                setCropping(null);
              }}
              slots={cropping.slots}
              src={cropping.src}
              title={cropping.title}
            />
          ) : null}
          <header>
            <div>
              <h3>{post ? "Editar post" : "Novo post"}</h3>
              <p>
                {post
                  ? "Você está no post: mude o que quiser e salve. Para criar outro, volte para a aba."
                  : "Escolha a aba e monte o post. Para editar um post que já existe, clique nele na prévia."}
              </p>
            </div>
            <button
              aria-label="Fechar"
              className="sbe-ibtn"
              onClick={close}
              title="Fechar"
              type="button"
            >
              <Icon name="x" size={16} />
            </button>
          </header>
          <div className="body">
            <div className="sbe-post-form">
              {post && form ? (
                <>
                  <button
                    className="sbe-post-back"
                    onClick={() => {
                      setBrowsing(false);
                      setPath(category ? `/category/${category.slug}/` : "/");
                    }}
                    type="button"
                  >
                    ← Criar outro post
                  </button>
                  <label className="sbe-field">
                    <span>Título</span>
                    <input
                      aria-invalid={tried && !form.title.trim()}
                      maxLength={POST_TITLE_MAX}
                      onChange={e => setF({ title: e.target.value })}
                      ref={titleRef}
                      type="text"
                      value={form.title}
                    />
                    <TitleCount value={form.title} />
                  </label>
                  <SubtitleField
                    onChange={subtitle => setF({ subtitle })}
                    value={form.subtitle}
                  />
                  <label className="sbe-field">
                    <span>Aba (categoria do post)</span>
                    <select
                      onChange={e => {
                        if (e.target.value === NEW_CATEGORY)
                          setCreatingCat("form");
                        else setF({ category: e.target.value });
                      }}
                      value={form.category}
                    >
                      {targets.categories.map(o => (
                        <option key={o.value} value={o.value}>
                          {o.label}
                        </option>
                      ))}
                      {postsOnly ? null : (
                        <option value={NEW_CATEGORY}>+ Nova categoria…</option>
                      )}
                    </select>
                  </label>
                  {creatingCat === "form" ? (
                    <NewCategoryField
                      onCancel={() => setCreatingCat(null)}
                      onCreate={name => {
                        const value = createCategory(name);
                        setCreatingCat(null);
                        if (value) setF({ category: value });
                      }}
                    />
                  ) : null}
                  {front ? (
                    <LayoutPicker
                      cover={form.media}
                      onChange={v => setF({ layout: v })}
                      title={form.title}
                      value={form.layout}
                    />
                  ) : null}
                  <CoverField
                    caption={form.caption}
                    onCaption={caption => setF({ caption })}
                    onChange={v =>
                      setF({ media: v, mediaKind: v ? "image" : "none" })
                    }
                    onPostPage={coverOnPostPage}
                    onUpload={uploadCover}
                    value={form.media}
                  />
                  {form.textEditable ? (
                    <RichTextField
                      align={form.align}
                      key={`${path}:${formKey}`}
                      label="Texto do post"
                      onAlign={align => setF({ align })}
                      onChange={text => setF({ text })}
                      onUpload={uploadInline}
                      placeholder="Escreva o texto. Use a barra acima para título, subtítulo, negrito, link…"
                      value={form.text}
                    />
                  ) : (
                    <div className="sbe-post-locked">
                      <span>
                        O texto deste post tem imagens ou outros blocos no meio
                        e é editado direto no site.
                      </span>
                      <button
                        className="sbe-btn"
                        onClick={() => leave(() => onOpen(path))}
                        type="button"
                      >
                        Abrir o post no editor
                      </button>
                    </div>
                  )}
                </>
              ) : (
                <>
                  <label className="sbe-field">
                    <span>
                      {pagesMode ? "Aba (página)" : "Aba (categoria do post)"}
                    </span>
                    <select
                      onChange={e => {
                        if (e.target.value === NEW_CATEGORY)
                          setCreatingCat("tab");
                        else goTab(e.target.value);
                      }}
                      value={tab}
                    >
                      {tabs.map(o => (
                        <option key={o.value} value={o.value}>
                          {o.label}
                        </option>
                      ))}
                      {pagesMode || postsOnly ? null : (
                        <option value={NEW_CATEGORY}>+ Nova categoria…</option>
                      )}
                    </select>
                    <small>
                      Escolha aqui ou clique na aba no menu da prévia.
                    </small>
                  </label>
                  {creatingCat === "tab" ? (
                    <NewCategoryField
                      onCancel={() => setCreatingCat(null)}
                      onCreate={name => {
                        const value = createCategory(name);
                        setCreatingCat(null);
                        if (value) goTab(value);
                      }}
                    />
                  ) : null}
                  {blockId ? (
                    <div className="sbe-post-editing">
                      <span>Alterando um post desta página.</span>
                      <span className="sbe-post-editing-actions">
                        <button
                          className="sbe-btn"
                          onClick={() => resetContent()}
                          type="button"
                        >
                          Novo post
                        </button>
                        <button
                          className="sbe-btn danger"
                          onClick={remove}
                          type="button"
                        >
                          Remover
                        </button>
                      </span>
                    </div>
                  ) : null}
                  {!pagesMode && browsing ? (
                    <div className="sbe-post-editing">
                      <span>
                        A prévia mostra outra página: clique num post para
                        editá-lo.
                      </span>
                      <button
                        className="sbe-btn"
                        onClick={() => setBrowsing(false)}
                        type="button"
                      >
                        Voltar para o post novo
                      </button>
                    </div>
                  ) : null}
                  {!pagesMode && front ? (
                    <LayoutPicker
                      cover={content.mediaKind === "image" ? content.media : ""}
                      onChange={setLayout}
                      title={content.title}
                      value={layout}
                    />
                  ) : null}
                  <label className="sbe-field">
                    <span>Título{pagesMode ? " (opcional)" : ""}</span>
                    <input
                      aria-invalid={
                        tried && !pagesMode && !content.title.trim()
                      }
                      maxLength={POST_TITLE_MAX}
                      onChange={e =>
                        setContent(c => ({ ...c, title: e.target.value }))
                      }
                      ref={titleRef}
                      type="text"
                      value={content.title}
                    />
                    <TitleCount value={content.title} />
                  </label>
                  {/* Post solto de uma página (bloco "Post") não tem página própria: sem subtítulo. */}
                  {pagesMode || blockId ? null : (
                    <SubtitleField
                      onChange={subtitle =>
                        setContent(c => ({ ...c, subtitle }))
                      }
                      value={content.subtitle ?? ""}
                    />
                  )}
                  {pagesMode ? (
                    <MediaField
                      allowVideo
                      imageLabel="Imagem"
                      media={content.media}
                      mediaKind={content.mediaKind}
                      onChange={(mediaKind, media) =>
                        setContent(c => ({ ...c, media, mediaKind }))
                      }
                      onUpload={uploadCover}
                    />
                  ) : (
                    <CoverField
                      caption={content.caption}
                      // Post solto de uma página (bloco "Post") não tem página própria: sem legenda da capa.
                      onCaption={
                        pagesMode || blockId
                          ? undefined
                          : caption => setContent(c => ({ ...c, caption }))
                      }
                      onChange={v =>
                        setContent(c => ({
                          ...c,
                          media: v,
                          mediaKind: v ? "image" : "none",
                        }))
                      }
                      onPostPage={coverOnPostPage}
                      onUpload={uploadCover}
                      value={content.mediaKind === "image" ? content.media : ""}
                    />
                  )}
                  <RichTextField
                    // Post novo de categoria: o texto vira o corpo do post, que guarda o alinhamento.
                    align={
                      pagesMode || blockId
                        ? undefined
                        : (content.align ?? "justify")
                    }
                    key={`${path}:${formKey}`}
                    label="Texto (opcional)"
                    onAlign={align => setContent(c => ({ ...c, align }))}
                    onChange={text => setContent(c => ({ ...c, text }))}
                    onUpload={uploadInline}
                    placeholder="Escreva o texto. Use a barra acima para título, subtítulo, negrito, link…"
                    value={content.text}
                  />
                </>
              )}
            </div>
            <PostPreview draft={draft} onPick={pick} path={path} site={site} />
          </div>
          <footer>
            {tried && error ? (
              <span className="sbe-post-saved sbe-error" role="alert">
                {error}
              </span>
            ) : published?.state === "run" ? (
              <span
                className="sbe-post-saved sbe-post-pub"
                role="status"
                title="Publicando o site: o link do post abre quando terminar"
              >
                <PublishingLabel run={published} />
              </span>
            ) : published?.state === "error" ? (
              <span className="sbe-post-saved sbe-error" role="alert">
                {published.error}
                <button
                  className="sbe-link"
                  onClick={() => void startPublish()}
                  type="button"
                >
                  Tentar de novo
                </button>
              </span>
            ) : saved ? (
              <span className="sbe-post-saved">
                ✓ {published?.state === "ok" ? "No ar." : saved}
                {publishPost && !published ? (
                  <button
                    className="sbe-link"
                    onClick={() => void startPublish()}
                    title={
                      publishPost.others
                        ? `Vão junto ${publishPost.others === 1 ? "1 outra alteração" : `${publishPost.others} outras alterações`} que ainda não foram publicadas`
                        : "Publica o site com o post"
                    }
                    type="button"
                  >
                    Publicar agora
                  </button>
                ) : null}
              </span>
            ) : null}
            <button className="sbe-btn" onClick={close} type="button">
              Fechar
            </button>
            <button
              className="sbe-btn dark"
              disabled={sending > 0}
              onClick={save}
              type="button"
            >
              {sending > 0
                ? "Enviando imagem…"
                : post
                  ? "Salvar post"
                  : blockId
                    ? "Salvar alterações"
                    : "Criar post"}
            </button>
          </footer>
        </>
      )}
    </Modal>
  );
}

/**
 * Limite do título do post: até aqui ele não quebra o layout em nenhum template (medido em celular, tablet e
 * computador). Nos cartões o título mostra até 3 linhas (4 no celular) e o resto vira "…"; no post aparece inteiro.
 */
export const POST_TITLE_MAX = 120;
/** A partir daqui o título costuma passar das linhas dos cartões (aparece com "…"). */
const POST_TITLE_CARD = 80;

function TitleCount({ value }: { value: string }) {
  const n = value.length;
  return (
    <small
      aria-live="polite"
      className={
        n > POST_TITLE_CARD ? "sbe-title-count warn" : "sbe-title-count"
      }
    >
      {n}/{POST_TITLE_MAX}
      {n > POST_TITLE_CARD
        ? " · longo: nos cartões ele termina em “…” (até 3 linhas no computador, 4 no celular); no post aparece inteiro."
        : " · nos cartões o título aparece em até 3 linhas (4 no celular)."}
    </small>
  );
}

/**
 * Subtítulo do post (opcional): aparece logo embaixo do título, antes da foto. Quem preferir continua pondo o subtítulo
 * no começo do texto (botão Subtítulo da barra), que fica embaixo da foto.
 */
function SubtitleField({
  onChange,
  value,
}: {
  onChange: (v: string) => void;
  value: string;
}) {
  return (
    <label className="sbe-field sbe-post-subfield">
      <span>Subtítulo (opcional)</span>
      <textarea
        maxLength={POST_SUBTITLE_MAX}
        onChange={e => onChange(e.target.value.replace(/\n/g, " "))}
        placeholder="Aparece embaixo do título, antes da foto"
        rows={2}
        value={value}
      />
    </label>
  );
}

/** Largura × altura da imagem (lida no navegador); vídeo, link de rede ou imagem que não abre: `null`. */
function useImageSize(src: string): { h: number; w: number } | null {
  const [size, setSize] = useState<{ h: number; w: number } | null>(null);
  useEffect(() => {
    setSize(null);
    if (!src) return;
    const img = new Image();
    img.onload = () =>
      img.naturalWidth &&
      setSize({ h: img.naturalHeight, w: img.naturalWidth });
    img.src = src;
    return () => {
      img.onload = null;
    };
  }, [src]);
  return size;
}

/**
 * Capa do post: a foto dos cartões e destaques (não aparece no texto; fotos e vídeos do conteúdo vão no texto). Embaixo,
 * só as dimensões da imagem e a **legenda da capa** (aparece embaixo dela, na página do post); onde a capa aparece e
 * como recortar ficam no ⓘ.
 */
function CoverField({
  caption,
  onCaption,
  onChange,
  onPostPage,
  onUpload,
  value,
}: {
  /** Legenda da capa; sem `onCaption` (post solto de página), o campo não aparece. */
  caption?: string;
  onCaption?: (v: string) => void;
  onChange: (v: string) => void;
  /** A página do post também mostra a capa (senão, avisa que ela não aparece na prévia do post). */
  onPostPage: boolean;
  onUpload?: (file: File) => Promise<string>;
  value: string;
}) {
  const size = useImageSize(value);
  return (
    <div className="sbe-post-cover">
      <FieldInput
        field={{
          key: "cover",
          kind: "image",
          label: "Imagem de capa (opcional)",
        }}
        onChange={v => onChange(String(v ?? ""))}
        onUpload={onUpload}
        value={value}
      />
      {size ? (
        <small className="sbe-post-cover-note">
          {size.w} × {size.h} px
        </small>
      ) : null}
      {value && onCaption ? (
        <label className="sbe-field sbe-post-caption">
          <span>Legenda da capa (opcional)</span>
          <input
            maxLength={POST_CAPTION_MAX}
            onChange={e => onCaption(e.target.value)}
            placeholder="Ex.: Foto: Maria Silva / Agência"
            type="text"
            value={caption ?? ""}
          />
        </label>
      ) : null}
      <Tip
        items={
          onPostPage
            ? [
                "Imagem, GIF ou vídeo: aparece no topo do post, nos cartões e no destaque.",
                "A legenda aparece embaixo da capa, dentro do post.",
                "Ao escolher a imagem, dá para recortar na proporção (16:9, 1:1, 4:5…) antes de enviar.",
                "Mais fotos e vídeos no meio do post vão no texto (botões Imagem e Vídeo).",
              ]
            : [
                "Aparece nos cartões do início e das categorias.",
                "Neste site a capa dentro do post está desligada (bloco Conteúdo do post → Imagem de capa no topo do post); a legenda só aparece com ela.",
              ]
        }
        label="Sobre a capa"
      />
    </div>
  );
}

/**
 * Como o post aparece nas páginas com Manchete, em dois cartões desenhados (com a capa e o título do próprio post):
 * **em destaque** (foto completa, entra no cartão grande e os outros descem) ou **na lista** (imagem pequena ao lado
 * do título, o primeiro card da lista).
 */
function LayoutPicker({
  cover,
  onChange,
  title,
  value,
}: {
  cover: string;
  onChange: (v: PostLayout) => void;
  title: string;
  value: PostLayout;
}) {
  const img = cover
    ? { backgroundImage: `url("${cover.replace(/"/g, "%22")}")` }
    : undefined;
  const name = title.trim() || "Título do post";
  return (
    <div className="sbe-field">
      <span>Como o post aparece</span>
      <div className="sbe-layout-pick">
        <button
          aria-pressed={value === "full"}
          className={value === "full" ? "on" : ""}
          onClick={() => onChange("full")}
          type="button"
        >
          <span className="sbe-lp-full" style={img}>
            <b>{name}</b>
          </span>
          <strong>Em destaque</strong>
          <small>Foto completa no cartão grande; os outros posts descem.</small>
        </button>
        <button
          aria-pressed={value === "small"}
          className={value === "small" ? "on" : ""}
          onClick={() => onChange("small")}
          type="button"
        >
          <span className="sbe-lp-row">
            <i style={img} />
            <span>
              <b>{name}</b>
              <em />
              <em />
            </span>
          </span>
          <strong>Na lista</strong>
          <small>Imagem pequena ao lado do título, primeiro da lista.</small>
        </button>
      </div>
    </div>
  );
}

/** Mídia opcional: escolhe no seletor (nenhuma, imagem ou vídeo) e aparece o campo dela. */
function MediaField({
  allowVideo,
  imageLabel,
  media,
  mediaKind,
  onChange,
  onUpload,
}: {
  allowVideo: boolean;
  imageLabel: string;
  media: string;
  mediaKind: MediaKind;
  onChange: (kind: MediaKind, media: string) => void;
  onUpload?: (file: File) => Promise<string>;
}) {
  return (
    <>
      <label className="sbe-field">
        <span>Mídia (opcional)</span>
        <select
          onChange={e => onChange(e.target.value as MediaKind, "")}
          value={mediaKind}
        >
          <option value="none">Nenhuma</option>
          <option value="image">Imagem</option>
          {allowVideo || mediaKind === "video" ? (
            <option value="video">Vídeo</option>
          ) : null}
        </select>
      </label>
      {mediaKind !== "none" ? (
        <FieldInput
          field={{
            key: "media",
            kind: mediaKind === "video" ? "media" : "image",
            label:
              mediaKind === "video"
                ? "Vídeo (envie o arquivo ou cole o link do YouTube, Instagram…)"
                : imageLabel,
          }}
          onChange={v => onChange(mediaKind, String(v ?? ""))}
          onUpload={onUpload}
          value={media}
        />
      ) : null}
    </>
  );
}

const DEVICES = {
  desktop: { label: "Computador", width: 1280 },
  mobile: { label: "Celular", width: 390 },
} as const;
type Device = keyof typeof DEVICES;

/** Nome de uma rota do site para quem edita ("Início", "Política", o título do post…). */
function routeName(site: Site, path: string): string {
  const route = resolveRoute(site, path, "edit");
  return route.kind === "page"
    ? route.page.title || "Página"
    : route.kind === "category"
      ? route.category.name
      : route.kind === "post"
        ? route.post.title || "Post"
        : "Página";
}

/**
 * A página da prévia, desenhada como no canvas (modo do editor), com o formulário já aplicado: o post novo entra
 * na manchete ou na lista da aba (contornado); o post aberto aparece como está ficando. Os cliques não navegam o
 * editor: vão para `onPick` (entrar num post, trocar de aba).
 */
function PostPreview({
  draft,
  onPick,
  path,
  site,
}: {
  draft: PreviewDraft;
  onPick: (target: HTMLElement) => void;
  path: string;
  site: Site;
}) {
  const [device, setDevice] = useState<Device>("desktop");
  const wrapRef = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);

  useLayoutEffect(() => {
    const el = wrapRef.current;
    if (!el) return;
    const measure = () => setWidth(el.clientWidth);
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  // Digitar continua leve: a página é redesenhada com a última versão do formulário quando sobra tempo.
  const d = useDeferredValue(draft);
  const shown = useMemo(() => {
    if (d.kind === "post")
      return {
        mark: "",
        markKey: "",
        site: applyPostForm(site, d.postId, d.form),
      };
    if (d.kind === "page" && (d.blockId || hasContent(d.content))) {
      const res = applyContent(site, d.host, d.content, d.blockId, PREVIEW_ID);
      if (res)
        return {
          mark: `.sbe-post-frame [data-block-id="${res.id}"]`,
          markKey: res.id,
          site: res.site,
        };
    }
    if (d.kind === "new" && (d.drafting || hasContent(d.content))) {
      const res = applyDraft(
        site,
        toPostDraft(
          d.tab,
          { ...d.content, title: d.content.title || "Sem título" },
          d.layout
        ),
        null,
        PREVIEW_ID
      );
      // Criando: a prévia é a página do próprio post novo. Vendo outra página: o post novo contornado nela.
      if (res)
        return d.drafting
          ? { mark: "", markKey: "", path: res.path, site: res.site }
          : {
              mark: `.sbe-post-frame a[href="${res.path}"]`,
              markKey: `new-post:${d.layout}`,
              site: res.site,
            };
    }
    return { mark: "", markKey: "", site };
  }, [site, d]);
  // O post novo muda de endereço a cada letra do título: a moldura não remonta por isso.
  const shownPath = "path" in shown && shown.path ? shown.path : path;
  const frameKey = "path" in shown && shown.path ? "novo-post" : path;

  const devW = DEVICES[device].width;
  const zoom = width ? Math.min(1, width / devW) : 0;

  // Rola até o post novo (não a cada tecla: só quando ele aparece ou muda de lugar); senão, para o topo.
  // biome-ignore lint/correctness/useExhaustiveDependencies: rola quando muda a página, o item marcado ou o aparelho
  useEffect(() => {
    const wrap = wrapRef.current;
    if (!(wrap && zoom)) return;
    const target = shown.mark ? wrap.querySelector(shown.mark) : null;
    if (!target) {
      if (!shown.markKey) wrap.scrollTo({ top: 0 });
      return;
    }
    const top =
      target.getBoundingClientRect().top -
      wrap.getBoundingClientRect().top +
      wrap.scrollTop;
    wrap.scrollTo({ behavior: "smooth", top: Math.max(0, top - 40) });
  }, [frameKey, shown.markKey, device, zoom > 0]);

  const click = (e: MouseEvent<HTMLDivElement>) => {
    e.preventDefault();
    onPick(e.target as HTMLElement);
  };

  return (
    <section aria-label="Prévia" className="sbe-post-live-col">
      <div className="sbe-post-live-head">
        <b>
          Prévia · {routeName(shown.site, shownPath)} · clique numa aba do menu
          ou num post para editá-lo
        </b>
        <div className="sbe-tabs2">
          {(Object.keys(DEVICES) as Device[]).map(k => (
            <button
              aria-pressed={device === k}
              className={device === k ? "on" : ""}
              key={k}
              onClick={() => setDevice(k)}
              type="button"
            >
              {DEVICES[k].label}
            </button>
          ))}
        </div>
      </div>
      {/* biome-ignore lint/a11y/useKeyWithClickEvents: atalho do mouse; os mesmos posts abrem pela aba Páginas → Posts */}
      {/* biome-ignore lint/a11y/noStaticElementInteractions: a prévia é uma imagem do site; o clique só escolhe */}
      <div className="sbe-post-live" onClickCapture={click} ref={wrapRef}>
        {shown.mark ? (
          <style>{`${shown.mark}{outline:3px solid #6a5ad8;outline-offset:3px;border-radius:4px}`}</style>
        ) : null}
        {zoom ? (
          <div
            className="sbe-post-frame"
            style={{ background: site.theme.bg, width: devW, zoom }}
          >
            {/* Mesmo modo do canvas: rascunhos, espaços de anúncio e avisos aparecem como no editor. */}
            <SiteRenderer
              frameQueries
              key={frameKey}
              mode="edit"
              path={shownPath}
              site={shown.site}
            />
          </div>
        ) : null}
      </div>
    </section>
  );
}
