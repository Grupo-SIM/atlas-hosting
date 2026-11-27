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
import type { Site } from "../model/index.js";
import { resolveRoute } from "../renderer/routes.js";
import { SiteRenderer } from "../renderer/SiteRenderer.js";
import { FieldInput } from "./fields.js";
import { Icon } from "./icons.js";
import { Modal } from "./Modal.js";
import {
  applyContent,
  applyDraft,
  CONTENT_FIELDS,
  type ContentDraft,
  type ContentHost,
  contentError,
  contentFromBlock,
  EMPTY_CONTENT,
  hasFront,
  type MediaKind,
  type PostDraft,
  type PostLayout,
  postTargets,
  removeContent,
} from "./post-draft.js";
import { RichTextField } from "./RichTextField.js";
import { updatePost } from "./site-ops.js";

/** Uma alteração salva pelo modal (vai para o histórico do editor). */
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
  image: c.mediaKind === "image" ? c.media : "",
  layout,
  target: tab,
  text: c.text,
  title: c.title,
  video: c.mediaKind === "video" ? c.media : "",
});

interface PreviewState {
  blockId: string | null;
  layout: PostLayout;
  content: ContentDraft;
  data: { category: string; image: string; layout: PostLayout; title: string };
  host: ContentHost | null;
  postId?: string;
  section: "content" | "data";
  tab: string;
}

/**
 * Modal de posts, que funciona como um navegador do site:
 *
 * 1. Na aba (categoria) — escolhida no seletor ou clicando no menu da prévia, um acompanha o outro — cria um post
 *    novo: título, uma mídia opcional (imagem ou vídeo, num seletor) e texto. Criado, a prévia entra nele.
 * 2. Clicando num post da prévia, entra nele. Dentro do post: adiciona conteúdo novo no fim, ou clica num conteúdo
 *    da prévia para alterar ou remover; "Dados do post" muda título, categoria e capa.
 *
 * Cada "salvar" vai direto para o site (e para o desfazer do editor) e o modal continua aberto. Site sem categorias:
 * as abas são as páginas e o post é um bloco "Post" no fim dela.
 */
