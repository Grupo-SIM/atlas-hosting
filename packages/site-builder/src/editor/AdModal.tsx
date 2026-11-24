"use client";

import {
  AD_NAMES,
  type AdKey,
  type AdSpec,
  adItemFields,
  isVideoUrl,
} from "../blocks/ads.js";
import { ratioLabel } from "./ad-crop.js";
import { FieldInput, Tip } from "./fields.js";
import { Modal } from "./Modal.js";

export interface AdValues {
  items: { src: string }[];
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
  kind,
  kinds,
  onChange,
  onClose,
  onKind,
  onSideCount,
  onTurnOn,
  onUpload,
  previews,
  scope,
  sideCount,
  spec,
  title,
  values,
}: {
  /** Anúncios ligados no site (`theme.ads`). Desligados, o espaço não aparece no site publicado. */
  adsOn: boolean;
  container?: HTMLElement | null;
  kind?: AdKey;
  /** Posições para escolher no próprio modal (aberto pelo botão "Anúncios"); sem isso, só a clicada. */
  kinds?: readonly AdKey[];
  onChange: (patch: Partial<AdValues>) => void;
  onClose: () => void;
  onKind?: (kind: AdKey) => void;
  /** Quantos anúncios na lateral direita (só quando o template deixa escolher para o site inteiro). */
  onSideCount?: (count: 1 | 2 | 3) => void;
  onTurnOn: () => void;
  onUpload?: (file: File) => Promise<string>;
  /** Primeira mídia de cada posição, para a página de exemplo mostrar o que já está em cada espaço. */
  previews?: Partial<Record<AdKey, string>>;
  sideCount?: 1 | 2 | 3;
  /** "global" = o anúncio da posição (todas as páginas); "block" = mídia só deste espaço. */
  scope: "block" | "global";
  spec: AdSpec;
  title: string;
  values: AdValues;
}) {
  const first = values.items.find(i => i.src.trim())?.src.trim() ?? "";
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
              <h3>{title}</h3>
              <p>
                {scope === "global"
                  ? "Vale para todos os anúncios desta posição, em todas as páginas."
                  : "Mídia só deste espaço."}
              </p>
            </div>
          </header>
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
                    itemFields: adItemFields,
                    key: "items",
                    kind: "list",
                    label: "Imagens e vídeos (passam um depois do outro)",
                  }}
                  onChange={v => onChange({ items: v as AdValues["items"] })}
                  onUpload={onUpload}
                  value={values.items}
                />
                <FieldInput
                  field={{ key: "link", kind: "url", label: "Link ao clicar" }}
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
                    previews={previews ?? {}}
                    sideCount={sideCount ?? 1}
                  />
                </>
              ) : null}
              <b>Prévia no espaço</b>
              <div
                className="sbe-adm-slot"
                style={{ aspectRatio: `${spec.w} / ${spec.h}` }}
              >
                {first ? (
                  isVideoUrl(first) ? (
                    <video autoPlay loop muted playsInline src={first} />
                  ) : (
                    <img alt="" src={first} />
                  )
                ) : (
                  <span>A mídia aparece aqui</span>
                )}
              </div>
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
