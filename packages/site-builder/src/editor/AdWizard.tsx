"use client";

import {
  type PointerEvent as ReactPointerEvent,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  AD_FRAME_DEFAULT,
  AD_PLACE_POSTS,
  type AdFrame,
  adEmbed,
  adEmbedThumb,
  cleanAdFrame,
  isVideoUrl,
} from "../blocks/ads.js";
import type { Site } from "../model/index.js";
import { SiteRenderer } from "../renderer/SiteRenderer.js";
import {
  imageFormatError,
  mediaKindOf,
  uploadSizeError,
} from "../upload-limits.js";
import { AdPreviewDialog } from "./AdPreviewDialog.js";
import { adFrameCrop } from "./ad-crop.js";
import {
  type AdEntry,
  type AdPosition,
  availablePositions,
  listAds,
  placePath,
  positionInfo,
  positionSpec,
  previewSite,
  removeAd,
  saveWizardAd,
  wizardPlaces,
} from "./ad-wizard.js";
import { Icon } from "./icons.js";
import { linkProblem, normalizeLink } from "./link-rules.js";

const DEVICES = {
  desktop: { icon: "monitor", label: "Computador", width: 1280 },
  mobile: { icon: "smartphone", label: "Celular", width: 390 },
} as const;
type Device = keyof typeof DEVICES;

const WIZARD_FONTS =
  "https://fonts.googleapis.com/css2?family=Roboto:wght@400;500;600;700&family=JetBrains+Mono:wght@400;500&display=swap";

/** Nome curto de cada posição nos cartões (o segmento "Nas páginas / Dentro dos posts" já diz onde). */
const SHORT: Record<AdPosition, string> = {
  banner: "Topo",
  postInline: "Meio do texto",
  postSide: "Ao lado do 1º parágrafo",
  side: "Lateral · 1º",
  side2: "Lateral · 2º",
  side3: "Lateral · 3º",
};

/** Arte de uma página com banner próprio ("Ajustes por página"). */
interface PageArt {
  frame?: AdFrame;
  src: string;
}

/** Nome do arquivo de uma URL (o último pedaço do caminho), para a linha da arte enviada. */
function fileNameOf(src: string): string {
  if (!src) return "";
  try {
    const last = new URL(src, "https://x").pathname.split("/").pop() ?? "";
    return decodeURIComponent(last) || src;
  } catch {
    return src;
  }
}

/** Arquivo que dá para enviar como anúncio? Devolve o problema (formato, tamanho) ou `null`. */
function fileProblem(file: File): string | null {
  const kind = mediaKindOf(file);
  if (!kind) return "Envie uma imagem ou um vídeo.";
  if (kind === "image") {
    const bad = imageFormatError(file);
    if (bad) return bad;
  }
  return uploadSizeError(file, kind);
}

/**
 * Assistente "Criar anúncio", numa tela só: à esquerda, três cartões — 1) posição (desenhada), 2) arte e link,
 * 3) onde aparece (todas as páginas ou algumas, com ajustes por página) —; à direita, a prévia ao vivo na página
 * escolhida, onde arrastar a arte ajusta o corte. Salvar vira o "Anúncio N" (`saveWizardAd`): uma mídia em cada
 * posição usada, que passa no rodízio com as outras.
 */
