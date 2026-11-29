"use client";

import { useState } from "react";
import {
  AD_NAMES,
  type AdItem,
  type AdKey,
  type AdSpec,
  adItemFields,
  adEmbed,
  adEmbedThumb,
  isVideoUrl,
} from "../blocks/ads.js";
import type { FieldDef } from "../blocks/types.js";
import type { Site } from "../model/index.js";
import { ratioLabel } from "./ad-crop.js";
import { FieldInput, Tip } from "./fields.js";
import { Icon } from "./icons.js";
import { Modal } from "./Modal.js";
import { PostAdsPanel } from "./PostAdsPanel.js";

export interface AdValues {
  items: AdItem[];
  link: string;
  seconds: number;
}

/**
 * Modal do anúncio (igual ao de novo post): a mídia (imagens e vídeos), o link e o tempo de cada imagem de um
 * espaço de anúncio, com a prévia no formato do espaço. As mudanças valem na hora, como no painel.
 */
export function AdModal({
  adsOn,
  container,
  initialTab,
  kind,
  kinds,
  onChange,
  onClose,
  onKind,
  onSideCount,
  onSite,
  onTurnOn,
  onUpload,
  places,
  previews,
  scope,
  sideCount,
  site,
  spec,
  title,
  values,
}: {
  /** Anúncios ligados no site (`theme.ads`). Desligados, o espaço não aparece no site publicado. */
  adsOn: boolean;
  container?: HTMLElement | null;
  /** Abre direto numa aba (clique num anúncio de dentro do post: "Dentro dos posts"). */
  initialTab?: "posts" | "spaces";
  kind?: AdKey;
  /** Posições para escolher no próprio modal (aberto pelo botão "Anúncios"); sem isso, só a clicada. */
  kinds?: readonly AdKey[];
  onChange: (patch: Partial<AdValues>) => void;
  onClose: () => void;
  onKind?: (kind: AdKey) => void;
  /** Quantos anúncios na lateral direita (só quando o template deixa escolher para o site inteiro). */
  onSideCount?: (count: 1 | 2 | 3) => void;
  /** Grava uma mudança do site inteiro (aba "Dentro dos posts"). Sem isso a aba não aparece. */
  onSite?: (next: Site, label: string, key: string) => void;
  onTurnOn: () => void;
  onUpload?: (file: File) => Promise<string>;
  /** Onde cada mídia pode aparecer (páginas, posts, categorias): só nos anúncios do site inteiro. */
  places?: { label: string; value: string }[];
  /** Primeira mídia de cada posição, para a página de exemplo mostrar o que já está em cada espaço. */
  previews?: Partial<Record<AdKey, string>>;
  sideCount?: 1 | 2 | 3;
  /** O site (aba "Dentro dos posts": a regra dos anúncios no texto dos posts e a prévia de um post). */
  site?: Site;
  /** "global" = o anúncio da posição (todas as páginas); "block" = mídia só deste espaço. */
  scope: "block" | "global";
  spec: AdSpec;
  title: string;
  values: AdValues;
}) {
  const first = values.items.find(i => i.src.trim())?.src.trim() ?? "";
  // Abas: os espaços do site (topo, lateral) ou os anúncios dentro do texto dos posts.
  const [tab, setTab] = useState<"posts" | "spaces">(initialTab ?? "spaces");
  const withPosts = Boolean(site && onSite && scope === "global");
  // Cada mídia: o arquivo, o link dela e (anúncio do site inteiro) as páginas onde aparece.
  const itemFields: FieldDef[] = [
    ...adItemFields,
    {
      key: "link",
      kind: "url",
      label: "Link desta mídia (vazio = o link padrão, abaixo)",
    },
    ...(scope === "global" && places?.length
      ? [
          {
            allLabel: "Todas as páginas",
            help: "Marque só as páginas onde esta mídia deve aparecer. Numa página sem nenhuma mídia marcada, o espaço some.",
            key: "pages",
            kind: "checklist" as const,
            label: "Onde aparece",
            options: places,
          },
        ]
      : []),
  ];
  return (
    <Modal
      area={container}
      className="sbe-postdialog sbe-admodal"
      label={title}
      onClose={onClose}
    >
      {({ close }) => (
        <>
          <header>
            <div>
              <h3>
                {tab === "posts" ? "Anúncios dentro dos posts" : title}
              </h3>
              <p>
                {tab === "posts"
                  ? "Quantos anúncios entram no texto dos posts e onde: para todos os posts, alguns ou um só."
                  : scope === "global"
                    ? "Cada mídia escolhe onde aparece: em todas as páginas ou só nas que você marcar."
                    : "Mídia só deste espaço."}
              </p>
              {withPosts ? (
                <div className="sbe-tabs2 sbe-adm-tabs">
                  <button
                    aria-pressed={tab === "spaces"}
                    className={tab === "spaces" ? "on" : ""}
                    onClick={() => setTab("spaces")}
                    type="button"
                  >
                    Espaços do site
                  </button>
                  <button
                    aria-pressed={tab === "posts"}
                    className={tab === "posts" ? "on" : ""}
                    onClick={() => setTab("posts")}
                    type="button"
                  >
                    Dentro dos posts
                  </button>
                </div>
              ) : null}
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
          {tab === "posts" && site && onSite ? (
            <div className="body">
              <PostAdsPanel
                adsOn={adsOn}
                onSite={onSite}
                onTurnOn={onTurnOn}
                onUpload={onUpload}
                site={site}
              />
            </div>
          ) : (
          <div className="body">
            <div className="sbe-post-form">
              {onSideCount && sideCount ? (
                <div className="sbe-adm-kinds">
                  <span>Anúncios na lateral direita (todas as páginas)</span>
                  <div>
                    {([1, 2, 3] as const).map(n => (
                      <button
                        className={n === sideCount ? "on" : ""}
                        key={n}
                        onClick={() => onSideCount(n)}
                        type="button"
                      >
                        {n === 1 ? "1 anúncio" : `${n} anúncios`}
                      </button>
                    ))}
                  </div>
                </div>
              ) : null}
              {adsOn ? null : (
                <div className="sbe-adm-off">
                  <span>
                    Anúncios desligados: este espaço não aparece no site.
                  </span>
                  <button className="sbe-btn" onClick={onTurnOn} type="button">
                    Ligar anúncios
                  </button>
                </div>
              )}
              <div className="sbe-adm-fields" key={kind}>
                <FieldInput
                  adSpec={spec}
                  field={{
                    itemFields,
                    key: "items",
                    kind: "list",
                    label: "Imagens e vídeos (passam um depois do outro)",
                  }}
                  onChange={v => onChange({ items: v as AdValues["items"] })}
                  onUpload={onUpload}
                  value={values.items}
                />
                <FieldInput
                  field={{
                    key: "link",
                    kind: "url",
                    label: "Link padrão ao clicar (para as mídias sem link próprio)",
                  }}
                  onChange={v => onChange({ link: String(v ?? "") })}
                  value={values.link}
                />
                <FieldInput
                  field={{
                    key: "seconds",
                    kind: "number",
                    label: "Segundos por imagem",
                  }}
                  onChange={v => onChange({ seconds: Number(v) || 6 })}
                  value={values.seconds}
                />
              </div>
            </div>
            <section
              aria-label="Prévia do anúncio"
              className="sbe-post-preview"
            >
              {kinds && onKind ? (
                <>
                  <b>Onde ficam os anúncios · clique para escolher</b>
                  <AdMap
                    current={kind}
                    kinds={kinds}
                    onKind={onKind}
                    previews={
                      kind ? { ...previews, [kind]: first } : (previews ?? {})
                    }
                    sideCount={sideCount ?? 1}
                  />
                </>
              ) : null}
              <Tip
                items={[
                  `Tamanho ideal: ${spec.w} × ${spec.h} px (${ratioLabel(spec.w, spec.h)})`,
                  ...(spec.note ? [spec.note] : []),
                  "O que passar das bordas é cortado, a partir do centro.",
                  values.items.length > 1
                    ? `${values.items.length} mídias: cada imagem fica ${values.seconds || 6} s; vídeo passa até o fim.`
                    : "Com mais de uma mídia, elas passam uma depois da outra.",
                ]}
                label="Tamanho e formato"
              />
            </section>
          </div>
          )}
          <footer>
            <button className="sbe-btn dark" onClick={close} type="button">
              Concluir
            </button>
          </footer>
        </>
      )}
    </Modal>
  );
}

