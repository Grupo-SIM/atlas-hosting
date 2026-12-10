"use client";

import { useState } from "react";
import {
  CHANNEL_VIDEO_KINDS,
  type ChannelVideoKind,
} from "../blocks/channel-videos.js";
import { newBlockId } from "../blocks/registry.js";
import type { Site } from "../model/index.js";
import { Tip } from "./fields.js";
import { hubVideosPlaces, setHubVideosAuto } from "./hub-videos-places.js";
import { Icon } from "./icons.js";
import {
  readVideoBot,
  readVideoChannel,
  type VideoBot,
  type VideoBotRule,
  writeVideoBot,
} from "./video-bot.js";
import type { VideoPlaceOptions } from "./video-places.js";

const KIND_ONE: Record<ChannelVideoKind, string> = {
  lives: "live nova",
  shorts: "Short novo",
  videos: "vídeo novo",
};

const when = (iso: string) => {
  const d = new Date(iso);
  return Number.isNaN(d.getTime())
    ? ""
    : d.toLocaleString("pt-BR", {
        day: "2-digit",
        hour: "2-digit",
        minute: "2-digit",
        month: "2-digit",
      });
};

/**
 * Aba "Automático (robô)" do botão "Vídeos": regras do tipo "todo vídeo novo do canal vira notícia em destaque na aba
 * X, publicada direto ou em rascunho". As regras ficam no site (`theme.videoBot`); o Atlas confere o canal a cada 30
 * minutos e aplica (`runVideoBot`).
 */
