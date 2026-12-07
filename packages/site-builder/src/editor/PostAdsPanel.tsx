"use client";

import { useLayoutEffect, useMemo, useRef, useState } from "react";
import {
  type AdConfig,
  adItemFields,
  adSpec,
  cleanPostAds,
  POST_AD_NAMES,
  type PostAdKey,
  postAdMedia,
  themePostAds,
  withAdConfig,
} from "../blocks/ads.js";
import type { Block, PostAds, Site } from "../model/index.js";
import { SiteRenderer } from "../renderer/SiteRenderer.js";
import { FieldInput } from "./fields.js";
import { MoreButton, usePaged } from "./paged.js";
import { setTheme } from "./site-ops.js";

/** O padrão do template: os campos do bloco "Conteúdo do post" no layout dos posts. */
export function layoutPostAds(site: Site): PostAds {
  const find = (blocks: Block[]): Block | undefined => {
    for (const b of blocks) {
      if (b.type === "postContent") return b;
      const inner = b.children ? find(b.children) : undefined;
      if (inner) return inner;
    }
    return undefined;
  };
  const p = find(site.postLayout)?.props ?? {};
  return cleanPostAds({
    count: Number(p.adCount ?? 0),
    every: Number(p.adEvery ?? 3),
    side: p.adSide === "yes",
  });
}

/** Muda a regra própria de vários posts: `patch` em cada um (o resto da regra de cada post continua). */
function patchPosts(
  site: Site,
  ids: Set<string>,
  patch: Partial<PostAds>,
  base: PostAds
): Site {
  const next = structuredClone(site);
  for (const post of next.posts)
    if (ids.has(post.id))
      post.ads = cleanPostAds({ ...(post.ads ?? base), ...patch });
  return next;
}

/** Dá (`rule`) ou tira (`null`) a regra própria de um post. */
function setPostRule(site: Site, id: string, rule: PostAds | null): Site {
  const next = structuredClone(site);
  const post = next.posts.find(p => p.id === id);
  if (post) {
    if (rule) post.ads = { ...rule };
    else delete post.ads;
  }
  return next;
}

/** Tira a regra própria de todos os posts (todos seguem a regra de todos). */
function clearPostRules(site: Site): Site {
  const next = structuredClone(site);
  for (const post of next.posts) delete post.ads;
  return next;
}

const DEVICES = { desktop: 1280, mobile: 390 } as const;

/**
 * Aba "Dentro dos posts" do modal de anúncios: a regra dos anúncios no texto dos posts (ao lado do 1º parágrafo e
 * no meio do texto) para **todos os posts** ou para **posts escolhidos** (alguns ou um só, cada um com a sua). Ao
 * lado, um post do site com os anúncios onde eles vão aparecer. O texto manda: post curto recebe só os que cabem,
 * post longo recebe todos. As mudanças valem na hora, como no resto do modal.
 */
