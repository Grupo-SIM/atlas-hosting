"use client";

import { useState } from "react";
import {
  AD_NAMES,
  type AdItem,
  type AdKey,
  type AdSpec,
  adEmbed,
  adEmbedThumb,
  adItemFields,
  isVideoUrl,
} from "../blocks/ads.js";
import type { FieldDef } from "../blocks/types.js";
import type { Site } from "../model/index.js";
import { AdWizard } from "./AdWizard.js";
import { ratioLabel } from "./ad-crop.js";
import {
  type AdEntry,
  fixedSlotCount,
  listAds,
  nameAd,
  nextAdName,
  positionInfo,
  removeAd,
  wizardPlaces,
} from "./ad-wizard.js";
import { FieldInput, Tip } from "./fields.js";
import { Icon } from "./icons.js";
import { Modal } from "./Modal.js";
import { PostAdsPanel } from "./PostAdsPanel.js";
import { setTheme } from "./site-ops.js";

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
  fixed,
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
  /** Espaço clicado na página: mostra o rodízio (vazio) ou um anúncio fixo ("Anúncio 1"…). */
  fixed?: { onChange: (name: string) => void; value: string };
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
  // Assistente "Criar anúncio" (formato → imagem e link → páginas → prévia): aberto, criando ou alterando um.
  const [wizard, setWizard] = useState<{
    editing?: AdEntry;
    name: string;
  } | null>(null);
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
              <h3>{tab === "posts" ? "Anúncios dentro dos posts" : title}</h3>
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
          {wizard && site && onSite ? (
            <div className="body sbe-adw-wrap">
              <AdWizard
                editing={wizard.editing}
                name={wizard.name}
                onCancel={() => setWizard(null)}
                onSave={(adsConfig, name) => {
                  onSite(
                    setTheme(site, { ads: "on", adsConfig }),
                    `${wizard.editing ? "Alterou" : "Criou"} · ${name}`,
                    `ad-wizard:${name}`
                  );
                  setWizard(null);
                }}
                onUpload={onUpload}
                site={site}
              />
            </div>
          ) : tab === "posts" && site && onSite ? (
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
                {fixed && site ? (
                  <FixedPicker fixed={fixed} site={site} />
                ) : null}
                {withPosts && site && onSite ? (
                  <AdList
                    hint={!fixed}
                    onCreate={() => setWizard({ name: nextAdName(site) })}
                    onEdit={entry =>
                      setWizard({
                        editing: entry,
                        // Anúncio antigo, sem nome: ao salvar pelo assistente, ganha o próximo número.
                        name: /^Anúncio \d+$/.test(entry.name)
                          ? entry.name
                          : nextAdName(site),
                      })
                    }
                    onName={entry => {
                      const name = nextAdName(site);
                      onSite(
                        setTheme(site, {
                          adsConfig: nameAd(site, entry, name),
                        }),
                        `Numerou · ${name}`,
                        `ad-name:${name}`
                      );
                    }}
                    onRemove={entry =>
                      onSite(
                        setTheme(site, { adsConfig: removeAd(site, entry) }),
                        `Removeu · ${entry.name}`,
                        `ad-remove:${entry.name}`
                      )
                    }
                    site={site}
                  />
                ) : null}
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
                    <button
                      className="sbe-btn"
                      onClick={onTurnOn}
                      type="button"
                    >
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
                      label:
                        "Link padrão ao clicar (para as mídias sem link próprio)",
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
          {wizard ? null : (
            <footer>
              <button className="sbe-btn dark" onClick={close} type="button">
                Concluir
              </button>
            </footer>
          )}
        </>
      )}
    </Modal>
  );
}

/**
 * "Este espaço mostra": o rodízio de todos os anúncios da posição ou um anúncio fixo. Todo espaço marcado com o
 * "Anúncio 1" mostra o mesmo: alterar o Anúncio 1 (lista abaixo, "Alterar") muda todos eles.
 */
function FixedPicker({
  fixed,
  site,
}: {
  fixed: { onChange: (name: string) => void; value: string };
  site: Site;
}) {
  const names = listAds(site)
    .map(e => e.name)
    .filter(n => /^Anúncio \d+$/.test(n));
  const options = [
    "",
    ...names,
    ...(fixed.value && !names.includes(fixed.value) ? [fixed.value] : []),
  ];
  return (
    <section className="sbe-adl sbe-adfix">
      <b>Este espaço mostra</b>
      <div className="sbe-adfix-opts">
        {options.map(n => (
          <button
            aria-pressed={fixed.value === n}
            className={fixed.value === n ? "on" : ""}
            key={n || "rodizio"}
            onClick={() => fixed.onChange(n)}
            type="button"
          >
            {n || "Rodízio (todos os anúncios da posição)"}
          </button>
        ))}
      </div>
      <small>
        {fixed.value
          ? `Todo espaço marcado com "${fixed.value}" mostra o mesmo anúncio, em qualquer página: mudar o ${fixed.value} (em "Alterar", na lista abaixo) muda todos eles.`
          : names.length
            ? "Os anúncios da posição passam um depois do outro. Escolha um anúncio para fixar só ele neste espaço."
            : 'Crie anúncios em "Criar anúncio" para fixar um deles neste espaço.'}
      </small>
    </section>
  );
}

