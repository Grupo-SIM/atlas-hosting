"use client";

import { type ReactNode, useEffect, useMemo, useRef, useState } from "react";
import { type AdKey, type PostAdKey, sideAdCount } from "../blocks/ads.js";
import {
  CHANNEL_VIDEO_KINDS,
  type ChannelVideo,
  type ChannelVideoKind,
  type ChannelVideoPage,
  linkVideo,
} from "../blocks/channel-videos.js";
import { isGifFile, type YouTubeChannel } from "../blocks/youtube.js";
import type { Site } from "../model/index.js";
import { mediaKindOf, uploadSizeError } from "../upload-limits.js";
import { ChannelField, FieldInput, type ResolveChannel, Tip } from "./fields.js";
import { Icon } from "./icons.js";
import { Modal } from "./Modal.js";
import type { PostLayout } from "./post-draft.js";
import { setTheme } from "./site-ops.js";
import { readVideoChannel } from "./video-bot.js";
import { VideoBotPanel } from "./VideoBotPanel.js";
import {
  placeVideo,
  type VideoPlace,
  videoPlaceOptions,
  videoUsage,
} from "./video-places.js";

/**
 * Uma página de uma lista do canal (`UC…`), do mais novo para o mais antigo; `page` = o `next` da página anterior.
 * Lança `Error` com mensagem para a pessoa.
 */
export type LoadChannelVideos = (
  channelId: string,
  kind: ChannelVideoKind,
  page?: string
) => Promise<ChannelVideoPage>;

/** Título, capa e descrição de um link de vídeo (o que a plataforma informar; vazio quando não informa). */
export type LoadVideoInfo = (
  url: string
) => Promise<{ description: string; image: string; title: string }>;

type Tab = ChannelVideoKind | "link";
type Dest = "ad" | "full" | "short" | "small";

interface ListState {
  error?: string;
  items?: ChannelVideo[];
  loading?: boolean;
  /** Buscando a página seguinte. */
  more?: boolean;
  next?: string;
  total?: number;
}

type Filter = "all" | "new" | "used";

/** Canal do YouTube do site, guardado no tema (`theme.videoChannel`, JSON). */
export const siteVideoChannel = (site: Site): YouTubeChannel => readVideoChannel(site.theme);

const shortDate = (iso: string) => {
  const d = new Date(iso);
  return Number.isNaN(d.getTime())
    ? ""
    : d.toLocaleDateString("pt-BR", { day: "2-digit", month: "short", year: "numeric" });
};

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

/** Nome curto de cada espaço de anúncio no mini mapa. */
const AD_SHORT: Record<AdKey | PostAdKey, string> = {
  banner: "Topo",
  postInline: "No meio do texto",
  postSide: "Ao lado do 1º parágrafo",
  side: "Lateral 1º",
  side2: "Lateral 2º",
  side3: "Lateral 3º",
};

/** Junta "a", "b" e "c" do jeito que se fala. */
const joinPt = (items: string[]) =>
  items.length <= 1
    ? (items[0] ?? "")
    : `${items.slice(0, -1).join(", ")} e ${items.at(-1)}`;

/**
 * Modal do botão "Vídeos", em dois passos: (1) escolher vídeos do canal do YouTube do site (abas Vídeos, Shorts e
 * Lives) ou colar o link de outra plataforma; (2) escolher onde aparecem — notícia em destaque ou na lista, Vídeos
 * curtos, anúncio — em cartões desenhados, com um resumo em frase do que vai acontecer.
 */
