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
  type AppliedDraft,
  applyDraft,
  draftError,
  draftFromBlock,
  draftFromPost,
  EMPTY_DRAFT,
  isCategoryTarget,
  type PostDraft,
  type PostEditing,
  postTargets,
  simpleBody,
} from "./post-draft.js";
import { RichTextField } from "./RichTextField.js";

/** O que o modal devolve ao salvar: o site novo e para onde o editor vai. */
export interface SavedPost extends AppliedDraft {
  kind: "Editado" | "Novo";
  label: string;
}

/**
 * Modal "Novo post": o post é livre (título, imagem, vídeo e texto, cada um opcional) e vai para uma categoria (post
 * com página própria, que aparece nos cartões e listas do site) ou para uma página (bloco "Post" no fim dela). Ao
 * lado, a prévia é a página aberta no editor com o post já no lugar. Clicar num post da prévia abre ele aqui,
 * com os campos preenchidos, para editar. Com `container` (a coluna do meio do editor) a janela tem o tamanho dela.
 */
export function PostModal({
  container,
  currentPath,
  initialTarget,
  onClose,
  onOpen,
  onSave,
  onUploadImage,
  site,
}: {
  /** A coluna do meio: a janela fica do tamanho dela. Sem isso, abre no meio da tela. */
  container?: HTMLElement | null;
  /** Página aberta no editor: a prévia mostra ela, com o post aplicado (o cliente reconhece o template). */
  currentPath: string;
  /** Destino já escolhido (`cat:<id>` ou `page:<id>`), ex.: a categoria ou a página aberta no canvas. */
  initialTarget?: string;
  onClose: () => void;
  /** Abre um endereço do site no canvas (post com conteúdo que o modal não edita). */
  onOpen: (path: string) => void;
  onSave: (saved: SavedPost) => void;
  onUploadImage?: (file: File) => Promise<string>;
  site: Site;
}) {
  const targets = postTargets(site);
  const allTargets = [...targets.categories, ...targets.pages];
  const firstTarget =
    allTargets.find(t => t.value === initialTarget)?.value ??
    allTargets[0]?.value ??
    "";
  const [draft, setDraft] = useState<PostDraft>({
    ...EMPTY_DRAFT,
    target: firstTarget,
  });
  const [editing, setEditing] = useState<PostEditing>(null);
  // Rascunho do post novo guardado enquanto a pessoa edita outro post que clicou na prévia.
  const [stash, setStash] = useState<PostDraft | null>(null);
  const [tried, setTried] = useState(false);
  const firstRef = useRef<HTMLSelectElement>(null);

  useEffect(() => firstRef.current?.focus(), []);

  const set = (patch: Partial<PostDraft>) => setDraft(d => ({ ...d, ...patch }));
  const error = draftError(draft, site);
  const editedPost =
    editing?.kind === "post"
      ? site.posts.find(p => p.id === editing.id)
      : undefined;
  // Post importado com vários blocos: o texto fica no editor (aqui só título, categoria e capa).
  const lockedText = Boolean(editedPost && !simpleBody(editedPost));
  const category = isCategoryTarget(draft.target);

  /** Abre aqui o post (ou bloco "Post") clicado na prévia. */
  const load = (next: PostEditing) => {
    if (!next) return;
    const fields =
      next.kind === "post"
        ? (() => {
            const post = site.posts.find(p => p.id === next.id);
            return post ? draftFromPost(post) : null;
          })()
        : draftFromBlock(site, next.id);
    if (!fields) return;
    if (!editing) setStash(draft);
    setEditing(next);
    setDraft(fields);
    setTried(false);
  };

  const backToNew = () => {
    setEditing(null);
    setDraft(stash ?? { ...EMPTY_DRAFT, target: firstTarget });
    setStash(null);
    setTried(false);
  };

  const options = (list: { label: string; value: string }[]) =>
    list.map(o => (
      <option key={o.value} value={o.value}>
        {o.label}
      </option>
    ));

  return (
    <Modal
      area={container}
      className="sbe-postdialog sbe-newpost"
      label="Novo post"
      onClose={onClose}
    >
      {({ close, leave }) => (
        <>
          <header>
            <div>
              <h3>
                {editing
                  ? `Editar post${draft.title ? ` · ${draft.title}` : ""}`
                  : "Novo post"}
              </h3>
              <p>
                {editing
                  ? "Mude o que quiser e salve. Clique em outro post da prévia para editá-lo."
                  : "Monte o post como quiser e escolha onde ele aparece. Para editar um post que já existe, clique nele na prévia."}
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
              {editing ? (
                <div className="sbe-post-editing">
                  <span>
                    Editando um post que já existe
                    {stash ? " (o post novo ficou guardado)" : ""}.
                  </span>
                  <button className="sbe-btn" onClick={backToNew} type="button">
                    Voltar para o post novo
                  </button>
                </div>
              ) : null}

              <label className="sbe-field">
                <span>Onde o post aparece</span>
                <select
                  onChange={e => set({ target: e.target.value })}
                  ref={firstRef}
                  value={draft.target}
                >
                  {/* Editando, o post continua do mesmo tipo (de categoria ou solto numa página). */}
                  {targets.categories.length &&
                  (!editing || editing.kind === "post") ? (
                    <optgroup label="Categorias (post com página própria)">
                      {options(targets.categories)}
                    </optgroup>
                  ) : null}
                  {!editing || editing.kind === "block" ? (
                    <optgroup label="Páginas (post solto no fim da página)">
                      {options(targets.pages)}
                    </optgroup>
                  ) : null}
                </select>
                <small>
                  {category
                    ? "Vira um post do site: ganha página própria e entra nas listas e destaques da categoria."
                    : "Entra como um bloco no fim da página; depois dá para mover."}
                </small>
              </label>

              <label className="sbe-field">
                <span>Título{category ? "" : " (opcional)"}</span>
                <input
                  onChange={e => set({ title: e.target.value })}
                  type="text"
                  value={draft.title}
                />
              </label>

              <FieldInput
                field={{
                  key: "image",
                  kind: "image",
                  label: category
                    ? "Imagem (capa do post, opcional)"
                    : "Imagem (opcional)",
                }}
                onChange={v => set({ image: String(v ?? "") })}
                onUpload={onUploadImage}
                value={draft.image}
              />
              <FieldInput
                field={{
                  key: "video",
                  kind: "media",
                  label:
                    "Vídeo (opcional: envie o arquivo ou cole o link do YouTube, Instagram…)",
                }}
                onChange={v => set({ video: String(v ?? "") })}
                onUpload={onUploadImage}
                value={draft.video}
              />

              {lockedText && editedPost ? (
                <div className="sbe-post-locked">
                  <span>
                    O texto deste post tem vários blocos (imagens, títulos,
                    listas…) e é editado direto no site.
                  </span>
                  <button
                    className="sbe-btn"
                    onClick={() =>
                      leave(() => onOpen(`/${editedPost.slug}/`))
                    }
                    type="button"
                  >
                    Abrir o post no editor
                  </button>
                </div>
              ) : (
                <RichTextField
                  // Outro post carregado: o editor recomeça com o texto dele.
                  key={editing ? `${editing.kind}:${editing.id}` : "new"}
                  label="Texto (opcional)"
                  onChange={text => set({ text })}
                  placeholder="Escreva o texto do post. Use a barra acima para título, subtítulo, negrito, link…"
                  value={draft.text}
                />
              )}
              {tried && error ? (
                <small className="sbe-error">{error}</small>
              ) : null}
            </div>
            <PostPreview
              currentPath={currentPath}
              draft={draft}
              editing={editing}
              onPick={load}
              site={site}
            />
          </div>
          <footer>
            <button className="sbe-btn" onClick={close} type="button">
              Cancelar
            </button>
            <button
              className="sbe-btn dark"
              onClick={() => {
                setTried(true);
                if (error) return;
                const res = applyDraft(site, draft, editing);
                if (!res) return;
                const where =
                  allTargets.find(t => t.value === draft.target)?.label ?? "";
                leave(() =>
                  onSave({
                    ...res,
                    kind: editing ? "Editado" : "Novo",
                    label: `Post · ${draft.title.trim() || where}`,
                  })
                );
              }}
              type="button"
            >
              {editing ? "Salvar alterações" : "Criar post"}
            </button>
          </footer>
        </>
      )}
    </Modal>
  );
}