export function AdWizard({
  editing,
  name: initialName,
  onAnother,
  onCancel,
  onClose,
  onDone,
  onSave,
  onUpload,
  site,
}: {
  /** Anúncio da lista que está sendo alterado (abre já preenchido). */
  editing?: AdEntry;
  name: string;
  /** "Criar outro", depois de salvar. */
  onAnother: () => void;
  onCancel: () => void;
  /** Fecha o modal inteiro (o × do cabeçalho). */
  onClose: () => void;
  /** "Concluir", depois de salvar: volta à lista de anúncios. */
  onDone: () => void;
  /** `adsConfig` novo do tema (o chamador liga os anúncios, se estavam desligados). */
  onSave: (adsConfig: string, name: string) => void;
  onUpload?: (file: File) => Promise<string>;
  site: Site;
}) {
  const first = editing?.parts[0];
  const positions = availablePositions(site);
  const places = useMemo(() => wizardPlaces(site), [site]);
  const [name, setName] = useState(initialName);
  const [position, setPosition] = useState<AdPosition>(first?.key ?? "banner");
  const [src, setSrc] = useState(first?.item.src ?? "");
  const [fileName, setFileName] = useState(fileNameOf(first?.item.src ?? ""));
  const [frame, setFrame] = useState<AdFrame | undefined>(first?.item.frame);
  const [link, setLink] = useState(first?.item.link ?? "");
  // Páginas: todas (padrão) ou as marcadas; a posição de cada página ("Ajustes por página").
  const [all, setAll] = useState(
    editing ? editing.parts.some(p => !p.item.pages?.length) : true
  );
  const [picked, setPicked] = useState<string[]>(() =>
    editing ? [...new Set(editing.parts.flatMap(p => p.item.pages ?? []))] : []
  );
  const [assign, setAssign] = useState<Record<string, AdPosition>>(() => {
    const out: Record<string, AdPosition> = {};
    for (const p of editing?.parts ?? [])
      for (const page of p.item.pages ?? []) out[page] = p.key;
    return out;
  });
  // Banner próprio de algumas páginas ("Ajustes por página"); as outras usam a arte do cartão 2.
  const [media, setMedia] = useState<Record<string, PageArt>>(() => {
    const out: Record<string, PageArt> = {};
    for (const p of editing?.parts ?? [])
      if (p.item.src !== first?.item.src)
        for (const page of p.item.pages ?? [])
          out[page] = { frame: p.item.frame, src: p.item.src };
    return out;
  });
  const [advOpen, setAdvOpen] = useState(false);
  const [previewAt, setPreviewAt] = useState("");
  const [attempted, setAttempted] = useState(false);
  /** Enviando: "main" (a arte) ou o lugar (banner próprio de uma página). */
  const [uploading, setUploading] = useState("");
  const [uploadError, setUploadError] = useState("");
  const [over, setOver] = useState(false);
  /** Ajuste de zoom e corte aberto (a arte que aparece na prévia agora). */
  const [zooming, setZooming] = useState(false);
  /** Salvo: o resumo da tela de sucesso. */
  const [saved, setSaved] = useState("");
  const fileRef = useRef<HTMLInputElement>(null);
  const pageFileRef = useRef<HTMLInputElement>(null);
  const pageFileFor = useRef("");

  const info = positionInfo(position);
  const inPosts = info.scope === "posts";
  const scopeOptions = positions.filter(p => p.scope === info.scope);
  // Lugares da prévia: os marcados (ou todos); dentro do post, um post.
  const pagesShown = all
    ? places.map(p => p.value)
    : places.map(p => p.value).filter(v => picked.includes(v));
  const shown = inPosts ? [AD_PLACE_POSTS] : pagesShown;
  const placeOf = (v: string) => assign[v] ?? position;
  const labelOf = (v: string) =>
    inPosts
      ? "Post mais recente"
      : (places.find(p => p.value === v)?.label ?? v);
  const current = shown.includes(previewAt) ? previewAt : (shown[0] ?? "");
  const ownArt = (v: string) =>
    !inPosts && media[v]?.src.trim() ? media[v] : undefined;
  const pageArt: PageArt = ownArt(current) ?? { frame, src };
  // Posições que uma página pode usar no lugar da escolhida: só as do mesmo formato (a arte foi feita para ele).
  const swaps = positions.filter(
    p => p.size === info.size && p.scope === info.scope
  );
  const spec = positionSpec(site, position);

  // Depois de salvar, o próprio anúncio já está na lista: não conta como nome repetido.
  const taken = saved
    ? []
    : listAds(site)
        .map(e => e.name)
        .filter(n => n !== editing?.name);
  const cleanName = name.trim();
  const nameError = !cleanName
    ? "Dê um nome ao anúncio."
    : taken.includes(cleanName)
      ? `Já existe um anúncio chamado "${cleanName}".`
      : "";
  const linkError = linkProblem(link);
  const done1 = true;
  const done2 = Boolean(src.trim());
  const done3 = inPosts || pagesShown.length > 0;
  const missing = [
    ...(done2 ? [] : ["a arte"]),
    ...(done3 ? [] : ["as páginas"]),
  ];
  // "Falta a arte", "Faltam as páginas", "Falta a arte e as páginas".
  const missingText = `${missing[0] === "as páginas" ? "Faltam" : "Falta"} ${missing.join(" e ")}`;
  const ready = missing.length === 0 && !nameError && !linkError;
  const where = inPosts
    ? "todos os posts"
    : all
      ? "todas as páginas"
      : pagesShown.length
        ? `${pagesShown.length} ${pagesShown.length === 1 ? "página" : "páginas"}`
        : "nenhuma";
  const adjusted = shown.filter(
    v => (assign[v] && assign[v] !== position) || ownArt(v)
  ).length;

  /** Usa um endereço (URL) de imagem, vídeo ou post de outra plataforma como a arte. */
  const useUrl = (text: string) => {
    const v = text.trim();
    if (!/^https?:\/\/\S+$/i.test(v)) return false;
    setSrc(v);
    setFrame(undefined);
    setFileName("");
    setUploadError("");
    return true;
  };

  // Colar (Ctrl+V) fora dos campos: um arquivo é enviado; um endereço vira a arte.
  const pasteRef = useRef({ send: (_f: File) => {}, useUrl });
  useEffect(() => {
    const onPaste = (e: ClipboardEvent) => {
      const t = e.target as HTMLElement | null;
      if (t?.closest("input,textarea,select,[contenteditable]")) return;
      const file = e.clipboardData?.files[0];
      if (file) {
        e.preventDefault();
        pasteRef.current.send(file);
      } else if (
        pasteRef.current.useUrl(e.clipboardData?.getData("text") ?? "")
      )
        e.preventDefault();
    };
    document.addEventListener("paste", onPaste);
    return () => document.removeEventListener("paste", onPaste);
  }, []);

  const pick = (key: AdPosition) => {
    setPosition(key);
    setAssign({});
  };

  /** Envia o arquivo: a arte do anúncio ou (com `place`) o banner próprio daquela página. */
  const send = async (file: File | undefined, place?: string) => {
    if (!file) return;
    if (!onUpload) {
      setUploadError("O envio de arquivos não está disponível aqui.");
      return;
    }
    const problem = fileProblem(file);
    if (problem) {
      setUploadError(problem);
      return;
    }
    setUploadError("");
    setUploading(place ?? "main");
    try {
      const url = await onUpload(file);
      if (place) {
        setMedia(m => ({ ...m, [place]: { src: url } }));
        setPreviewAt(place);
      } else {
        setSrc(url);
        setFrame(undefined);
        setFileName(file.name);
      }
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : "Falha no envio");
    } finally {
      setUploading("");
    }
  };

  pasteRef.current = {
    send: file => {
      void send(file);
    },
    useUrl,
  };

  /** Grava o corte da arte que está na prévia (a da página, se ela tem banner próprio). */
  const setArtFrame = (next: AdFrame | undefined) => {
    const own = ownArt(current);
    if (own) setMedia(m => ({ ...m, [current]: { ...own, frame: next } }));
    else setFrame(next);
  };

  const save = () => {
    if (!ready) {
      setAttempted(true);
      return;
    }
    const assigned: Record<string, AdPosition> = {};
    for (const v of shown) assigned[v] = inPosts ? position : placeOf(v);
    // Alterando: tira as mídias antigas do anúncio antes (o anúncio antigo, sem nome, ganha um número ao salvar e não
    // pode ficar duplicado).
    const base = editing
      ? {
          ...site,
          theme: { ...site.theme, adsConfig: removeAd(site, editing) },
        }
      : site;
    const cfg = saveWizardAd(base, {
      all: all && !inPosts,
      assign: assigned,
      frame,
      link: normalizeLink(link),
      media: inPosts
        ? {}
        : Object.fromEntries(
            Object.entries(media).filter(
              ([place, m]) => shown.includes(place) && m.src.trim()
            )
          ),
      name: cleanName,
      position,
      src,
    });
    onSave(cfg, cleanName);
    setSaved(
      `${SHORT[position]} · ${where}. Ele entra no rodízio com os outros anúncios dessa posição.`
    );
  };

  return (
    <div className="sbe-adw">
      {/* As fontes do desenho: Roboto com o peso 600 (o app só carrega 400/500/700) e a mono das medidas. */}
      <link href={WIZARD_FONTS} rel="stylesheet" />
      <div className="sbe-adw-head">
        <div className="sbe-adw-title">
          <div className="sbe-adw-titlerow">
            <h3>{editing ? `Alterar ${initialName}` : "Novo anúncio"}</h3>
            <label
              className={
                attempted && nameError ? "sbe-adw-name err" : "sbe-adw-name"
              }
              title="Nome do anúncio"
            >
              <Icon name="pencil" size={12} />
              <input
                aria-label="Nome do anúncio"
                maxLength={80}
                onChange={e => setName(e.target.value)}
                type="text"
                value={name}
              />
            </label>
          </div>
          <p>
            Escolha a posição, envie a arte e confira ao lado como fica no site.
          </p>
        </div>
        <button
          aria-label="Fechar"
          className="sbe-ibtn sbe-adw-x"
          onClick={onClose}
          title="Fechar"
          type="button"
        >
          <Icon name="x" size={16} />
        </button>
      </div>

      <div className="sbe-adw-main">
        <div className="sbe-adw-form">
          <section className="sbe-adw-card">
            <CardHead done={done1} n={1} summary={SHORT[position]}>
              Posição
            </CardHead>
            <div className="sbe-seg">
              <button
                className={inPosts ? "" : "on"}
                onClick={() => inPosts && pick("banner")}
                type="button"
              >
                Nas páginas
              </button>
              <button
                className={inPosts ? "on" : ""}
                onClick={() => inPosts || pick("postInline")}
                type="button"
              >
                Dentro dos posts
              </button>
            </div>
            <div className="sbe-adw-pos">
              {scopeOptions.map(p => {
                const s = positionSpec(site, p.key);
                const on = p.key === position;
                return (
                  <button
                    aria-pressed={on}
                    className={on ? "sbe-adw-opt on" : "sbe-adw-opt"}
                    key={p.key}
                    onClick={() => pick(p.key)}
                    type="button"
                  >
                    <MiniMap position={p.key} />
                    <span className="sbe-adw-opttext">
                      <b>{SHORT[p.key]}</b>
                      <small className="sbe-adw-mono">
                        {s.w} × {s.h}
                      </small>
                    </span>
                  </button>
                );
              })}
            </div>
            <p className="sbe-adw-where">{info.where}</p>
          </section>

          <section
            className={
              attempted && !done2 ? "sbe-adw-card err" : "sbe-adw-card"
            }
          >
            <CardHead done={done2} n={2} summary={done2 ? "Enviada" : ""}>
              Arte e link
            </CardHead>
            <input
              accept="image/*,.heic,.heif,video/*"
              hidden
              onChange={e => {
                const file = e.target.files?.[0];
                e.target.value = "";
                void send(file);
              }}
              ref={fileRef}
              type="file"
            />
            {done2 ? (
              <div className="sbe-adw-file">
                <button
                  aria-label="Zoom e posição da arte"
                  className="sbe-adw-thumb"
                  disabled={Boolean(adEmbed(src))}
                  onClick={() => setZooming(true)}
                  title="Zoom e posição"
                  type="button"
                >
                  <Thumb src={src} />
                </button>
                <span className="sbe-adw-filetext">
                  <b title={fileName || src}>{fileName || fileNameOf(src)}</b>
                  {adEmbed(src) ? (
                    <small>Vídeo de outra plataforma</small>
                  ) : uploading === "main" ? (
                    <small>Enviando…</small>
                  ) : (
                    <small>Ajuste o corte arrastando na prévia</small>
                  )}
                </span>
                <button
                  className="sbe-adw-small"
                  disabled={Boolean(uploading)}
                  onClick={() => fileRef.current?.click()}
                  type="button"
                >
                  Trocar
                </button>
                <button
                  aria-label="Remover arte"
                  className="sbe-adw-trash"
                  onClick={() => {
                    setSrc("");
                    setFrame(undefined);
                    setFileName("");
                  }}
                  title="Remover arte"
                  type="button"
                >
                  <Icon name="trash-2" size={14} />
                </button>
              </div>
            ) : (
              <>
                <button
                  className={[
                    "sbe-adw-drop",
                    over ? "over" : "",
                    attempted ? "err" : "",
                  ]
                    .filter(Boolean)
                    .join(" ")}
                  disabled={Boolean(uploading)}
                  onClick={() => fileRef.current?.click()}
                  onDragLeave={() => setOver(false)}
                  onDragOver={e => {
                    e.preventDefault();
                    setOver(true);
                  }}
                  onDrop={e => {
                    e.preventDefault();
                    setOver(false);
                    const file = e.dataTransfer.files[0];
                    if (file) void send(file);
                    else
                      useUrl(
                        e.dataTransfer.getData("text/uri-list") ||
                          e.dataTransfer.getData("text/plain")
                      );
                  }}
                  type="button"
                >
                  <Icon name="upload" size={20} />
                  <b>
                    {uploading === "main"
                      ? "Enviando…"
                      : over
                        ? "Solte para enviar"
                        : "Enviar imagem ou vídeo"}
                  </b>
                  <small>
                    Ideal {spec.w} × {spec.h} px · arraste ou clique
                  </small>
                </button>
                {attempted && !done2 ? (
                  <small className="sbe-adw-err">
                    Envie a arte para continuar.
                  </small>
                ) : null}
              </>
            )}
            {uploadError ? (
              <small className="sbe-adw-err">{uploadError}</small>
            ) : null}
            <div className="sbe-adw-linkfield">
              <span className="sbe-adw-label">
                Link ao clicar <i>· opcional</i>
              </span>
              <span className="sbe-adw-link">
                <Icon name="link" size={14} />
                <input
                  aria-label="Link ao clicar"
                  onBlur={() => setLink(l => normalizeLink(l))}
                  onChange={e => setLink(e.target.value)}
                  placeholder="https://site-do-anunciante.com.br"
                  type="text"
                  value={link}
                />
              </span>
              {linkError ? (
                <small className="sbe-adw-err">{linkError}</small>
              ) : null}
            </div>
          </section>

          <section
            className={
              attempted && !done3 ? "sbe-adw-card err" : "sbe-adw-card"
            }
          >
            <CardHead
              done={done3}
              n={3}
              summary={where.charAt(0).toUpperCase() + where.slice(1)}
            >
              Onde aparece
            </CardHead>
            {inPosts ? (
              <p className="sbe-adw-info">
                Aparece em todos os posts publicados. Não precisa escolher
                páginas.
              </p>
            ) : (
              <>
                <div className="sbe-adw-radios">
                  <button
                    aria-pressed={all}
                    className={all ? "sbe-adw-radio on" : "sbe-adw-radio"}
                    onClick={() => setAll(true)}
                    type="button"
                  >
                    <i className="sbe-adw-dot" />
                    <span className="sbe-adw-rtext">
                      <b>Todas as páginas</b>
                      <small>Inclui as que forem criadas depois</small>
                    </span>
                  </button>
                  <button
                    aria-pressed={!all}
                    className={all ? "sbe-adw-radio" : "sbe-adw-radio on"}
                    onClick={() => {
                      setAll(false);
                      // Começa com a página que está na prévia marcada.
                      if (!picked.length && current) setPicked([current]);
                    }}
                    type="button"
                  >
                    <i className="sbe-adw-dot" />
                    <span className="sbe-adw-rtext">
                      <b>Só algumas páginas</b>
                      <small>Escolha abaixo</small>
                    </span>
                  </button>
                </div>
                {all ? null : (
                  <div className="sbe-adw-chips">
                    {places.map(p => {
                      const on = picked.includes(p.value);
                      return (
                        <button
                          aria-pressed={on}
                          className={on ? "sbe-adw-chip on" : "sbe-adw-chip"}
                          key={p.value}
                          onClick={() => {
                            setPicked(list =>
                              on
                                ? list.filter(x => x !== p.value)
                                : [...list, p.value]
                            );
                            if (!on) setPreviewAt(p.value);
                          }}
                          type="button"
                        >
                          {on ? <Icon name="check" size={12} /> : null}
                          {p.label}
                        </button>
                      );
                    })}
                  </div>
                )}
                {attempted && !done3 ? (
                  <small className="sbe-adw-err">
                    Marque pelo menos uma página.
                  </small>
                ) : null}
                <div className="sbe-adw-adv">
                  <button
                    aria-expanded={advOpen}
                    className={
                      advOpen ? "sbe-adw-advbtn open" : "sbe-adw-advbtn"
                    }
                    onClick={() => setAdvOpen(o => !o)}
                    type="button"
                  >
                    <Icon name="chevron-right" size={13} />
                    <span>Ajustes por página</span>
                    <em>
                      {adjusted
                        ? `${adjusted} ${adjusted === 1 ? "ajuste" : "ajustes"}`
                        : "Opcional"}
                    </em>
                  </button>
                  {advOpen ? (
                    <>
                      <p className="sbe-adw-where">
                        Troque a posição numa página específica (ex.: a página
                        não tem lateral).
                      </p>
                      <input
                        accept="image/*,.heic,.heif,video/*"
                        hidden
                        onChange={e => {
                          const file = e.target.files?.[0];
                          e.target.value = "";
                          void send(file, pageFileFor.current);
                        }}
                        ref={pageFileRef}
                        type="file"
                      />
                      <div className="sbe-adw-advrows">
                        {pagesShown.map(v => {
                          const own = ownArt(v);
                          return (
                            <div className="sbe-adw-advrow" key={v}>
                              <span className="sbe-adw-advname">
                                {labelOf(v)}
                              </span>
                              <select
                                aria-label={`Posição em ${labelOf(v)}`}
                                onChange={e => {
                                  setAssign(a => ({
                                    ...a,
                                    [v]: e.target.value as AdPosition,
                                  }));
                                  setPreviewAt(v);
                                }}
                                value={placeOf(v)}
                              >
                                {swaps.map(p => (
                                  <option key={p.key} value={p.key}>
                                    {SHORT[p.key]}
                                  </option>
                                ))}
                              </select>
                              {own ? (
                                <span className="sbe-adw-ownart">
                                  <span className="sbe-adw-minithumb">
                                    <Thumb src={own.src} />
                                  </span>
                                  <button
                                    aria-label={`Voltar ao banner de todas em ${labelOf(v)}`}
                                    className="sbe-adw-trash"
                                    onClick={() =>
                                      setMedia(m => {
                                        const out = { ...m };
                                        delete out[v];
                                        return out;
                                      })
                                    }
                                    title="Voltar ao banner de todas"
                                    type="button"
                                  >
                                    <Icon name="x" size={13} />
                                  </button>
                                </span>
                              ) : (
                                <button
                                  aria-label={`Outro banner só em ${labelOf(v)}`}
                                  className="sbe-adw-pagebanner"
                                  disabled={Boolean(uploading)}
                                  onClick={() => {
                                    pageFileFor.current = v;
                                    pageFileRef.current?.click();
                                  }}
                                  title="Outro banner só nesta página"
                                  type="button"
                                >
                                  <Icon
                                    name={uploading === v ? "upload" : "image"}
                                    size={14}
                                  />
                                </button>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    </>
                  ) : null}
                </div>
              </>
            )}
          </section>
        </div>

        <AdPreview
          art={{
            frame: pageArt.frame,
            link: normalizeLink(link),
            src: pageArt.src,
          }}
          current={current}
          onFrame={adEmbed(pageArt.src) ? undefined : setArtFrame}
          onTab={setPreviewAt}
          path={placePath(site, current) ?? "/"}
          position={inPosts ? position : placeOf(current)}
          site={site}
          spec={positionSpec(site, inPosts ? position : placeOf(current))}
          tabs={shown.map(v => ({
            id: v,
            label:
              !inPosts && assign[v] && assign[v] !== position
                ? `${labelOf(v)} · ${SHORT[assign[v] as AdPosition]}`
                : labelOf(v),
          }))}
        />
      </div>

      <div className="sbe-adw-foot">
        <i className={ready ? "sbe-adw-status ok" : "sbe-adw-status"} />
        <span className="sbe-adw-statustext">
          {ready
            ? `Pronto: ${SHORT[inPosts ? position : placeOf(current)]} · ${where}`
            : missing.length
              ? missingText
              : nameError || linkError}
        </span>
        <button className="sbe-adw-pill" onClick={onCancel} type="button">
          Cancelar
        </button>
        <button
          className={ready ? "sbe-adw-pill dark" : "sbe-adw-pill dark wait"}
          onClick={save}
          type="button"
        >
          <Icon name="check" size={14} />
          {editing
            ? `Salvar ${cleanName || initialName}`
            : `Criar ${cleanName || initialName}`}
        </button>
      </div>

      {zooming && pageArt.src ? (
        <AdPreviewDialog
          frame={pageArt.frame}
          isVideo={isVideoUrl(pageArt.src)}
          mode="view"
          onClose={() => setZooming(false)}
          onSave={next => {
            setArtFrame(cleanAdFrame(next));
            setZooming(false);
          }}
          spec={positionSpec(site, inPosts ? position : placeOf(current))}
          src={pageArt.src}
        />
      ) : null}

      {saved ? (
        <div className="sbe-adw-done">
          <div className="sbe-adw-donebox">
            <span className="sbe-adw-doneok">
              <Icon name="check" size={22} />
            </span>
            <b>
              {cleanName} {editing ? "salvo" : "criado"}
            </b>
            <p>{saved}</p>
            <div className="sbe-adw-donebtns">
              <button
                className="sbe-adw-pill"
                onClick={onAnother}
                type="button"
              >
                Criar outro
              </button>
              <button
                className="sbe-adw-pill dark"
                onClick={onDone}
                type="button"
              >
                Concluir
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}

/** Título de um cartão: o número (vira ✓ quando completo), o nome e o resumo à direita. */
function CardHead({
  children,
  done,
  n,
  summary,
}: {
  children: string;
  done: boolean;
  n: number;
  summary: string;
}) {
  return (
    <div className="sbe-adw-cardhead">
      <span className={done ? "sbe-adw-num done" : "sbe-adw-num"}>
        {done ? <Icon name="check" size={13} strokeWidth={3} /> : n}
      </span>
      <b>{children}</b>
      {summary ? <small>{summary}</small> : null}
    </div>
  );
}

/** Miniatura da arte (imagem, vídeo ou a capa do vídeo de outra plataforma). */
function Thumb({ src }: { src: string }) {
  if (!src) return null;
  if (isVideoUrl(src))
    return <video muted playsInline preload="metadata" src={`${src}#t=0.1`} />;
  if (adEmbed(src)) {
    const thumb = adEmbedThumb(src);
    return thumb ? <img alt="" src={thumb} /> : null;
  }
  return <img alt="" src={src} />;
}

/**
 * Mini mapa de uma posição (página desenhada): o cabeçalho, as linhas do texto e o espaço do anúncio em roxo. Nas
 * laterais, os três quadrados empilhados à direita, com o da posição em roxo.
 */
function MiniMap({ position }: { position: AdPosition }) {
  const line = (top: number, width: string) => ({ left: 5, top, width });
  const bars: { slot?: boolean; style: Record<string, number | string> }[] = [
    { style: { height: 5, left: 5, right: 5, top: 5 } },
  ];
  const lines = (list: [number, string][]) =>
    list.map(([t, w]) => ({ style: { ...line(t, w), height: 4 } }));
  if (position === "banner")
    bars.push(
      { slot: true, style: { height: 14, left: 5, right: 5, top: 15 } },
      ...lines([
        [38, "60%"],
        [52, "48%"],
        [66, "55%"],
      ])
    );
  else if (position === "postInline")
    bars.push(
      ...lines([
        [18, "84%"],
        [30, "70%"],
      ]),
      { slot: true, style: { height: 14, left: 5, right: 5, top: 42 } },
      ...lines([
        [64, "78%"],
        [74, "60%"],
      ])
    );
  else if (position === "postSide")
    bars.push(
      {
        slot: true,
        style: { aspectRatio: "6 / 5", height: 40, right: 8, top: 14 },
      },
      ...lines([
        [18, "50%"],
        [28, "46%"],
        [38, "50%"],
        [62, "86%"],
        [72, "70%"],
      ])
    );
  else
    bars.push(
      ...(["side", "side2", "side3"] as const).map((k, i) => ({
        slot: k === position,
        style: { aspectRatio: "6 / 5", height: 21, right: 8, top: 14 + i * 25 },
      })),
      ...lines([
        [18, "58%"],
        [30, "50%"],
        [42, "56%"],
        [54, "46%"],
        [66, "54%"],
        [76, "40%"],
      ])
    );
  return (
    <span aria-hidden="true" className="sbe-adw-mm">
      {bars.map((b, i) => (
        // biome-ignore lint/suspicious/noArrayIndexKey: desenho fixo
        <i className={b.slot ? "slot" : undefined} key={i} style={b.style} />
      ))}
    </span>
  );
}

/**
 * Prévia ao vivo: as páginas escolhidas em abas, Computador/Celular e o site de verdade com o anúncio novo no lugar
 * dele, contornado e rolado até ele (avisa se a página não tem esse espaço). Arrastar a arte no espaço ajusta o corte.
 */
function AdPreview({
  art,
  current,
  onFrame,
  onTab,
  path,
  position,
  site,
  spec,
  tabs,
}: {
  art: { frame?: AdFrame; link: string; src: string };
  current: string;
  /** Grava o corte ajustado arrastando (sem isso, a arte não arrasta: vídeo de outra plataforma). */
  onFrame?: (frame: AdFrame | undefined) => void;
  onTab: (id: string) => void;
  path: string;
  position: AdPosition;
  site: Site;
  spec: { h: number; w: number };
  tabs: { id: string; label: string }[];
}) {
  const [device, setDevice] = useState<Device>("desktop");
  const wrapRef = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);
  /** `missing`: a página não tem o espaço; `hidden`: tem, mas o navegador esconde (bloqueador de anúncios). */
  const [state, setState] = useState<"hidden" | "missing" | "ok">("ok");
  const shownSite = useMemo(
    () => previewSite(site, position, art),
    [site, position, art.src, art.link, art.frame]
  );
  const hasArt = Boolean(art.src.trim());

  useLayoutEffect(() => {
    const el = wrapRef.current;
    if (!el) return;
    // Largura útil: sem o padding da área da prévia.
    const measure = () => {
      const cs = getComputedStyle(el);
      setWidth(
        el.clientWidth -
          Number.parseFloat(cs.paddingLeft) -
          Number.parseFloat(cs.paddingRight)
      );
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  // A moldura do site tem no máximo 980px na tela (como na referência); o site é desenhado na largura do aparelho e
  // reduzido até caber.
  const devW = DEVICES[device].width;
  const zoom = width ? Math.min(1, Math.min(width, 980) / devW) : 0;
  const slotSel = `.sb-ad[data-ad-key="${position}"]`;
  // Medidas da tela convertidas para dentro do site reduzido (o `zoom` encolhe contorno, raio e texto).
  const px = (n: number) => `${Number((n / (zoom || 1)).toFixed(2))}px`;
  const mono = `${px(11)} "JetBrains Mono",ui-monospace,SFMono-Regular,Menlo,monospace`;
  const slotCss = [
    `.sbe-adw-live .sb-ad-box{border-radius:${px(6)};background:#f1efea}`,
    `.sbe-adw-live .sb-ad-ph{inset:0;padding:${px(6)};border:0;border-radius:${px(6)};opacity:1;font-size:0}`,
    `.sbe-adw-live .sb-ad-ph::after{content:"Anúncio";font:${mono};color:#b5b1a8}`,
    `.sbe-adw-live ${slotSel} .sb-ad-box{outline:${px(3)} solid #6a5ad8;outline-offset:${px(3)};background:#ebe8f8}`,
    hasArt
      ? onFrame
        ? `.sbe-adw-live ${slotSel} .sb-ad-box{cursor:grab;touch-action:none}`
        : ""
      : `.sbe-adw-live ${slotSel} .sb-ad-ph{border:${px(1.5)} dashed #6a5ad8}.sbe-adw-live ${slotSel} .sb-ad-ph::after{content:"Sua arte aqui · ${spec.w} × ${spec.h}";color:#6a5ad8}`,
  ].join("");

  /** O espaço desta posição na página (o primeiro visível; com arte, o que mostra a arte). */
  const findSlot = (): HTMLElement | null => {
    const wrap = wrapRef.current;
    if (!wrap) return null;
    for (const el of wrap.querySelectorAll<HTMLElement>(slotSel))
      if (
        (!hasArt || !el.querySelector(".sb-ad-ph")) &&
        el.getClientRects().length
      )
        return el;
    return null;
  };
  // Dentro da prévia (modal, rolagem própria e zoom) o navegador pode não carregar as imagens "lazy": a do anúncio
  // ficava vazia e o espaço encolhia. Aqui todas carregam já.
  const loadImages = () => {
    for (const img of wrapRef.current?.querySelectorAll<HTMLImageElement>(
      'img[loading="lazy"]'
    ) ?? [])
      img.loading = "eager";
  };
  const goToSlot = (smooth: boolean) => {
    const wrap = wrapRef.current;
    loadImages();
    const slot = findSlot();
    setState(
      slot
        ? "ok"
        : wrap?.querySelector(
              hasArt ? `${slotSel}:not(:has(.sb-ad-ph))` : slotSel
            )
          ? "hidden"
          : "missing"
    );
    if (!(wrap && slot)) return;
    const box = slot.getBoundingClientRect();
    const top = box.top - wrap.getBoundingClientRect().top + wrap.scrollTop;
    // Já aparece inteiro do topo: a prévia fica no começo da página (o cabeçalho do site à vista).
    const fits = top + box.height + 20 <= wrap.clientHeight;
    wrap.scrollTo({
      behavior: smooth ? "smooth" : "auto",
      top: fits ? 0 : Math.max(0, top - 60),
    });
  };

  // Depois de desenhar: rola até o anúncio e avisa se a página não tem esse espaço. As imagens de cima carregam
  // depois e empurram o anúncio para baixo: rola de novo algumas vezes, até a pessoa rolar por conta própria.
  useEffect(() => {
    const wrap = wrapRef.current;
    if (!(wrap && zoom)) return;
    wrap.scrollTo({ top: 0 });
    let user = false;
    const stop = () => {
      user = true;
    };
    wrap.addEventListener("wheel", stop, { passive: true });
    wrap.addEventListener("touchstart", stop, { passive: true });
    wrap.addEventListener("pointerdown", stop);
    const timers = [60, 400, 1000, 2000, 3500].map(ms =>
      setTimeout(() => {
        if (user) loadImages();
        else goToSlot(false);
      }, ms)
    );
    return () => {
      for (const t of timers) clearTimeout(t);
      wrap.removeEventListener("wheel", stop);
      wrap.removeEventListener("touchstart", stop);
      wrap.removeEventListener("pointerdown", stop);
    };
  }, [path, position, device, zoom > 0, hasArt]);

  // Arrastar a arte no espaço contornado move o ponto fixo do corte (como no ajuste de zoom e posição): durante o
  // arrasto só o estilo da mídia muda; ao soltar, o corte é gravado.
  const drag = useRef<{
    box: DOMRect;
    from: AdFrame;
    media: HTMLElement;
    next: AdFrame;
    over: { h: number; w: number };
    px: number;
    py: number;
  } | null>(null);
  const onPointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (!(onFrame && hasArt) || e.button !== 0) return;
    const slot = (e.target as HTMLElement).closest<HTMLElement>(slotSel);
    const item = slot?.querySelector<HTMLElement>(".sb-ad-item.on");
    const mediaEl =
      item && /^(IMG|VIDEO)$/.test(item.tagName)
        ? item
        : item?.querySelector<HTMLElement>("img,video");
    const box = slot?.querySelector<HTMLElement>(".sb-ad-box");
    if (!(mediaEl && box)) return;
    const nat =
      mediaEl instanceof HTMLVideoElement
        ? { h: mediaEl.videoHeight, w: mediaEl.videoWidth }
        : mediaEl instanceof HTMLImageElement
          ? { h: mediaEl.naturalHeight, w: mediaEl.naturalWidth }
          : { h: 0, w: 0 };
    const rect = box.getBoundingClientRect();
    if (!(nat.w && nat.h && rect.width && rect.height)) return;
    const from = art.frame ?? AD_FRAME_DEFAULT;
    const crop = adFrameCrop(nat, { h: rect.height, w: rect.width }, from);
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    drag.current = {
      box: rect,
      from,
      media: mediaEl,
      next: from,
      over: crop.over,
      px: e.clientX,
      py: e.clientY,
    };
  };
  const onPointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    const d = drag.current;
    if (!d) return;
    // O ponto da mídia sob o cursor anda `1 − tamanho` por unidade do ponto fixo (ver `visibleRange` em ad-crop.ts).
    const axis = (delta: number, px: number, over: number, from: number) => {
      const k = 1 - over;
      return Math.abs(k) < 0.01
        ? from
        : Math.min(100, Math.max(0, from + ((delta / px) * 100) / k));
    };
    const x = axis(e.clientX - d.px, d.box.width, d.over.w, d.from.x);
    const y = axis(e.clientY - d.py, d.box.height, d.over.h, d.from.y);
    d.next = { ...d.from, x, y };
    const origin = `${x}% ${y}%`;
    d.media.style.objectPosition = origin;
    d.media.style.transformOrigin = origin;
    d.media.style.transform = d.from.zoom !== 1 ? `scale(${d.from.zoom})` : "";
  };
  const onPointerUp = () => {
    const d = drag.current;
    drag.current = null;
    if (d && (d.next.x !== d.from.x || d.next.y !== d.from.y))
      onFrame?.(cleanAdFrame(d.next));
  };

  return (
    <div className="sbe-adw-pcol">
      <div className="sbe-adw-phead">
        <b>Prévia</b>
        <div className="sbe-adw-ptabs">
          {tabs.map(t => (
            <button
              aria-pressed={t.id === current}
              className={t.id === current ? "sbe-adw-ptab on" : "sbe-adw-ptab"}
              key={t.id}
              onClick={() => onTab(t.id)}
              type="button"
            >
              {t.label}
            </button>
          ))}
        </div>
        <div className="sbe-adw-dev">
          {(Object.keys(DEVICES) as Device[]).map(k => (
            <button
              aria-label={DEVICES[k].label}
              aria-pressed={device === k}
              className={device === k ? "on" : ""}
              key={k}
              onClick={() => setDevice(k)}
              title={DEVICES[k].label}
              type="button"
            >
              <Icon name={DEVICES[k].icon} size={15} />
            </button>
          ))}
        </div>
      </div>
      {state === "ok" ? null : (
        <span className="sbe-adw-note">
          {state === "missing"
            ? position === "postInline" || position === "postSide"
              ? "O post mais recente não mostra esse espaço: post curto não recebe anúncio no meio do texto, e a regra de cada post fica na aba “Dentro dos posts”."
              : "Esta página não tem esse espaço de anúncio: troque a posição em “Ajustes por página” ou tire a página."
            : "O espaço existe nesta página, mas o seu navegador está escondendo: quase sempre é um bloqueador de anúncios (uBlock, AdBlock, Brave, Opera…). Desligue-o para atlashosting.com.br e veja de novo; no site, quem não usa bloqueador vê o anúncio."}
        </span>
      )}
      <div
        className="sbe-post-live sbe-adw-live"
        onClickCapture={e => e.preventDefault()}
        onPointerCancel={onPointerUp}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        ref={wrapRef}
      >
        <style>{slotCss}</style>
        {zoom ? (
          <div className="sbe-adw-site" style={{ maxWidth: devW * zoom }}>
            <div
              className="sbe-post-frame"
              style={{ background: site.theme.bg, width: devW, zoom }}
            >
              <SiteRenderer
                frameQueries
                key={`${path}:${device}`}
                mode="edit"
                path={path}
                site={shownSite}
              />
            </div>
          </div>
        ) : null}
      </div>
    </div>
  );
}