const SHORT: Record<AdKey, string> = {
  banner: "Topo",
  side: "Lateral 1º",
  side2: "Lateral 2º",
  side3: "Lateral 3º",
};

/**
 * Página de exemplo só com os espaços de anúncio: o topo (faixa larga) e a coluna da direita com a quantidade
 * escolhida. Cada espaço mostra a mídia que já tem e, ao clicar, passa a ser o anúncio editado no modal.
 */
function AdMap({
  current,
  kinds,
  onKind,
  previews,
  sideCount,
}: {
  current?: AdKey;
  kinds: readonly AdKey[];
  onKind: (kind: AdKey) => void;
  previews: Partial<Record<AdKey, string>>;
  sideCount: 1 | 2 | 3;
}) {
  const side = (["side", "side2", "side3"] as const)
    .slice(0, sideCount)
    .filter(k => kinds.includes(k));
  const slot = (k: AdKey) => {
    const src = previews[k];
    return (
      <button
        aria-label={AD_NAMES[k]}
        aria-pressed={k === current}
        className={k === current ? "sbe-admap-slot on" : "sbe-admap-slot"}
        key={k}
        onClick={() => onKind(k)}
        title={AD_NAMES[k]}
        type="button"
      >
        {src ? (
          isVideoUrl(src) ? (
            <video muted playsInline preload="metadata" src={`${src}#t=0.1`} />
          ) : adEmbed(src) ? (
            adEmbedThumb(src) ? (
              <img alt="" src={adEmbedThumb(src) ?? ""} />
            ) : null
          ) : (
            <img alt="" src={src} />
          )
        ) : null}
        <span>{SHORT[k]}</span>
      </button>
    );
  };
  return (
    <div className="sbe-admap">
      <div className="sbe-admap-head" />
      {kinds.includes("banner") ? (
        <div className="sbe-admap-banner">{slot("banner")}</div>
      ) : null}
      <div className="sbe-admap-body">
        <div className="sbe-admap-content">
          {[92, 70, 84, 60, 88, 74, 66].map((w, i) => (
            // biome-ignore lint/suspicious/noArrayIndexKey: linhas fixas de enfeite
            <i key={i} style={{ width: `${w}%` }} />
          ))}
        </div>
        {side.length ? (
          <div className={`sbe-admap-side n${side.length}`}>
            {side.map(slot)}
          </div>
        ) : null}
      </div>
    </div>
  );
}