export function VideoModal({
  container,
  onApply,
  onClose,
  onInfo,
  onLoad,
  onOpen,
  onResolveChannel,
  onUploadImage,
  site,
}: {
  container: HTMLElement | null;
  onApply: (site: Site, label: string) => void;
  onClose: () => void;
  onInfo?: LoadVideoInfo;
  onLoad?: LoadChannelVideos;
  /** Abre uma rota no canvas (o post criado). */
  onOpen?: (path: string) => void;
  onResolveChannel?: ResolveChannel;
  onUploadImage?: (file: File) => Promise<string>;
  site: Site;
}) {
  const saved = siteVideoChannel(site);
  const [channel, setChannel] = useState<YouTubeChannel>(saved);
  const [editChannel, setEditChannel] = useState(!saved.id);
  const [tab, setTab] = useState<Tab>(saved.id && onLoad ? "videos" : "link");
  const [lists, setLists] = useState<Partial<Record<ChannelVideoKind, ListState>>>({});
  const [picked, setPicked] = useState<ChannelVideo[]>([]);
  const [editTitles, setEditTitles] = useState(false);
  const [mode, setMode] = useState<"bot" | "now">("now");
  const [filter, setFilter] = useState<Filter>("all");
  const [result, setResult] = useState<{ done: string[]; path?: string; skipped: string[] } | null>(
    null
  );

  // Colar um link (qualquer plataforma).
  const [link, setLink] = useState("");
  const [linkDraft, setLinkDraft] = useState<ChannelVideo | null>(null);
  const [linkBusy, setLinkBusy] = useState(false);
  // Arquivo do computador (MP4, WebM ou GIF): envia e segue como um link colado.
  const filePicker = useRef<HTMLInputElement>(null);
  const [fileBusy, setFileBusy] = useState(false);
  const [linkError, setLinkError] = useState("");

  // Onde colocar.
  const options = useMemo(() => videoPlaceOptions(site), [site]);
  const [dests, setDests] = useState<Dest[]>([]);
  const [target, setTarget] = useState(options.posts[0]?.value ?? "");
  const [status, setStatus] = useState<"draft" | "published">("published");
  const [withText, setWithText] = useState(true);
  const [shorts, setShorts] = useState<string[]>([]);
  const [ads, setAds] = useState<(AdKey | PostAdKey)[]>([]);

  const channelId = saved.id;
  const listTried = useRef(new Set<string>());
  // "Já no site" de cada vídeo, calculado uma vez por versão do site (não a cada tecla).
  // biome-ignore lint/correctness/useExhaustiveDependencies: o cache é refeito quando o site muda
  const usageCache = useMemo(() => new Map<string, string[]>(), [site]);
  const usageOf = (url: string) => {
    let found = usageCache.get(url);
    if (!found) {
      found = videoUsage(site, url);
      usageCache.set(url, found);
    }
    return found;
  };

  const load = (kind: ChannelVideoKind, force = false) => {
    if (!(onLoad && channelId)) return;
    const key = `${channelId}:${kind}`;
    if (!force && listTried.current.has(key)) return;
    listTried.current.add(key);
    setLists(l => ({ ...l, [kind]: { ...l[kind], error: undefined, loading: true } }));
    onLoad(channelId, kind)
      .then(page => setLists(l => ({ ...l, [kind]: { items: page.items, next: page.next, total: page.total } })))
      .catch((error: unknown) =>
        setLists(l => ({
          ...l,
          [kind]: {
            error: error instanceof Error ? error.message : "Não deu para buscar os vídeos.",
          },
        }))
      );
  };

  /** Próxima página da lista (a API do YouTube traz 24 por vez). */
  const loadMore = (kind: ChannelVideoKind) => {
    const current = lists[kind];
    if (!(onLoad && channelId && current?.next) || current.more) return;
    setLists(l => ({ ...l, [kind]: { ...l[kind], more: true } }));
    onLoad(channelId, kind, current.next)
      .then(page =>
        setLists(l => {
          const before = l[kind]?.items ?? [];
          const seen = new Set(before.map(v => v.url));
          return {
            ...l,
            [kind]: {
              items: [...before, ...page.items.filter(v => !seen.has(v.url))],
              next: page.next,
              total: page.total ?? l[kind]?.total,
            },
          };
        })
      )
      .catch(() => setLists(l => ({ ...l, [kind]: { ...l[kind], more: false } })));
  };

  // biome-ignore lint/correctness/useExhaustiveDependencies: busca uma vez por aba e canal
  useEffect(() => {
    if (tab !== "link") load(tab);
  }, [tab, channelId]);

  const saveChannel = (next: YouTubeChannel) => {
    setChannel(next);
    if (!next.id) return;
    listTried.current.clear();
    setLists({});
    setEditChannel(false);
    onApply(
      setTheme(site, { videoChannel: JSON.stringify(next) }),
      "Vídeos · canal do YouTube do site"
    );
    if (tab === "link" && onLoad) setTab("videos");
  };

  const pickedAt = (v: ChannelVideo) => picked.findIndex(p => p.url === v.url);
  const toggle = (v: ChannelVideo) =>
    setPicked(list =>
      list.some(p => p.url === v.url) ? list.filter(p => p.url !== v.url) : [...list, v]
    );
  const rename = (url: string, title: string) =>
    setPicked(list => list.map(p => (p.url === url ? { ...p, title } : p)));

  const readLink = async (raw: string) => {
    const value = raw.trim();
    setLinkError("");
    setLinkDraft(null);
    if (!value) return;
    const base = linkVideo(value);
    if (!base) {
      setLinkError(
        "Esse link não é de um vídeo que o site sabe tocar. Use YouTube, Instagram (Reels), TikTok, Facebook, Vimeo, um arquivo .mp4 ou um GIF."
      );
      return;
    }
    setLinkDraft(base);
    // GIF não tem página com título e capa para buscar: ele mesmo é a capa.
    if (!onInfo || isGifFile(value)) return;
    setLinkBusy(true);
    try {
      const info = await onInfo(value);
      setLinkDraft(d =>
        d && d.url === base.url
          ? {
              ...d,
              description: info.description || d.description,
              image: info.image || d.image,
              title: info.title || d.title,
            }
          : d
      );
    } catch {
      // Sem dados da plataforma: a pessoa preenche título e capa.
    } finally {
      setLinkBusy(false);
    }
  };

  const has = (d: Dest) => dests.includes(d);
  const toggleDest = (d: Dest) =>
    setDests(list => {
      if (list.includes(d)) return list.filter(x => x !== d);
      // Notícia é uma só: em destaque OU na lista.
      const other = d === "full" ? "small" : d === "small" ? "full" : null;
      return [...list.filter(x => x !== other), d];
    });
  const postLayout: PostLayout | null = has("full") ? "full" : has("small") ? "small" : null;
  const shortsOn = has("short") ? shorts : [];
  const adsOn = has("ad") ? ads : [];

  const places: VideoPlace[] = [
    ...(postLayout && target
      ? [{ kind: "post" as const, layout: postLayout, status, target, withText }]
      : []),
    ...shortsOn.map(blockId => ({ blockId, kind: "short" as const })),
    ...adsOn.map(slot => ({ kind: "ad" as const, slot })),
  ];

  const missing = !picked.length
    ? "Escolha os vídeos"
    : !dests.length
      ? "Escolha onde eles vão aparecer"
      : has("short") && !shorts.length
        ? "Marque em qual página ficam os Vídeos curtos"
        : has("ad") && !ads.length
          ? "Clique no espaço do anúncio"
          : null;

  const apply = () => {
    if (missing || !places.length) return;
    let next = site;
    const done: string[] = [];
    const skipped: string[] = [];
    let path: string | undefined;
    for (const video of picked) {
      const res = placeVideo(next, video, places);
      next = res.site;
      done.push(...res.done);
      skipped.push(...res.skipped);
      path ??= res.postPath;
    }
    const label =
      picked.length === 1
        ? `Vídeo "${picked[0]?.title.trim() || "Vídeo"}" no site`
        : `${picked.length} vídeos no site`;
    if (next !== site) onApply(next, label);
    setResult({ done, path: picked.length === 1 ? path : undefined, skipped });
    setPicked([]);
    setEditTitles(false);
  };

  const sidesShown = sideAdCount(site.theme, 3);
  const shortLabel = (o: (typeof options.shorts)[number]) =>
    options.shorts.filter(x => x.place === o.place).length > 1 ? `${o.place} · ${o.title}` : o.place;
  const targetLabel = options.posts.find(p => p.value === target)?.label ?? "";

  /** O que vai acontecer, em frases curtas (o resumo acima do botão). */
  const summary: string[] = [];
  if (picked.length) {
    const n = picked.length;
    if (postLayout && target)
      summary.push(
        `${plural(n, "notícia", "notícias")} ${postLayout === "full" ? "em destaque" : "na lista"} em ${targetLabel}${
          status === "draft" ? " (rascunho)" : ""
        }`
      );
    if (shortsOn.length)
      summary.push(
        `Vídeos curtos de ${joinPt(
          options.shorts.filter(o => shortsOn.includes(o.value)).map(shortLabel)
        )}`
      );
    if (adsOn.length) summary.push(`Anúncio: ${joinPt(adsOn.map(a => AD_SHORT[a]))}`);
  }

  const horizontal = picked.some(v => !v.vertical);
  const adsOff = has("ad") && site.theme.ads !== "on";
  const list = tab === "link" ? null : lists[tab];
  const cover = picked[0]?.image ?? "";
  const coverStyle = cover ? { backgroundImage: `url("${cover.replace(/"/g, "%22")}")` } : undefined;
  const sampleTitle = picked[0]?.title || "Título do vídeo";

  const card = (v: ChannelVideo) => {
    const used = usageOf(v.url);
    const at = pickedAt(v);
    return (
      <button
        aria-pressed={at >= 0}
        className={at >= 0 ? "sbe-vid-card on" : "sbe-vid-card"}
        key={v.url}
        onClick={() => toggle(v)}
        title={used.length ? `Já está no site: ${used.join(" · ")}` : v.title}
        type="button"
      >
        <span className={v.vertical ? "sbe-vid-thumb tall" : "sbe-vid-thumb"}>
          {v.image ? <img alt="" loading="lazy" src={v.image} /> : null}
          {v.kind === "lives" ? <em className="sbe-vid-live">LIVE</em> : null}
          {used.length ? <em className="sbe-vid-onsite">No site</em> : null}
          {at >= 0 ? <span className="sbe-vid-check">{at + 1}</span> : null}
        </span>
        <b>{v.title || "Sem título"}</b>
        <small>{shortDate(v.publishedAt)}</small>
        {used.length ? (
          <span className="sbe-vid-where">
            Está em: {used.slice(0, 2).join(" · ")}
            {used.length > 2 ? ` e mais ${used.length - 2}` : ""}
          </span>
        ) : null}
      </button>
    );
  };

  const destCard = (d: Dest, art: ReactNode, title: string, text: string) => (
    <button
      aria-pressed={has(d)}
      className={has(d) ? "sbe-vd-dest on" : "sbe-vd-dest"}
      key={d}
      onClick={() => toggleDest(d)}
      type="button"
    >
      <span className="sbe-vd-art">{art}</span>
      <strong>{title}</strong>
      <small>{text}</small>
      <span aria-hidden="true" className="sbe-vd-tick">
        <Icon name="check" size={12} />
      </span>
    </button>
  );

  const chip = (on: boolean, label: ReactNode, onClick: () => void, key: string, hint?: string) => (
    <button
      aria-pressed={on}
      className={on ? "sbe-vd-chip on" : "sbe-vd-chip"}
      key={key}
      onClick={onClick}
      title={hint}
      type="button"
    >
      {label}
    </button>
  );

  const adSlot = (k: AdKey | PostAdKey) =>
    chip(
      ads.includes(k),
      AD_SHORT[k],
      () => setAds(s => (s.includes(k) ? s.filter(x => x !== k) : [...s, k])),
      k
    );
  const adKeys = new Set(options.ads.map(a => a.value));

  return (
    <Modal area={container} className="sbe-postdialog sbe-videodialog" label="Vídeos" onClose={onClose}>
      {({ close }) => (
        <>
          <header>
            <div>
              <h3>Vídeos no site</h3>
              <p>
                {mode === "now"
                  ? "Escolha os vídeos e diga onde eles aparecem. Dá para escolher vários de uma vez."
                  : "Deixe o robô colocar sozinho os vídeos novos do canal no site."}
              </p>
              <div className="sbe-vd-modes">
                <button
                  aria-pressed={mode === "now"}
                  className={mode === "now" ? "on" : ""}
                  onClick={() => setMode("now")}
                  type="button"
                >
                  <Icon name="video" size={14} />
                  Colocar agora
                </button>
                <button
                  aria-pressed={mode === "bot"}
                  className={mode === "bot" ? "on" : ""}
                  onClick={() => setMode("bot")}
                  type="button"
                >
                  <Icon name="sparkles" size={14} />
                  Automático (robô)
                </button>
              </div>
            </div>
            <button aria-label="Fechar" className="sbe-ibtn" onClick={close} title="Fechar" type="button">
              <Icon name="x" size={16} />
            </button>
          </header>

          {mode === "bot" ? (
            <div className="body">
              <VideoBotPanel
                channelName={saved.name || saved.input || saved.id}
                hasChannel={Boolean(saved.id)}
                onApply={onApply}
                options={options}
                site={site}
              />
            </div>
          ) : (
          <div className="body">
            {/* ——— Passo 1: os vídeos ——— */}
            <div className="sbe-post-form sbe-vid-pick">
              <div className="sbe-vd-step">
                <span>1</span>
                <div>
                  <b>Escolha os vídeos</b>
                  <small>
                    {saved.id && !editChannel ? (
                      <>
                        Do canal <b>{saved.name || saved.input || saved.id}</b> ·{" "}
                        <button className="sbe-link" onClick={() => setEditChannel(true)} type="button">
                          trocar canal
                        </button>
                      </>
                    ) : (
                      "Informe o canal do YouTube do site, ou cole o link de um vídeo."
                    )}
                  </small>
                </div>
              </div>
              {editChannel || !saved.id ? (
                <div className="sbe-vid-channel">
                  <ChannelField
                    field={{ key: "videoChannel", kind: "youtubeChannel", label: "Canal do YouTube do site" }}
                    onChange={v => saveChannel(v as YouTubeChannel)}
                    onResolve={onResolveChannel}
                    value={channel}
                  />
                </div>
              ) : null}
              <div className="sbe-vd-tabs" role="tablist">
                {(saved.id && onLoad ? CHANNEL_VIDEO_KINDS : []).map(k => (
                  <button
                    aria-selected={tab === k.value}
                    className={tab === k.value ? "on" : ""}
                    key={k.value}
                    onClick={() => setTab(k.value)}
                    role="tab"
                    type="button"
                  >
                    {k.label}
                  </button>
                ))}
                <button
                  aria-selected={tab === "link"}
                  className={tab === "link" ? "on" : ""}
                  onClick={() => setTab("link")}
                  role="tab"
                  type="button"
                >
                  Colar link
                </button>
              </div>

              {tab === "link" ? (
                <div className="sbe-vid-link">
                  <p className="sbe-vid-note">
                    Vídeo de outro lugar: Instagram (Reels), TikTok, Facebook, Vimeo, YouTube, arquivo .mp4 ou GIF (link ou
                    enviado do computador).
                  </p>
                  <div className="sbe-row">
                    <input
                      aria-label="Link do vídeo"
                      onChange={e => setLink(e.target.value)}
                      onKeyDown={e => {
                        if (e.key !== "Enter") return;
                        e.preventDefault();
                        void readLink(link);
                      }}
                      onPaste={e => {
                        const text = e.clipboardData.getData("text").trim();
                        if (!text) return;
                        e.preventDefault();
                        setLink(text);
                        void readLink(text);
                      }}
                      placeholder="Cole aqui o link do vídeo"
                      style={{ flex: 1 }}
                      type="text"
                      value={link}
                    />
                    <button
                      className="sbe-btn"
                      disabled={linkBusy || !link.trim()}
                      onClick={() => void readLink(link)}
                      type="button"
                    >
                      {linkBusy ? "Buscando..." : "Ler link"}
                    </button>
                  </div>
                  {onUploadImage ? (
                    <div className="sbe-row" style={{ justifyContent: "flex-start" }}>
                      <button
                        className="sbe-btn"
                        disabled={fileBusy}
                        onClick={() => filePicker.current?.click()}
                        type="button"
                      >
                        <Icon name="upload" size={13} />
                        {fileBusy ? "Enviando..." : "Enviar arquivo (MP4, WebM ou GIF)"}
                      </button>
                      <input
                        accept="video/mp4,video/webm,image/gif"
                        hidden
                        onChange={e => {
                          const file = e.target.files?.[0];
                          e.target.value = "";
                          if (!file) return;
                          const kind = mediaKindOf(file);
                          const gif = file.type === "image/gif" || /\.gif$/i.test(file.name);
                          if (!(kind === "video" || gif)) {
                            setLinkError("Envie um vídeo MP4 ou WebM, ou um GIF.");
                            return;
                          }
                          const tooBig = uploadSizeError(file, gif ? "image" : "video");
                          if (tooBig) {
                            setLinkError(tooBig);
                            return;
                          }
                          setLinkError("");
                          setFileBusy(true);
                          void onUploadImage(file)
                            .then(async url => {
                              setLink(url);
                              await readLink(url);
                              // Título inicial: o nome do arquivo (a pessoa troca no campo).
                              const name = file.name.replace(/\.[^.]+$/, "").replace(/[-_]+/g, " ").trim();
                              setLinkDraft(d => (d && d.url === url && !d.title ? { ...d, title: name } : d));
                            })
                            .catch(err =>
                              setLinkError(err instanceof Error ? err.message : "Não foi possível enviar o arquivo.")
                            )
                            .finally(() => setFileBusy(false));
                        }}
                        ref={filePicker}
                        type="file"
                      />
                    </div>
                  ) : null}
                  {linkError ? <small className="sbe-error">{linkError}</small> : null}
                  {linkDraft ? (
                    <div className="sbe-vid-linkcard">
                      <small>
                        {linkDraft.platform}
                        {usageOf(linkDraft.url).length ? " · já está no site" : ""}
                      </small>
                      {/* biome-ignore lint/a11y/noLabelWithoutControl: o input está dentro */}
                      <label className="sbe-field">
                        <span>Título</span>
                        <input
                          onChange={e => setLinkDraft({ ...linkDraft, title: e.target.value })}
                          placeholder="Título do vídeo"
                          type="text"
                          value={linkDraft.title}
                        />
                      </label>
                      <FieldInput
                        field={{ key: "image", kind: "image", label: "Capa (a imagem da notícia e dos cartões)" }}
                        onChange={v => setLinkDraft({ ...linkDraft, image: String(v ?? "") })}
                        onUpload={onUploadImage}
                        value={linkDraft.image}
                      />
                      <label className="sbe-check">
                        <input
                          checked={linkDraft.vertical}
                          onChange={e => setLinkDraft({ ...linkDraft, vertical: e.target.checked })}
                          type="checkbox"
                        />
                        Vídeo em pé (Reels, TikTok, Shorts)
                      </label>
                      <button
                        className="sbe-btn dark"
                        disabled={pickedAt(linkDraft) >= 0}
                        onClick={() => {
                          toggle(linkDraft);
                          setLink("");
                          setLinkDraft(null);
                        }}
                        type="button"
                      >
                        <Icon name="plus" size={14} />
                        {pickedAt(linkDraft) >= 0 ? "Já escolhido" : "Escolher este vídeo"}
                      </button>
                    </div>
                  ) : null}
                  <Tip
                    items={[
                      "YouTube: título e capa vêm sozinhos.",
                      "TikTok e Vimeo: vêm sozinhos quando a plataforma informa.",
                      "Instagram e Facebook não informam: escreva o título e envie a capa.",
                      "Lives do Instagram e do TikTok não podem ser colocadas em sites (as plataformas não permitem). Live do Facebook funciona pelo link.",
                    ]}
                    label="O que vem de cada plataforma"
                  />
                </div>
              ) : !saved.id ? (
                <p className="sbe-vid-empty">Informe o canal acima para ver os vídeos dele.</p>
              ) : list?.loading || !list ? (
                <div className="sbe-vid-grid">
                  {Array.from({ length: 8 }, (_, i) => (
                    // biome-ignore lint/suspicious/noArrayIndexKey: esqueleto fixo
                    <span className="sbe-vid-skel" key={i} />
                  ))}
                </div>
              ) : list.error ? (
                <div className="sbe-vid-empty">
                  <p>{list.error}</p>
                  <button className="sbe-btn" onClick={() => load(tab, true)} type="button">
                    Tentar de novo
                  </button>
                </div>
              ) : list.items?.length ? (
                <>
                  <div className="sbe-vid-listhead">
                    <div className="sbe-vd-chips">
                      {(
                        [
                          ["all", "Todos"],
                          ["new", "Ainda não usados"],
                          ["used", "Já no site"],
                        ] as const
                      ).map(([value, label]) =>
                        chip(filter === value, label, () => setFilter(value), value)
                      )}
                    </div>
                    <button className="sbe-link" onClick={() => load(tab, true)} type="button">
                      Atualizar
                    </button>
                  </div>
                  {(() => {
                    const shown = list.items.filter(v =>
                      filter === "all" ? true : (usageOf(v.url).length > 0) === (filter === "used")
                    );
                    return shown.length ? (
                      <div className="sbe-vid-grid">{shown.map(v => card(v))}</div>
                    ) : (
                      <p className="sbe-vid-empty">
                        {filter === "used"
                          ? "Nenhum destes vídeos está no site ainda."
                          : "Todos estes vídeos já estão no site."}
                        {list.next ? " Carregue mais para ver outros." : ""}
                      </p>
                    );
                  })()}
                  <div className="sbe-vd-more">
                    <small>
                      Mostrando {list.items.length}
                      {list.total ? ` de ${list.total}` : ""}
                      {!list.next && !list.total ? " mais recentes" : ""}
                    </small>
                    {list.next ? (
                      <button
                        className="sbe-btn"
                        disabled={list.more}
                        onClick={() => loadMore(tab)}
                        type="button"
                      >
                        {list.more ? "Carregando..." : "Carregar mais vídeos"}
                      </button>
                    ) : null}
                  </div>
                  {tab === "lives" ? (
                    <small className="sbe-vid-note">
                      A live aparece aqui quando é agendada ou começa; quando termina, o mesmo link vira a gravação.
                    </small>
                  ) : null}
                </>
              ) : (
                <p className="sbe-vid-empty">
                  {tab === "lives"
                    ? "Esse canal não tem lives."
                    : tab === "shorts"
                      ? "Esse canal não tem Shorts."
                      : "Esse canal ainda não tem vídeos."}
                </p>
              )}
            </div>

            {/* ——— Passo 2: onde aparecem ——— */}
            <section aria-label="Onde os vídeos aparecem" className="sbe-post-preview sbe-vid-side">
              {result ? (
                <div className="sbe-vd-done">
                  <span className="sbe-vd-doneico">
                    <Icon name="check" size={22} />
                  </span>
                  <b>Pronto! Os vídeos já estão no site.</b>
                  <ul>
                    {result.done.map((d, i) => (
                      // biome-ignore lint/suspicious/noArrayIndexKey: lista fixa do resultado
                      <li key={i}>{d}</li>
                    ))}
                    {result.skipped.map((d, i) => (
                      // biome-ignore lint/suspicious/noArrayIndexKey: lista fixa do resultado
                      <li className="sbe-error" key={`s${i}`}>
                        {d}
                      </li>
                    ))}
                  </ul>
                  <small className="sbe-vid-note">Para desfazer, use Ctrl+Z. Publique o site para ir ao ar.</small>
                  <div className="sbe-row">
                    {result.path && onOpen ? (
                      <button
                        className="sbe-btn dark"
                        onClick={() => {
                          const to = result.path as string;
                          close();
                          onOpen(to);
                        }}
                        type="button"
                      >
                        Ver a notícia
                      </button>
                    ) : null}
                    <button className="sbe-btn" onClick={() => setResult(null)} type="button">
                      Colocar mais vídeos
                    </button>
                  </div>
                </div>
              ) : (
                <>
                  <div className="sbe-vd-step">
                    <span>2</span>
                    <div>
                      <b>Onde eles vão aparecer?</b>
                      <small>Marque um ou mais lugares.</small>
                    </div>
                  </div>

                  {picked.length ? (
                    <div className="sbe-vd-picked">
                      <div className="sbe-vd-strip">
                        {picked.slice(0, 8).map((v, i) => (
                          <span key={v.url} title={v.title}>
                            {v.image ? <img alt="" src={v.image} /> : null}
                            <i>{i + 1}</i>
                          </span>
                        ))}
                        {picked.length > 8 ? <em>+{picked.length - 8}</em> : null}
                      </div>
                      <div className="sbe-vd-pickedtxt">
                        <b>{plural(picked.length, "vídeo escolhido", "vídeos escolhidos")}</b>
                        <button className="sbe-link" onClick={() => setEditTitles(e => !e)} type="button">
                          {editTitles ? "fechar títulos" : "editar títulos"}
                        </button>
                        <button className="sbe-link" onClick={() => setPicked([])} type="button">
                          limpar
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="sbe-vd-nopick">
                      <Icon name="video" size={16} />
                      Nenhum vídeo escolhido ainda — clique nos vídeos ao lado.
                    </div>
                  )}
                  {editTitles && picked.length ? (
                    <ul className="sbe-vid-picked">
                      {picked.map(v => (
                        <li key={v.url}>
                          {v.image ? <img alt="" src={v.image} /> : <span className="sbe-vid-noimg" />}
                          <input
                            aria-label="Título"
                            onChange={e => rename(v.url, e.target.value)}
                            placeholder="Título"
                            type="text"
                            value={v.title}
                          />
                          <button
                            aria-label="Tirar da seleção"
                            className="sbe-ibtn"
                            onClick={() => toggle(v)}
                            title="Tirar da seleção"
                            type="button"
                          >
                            <Icon name="x" size={14} />
                          </button>
                        </li>
                      ))}
                    </ul>
                  ) : null}

                  <div className="sbe-vd-dests">
                    {options.posts.length
                      ? options.front
                        ? [
                            destCard(
                              "full",
                              <span className="sbe-lp-full" style={coverStyle}>
                                <b>{sampleTitle}</b>
                              </span>,
                              "Notícia em destaque",
                              "Grande, no topo da página inicial."
                            ),
                            destCard(
                              "small",
                              <span className="sbe-lp-row">
                                <i style={coverStyle} />
                                <span>
                                  <b>{sampleTitle}</b>
                                  <em />
                                  <em />
                                </span>
                              </span>,
                              "Notícia na lista",
                              "Pequena, no começo da lista de notícias."
                            ),
                          ]
                        : destCard(
                            "full",
                            <span className="sbe-lp-full" style={coverStyle}>
                              <b>{sampleTitle}</b>
                            </span>,
                            "Post",
                            "Um post novo com o vídeo."
                          )
                      : null}
                    {options.shorts.length
                      ? destCard(
                          "short",
                          <span className="sbe-vd-art-shorts">
                            <i style={coverStyle} />
                            <i />
                            <i />
                            <i />
                          </span>,
                          "Vídeos curtos",
                          "No carrossel de vídeos em pé."
                        )
                      : null}
                    {destCard(
                      "ad",
                      <span className="sbe-vd-art-ad">
                        <i className="top" />
                        <span>
                          <i className="txt" />
                          <i className="side" />
                        </span>
                      </span>,
                      "Anúncio",
                      "Toca sem som nos espaços de propaganda."
                    )}
                  </div>

                  {postLayout && options.posts.length ? (
                    <div className="sbe-vd-opts">
                      <b>{options.posts[0]?.value.startsWith("cat:") ? "Em qual aba?" : "Em qual página?"}</b>
                      <div className="sbe-vd-chips">
                        {options.posts.map(o =>
                          chip(target === o.value, o.label, () => setTarget(o.value), o.value)
                        )}
                      </div>
                      {target.startsWith("cat:") ? (
                        <div className="sbe-vd-seg">
                          <small className="sbe-vid-note">Publicação:</small>
                          {chip(status === "published", "Publicar agora", () => setStatus("published"), "pub")}
                          {chip(status === "draft", "Guardar como rascunho", () => setStatus("draft"), "draft")}
                        </div>
                      ) : null}
                      <label className="sbe-check">
                        <input checked={withText} onChange={e => setWithText(e.target.checked)} type="checkbox" />
                        Usar a descrição do vídeo como texto
                      </label>
                    </div>
                  ) : null}

                  {has("short") ? (
                    <div className="sbe-vd-opts">
                      <b>Em quais páginas?</b>
                      <div className="sbe-vd-chips">
                        {options.shorts.map(o =>
                          chip(
                            shorts.includes(o.value),
                            <>
                              {shortLabel(o)}
                              {o.auto ? <em> · automático</em> : null}
                            </>,
                            () =>
                              setShorts(s =>
                                s.includes(o.value) ? s.filter(x => x !== o.value) : [...s, o.value]
                              ),
                            o.value,
                            o.auto ? "Este bloco puxa sozinho os Shorts do canal" : undefined
                          )
                        )}
                      </div>
                      {horizontal ? (
                        <small className="sbe-vid-warn">
                          Os Vídeos curtos mostram vídeos em pé. Vídeo deitado aparece cortado — para estes, prefira a
                          aba Shorts.
                        </small>
                      ) : null}
                      {shorts.some(id => options.shorts.find(o => o.value === id)?.auto) ? (
                        <small className="sbe-vid-warn">
                          "Automático" mostra os Shorts do canal sozinho: o vídeo fica guardado e aparece se o bloco
                          passar para "Escolher vídeo por vídeo".
                        </small>
                      ) : null}
                    </div>
                  ) : null}

                  {has("ad") ? (
                    <div className="sbe-vd-opts">
                      <b>Em qual espaço? Clique no lugar</b>
                      <div className="sbe-vd-admap">
                        <div className="head" />
                        {adSlot("banner")}
                        <div className="body">
                          <div className="txt">
                            {[92, 70, 84, 60, 88, 66].map((w, i) => (
                              // biome-ignore lint/suspicious/noArrayIndexKey: linhas de enfeite
                              <i key={i} style={{ width: `${w}%` }} />
                            ))}
                          </div>
                          <div className="side">
                            {(["side", "side2", "side3"] as const).slice(0, sidesShown).map(adSlot)}
                          </div>
                        </div>
                      </div>
                      <small className="sbe-vid-note">
                        O vídeo toca sem som e em laço, depois das propagandas que já estão no espaço. Link e
                        páginas se ajustam no botão Anúncios.
                      </small>
                      {adKeys.has("postInline") ? (
                        <>
                          <small className="sbe-vid-note">Dentro das notícias:</small>
                          <div className="sbe-vd-chips">
                            {adSlot("postInline")}
                            {adSlot("postSide")}
                          </div>
                        </>
                      ) : null}
                      {adsOff ? (
                        <small className="sbe-vid-warn">
                          Os anúncios estão desligados: o vídeo fica guardado e aparece quando você ligar no botão
                          Anúncios.
                        </small>
                      ) : null}
                    </div>
                  ) : null}
                </>
              )}
            </section>
          </div>
          )}

          <footer>
            {mode === "bot" ? (
              <button className="sbe-btn dark" onClick={close} type="button">
                Concluir
              </button>
            ) : result ? (
              <button className="sbe-btn dark" onClick={close} type="button">
                Concluir
              </button>
            ) : (
              <>
                <div className="sbe-vd-summary">
                  {missing ? (
                    <span className="sbe-vd-missing">{missing}.</span>
                  ) : (
                    <>
                      <b>Vai acontecer:</b> {summary.join(" · ")}
                    </>
                  )}
                </div>
                <button className="sbe-btn" onClick={close} type="button">
                  Cancelar
                </button>
                <button
                  className="sbe-btn dark"
                  disabled={Boolean(missing) || !places.length}
                  onClick={apply}
                  type="button"
                >
                  {picked.length > 1 ? `Colocar ${picked.length} vídeos` : "Colocar no site"}
                </button>
              </>
            )}
          </footer>
        </>
      )}
    </Modal>
  );
}