export function VideoBotPanel({
  channelName,
  hasChannel,
  onApply,
  options,
  site,
}: {
  channelName: string;
  hasChannel: boolean;
  onApply: (site: Site, label: string) => void;
  options: VideoPlaceOptions;
  site: Site;
}) {
  const bot = readVideoBot(site.theme);
  const cats = options.posts.filter(p => p.value.startsWith("cat:"));
  const catName = (target: string) =>
    cats.find(c => c.value === target)?.label ?? "aba removida";

  const [kind, setKind] = useState<ChannelVideoKind>("videos");
  const [layout, setLayout] = useState<"full" | "small">("full");
  const [target, setTarget] = useState(cats[0]?.value ?? "");
  const [status, setStatus] = useState<"draft" | "published">("draft");
  const [withText, setWithText] = useState(true);

  const save = (next: VideoBot, label: string) =>
    onApply(writeVideoBot(site, next), label);

  // Blocos de vídeo de cada página ("Vídeos em alta" e os de qualquer template): automático ou manual, um a um ou
  // todos de uma vez.
  const hubs = hubVideosPlaces(site);
  const setHubs = (ids: string[], on: boolean) => {
    const one = hubs.find(h => h.blockId === ids[0]);
    onApply(
      setHubVideosAuto(site, ids, on, readVideoChannel(site.theme)),
      one && ids.length === 1
        ? `${one.label} · ${on ? "automático" : "manual"}`
        : `Blocos de vídeo · todos ${on ? "automáticos" : "manuais"}`
    );
  };
  const patchRule = (id: string, patch: Partial<VideoBotRule>, label: string) =>
    save(
      {
        ...bot,
        rules: bot.rules.map(r => (r.id === id ? { ...r, ...patch } : r)),
      },
      label
    );

  const addRule = () => {
    if (!target) return;
    const rule: VideoBotRule = {
      id: `regra-${newBlockId()}`,
      kind,
      layout,
      on: true,
      since: new Date().toISOString(),
      status,
      target,
      withText,
    };
    save(
      { ...bot, rules: [...bot.rules, rule] },
      "Vídeos · nova regra do robô"
    );
  };

  const sentence = (r: VideoBotRule) => (
    <>
      {r.kind === "lives" ? "Toda" : "Todo"} <b>{KIND_ONE[r.kind]}</b> do canal
      vira <b>notícia {r.layout === "full" ? "em destaque" : "na lista"}</b> em{" "}
      <b>{catName(r.target)}</b>,{" "}
      {r.status === "published" ? (
        <b>publicada direto</b>
      ) : (
        <b>em rascunho para você revisar</b>
      )}
      .
    </>
  );

  const chip = (
    on: boolean,
    label: string,
    onClick: () => void,
    key: string
  ) => (
    <button
      aria-pressed={on}
      className={on ? "sbe-vd-chip on" : "sbe-vd-chip"}
      key={key}
      onClick={onClick}
      type="button"
    >
      {label}
    </button>
  );

  return (
    <div className="sbe-vd-bot">
      <div className="sbe-post-form sbe-vid-pick">
        <div className="sbe-vd-step">
          <span>
            <Icon name="sparkles" size={14} />
          </span>
          <div>
            <b>Robô de vídeos</b>
            <small>
              {hasChannel ? (
                <>
                  Confere o canal <b>{channelName}</b> a cada 30 minutos e
                  coloca sozinho os vídeos novos no site.
                </>
              ) : (
                "Informe o canal do YouTube do site na aba “Colocar agora” para ligar o robô."
              )}
            </small>
          </div>
        </div>

        <ul className="sbe-vd-howto">
          <li>
            Só entram os vídeos publicados <b>depois</b> que a regra é criada —
            o que já está no canal não é importado.
          </li>
          <li>
            Cada vídeo entra uma vez só: se você apagar a notícia, ele não
            volta.
          </li>
          <li>
            As notícias do robô aparecem com o selo <b>Robô</b> na lista de
            posts.
          </li>
          <li>
            Regra “publicada direto” republica o site sozinha; “rascunho” espera
            você publicar.
          </li>
        </ul>

        <b className="sbe-vd-h">
          Regras {bot.rules.length ? `(${bot.rules.length})` : ""}
        </b>
        {bot.rules.length ? (
          <ul className="sbe-vd-rules">
            {bot.rules.map(r => (
              <li className={r.on ? "" : "off"} key={r.id}>
                <p>{sentence(r)}</p>
                <small>Criada em {when(r.since)}</small>
                <div className="sbe-row">
                  <button
                    className="sbe-btn"
                    onClick={() =>
                      patchRule(
                        r.id,
                        { on: !r.on },
                        r.on ? "Vídeos · robô pausado" : "Vídeos · robô ligado"
                      )
                    }
                    type="button"
                  >
                    {r.on ? "Pausar" : "Ligar"}
                  </button>
                  <button
                    className="sbe-btn"
                    onClick={() =>
                      patchRule(
                        r.id,
                        {
                          status:
                            r.status === "published" ? "draft" : "published",
                        },
                        "Vídeos · regra do robô"
                      )
                    }
                    type="button"
                  >
                    {r.status === "published"
                      ? "Passar a rascunho"
                      : "Passar a publicar direto"}
                  </button>
                  <button
                    className="sbe-btn danger"
                    onClick={() =>
                      save(
                        { ...bot, rules: bot.rules.filter(x => x.id !== r.id) },
                        "Vídeos · regra do robô removida"
                      )
                    }
                    type="button"
                  >
                    Remover
                  </button>
                </div>
                {r.on ? null : <em className="sbe-vd-paused">Pausada</em>}
              </li>
            ))}
          </ul>
        ) : (
          <div className="sbe-vd-nopick">
            <Icon name="sparkles" size={16} />
            Nenhuma regra ainda. Crie a primeira ao lado.
          </div>
        )}

        {bot.last ? (
          <div className="sbe-vd-last">
            <b>Última novidade · {when(bot.last.at)}</b>
            {bot.last.added.length ? (
              <ul>
                {bot.last.added.map((t, i) => (
                  // biome-ignore lint/suspicious/noArrayIndexKey: lista fixa
                  <li key={i}>{t}</li>
                ))}
              </ul>
            ) : null}
            {bot.last.error ? (
              <small className="sbe-error">{bot.last.error}</small>
            ) : null}
          </div>
        ) : null}

        {hubs.length ? (
          <section className="sbe-vd-hubs">
            <b className="sbe-vd-h">Blocos de vídeo das páginas</b>
            <Tip
              items={[
                "Cada bloco de vídeo escolhe: automático (os últimos vídeos do canal do YouTube entram sozinhos) ou manual (os links que você colou).",
                "Ao ligar um bloco sem canal, ele usa o canal do site (o da aba Colocar agora).",
                "Os detalhes de cada um (canal, vídeos, Shorts ou lives) ficam no painel da direita, com o bloco selecionado.",
              ]}
            />
            <div className="sbe-row">
              <button
                className="sbe-btn"
                onClick={() => setHubs([], true)}
                type="button"
              >
                Todos automáticos
              </button>
              <button
                className="sbe-btn"
                onClick={() => setHubs([], false)}
                type="button"
              >
                Todos manuais
              </button>
            </div>
            <ul>
              {hubs.map(h => (
                <li key={h.blockId}>
                  <span>
                    <b>{h.where}</b>
                    <small>{h.label}</small>
                    <small>
                      {h.auto
                        ? h.channel
                          ? `Automático · ${h.channel}`
                          : "Automático · falta o canal"
                        : "Manual · links colados"}
                    </small>
                  </span>
                  <button
                    aria-checked={h.auto}
                    aria-label={`Automático em ${h.where}`}
                    className={h.auto ? "sbe-toggle on" : "sbe-toggle"}
                    onClick={() => setHubs([h.blockId], !h.auto)}
                    role="switch"
                    type="button"
                  >
                    <span />
                  </button>
                </li>
              ))}
            </ul>
          </section>
        ) : null}
      </div>

      <section
        aria-label="Nova regra"
        className="sbe-post-preview sbe-vid-side"
      >
        <div className="sbe-vd-step">
          <span>
            <Icon name="plus" size={14} />
          </span>
          <div>
            <b>Nova regra</b>
            <small>Escolha o que o robô faz quando sair vídeo novo.</small>
          </div>
        </div>

        {!cats.length ? (
          <div className="sbe-vid-warn">
            O robô cria notícias dentro de uma aba (categoria). Este site ainda
            não tem categorias: crie uma em Páginas → Categorias.
          </div>
        ) : (
          <>
            <div className="sbe-vd-opts">
              <b>Quando sair…</b>
              <div className="sbe-vd-chips">
                {CHANNEL_VIDEO_KINDS.map(k =>
                  chip(
                    kind === k.value,
                    KIND_ONE[k.value].replace(/^./, c => c.toUpperCase()),
                    () => setKind(k.value),
                    k.value
                  )
                )}
              </div>
            </div>
            <div className="sbe-vd-opts">
              <b>…vira notícia</b>
              <div className="sbe-vd-chips">
                {chip(
                  layout === "full",
                  "Em destaque",
                  () => setLayout("full"),
                  "full"
                )}
                {options.front
                  ? chip(
                      layout === "small",
                      "Na lista",
                      () => setLayout("small"),
                      "small"
                    )
                  : null}
              </div>
              <b>na aba</b>
              <div className="sbe-vd-chips">
                {cats.map(c =>
                  chip(
                    target === c.value,
                    c.label,
                    () => setTarget(c.value),
                    c.value
                  )
                )}
              </div>
            </div>
            <div className="sbe-vd-opts">
              <b>E aí…</b>
              <div className="sbe-vd-choice">
                <button
                  aria-pressed={status === "draft"}
                  className={status === "draft" ? "on" : ""}
                  onClick={() => setStatus("draft")}
                  type="button"
                >
                  <strong>Deixa em rascunho</strong>
                  <small>
                    Você revisa e publica. Nada vai ao ar sem você ver.
                  </small>
                </button>
                <button
                  aria-pressed={status === "published"}
                  className={status === "published" ? "on" : ""}
                  onClick={() => setStatus("published")}
                  type="button"
                >
                  <strong>Publica direto</strong>
                  <small>
                    A notícia vai ao ar sozinha, e o site é republicado.
                  </small>
                </button>
              </div>
              <label className="sbe-check">
                <input
                  checked={withText}
                  onChange={e => setWithText(e.target.checked)}
                  type="checkbox"
                />
                Usar a descrição do vídeo como texto da notícia
              </label>
            </div>
            <div className="sbe-vd-preview">
              {sentence({
                id: "",
                kind,
                layout,
                on: true,
                since: "",
                status,
                target,
                withText,
              })}
            </div>
            <button
              className="sbe-btn dark"
              disabled={!hasChannel || !target}
              onClick={addRule}
              type="button"
            >
              Criar regra
            </button>
          </>
        )}
      </section>
    </div>
  );
}