/**
 * "Seus anúncios": cada anúncio criado (Anúncio 1, 2…) com a mídia, a posição e as páginas, e o botão do assistente.
 * As mídias de uma mesma posição passam uma depois da outra sozinhas.
 */
function AdList({
  hint,
  onCreate,
  onEdit,
  onName,
  onRemove,
  site,
}: {
  onCreate: () => void;
  /** Aberto pelo botão "Anúncios" (não por um espaço): diz onde escolher o anúncio de cada espaço. */
  hint?: boolean;
  onEdit: (entry: AdEntry) => void;
  onName: (entry: AdEntry) => void;
  onRemove: (entry: AdEntry) => void;
  site: Site;
}) {
  const ads = listAds(site);
  const places = wizardPlaces(site);
  const where = (entry: AdEntry) => {
    const pages = entry.parts.flatMap(p => p.item.pages ?? []);
    if (positionInfo(entry.parts[0]?.key ?? "banner").scope === "posts")
      return "dentro dos posts";
    if (entry.parts.some(p => !p.item.pages?.length)) return "todas as páginas";
    return pages
      .map(v => places.find(x => x.value === v)?.label ?? "")
      .filter(Boolean)
      .join(", ");
  };
  return (
    <section className="sbe-adl">
      <div className="sbe-adl-head">
        <b>Seus anúncios</b>
        <button className="sbe-btn dark" onClick={onCreate} type="button">
          <Icon name="plus" size={14} />
          Criar anúncio
        </button>
      </div>
      {ads.length === 0 ? (
        <p className="sbe-hint">
          Nenhum anúncio ainda. "Criar anúncio" leva passo a passo: formato,
          imagem e link, páginas e a prévia em cada página.
        </p>
      ) : (
        <ul>
          {ads.map(entry => {
            const src = entry.parts[0]?.item.src ?? "";
            return (
              <li key={entry.name}>
                <span className="sbe-adl-thumb">
                  {isVideoUrl(src) ? (
                    <video
                      muted
                      playsInline
                      preload="metadata"
                      src={`${src}#t=0.1`}
                    />
                  ) : adEmbed(src) ? (
                    adEmbedThumb(src) ? (
                      <img alt="" src={adEmbedThumb(src) ?? ""} />
                    ) : null
                  ) : (
                    <img alt="" src={src} />
                  )}
                </span>
                <span className="sbe-adl-text">
                  <b>{entry.name}</b>
                  <small>
                    {[
                      ...new Set(
                        entry.parts.map(p => positionInfo(p.key).name)
                      ),
                    ].join(" + ")}{" "}
                    · {where(entry)}
                    {fixedSlotCount(site, entry.name)
                      ? ` · fixo em ${fixedSlotCount(site, entry.name)} ${fixedSlotCount(site, entry.name) === 1 ? "espaço" : "espaços"}`
                      : ""}
                  </small>
                </span>
                {/^Anúncio \d+$/.test(entry.name) ? null : (
                  <button
                    className="sbe-btn"
                    onClick={() => onName(entry)}
                    title="Vira o próximo número (Anúncio 1, 2…), para poder fixar este anúncio num espaço da página"
                    type="button"
                  >
                    Dar número
                  </button>
                )}
                <button
                  className="sbe-btn"
                  onClick={() => onEdit(entry)}
                  type="button"
                >
                  Alterar
                </button>
                <button
                  aria-label={`Remover ${entry.name}`}
                  className="sbe-ibtn"
                  onClick={() => onRemove(entry)}
                  title={`Remover ${entry.name}`}
                  type="button"
                >
                  <Icon name="x" size={14} />
                </button>
              </li>
            );
          })}
        </ul>
      )}
      {hint && ads.some(e => /^Anúncio \d+$/.test(e.name)) ? (
        <p className="sbe-hint">
          Para escolher qual anúncio cada espaço mostra (Anúncio 1, 2, 3…),
          feche esta janela e clique no espaço de anúncio na página: aparece
          "Este espaço mostra".
        </p>
      ) : null}
    </section>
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
