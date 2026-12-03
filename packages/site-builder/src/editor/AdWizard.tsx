"use client";

import {
  type CSSProperties,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import type { AdFrame } from "../blocks/ads.js";
import type { Site } from "../model/index.js";
import { SiteRenderer } from "../renderer/SiteRenderer.js";
import {
  type AdEntry,
  type AdPosition,
  type AdPositionInfo,
  availablePositions,
  placePath,
  positionInfo,
  positionSpec,
  previewSite,
  removeAd,
  saveWizardAd,
  wizardPlaces,
} from "./ad-wizard.js";
import { FieldInput } from "./fields.js";
import { Icon } from "./icons.js";
import { LinkInput } from "./LinkInput.js";

const DEVICES = {
  desktop: { label: "Computador", width: 1280 },
  mobile: { label: "Celular", width: 390 },
} as const;
type Device = keyof typeof DEVICES;

const STEPS = ["Formato", "Imagem e link", "Páginas", "Prévia"] as const;

/**
 * Assistente "Criar anúncio": 1) escolhe o formato/posição (desenhado), 2) envia a imagem e o link, 3) escolhe as
 * páginas, 4) vê a prévia em cada página, uma por vez (aprova, troca a posição naquela página ou tira a página).
 * Salvar vira o "Anúncio N" — uma mídia em cada posição usada, que passa no rodízio com as outras.
 */
export function AdWizard({
  editing,
  name,
  onCancel,
  onSave,
  onUpload,
  site,
}: {
  /** Anúncio da lista que está sendo alterado (abre já preenchido). */
  editing?: AdEntry;
  name: string;
  onCancel: () => void;
  /** `adsConfig` novo do tema (o chamador liga os anúncios, se estavam desligados). */
  onSave: (adsConfig: string, name: string) => void;
  onUpload?: (file: File) => Promise<string>;
  site: Site;
}) {
  const first = editing?.parts[0];
  const positions = availablePositions(site);
  const places = useMemo(() => wizardPlaces(site), [site]);
  const [step, setStep] = useState(editing ? 1 : 0);
  const [position, setPosition] = useState<AdPosition>(first?.key ?? "banner");
  const [src, setSrc] = useState(first?.item.src ?? "");
  const [frame, setFrame] = useState<AdFrame | undefined>(first?.item.frame);
  const [link, setLink] = useState(first?.item.link ?? "");
  // Páginas: todas (padrão) ou as marcadas; e a posição de cada página (trocada na prévia).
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
  // Banner: o mesmo em todas as páginas (padrão) ou um para cada página (escolhido na prévia). `media` guarda o
  // banner próprio de cada página; as outras usam o do passo 2.
  const [same, setSame] = useState(
    editing ? editing.parts.every(p => p.item.src === first?.item.src) : true
  );
  const [media, setMedia] = useState<
    Record<string, { frame?: AdFrame; src: string }>
  >(() => {
    const out: Record<string, { frame?: AdFrame; src: string }> = {};
    for (const p of editing?.parts ?? [])
      if (p.item.src !== first?.item.src)
        for (const page of p.item.pages ?? [])
          out[page] = { frame: p.item.frame, src: p.item.src };
    return out;
  });
  /** Página da prévia com o campo "Trocar o banner" aberto (no modo "mesmo banner"). */
  const [swapping, setSwapping] = useState("");
  const [at, setAt] = useState(0);
  const [error, setError] = useState("");

  const info = positionInfo(position);
  const inPosts = info.scope === "posts";
  // Lugares da prévia: os marcados (ou todos); dentro do post, um post.
  const shown = inPosts
    ? ["posts"]
    : all
      ? places.map(p => p.value)
      : places.map(p => p.value).filter(v => picked.includes(v));
  const placeOf = (v: string) => assign[v] ?? position;

  const go = (to: number) => {
    setError("");
    if (to >= 2 && step < 2 && !src.trim()) {
      setError("Envie a imagem (ou o vídeo) do anúncio.");
      return;
    }
    // Dentro do post não escolhe página: do 2 pula para a prévia.
    if (to === 2 && inPosts) to = step > 2 ? 1 : 3;
    if (to === 3 && !inPosts && shown.length === 0) {
      setError("Marque pelo menos uma página.");
      return;
    }
    if (to === 3) setAt(0);
    setStep(to);
  };

  const save = () => {
    const assigned: Record<string, AdPosition> = {};
    for (const v of shown) assigned[v] = placeOf(v);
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
      link,
      media: Object.fromEntries(
        Object.entries(media).filter(([place]) => shown.includes(place))
      ),
      name,
      position,
      src,
    });
    onSave(cfg, name);
  };

  /** Tira a página da prévia (e das escolhidas). */
  const dropPlace = (v: string) => {
    const rest = shown.filter(x => x !== v);
    setAll(false);
    setPicked(rest);
    if (rest.length === 0) {
      setStep(2);
      setError("Todas as páginas saíram: marque onde o anúncio deve aparecer.");
      return;
    }
    setAt(i => Math.min(i, rest.length - 1));
  };

  const current = shown[at] ?? "";
  const ownMedia = media[current]?.src.trim() ? media[current] : undefined;
  const pageBanner = ownMedia ?? { frame, src };
  const setPageBanner = (next: { frame?: AdFrame; src: string } | null) =>
    setMedia(m => {
      const out = { ...m };
      if (next?.src.trim()) out[current] = next;
      else delete out[current];
      return out;
    });
  const showSwap = !inPosts && (!same || swapping === current);
  // Na prévia, a posição pode trocar só por outra do mesmo formato (a imagem foi feita para ele).
  const swaps = positions.filter(
    p => p.size === info.size && p.scope === info.scope
  );

  return (
    <div className="sbe-adw">
      <ol className="sbe-adw-steps">
        {STEPS.map((label, i) =>
          i === 2 && inPosts ? null : (
            <li
              className={i === step ? "on" : i < step ? "done" : ""}
              key={label}
            >
              <span>{i + 1}</span>
              {label}
            </li>
          )
        )}
      </ol>

      {step === 0 ? (
        <div className="sbe-adw-body">
          <h4>Qual o formato do anúncio?</h4>
          <div className="sbe-adw-formats">
            {positions.map(p => (
              <FormatCard
                info={p}
                key={p.key}
                on={p.key === position}
                onPick={() => {
                  setPosition(p.key);
                  setAssign({});
                }}
                site={site}
              />
            ))}
          </div>
        </div>
      ) : null}

      {step === 1 ? (
        <div className="sbe-adw-body sbe-adw-narrow">
          <h4>
            {info.name} · {positionSpec(site, position).w} ×{" "}
            {positionSpec(site, position).h} px
          </h4>
          <FieldInput
            adSpec={positionSpec(site, position)}
            field={{
              key: "src",
              kind: "media",
              label:
                same || inPosts
                  ? "Imagem ou vídeo"
                  : "Banner padrão (as páginas sem banner próprio usam este)",
            }}
            frame={frame}
            onChange={v => {
              setSrc(String(v ?? ""));
              setError("");
            }}
            onFramed={(s, f) => {
              setSrc(s);
              setFrame(f);
            }}
            onUpload={onUpload}
            value={src}
          />
          {inPosts ? null : (
            <div className="sbe-adw-same">
              <FieldInput
                field={{
                  key: "same",
                  kind: "switch",
                  label: "Mesmo banner em todas as páginas",
                }}
                onChange={v => setSame(v === "yes")}
                value={same ? "yes" : "no"}
              />
              <small>
                {same
                  ? "Um banner só, repetido em todas as páginas escolhidas. Na prévia ainda dá para trocar o de uma página."
                  : "Um banner para cada página: na prévia, cada página mostra o campo para enviar o banner dela (sem enviar, fica o padrão acima)."}
              </small>
            </div>
          )}
          <div className="sbe-field">
            <span>Link ao clicar</span>
            <LinkInput
              onChange={setLink}
              placeholder="https://site-do-anunciante.com.br"
              value={link}
            />
          </div>
        </div>
      ) : null}

      {step === 2 ? (
        <div className="sbe-adw-body sbe-adw-narrow">
          <h4>Em quais páginas ele aparece?</h4>
          <label className="sbe-adw-check strong">
            <input
              checked={all}
              onChange={e => setAll(e.target.checked)}
              type="checkbox"
            />
            Todas as páginas (também as que forem criadas depois)
          </label>
          {all ? null : (
            <div className="sbe-adw-places">
              {places.map(p => (
                <label className="sbe-adw-check" key={p.value}>
                  <input
                    checked={picked.includes(p.value)}
                    onChange={e =>
                      setPicked(list =>
                        e.target.checked
                          ? [...list, p.value]
                          : list.filter(x => x !== p.value)
                      )
                    }
                    type="checkbox"
                  />
                  {p.label}
                </label>
              ))}
            </div>
          )}
        </div>
      ) : null}

      {step === 3 && current ? (
        <div className="sbe-adw-body">
          <div className="sbe-adw-previewhead">
            <b>
              {inPosts
                ? "Num post"
                : `Página ${at + 1} de ${shown.length} · ${
                    places.find(p => p.value === current)?.label ?? current
                  }`}
            </b>
            {!inPosts && swaps.length > 1 ? (
              <div className="sbe-adw-swap">
                <span>Posição nesta página:</span>
                {swaps.map(p => (
                  <button
                    className={placeOf(current) === p.key ? "on" : ""}
                    key={p.key}
                    onClick={() => setAssign(a => ({ ...a, [current]: p.key }))}
                    type="button"
                  >
                    {p.name}
                  </button>
                ))}
              </div>
            ) : null}
          </div>
          {inPosts ? null : (
            <div className="sbe-adw-banner">
              {showSwap ? (
                <>
                  <FieldInput
                    adSpec={positionSpec(site, placeOf(current))}
                    field={{
                      key: `src-${current}`,
                      kind: "media",
                      label: "Banner desta página",
                    }}
                    frame={pageBanner.frame}
                    key={current}
                    onChange={v => setPageBanner({ src: String(v ?? "") })}
                    onFramed={(s, f) => setPageBanner({ frame: f, src: s })}
                    onUpload={onUpload}
                    value={pageBanner.src}
                  />
                  <div className="sbe-adw-banner-actions">
                    {ownMedia ? (
                      <button
                        className="sbe-btn"
                        onClick={() => setPageBanner(null)}
                        type="button"
                      >
                        Usar o banner padrão nesta página
                      </button>
                    ) : null}
                    {same ? (
                      <button
                        className="sbe-btn"
                        onClick={() => setSwapping("")}
                        type="button"
                      >
                        Fechar
                      </button>
                    ) : null}
                  </div>
                </>
              ) : (
                <div className="sbe-adw-banner-actions">
                  <span>
                    {ownMedia
                      ? "Esta página tem um banner próprio."
                      : "Esta página usa o banner de todas."}
                  </span>
                  <button
                    className="sbe-btn"
                    onClick={() => setSwapping(current)}
                    type="button"
                  >
                    Trocar o banner desta página
                  </button>
                  {ownMedia ? (
                    <button
                      className="sbe-btn"
                      onClick={() => setPageBanner(null)}
                      type="button"
                    >
                      Voltar ao banner de todas
                    </button>
                  ) : null}
                </div>
              )}
            </div>
          )}
          <AdPreview
            ad={{ frame: pageBanner.frame, link, src: pageBanner.src }}
            path={placePath(site, current) ?? "/"}
            position={inPosts ? position : placeOf(current)}
            site={site}
          />
        </div>
      ) : null}

      {error ? <p className="sbe-error">{error}</p> : null}

      <footer className="sbe-adw-foot">
        <button className="sbe-btn" onClick={onCancel} type="button">
          Cancelar
        </button>
        <span />
        {step > 0 && !(step === 3 && at > 0) ? (
          <button
            className="sbe-btn"
            onClick={() => go(step - 1)}
            type="button"
          >
            ← Voltar
          </button>
        ) : null}
        {step === 3 && at > 0 ? (
          <button
            className="sbe-btn"
            onClick={() => setAt(i => i - 1)}
            type="button"
          >
            ← Página anterior
          </button>
        ) : null}
        {step === 3 && !inPosts && shown.length > 1 ? (
          <button
            className="sbe-btn"
            onClick={() => dropPlace(current)}
            type="button"
          >
            Não mostrar nesta página
          </button>
        ) : null}
        {step < 3 ? (
          <button
            className="sbe-btn dark"
            onClick={() => go(step + 1)}
            type="button"
          >
            Próximo →
          </button>
        ) : at < shown.length - 1 ? (
          <button
            className="sbe-btn dark"
            onClick={() => setAt(i => i + 1)}
            type="button"
          >
            Aprovar e ver a próxima →
          </button>
        ) : (
          <button className="sbe-btn dark" onClick={save} type="button">
            <Icon name="check" size={14} />
            {editing ? `Salvar ${name}` : `Criar ${name}`}
          </button>
        )}
      </footer>
    </div>
  );
}

