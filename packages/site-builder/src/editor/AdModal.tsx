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
  onTurnOn,
  onUpload,
  scope,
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
  onTurnOn: () => void;
  onUpload?: (file: File) => Promise<string>;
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
              {kinds && onKind ? (
                <div className="sbe-adm-kinds">
                  <span>Posição</span>
                  <div>
                    {kinds.map(k => (
                      <button
                        className={k === kind ? "on" : ""}
                        key={k}
                        onClick={() => onKind(k)}
                        type="button"
                      >
                        {AD_NAMES[k]}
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
            <section
              aria-label="Prévia do anúncio"
              className="sbe-post-preview"
            >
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