/** Id do post novo na prévia (fixo: um id sorteado a cada tecla remontaria tudo). */
const PREVIEW_ID = "sbe-post-preview";

const DEVICES = {
  desktop: { label: "Computador", width: 1280 },
  mobile: { label: "Celular", width: 390 },
} as const;
type Device = keyof typeof DEVICES;

/** Nome de uma rota do site para quem edita ("Início", "Política"…). */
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
 * A mesma página que está aberta no editor, com o post do formulário já aplicado e desenhada como no canvas (modo
 * do editor: espaços de anúncio e avisos iguais): o cliente vê o post entrando no template que ele conhece (post
 * novo é o mais recente, então vai para a manchete e as listas). Se o post não aparece nessa página, a prévia mostra
 * a página onde ele aparece. O menu da prévia troca de página; o post do formulário fica contornado; clicar em outro
 * post abre ele para editar.
 */
function PostPreview({
  currentPath,
  draft,
  editing,
  onPick,
  site,
}: {
  currentPath: string;
  draft: PostDraft;
  editing: PostEditing;
  onPick: (target: PostEditing) => void;
  site: Site;
}) {
  const [device, setDevice] = useState<Device>("desktop");
  const wrapRef = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);
  // O post não apareceu na página aberta: a prévia passa para a página onde ele aparece.
  const [elsewhere, setElsewhere] = useState(false);
  // Página escolhida no menu da própria prévia (Início, Política…); vazio = a do editor.
  const [nav, setNav] = useState<string | null>(null);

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
  const deferred = useDeferredValue(draft);
  const category = isCategoryTarget(deferred.target);

  // Mudou o destino ou o post editado: tenta de novo a página aberta no editor.
  // biome-ignore lint/correctness/useExhaustiveDependencies: recomeça só quando o destino ou o post mudam
  useEffect(() => {
    setElsewhere(false);
    setNav(null);
  }, [deferred.target, editing]);

  const preview = useMemo(() => {
    // Na prévia o post aparece mesmo sem título (o salvar é que exige).
    const res = applyDraft(
      site,
      { ...deferred, title: deferred.title || (category ? "Sem título" : "") },
      editing,
      PREVIEW_ID
    );
    if (!res) return null;
    // Página escolhida no menu da prévia; senão post solto numa página: a própria página; post de categoria: a
    // página aberta no editor, ou a categoria dele.
    const path =
      nav ?? (category ? (elsewhere ? res.listPath : currentPath) : res.listPath);
    return { id: res.id, path, postPath: res.path, site: res.site };
  }, [site, deferred, editing, category, elsewhere, currentPath, nav]);

  const devW = DEVICES[device].width;
  const zoom = width ? Math.min(1, width / devW) : 0;

  /** O post do formulário dentro da prévia (o bloco "Post" ou um link para a página do post). */
  const findPost = () => {
    const wrap = wrapRef.current;
    if (!(wrap && preview)) return null;
    return (
      wrap.querySelector(`[data-block-id="${preview.id}"]`) ??
      wrap.querySelector(`a[href="${preview.postPath}"]`)
    );
  };

  // Depois de desenhar: sem o post na página aberta, vai para onde ele aparece; com ele, rola até ele.
  // biome-ignore lint/correctness/useExhaustiveDependencies: roda quando muda a página mostrada, o post ou o aparelho
  useEffect(() => {
    const wrap = wrapRef.current;
    if (!(wrap && preview && zoom)) return;
    const post = findPost();
    if (!post) {
      if (category && !elsewhere && !nav && preview.path !== preview.postPath)
        setElsewhere(true);
      return;
    }
    const top =
      post.getBoundingClientRect().top -
      wrap.getBoundingClientRect().top +
      wrap.scrollTop;
    wrap.scrollTo({ behavior: "smooth", top: Math.max(0, top - 40) });
  }, [preview?.path, preview?.postPath, editing, device, zoom > 0]);

  /**
   * Clique na prévia: num post (outro que não o do formulário), abre ele para editar; num link do menu (página ou
   * categoria do site), troca a página da prévia. O resto não faz nada (a prévia nunca sai do editor).
   */
  const pick = (e: MouseEvent<HTMLDivElement>) => {
    e.preventDefault();
    const target = e.target as HTMLElement;
    const block = target.closest<HTMLElement>('[data-block-type="postItem"]');
    const blockId = block?.dataset.blockId;
    if (
      blockId &&
      blockId !== preview?.id &&
      site.pages.some(p => p.blocks.some(b => b.id === blockId))
    ) {
      onPick({ id: blockId, kind: "block" });
      return;
    }
    const href = target.closest("a")?.getAttribute("href") ?? "";
    const slug = href.replace(/^\/+|\/+$/g, "").split(/[?#]/)[0] ?? "";
    const post = slug ? site.posts.find(p => p.slug === slug) : undefined;
    if (post) {
      if (post.id !== preview?.id) onPick({ id: post.id, kind: "post" });
      return;
    }
    if (!(href.startsWith("/") && preview)) return;
    const path = href.split(/[?#]/)[0] ?? "/";
    const route = resolveRoute(preview.site, path, "edit");
    if (route.kind === "page" || route.kind === "category") setNav(path);
  };

  const mark = preview
    ? `.sbe-post-frame [data-block-id="${preview.id}"],.sbe-post-frame a[href="${preview.postPath}"]{outline:3px solid #6a5ad8;outline-offset:3px;border-radius:4px}`
    : "";

  return (
    <section aria-label="Prévia do post" className="sbe-post-live-col">
      <div className="sbe-post-live-head">
        <b>
          Prévia{preview ? ` · ${routeName(preview.site, preview.path)}` : ""} ·
          o seu post fica contornado; clique em outro post para editá-lo ou no
          menu para trocar de página
        </b>
        <div className="sbe-tabs2">
          {(Object.keys(DEVICES) as Device[]).map(d => (
            <button
              aria-pressed={device === d}
              className={device === d ? "on" : ""}
              key={d}
              onClick={() => setDevice(d)}
              type="button"
            >
              {DEVICES[d].label}
            </button>
          ))}
        </div>
      </div>
      {/* biome-ignore lint/a11y/useKeyWithClickEvents: atalho do mouse; os mesmos posts abrem pela aba Páginas → Posts */}
      {/* biome-ignore lint/a11y/noStaticElementInteractions: a prévia é uma imagem do site; o clique só escolhe um post */}
      <div className="sbe-post-live" onClickCapture={pick} ref={wrapRef}>
        {mark ? <style>{mark}</style> : null}
        {preview && zoom ? (
          <div
            className="sbe-post-frame"
            style={{ background: site.theme.bg, width: devW, zoom }}
          >
            {/* Mesmo modo do canvas: rascunhos, espaços de anúncio e avisos aparecem como no editor. */}
            <SiteRenderer
              frameQueries
              key={preview.path}
              mode="edit"
              path={preview.path}
              site={preview.site}
              skipFxRuntime
            />
          </div>
        ) : null}
      </div>
    </section>
  );
}