export function PostAdsPanel({
  adsOn,
  hideMedia = false,
  onSite,
  onTurnOn,
  onUpload,
  site,
}: {
  adsOn: boolean;
  /**
   * Sem a parte "Propagandas dentro dos posts": com o gerenciador de anúncios (`theme.adManager`) o que entra nesses
   * espaços são os anúncios dos tipos deles (modal Anúncios → Organizar tipos de espaço).
   */
  hideMedia?: boolean;
  onSite: (next: Site, label: string, key: string) => void;
  onTurnOn: () => void;
  onUpload?: (file: File) => Promise<string>;
  site: Site;
}) {
  // Propagandas de dentro dos posts (separadas das páginas): qual das duas está sendo editada.
  const [mediaKey, setMediaKey] = useState<PostAdKey>("postInline");
  const media = postAdMedia(site.theme)[mediaKey];
  const setMedia = (patch: Partial<AdConfig>) =>
    onSite(
      setTheme(site, { adsConfig: withAdConfig(site.theme, mediaKey, patch) }),
      `Anúncio · ${POST_AD_NAMES[mediaKey]}`,
      `ads-config:${mediaKey}`
    );
  const posts = useMemo(
    () =>
      [...site.posts].sort((a, b) =>
        (b.publishedAt ?? "").localeCompare(a.publishedAt ?? "")
      ),
    [site.posts]
  );
  const own = posts.filter(p => p.ads);
  const [scope, setScope] = useState<"all" | "some">(
    own.length ? "some" : "all"
  );
  const [query, setQuery] = useState("");
  const allRule = themePostAds(site.theme) ?? layoutPostAds(site);
  const selected = new Set(own.map(p => p.id));
  const [previewId, setPreviewId] = useState(own[0]?.id ?? posts[0]?.id ?? "");
  const previewPost = posts.find(p => p.id === previewId);
  // Posts escolhidos: os campos mostram a regra do post da prévia (se ele tem uma), senão a de todos.
  const rule =
    scope === "all" ? allRule : (previewPost?.ads ?? own[0]?.ads ?? allRule);

  const setRule = (patch: Partial<PostAds>) => {
    if (scope === "all") {
      onSite(
        setTheme(site, {
          postAds: JSON.stringify(cleanPostAds({ ...allRule, ...patch })),
        }),
        "Anúncios nos posts · todos",
        "post-ads:all"
      );
      return;
    }
    // Posts escolhidos: muda a regra do post da prévia (ele ganha regra própria, se ainda não tinha).
    if (!previewPost) return;
    onSite(
      setPostRule(
        site,
        previewPost.id,
        cleanPostAds({ ...(previewPost.ads ?? allRule), ...patch })
      ),
      "Anúncios nos posts · escolhidos",
      "post-ads:some"
    );
  };

  /** A regra do post da prévia vale também para os outros marcados. */
  const copyToSelected = () =>
    onSite(
      patchPosts(site, selected, rule, allRule),
      "Anúncios nos posts · escolhidos",
      "post-ads:some"
    );

  /** Marcar = o post ganha regra própria (começa com a que está nos campos); desmarcar = volta a seguir a de todos. */
  const toggle = (id: string) => {
    const on = !selected.has(id);
    onSite(
      setPostRule(site, id, on ? rule : null),
      "Anúncios nos posts · escolhidos",
      "post-ads:some"
    );
    setPreviewId(id);
  };

  const q = query.trim().toLowerCase();
  const listed = posts.filter(p => !q || p.title.toLowerCase().includes(q));
  // 20 posts por vez na lista dos marcados (site com centenas de posts).
  const paged = usePaged(q);
  const preview = previewPost ?? posts[0];

  return (
    <>
      <div className="sbe-post-form sbe-postads">
        {adsOn ? null : (
          <div className="sbe-adm-off">
            <span>Anúncios desligados: nada aparece no site.</span>
            <button className="sbe-btn" onClick={onTurnOn} type="button">
              Ligar anúncios
            </button>
          </div>
        )}
        <div className="sbe-field">
          <span>Aplicar a</span>
          <div className="sbe-tabs2">
            <button
              aria-pressed={scope === "all"}
              className={scope === "all" ? "on" : ""}
              onClick={() => setScope("all")}
              type="button"
            >
              Todos os posts
            </button>
            <button
              aria-pressed={scope === "some"}
              className={scope === "some" ? "on" : ""}
              onClick={() => setScope("some")}
              type="button"
            >
              Posts escolhidos
            </button>
          </div>
          <small>
            {scope === "all"
              ? "A regra de todos os posts do site (menos os que têm regra própria)."
              : `Cada post marcado tem a sua regra. Os campos abaixo são os de "${previewPost?.title || "—"}" (o post da prévia; clique em "ver" para trocar). Os não marcados seguem a de todos.`}
          </small>
          {scope === "all" && own.length ? (
            <div className="sbe-post-editing">
              <span>
                {own.length === 1
                  ? "1 post tem regra própria."
                  : `${own.length} posts têm regra própria.`}
              </span>
              <button
                className="sbe-btn"
                onClick={() =>
                  onSite(
                    clearPostRules(site),
                    "Anúncios nos posts · todos",
                    "post-ads:all"
                  )
                }
                type="button"
              >
                Todos seguem esta regra
              </button>
            </div>
          ) : null}
        </div>

        <label className="sbe-check">
          <input
            checked={rule.side}
            onChange={e => setRule({ side: e.target.checked })}
            type="checkbox"
          />
          Anúncio 300×250 ao lado do 1º parágrafo
        </label>
        <label className="sbe-field">
          <span>Anúncios no meio do texto — quantidade máxima (0 a 10)</span>
          <input
            max={10}
            min={0}
            onChange={e => setRule({ count: Number(e.target.value) })}
            type="number"
            value={rule.count}
          />
        </label>
        <label className="sbe-field">
          <span>A cada quantos parágrafos</span>
          <input
            max={20}
            min={1}
            onChange={e => setRule({ every: Number(e.target.value) })}
            type="number"
            value={rule.every}
          />
        </label>
        <p className="sbe-post-hint">
          O texto manda: post curto recebe só os anúncios que cabem (nunca no
          fim do texto); post longo recebe todos. Os do meio passam as mídias
          abaixo, uma diferente em cada.
        </p>

        {hideMedia ? null : (
          <div className="sbe-field sbe-postads-media">
            <span>
              Propagandas dentro dos posts (separadas das propagandas das
              páginas)
            </span>
            <div className="sbe-tabs2">
              {(["postInline", "postSide"] as const).map(k => (
                <button
                  aria-pressed={mediaKey === k}
                  className={mediaKey === k ? "on" : ""}
                  key={k}
                  onClick={() => setMediaKey(k)}
                  type="button"
                >
                  {k === "postInline"
                    ? "No meio do texto"
                    : "Ao lado do 1º parágrafo"}
                </button>
              ))}
            </div>
            <div key={mediaKey}>
              <FieldInput
                adSpec={adSpec(
                  mediaKey === "postSide" ? "square" : "banner",
                  site.theme
                )}
                field={{
                  itemFields: [
                    ...adItemFields,
                    {
                      key: "link",
                      kind: "url",
                      label: "Link desta mídia (vazio = o link padrão, abaixo)",
                    },
                  ],
                  key: "items",
                  kind: "list",
                  label: "Imagens e vídeos (passam um depois do outro)",
                }}
                onChange={v => setMedia({ items: v as AdConfig["items"] })}
                onUpload={onUpload}
                value={media.items}
              />
              <FieldInput
                field={{
                  key: "link",
                  kind: "url",
                  label:
                    "Link padrão ao clicar (para as mídias sem link próprio)",
                }}
                onChange={v => setMedia({ link: String(v ?? "") })}
                value={media.link}
              />
              <FieldInput
                field={{
                  key: "seconds",
                  kind: "number",
                  label: "Segundos por imagem",
                }}
                onChange={v => setMedia({ seconds: Number(v) || 6 })}
                value={media.seconds}
              />
            </div>
          </div>
        )}

        {scope === "some" && selected.size > 1 ? (
          <button className="sbe-btn" onClick={copyToSelected} type="button">
            Copiar esta regra para os {selected.size} marcados
          </button>
        ) : null}
        {scope === "some" ? (
          <div className="sbe-field">
            <span>
              Posts com esta regra ({selected.size} de {posts.length})
            </span>
            <input
              onChange={e => setQuery(e.target.value)}
              placeholder="Buscar post pelo título"
              type="search"
              value={query}
            />
            <ul className="sbe-postads-list">
              {paged.slice("list", listed).map(p => (
                <li key={p.id}>
                  <label>
                    <input
                      checked={selected.has(p.id)}
                      onChange={() => toggle(p.id)}
                      type="checkbox"
                    />
                    <span>{p.title || "Sem título"}</span>
                  </label>
                  <button
                    className={p.id === preview?.id ? "on" : ""}
                    onClick={() => setPreviewId(p.id)}
                    title="Ver na prévia"
                    type="button"
                  >
                    ver
                  </button>
                </li>
              ))}
              {listed.length > paged.slice("list", listed).length ? (
                <li>
                  <MoreButton
                    onMore={() => paged.more("list")}
                    shown={paged.slice("list", listed).length}
                    total={listed.length}
                  />
                </li>
              ) : null}
            </ul>
          </div>
        ) : null}
      </div>
      <PostAdsPreview
        onPick={setPreviewId}
        postId={preview?.id ?? ""}
        posts={posts.map(p => ({ id: p.id, title: p.title }))}
        site={site}
      />
    </>
  );
}

