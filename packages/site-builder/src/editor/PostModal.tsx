"use client";

import {
  useDeferredValue,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import type { Site } from "../model/index.js";
import { SiteRenderer } from "../renderer/SiteRenderer.js";
import { FieldInput } from "./fields.js";
import { Icon } from "./icons.js";
import { Modal } from "./Modal.js";
import { RichTextField } from "./RichTextField.js";
import {
  addPostToPage,
  POST_FORMATS,
  type PostForm,
  type PostFormat,
  postFormError,
} from "./site-ops.js";
import { findBlock } from "./tree.js";

/**
 * Modal "Novo post": a página (aba) onde ele entra e o que ele mostra (título opcional, descrição, imagem ou
 * vídeo). Só depois de criar o editor vai para a página, onde o post pode ser movido para cima ou para baixo.
 * Abre por cima de tudo (fundo escuro na tela toda); com `container` (a coluna do meio do editor), a janela tem o
 * tamanho dela: campos de um lado, prévia do outro. Abre e fecha com animação.
 */
export function PostModal({
  container,
  initialPageId,
  onClose,
  onCreate,
  onUploadImage,
  site,
}: {
  /** A coluna do meio: a janela fica do tamanho dela. Sem isso, abre no meio da tela. */
  container?: HTMLElement | null;
  initialPageId?: string;
  onClose: () => void;
  onCreate: (form: PostForm) => void;
  onUploadImage?: (file: File) => Promise<string>;
  site: Site;
}) {
  const pages = site.pages.filter(p => p.slug !== "404");
  const [pageId, setPageId] = useState(
    pages.find(p => p.id === initialPageId)?.id ?? pages[0]?.id ?? ""
  );
  const [format, setFormat] = useState<PostFormat>("text");
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [media, setMedia] = useState("");
  const [tried, setTried] = useState(false);
  const firstRef = useRef<HTMLSelectElement>(null);
  const spec = POST_FORMATS.find(f => f.value === format) ?? POST_FORMATS[0];

  useEffect(() => firstRef.current?.focus(), []);

  // Objeto estável: a prévia só redesenha a página quando um campo muda de verdade.
  const form: PostForm = useMemo(
    () => ({ description, format, media, pageId, title }),
    [description, format, media, pageId, title]
  );
  const error = postFormError(form, site);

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
              <h3>Novo post</h3>
              <p>
                Escolha a página e o conteúdo. Depois você coloca o post onde
                quiser nela.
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
              <label className="sbe-field">
                <span>Página (a aba onde o post vai ficar)</span>
                <select
                  onChange={e => setPageId(e.target.value)}
                  ref={firstRef}
                  value={pageId}
                >
                  {pages.map(p => (
                    <option key={p.id} value={p.id}>
                      {p.title}
                    </option>
                  ))}
                </select>
              </label>

              <div className="sbe-field">
                <span>O que o post tem</span>
                <div className="sbe-tabs2">
                  {POST_FORMATS.map(f => (
                    <button
                      aria-pressed={format === f.value}
                      className={format === f.value ? "on" : ""}
                      key={f.value}
                      onClick={() => setFormat(f.value)}
                      type="button"
                    >
                      {f.label}
                    </button>
                  ))}
                </div>
              </div>

              <label className="sbe-field">
                <span>Título (opcional)</span>
                <input
                  onChange={e => setTitle(e.target.value)}
                  type="text"
                  value={title}
                />
              </label>
              {spec?.text ? (
                <RichTextField
                  label="Descrição"
                  onChange={setDescription}
                  placeholder="Escreva o texto do post. Use a barra acima para título, subtítulo, negrito, link…"
                  value={description}
                />
              ) : null}
              {spec?.media ? (
                <FieldInput
                  field={{
                    key: "media",
                    kind: spec.media === "video" ? "media" : "image",
                    label:
                      spec.media === "video"
                        ? "Vídeo (envie o arquivo ou cole o link do YouTube, Instagram…)"
                        : "Imagem",
                  }}
                  onChange={v => setMedia(String(v ?? ""))}
                  onUpload={onUploadImage}
                  value={media}
                />
              ) : null}
              {tried && error ? (
                <small className="sbe-error">{error}</small>
              ) : null}
            </div>
            <PostPreview form={form} site={site} />
          </div>
          <footer>
            <button className="sbe-btn" onClick={close} type="button">
              Cancelar
            </button>
            <button
              className="sbe-btn dark"
              onClick={() => {
                setTried(true);
                if (!error) leave(() => onCreate(form));
              }}
              type="button"
            >
              Criar post
            </button>
          </footer>
        </>
      )}
    </Modal>
  );
}

/** Id do post na prévia (fixo: o `addPostToPage` sorteia um novo a cada tecla). */
const PREVIEW_ID = "sbe-post-preview";

const DEVICES = {
  desktop: { label: "Computador", width: 1280 },
  mobile: { label: "Celular", width: 390 },
} as const;
type Device = keyof typeof DEVICES;

/**
 * A página escolhida com o post no fim, desenhada pelo mesmo renderizador do site publicado (modo visitante, sem
 * as marcas do editor), na largura do computador ou do celular e reduzida para caber na coluna. Rola sozinha até
 * o post quando a página, o formato ou o aparelho mudam.
 */
function PostPreview({ form, site }: { form: PostForm; site: Site }) {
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
  const deferred = useDeferredValue(form);
  const preview = useMemo(() => {
    const page = site.pages.find(p => p.id === deferred.pageId);
    if (!page) return null;
    const res = addPostToPage(site, deferred);
    if (res.site === site) return null;
    // `res.site` é uma cópia: dá para marcar o post e mostrar a página mesmo se ela ainda for rascunho.
    const block = findBlock(res.site, res.id);
    if (block) block.id = PREVIEW_ID;
    const copy = res.site.pages.find(p => p.id === page.id);
    if (copy) copy.status = "published";
    return {
      path: page.slug ? `/${page.slug}/` : "/",
      site: res.site,
      title: page.title,
    };
  }, [site, deferred]);

  const devW = DEVICES[device].width;
  const zoom = width ? Math.min(1, width / devW) : 0;

  // biome-ignore lint/correctness/useExhaustiveDependencies: rola só quando muda a página, o formato ou o aparelho
  useEffect(() => {
    const wrap = wrapRef.current;
    const post = wrap?.querySelector(`[data-block-id="${PREVIEW_ID}"]`);
    if (!(wrap && post)) return;
    const top =
      post.getBoundingClientRect().top -
      wrap.getBoundingClientRect().top +
      wrap.scrollTop;
    wrap.scrollTo({ behavior: "smooth", top: Math.max(0, top - 24) });
  }, [deferred.pageId, deferred.format, device, zoom > 0]);

  return (
    <section aria-label="Prévia do post" className="sbe-post-live-col">
      <div className="sbe-post-live-head">
        <b>
          Prévia{preview ? ` · ${preview.title}` : ""} (como o visitante vê)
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
      <div className="sbe-post-live" ref={wrapRef}>
        {preview && zoom ? (
          <div
            className="sbe-post-frame"
            style={{ background: site.theme.bg, width: devW, zoom }}
          >
            <SiteRenderer
              frameQueries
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