export function PostModal({
  container,
  currentPath,
  onApply,
  onClose,
  onUploadImage,
  site,
}: {
  /** A coluna do meio: a janela fica do tamanho dela. Sem isso, abre no meio da tela. */
  container?: HTMLElement | null;
  /** Página aberta no editor: a prévia começa nela (o cliente reconhece o template). */
  currentPath: string;
  onApply: (edit: AppliedEdit) => void;
  /** Fecha; com `path`, a página da prévia em que algo foi salvo (o editor vai até ela). */
  onClose: (path?: string) => void;
  onUploadImage?: (file: File) => Promise<string>;
  site: Site;
}) {
  const targets = postTargets(site);
  // Sem categorias, as "abas" são as páginas.
  const pagesMode = targets.categories.length === 0;
  const tabs = pagesMode ? targets.pages : targets.categories;

  const [path, setPath] = useState(currentPath);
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

  /** Formulário de conteúdo: o post novo (na aba) ou um conteúdo dentro do post / da página. */
  const [content, setContent] = useState<ContentDraft>(EMPTY_CONTENT);
  /** Conteúdo que já existe sendo alterado (dentro do post, ou bloco "Post" da página). */
  const [blockId, setBlockId] = useState<string | null>(null);
  /** Dentro do post: o conteúdo ou os dados (título, categoria, capa). */
  const [section, setSection] = useState<"content" | "data">("content");
  const [data, setData] = useState<{
    category: string;
    image: string;
    layout: PostLayout;
    title: string;
  }>({ category: "", image: "", layout: "full", title: "" });
  /** Modelo do post novo: foto completa (sobe para o destaque) ou foto pequena (primeiro card da lista). */
  const [layout, setLayout] = useState<PostLayout>("full");
  const front = hasFront(site);
  const [tried, setTried] = useState(false);
  const [saved, setSaved] = useState("");
  const [savedPath, setSavedPath] = useState<string | undefined>();
  // Muda a cada formulário novo: o editor de texto recomeça com o conteúdo certo.
  const [formKey, setFormKey] = useState(0);

  const resetForm = (
    next: ContentDraft = EMPTY_CONTENT,
    id: string | null = null
  ) => {
    setContent(next);
    setBlockId(id);
    setTried(false);
    setFormKey(k => k + 1);
  };

  // Entrou num post (ou saiu dele): formulário limpo e os dados daquele post.
  // biome-ignore lint/correctness/useExhaustiveDependencies: recomeça só quando a página da prévia muda
  useEffect(() => {
    resetForm();
    setSection("content");
    if (post)
      setData({
        category: `cat:${post.categoryId ?? ""}`,
        image: post.coverImage ?? "",
        layout: post.layout === "small" ? "small" : "full",
        title: post.title,
      });
  }, [path]);

  const goTab = (value: string) => {
    setTab(value);
    if (value.startsWith("cat:")) {
      const cat = site.categories.find(c => c.id === value.slice(4));
      if (cat) setPath(`/category/${cat.slug}/`);
    } else {
      const page = site.pages.find(p => p.id === value.slice(5));
      if (page) setPath(pagePath(page.slug));
    }
  };

  const host: ContentHost | null = post
    ? { id: post.id, kind: "post" }
    : pagesMode && tab.startsWith("page:")
      ? { id: tab.slice(5), kind: "page" }
      : null;
  const hostBlocks =
    host?.kind === "post"
      ? post?.blocks
      : site.pages.find(p => p.id === host?.id)?.blocks;
  const editingBlock = blockId
    ? hostBlocks?.find(b => b.id === blockId)
    : undefined;
  const fields =
    (editingBlock && CONTENT_FIELDS[editingBlock.type]) ||
    CONTENT_FIELDS.postItem;

  const apply = (edit: AppliedEdit, message: string, nextPath?: string) => {
    onApply(edit);
    setSaved(message);
    setSavedPath(nextPath ?? path);
    if (nextPath) setPath(nextPath);
  };

  const error = (() => {
    if (post && section === "data")
      return data.title.trim() ? null : "Dê um título ao post.";
    if (!(post || pagesMode) && !content.title.trim())
      return "Dê um título ao post: é o nome dele nos cartões e no endereço.";
    return contentError(content);
  })();

  const save = () => {
    setTried(true);
    if (error) return;
    if (post && section === "data") {
      apply(
        {
          kind: "Editado",
          label: `Post · ${data.title.trim()}`,
          site: updatePost(site, post.id, {
            categoryId: data.category.slice(4) || null,
            coverImage: data.image.trim() || null,
            layout: data.layout === "small" ? "small" : undefined,
            title: data.title.trim(),
          }),
        },
        "Dados do post salvos."
      );
      return;
    }
    if (host) {
      const res = applyContent(site, host, content, blockId);
      if (!res) return;
      apply(
        {
          kind: blockId ? "Editado" : "Novo",
          label: post
            ? `Post · ${post.title} · conteúdo`
            : `Post · ${content.title.trim() || "na página"}`,
          site: res.site,
        },
        blockId
          ? "Conteúdo salvo."
          : post
            ? "Conteúdo adicionado no fim do post."
            : "Post adicionado no fim da página."
      );
      resetForm();
      return;
    }
    // Post novo na categoria: cria e entra nele, para já poder adicionar conteúdo.
    const res = applyDraft(site, toPostDraft(tab, content, layout), null);
    if (!res) return;
    apply(
      { kind: "Novo", label: `Post · ${content.title.trim()}`, site: res.site },
      "Post criado. Você está dentro dele: adicione mais conteúdo ou feche.",
      res.path
    );
  };

  const remove = () => {
    if (!(host && blockId)) return;
    apply(
      {
        kind: "Removido",
        label: post ? `Post · ${post.title} · conteúdo` : "Post da página",
        site: removeContent(site, host, blockId),
      },
      "Conteúdo removido."
    );
    resetForm();
  };

  /** Clique na prévia: entrar num post, trocar de aba pelo menu ou escolher um conteúdo para alterar. */
  const pick = (target: HTMLElement) => {
    setSaved("");
    if (post) {
      if (target.closest('[data-block-type="postHeader"], .sb-post-meta')) {
        setSection("data");
        return;
      }
      const ids = new Set(post.blocks.map(b => b.id));
      let el = target.closest<HTMLElement>("[data-block-id]");
      while (el && !ids.has(el.dataset.blockId ?? ""))
        el = el.parentElement?.closest<HTMLElement>("[data-block-id]") ?? null;
      const id = el?.dataset.blockId;
      const block = id ? post.blocks.find(b => b.id === id) : undefined;
      if (block) {
        const fromBlock = contentFromBlock(block);
        setSection("content");
        if (fromBlock) resetForm(fromBlock, block.id);
        else
          setSaved("Este conteúdo é de um tipo que se edita direto no editor.");
        return;
      }
    } else if (host?.kind === "page") {
      const id = target.closest<HTMLElement>('[data-block-type="postItem"]')
        ?.dataset.blockId;
      const block = id ? hostBlocks?.find(b => b.id === id) : undefined;
      const fromBlock = block ? contentFromBlock(block) : null;
      if (block && fromBlock) {
        resetForm(fromBlock, block.id);
        return;
      }
    }
    const href = target.closest("a")?.getAttribute("href") ?? "";
    if (!href.startsWith("/")) return;
    const next = href.split(/[?#]/)[0] ?? "/";
    const r = resolveRoute(site, next, "edit");
    if (r.kind === "post") setPath(next);
    else if (r.kind === "category") {
      setPath(next);
      setTab(`cat:${r.category.id}`);
    } else if (r.kind === "page") {
      setPath(next);
      if (pagesMode) setTab(`page:${r.page.id}`);
    }
  };

  // Estável entre renders: a prévia só redesenha quando algo do formulário muda de verdade.
  const hostKey = host ? `${host.kind}:${host.id}` : "";
  // biome-ignore lint/correctness/useExhaustiveDependencies: `host` muda junto com `hostKey`
  const preview: PreviewState = useMemo(
    () => ({ blockId, content, data, host, layout, postId: post?.id, section, tab }),
    [blockId, content, data, hostKey, layout, post?.id, section, tab]
  );

  const category = post
    ? site.categories.find(c => c.id === post.categoryId)
    : undefined;

  return (
    <Modal
      area={container}
      className="sbe-postdialog sbe-newpost"
      label="Posts"
      onClose={() => onClose(savedPath)}
    >
      {({ close }) => (
        <>
          <header>
            <div>
              <h3>{post ? post.title || "Post sem título" : "Novo post"}</h3>
              <p>
                {post
                  ? "Você está dentro do post: adicione conteúdo ou clique num conteúdo da prévia para alterar."
                  : "Escolha a aba e monte o post. Para entrar num post que já existe, clique nele na prévia."}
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
              {post ? (
                <>
                  <button
                    className="sbe-post-back"
                    onClick={() =>
                      setPath(
                        category ? `/category/${category.slug}/` : currentPath
                      )
                    }
                    type="button"
                  >
                    ← Voltar para {category?.name ?? "a lista"}
                  </button>
                  <div className="sbe-tabs2">
                    <button
                      aria-pressed={section === "content"}
                      className={section === "content" ? "on" : ""}
                      onClick={() => setSection("content")}
                      type="button"
                    >
                      Conteúdo do post
                    </button>
                    <button
                      aria-pressed={section === "data"}
                      className={section === "data" ? "on" : ""}
                      onClick={() => setSection("data")}
                      type="button"
                    >
                      Dados do post (título, categoria, capa)
                    </button>
                  </div>
                </>
              ) : (
                <label className="sbe-field">
                  <span>
                    {pagesMode ? "Aba (página)" : "Aba (categoria do post)"}
                  </span>
                  <select onChange={e => goTab(e.target.value)} value={tab}>
                    {tabs.map(o => (
                      <option key={o.value} value={o.value}>
                        {o.label}
                      </option>
                    ))}
                  </select>
                  <small>Escolha aqui ou clique na aba no menu da prévia.</small>
                </label>
              )}
              {!post && !pagesMode && front ? (
                <LayoutField onChange={setLayout} value={layout} />
              ) : null}

              {post && section === "data" ? (
                <>
                  <label className="sbe-field">
                    <span>Título do post</span>
                    <input
                      onChange={e =>
                        setData(d => ({ ...d, title: e.target.value }))
                      }
                      type="text"
                      value={data.title}
                    />
                  </label>
                  <label className="sbe-field">
                    <span>Categoria (aba)</span>
                    <select
                      onChange={e =>
                        setData(d => ({ ...d, category: e.target.value }))
                      }
                      value={data.category}
                    >
                      {targets.categories.map(o => (
                        <option key={o.value} value={o.value}>
                          {o.label}
                        </option>
                      ))}
                    </select>
                  </label>
                  {front ? (
                    <LayoutField
                      onChange={v => setData(d => ({ ...d, layout: v }))}
                      value={data.layout}
                    />
                  ) : null}
                  <FieldInput
                    field={{
                      key: "image",
                      kind: "image",
                      label: "Capa do post",
                    }}
                    onChange={v =>
                      setData(d => ({ ...d, image: String(v ?? "") }))
                    }
                    onUpload={onUploadImage}
                    value={data.image}
                  />
                </>
              ) : (
                <>
                  {blockId ? (
                    <div className="sbe-post-editing">
                      <span>
                        {post
                          ? "Alterando um conteúdo do post."
                          : "Alterando um post desta página."}
                      </span>
                      <span className="sbe-post-editing-actions">
                        <button
                          className="sbe-btn"
                          onClick={() => resetForm()}
                          type="button"
                        >
                          {post ? "Novo conteúdo" : "Novo post"}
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
                  ) : post ? (
                    <p className="sbe-post-hint">
                      Novo conteúdo: entra no fim do post. Para alterar um que
                      já existe, clique nele na prévia.
                    </p>
                  ) : null}
                  {fields.title ? (
                    <label className="sbe-field">
                      <span>
                        Título{post || pagesMode ? " (opcional)" : ""}
                      </span>
                      <input
                        onChange={e =>
                          setContent(c => ({ ...c, title: e.target.value }))
                        }
                        type="text"
                        value={content.title}
                      />
                    </label>
                  ) : null}
                  {fields.media ? (
                    <MediaField
                      content={content}
                      onUpload={onUploadImage}
                      setContent={setContent}
                    />
                  ) : null}
                  {fields.text ? (
                    <RichTextField
                      key={`${path}:${formKey}`}
                      label="Texto (opcional)"
                      onChange={text => setContent(c => ({ ...c, text }))}
                      placeholder="Escreva o texto. Use a barra acima para título, subtítulo, negrito, link…"
                      value={content.text}
                    />
                  ) : null}
                </>
              )}
              {tried && error ? (
                <small className="sbe-error">{error}</small>
              ) : null}
            </div>
            <PostPreview
              onPick={pick}
              path={path}
              preview={preview}
              site={site}
            />
          </div>
          <footer>
            {saved ? <span className="sbe-post-saved">✓ {saved}</span> : null}
            <button className="sbe-btn" onClick={close} type="button">
              Fechar
            </button>
            <button className="sbe-btn dark" onClick={save} type="button">
              {post
                ? section === "data"
                  ? "Salvar dados do post"
                  : blockId
                    ? "Salvar conteúdo"
                    : "Adicionar ao post"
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

/** Modelo do post nas páginas com Manchete. */
function LayoutField({
  onChange,
  value,
}: {
  onChange: (v: PostLayout) => void;
  value: PostLayout;
}) {
  return (
    <label className="sbe-field">
      <span>Modelo do post</span>
      <select
        onChange={e => onChange(e.target.value as PostLayout)}
        value={value}
      >
        <option value="full">
          Foto completa — sobe para o destaque (os outros descem)
        </option>
        <option value="small">
          Foto pequena — primeiro card da lista, sem mexer no destaque
        </option>
      </select>
      <small>
        Foto completa: a capa preenche o cartão grande; o último cartão de foto
        completa desce e vira card de foto pequena. Foto pequena: imagem ao lado
        do título, como os cards da lista.
      </small>
    </label>
  );
}

/** Mídia opcional: escolhe no seletor (nenhuma, imagem ou vídeo) e aparece o campo dela. */
function MediaField({
  content,
  onUpload,
  setContent,
}: {
  content: ContentDraft;
  onUpload?: (file: File) => Promise<string>;
  setContent: (fn: (c: ContentDraft) => ContentDraft) => void;
}) {
  return (
    <>
      <label className="sbe-field">
        <span>Mídia (opcional)</span>
        <select
          onChange={e =>
            setContent(c => ({
              ...c,
              media: "",
              mediaKind: e.target.value as MediaKind,
            }))
          }
          value={content.mediaKind}
        >
          <option value="none">Nenhuma</option>
          <option value="image">Imagem</option>
          <option value="video">Vídeo</option>
        </select>
      </label>
      {content.mediaKind !== "none" ? (
        <FieldInput
          field={{
            key: "media",
            kind: content.mediaKind === "video" ? "media" : "image",
            label:
              content.mediaKind === "video"
                ? "Vídeo (envie o arquivo ou cole o link do YouTube, Instagram…)"
                : "Imagem",
          }}
          onChange={v => setContent(c => ({ ...c, media: String(v ?? "") }))}
          onUpload={onUpload}
          value={content.media}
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
 * A página da prévia, desenhada como no canvas (modo do editor), com o que está no formulário já aplicado: o post
 * novo entra na manchete e nas listas da aba; o conteúdo novo, no fim do post. O que está sendo criado ou alterado
 * fica contornado. Os cliques não navegam o editor: vão para `onPick` (entrar no post, trocar de aba, escolher um
 * conteúdo).
 */
function PostPreview({
  onPick,
  path,
  preview,
  site,
}: {
  onPick: (target: HTMLElement) => void;
  path: string;
  preview: PreviewState;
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
  const d = useDeferredValue(preview);
  const shown = useMemo(() => {
    let next = site;
    let mark = "";
    let markKey = "";
    if (d.postId && d.section === "data") {
      next = updatePost(next, d.postId, {
        categoryId: d.data.category.slice(4) || null,
        coverImage: d.data.image.trim() || null,
        layout: d.data.layout === "small" ? "small" : undefined,
        title: d.data.title,
      });
      mark = ".sbe-post-frame .sb-post-header,.sbe-post-frame .sb-post-meta";
      markKey = "data";
    } else if (d.host && (d.blockId || hasContent(d.content))) {
      const res = applyContent(next, d.host, d.content, d.blockId, PREVIEW_ID);
      if (res) {
        next = res.site;
        mark = `.sbe-post-frame [data-block-id="${res.id}"]`;
        markKey = res.id;
      }
    } else if (!d.host && hasContent(d.content)) {
      const res = applyDraft(
        next,
        toPostDraft(
          d.tab,
          { ...d.content, title: d.content.title || "Sem título" },
          d.layout
        ),
        null,
        PREVIEW_ID
      );
      if (res) {
        next = res.site;
        mark = `.sbe-post-frame a[href="${res.path}"]`;
        markKey = "new-post";
      }
    }
    return { mark, markKey, site: next };
  }, [site, d]);

  const devW = DEVICES[device].width;
  const zoom = width ? Math.min(1, width / devW) : 0;

  // Rola até o que está sendo criado ou alterado (não a cada tecla: só quando muda o que é).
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
  }, [path, shown.markKey, device, zoom > 0]);

  const click = (e: MouseEvent<HTMLDivElement>) => {
    e.preventDefault();
    onPick(e.target as HTMLElement);
  };

  return (
    <section aria-label="Prévia" className="sbe-post-live-col">
      <div className="sbe-post-live-head">
        <b>
          Prévia · {routeName(shown.site, path)} · clique numa aba do menu, num
          post para entrar nele ou num conteúdo para alterar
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
              key={path}
              mode="edit"
              path={path}
              site={shown.site}
            />
          </div>
        ) : null}
      </div>
    </section>
  );
}