/** Um post do site desenhado como no editor (os espaços de anúncio aparecem mesmo vazios). */
function PostAdsPreview({
  onPick,
  postId,
  posts,
  site,
}: {
  onPick: (id: string) => void;
  postId: string;
  posts: { id: string; title: string }[];
  site: Site;
}) {
  const [device, setDevice] = useState<keyof typeof DEVICES>("desktop");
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
  const post = site.posts.find(p => p.id === postId);
  const devW = DEVICES[device];
  const zoom = width ? Math.min(1, width / devW) : 0;
  return (
    <section aria-label="Prévia do post" className="sbe-post-live-col">
      <div className="sbe-post-live-head">
        <select
          aria-label="Post da prévia"
          onChange={e => onPick(e.target.value)}
          value={postId}
        >
          {posts.map(p => (
            <option key={p.id} value={p.id}>
              {p.title || "Sem título"}
            </option>
          ))}
        </select>
        <div className="sbe-tabs2">
          {(Object.keys(DEVICES) as (keyof typeof DEVICES)[]).map(k => (
            <button
              aria-pressed={device === k}
              className={device === k ? "on" : ""}
              key={k}
              onClick={() => setDevice(k)}
              type="button"
            >
              {k === "desktop" ? "Computador" : "Celular"}
            </button>
          ))}
        </div>
      </div>
      {/* biome-ignore lint/a11y/useKeyWithClickEvents: a prévia é só para ver; o clique não navega */}
      {/* biome-ignore lint/a11y/noStaticElementInteractions: a prévia é só para ver; o clique não navega */}
      <div
        className="sbe-post-live"
        onClickCapture={e => e.preventDefault()}
        ref={wrapRef}
      >
        {post && zoom ? (
          <div
            className="sbe-post-frame"
            style={{ background: site.theme.bg, width: devW, zoom }}
          >
            <SiteRenderer
              frameQueries
              key={post.id}
              mode="edit"
              path={`/${post.slug}/`}
              site={site}
            />
          </div>
        ) : (
          <p className="sbe-post-hint">O site ainda não tem posts.</p>
        )}
      </div>
    </section>
  );
}