/** Cartão de um formato: a página desenhada com o lugar do anúncio, o formato na proporção e o tamanho. */
function FormatCard({
  info,
  on,
  onPick,
  site,
}: {
  info: AdPositionInfo;
  on: boolean;
  onPick: () => void;
  site: Site;
}) {
  const spec = positionSpec(site, info.key);
  return (
    <button
      aria-pressed={on}
      className={on ? "sbe-adw-format on" : "sbe-adw-format"}
      onClick={onPick}
      type="button"
    >
      <span aria-hidden="true" className={`sbe-adw-map at-${info.key}`}>
        <i className="head" />
        <i className="slot" />
        <i className="l1" />
        <i className="l2" />
        <i className="l3" />
      </span>
      <span
        aria-hidden="true"
        className="sbe-adw-shape"
        style={{ aspectRatio: `${spec.w} / ${spec.h}` } as CSSProperties}
      />
      <b>{info.name}</b>
      <small>
        {spec.w} × {spec.h} px · {info.where}
      </small>
    </button>
  );
}

/** A página com o anúncio novo no lugar dele, rolada até ele e contornado (avisa se a página não tem esse espaço). */
function AdPreview({
  ad,
  path,
  position,
  site,
}: {
  ad: { frame?: AdFrame; link: string; src: string };
  path: string;
  position: AdPosition;
  site: Site;
}) {
  const [device, setDevice] = useState<Device>("desktop");
  const wrapRef = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);
  /** `missing`: a página não tem o espaço; `hidden`: tem, mas o navegador esconde (bloqueador de anúncios). */
  const [state, setState] = useState<"hidden" | "missing" | "ok">("ok");
  const shownSite = useMemo(
    () => previewSite(site, position, ad),
    [site, position, ad.src, ad.link, ad.frame]
  );

  useLayoutEffect(() => {
    const el = wrapRef.current;
    if (!el) return;
    const measure = () => setWidth(el.clientWidth);
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const devW = DEVICES[device].width;
  const zoom = width ? Math.min(1, width / devW) : 0;

  /** O espaço desta posição na página (o primeiro visível, com mídia). */
  const findSlot = (): HTMLElement | null => {
    const wrap = wrapRef.current;
    if (!wrap) return null;
    for (const el of wrap.querySelectorAll<HTMLElement>(
      `.sb-ad[data-ad-key="${position}"]`
    ))
      if (!el.querySelector(".sb-ad-ph") && el.getClientRects().length)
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
              `.sb-ad[data-ad-key="${position}"]:not(:has(.sb-ad-ph))`
            )
          ? "hidden"
          : "missing"
    );
    if (!(wrap && slot)) return;
    const top =
      slot.getBoundingClientRect().top -
      wrap.getBoundingClientRect().top +
      wrap.scrollTop;
    wrap.scrollTo({
      behavior: smooth ? "smooth" : "auto",
      top: Math.max(0, top - 60),
    });
  };

  // Depois de desenhar: rola até o anúncio e avisa se a página não tem esse espaço. As imagens de cima carregam
  // depois e empurram o anúncio para baixo: rola de novo algumas vezes, até a pessoa rolar por conta própria.
  // biome-ignore lint/correctness/useExhaustiveDependencies: mede de novo ao trocar a página, a posição ou o aparelho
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
  }, [path, position, device, zoom > 0]);

  return (
    <div className="sbe-adw-preview">
      <div className="sbe-post-live-head">
        <span className="sbe-adw-note">
          {state === "missing"
            ? "Esta página não tem esse espaço de anúncio: troque a posição acima ou tire a página."
            : state === "hidden"
              ? "O espaço existe nesta página, mas o seu navegador está escondendo: quase sempre é um bloqueador de anúncios (uBlock, AdBlock, Brave, Opera…). Desligue-o para atlashosting.com.br e veja de novo; no site, quem não usa bloqueador vê o anúncio."
              : "O anúncio novo aparece contornado."}
          {state !== "ok" ? null : (
            <button
              className="sbe-adw-goto"
              onClick={() => goToSlot(true)}
              type="button"
            >
              Ir até o anúncio
            </button>
          )}
        </span>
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
      <div
        className="sbe-post-live sbe-adw-live"
        onClickCapture={e => e.preventDefault()}
        ref={wrapRef}
      >
        <style>{`.sbe-adw-live .sb-ad[data-ad-key="${position}"]{outline:3px solid #6a5ad8;outline-offset:4px;border-radius:4px}`}</style>
        {zoom ? (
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
        ) : null}
      </div>
    </div>
  );
}
