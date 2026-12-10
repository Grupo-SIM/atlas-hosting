/**
 * Vídeo automático em qualquer bloco de vídeo: igual ao "Vídeos em alta" do Portal, o bloco pode mostrar o último
 * vídeo (ou os últimos) de um canal do YouTube — vídeos comuns, Shorts ou lives — em vez do link colado à mão.
 *
 * O bloco liga isso com `autoVideo` no `defineBlock`: o schema ganha as mesmas props do "Vídeos em alta" (`auto`,
 * `channel`, `count`, `feed`, `kind`), o painel ganha o switch, o campo do canal e o modal de detalhes, e o render
 * recebe as props com o vídeo do canal no lugar do manual (`withAutoVideos`). Os vídeos buscados ficam guardados no
 * bloco (`feed`): o site publicado usa estes, sem depender do YouTube. Quem busca é o editor (ao escolher o canal e a
 * cada 6 h) e a publicação.
 */
import { z } from "zod";
import { type HubVideosFeed, videoThumb } from "./hub-videos.js";
import type { FieldDef } from "./types.js";

/** Um vídeo guardado do canal. */
export type AutoFeedItem = HubVideosFeed["items"][number];

/**
 * Onde o vídeo do canal entra no bloco.
 * - Um vídeo (`url`): a prop do link recebe o vídeo mais recente; `cover` (opcional) recebe a capa dele.
 * - Lista (`list`): a lista recebe os últimos vídeos (até `count`, no máximo `max`), cada um montado por `item`.
 * `label` troca o nome do switch (ex.: num bloco em que o vídeo é só uma parte).
 */
export type AutoVideoSpec = { label?: string } & (
  | { cover?: string; url: string }
  | {
      item: (video: AutoFeedItem) => Record<string, unknown>;
      list: string;
      max: number;
    }
);

/** Máximo de vídeos guardados por bloco (o feed do canal traz 15). */
export const AUTO_FEED_MAX = 12;

const str = () => z.string().default("").catch("");

/** Props do automático, as mesmas do "Vídeos em alta" (ver `autoVideoShape`). */
export const AUTO_VIDEO_SHAPE = {
  /** "yes" = vídeo(s) do canal (`channel`/`kind`, guardados em `feed`); "no" = o link colado à mão. */
  auto: z.enum(["yes", "no"]).default("no").catch("no"),
  channel: z
    .object({ id: str(), input: str(), name: str() })
    .default({})
    .catch({ id: "", input: "", name: "" }),
  count: z.coerce.number().min(1).max(AUTO_FEED_MAX).default(6).catch(6),
  /** Últimos vídeos buscados do canal. */
  feed: z
    .object({
      at: str(),
      channel: str(),
      items: z
        .array(z.object({ image: str(), title: str(), url: str() }))
        .default([])
        .catch([]),
      kind: str(),
    })
    .default({})
    .catch({ at: "", channel: "", items: [], kind: "" }),
  kind: z.enum(["videos", "shorts", "lives"]).default("videos").catch("videos"),
};

/** Props do automático para o bloco: `count` só nas listas (num vídeo só, entra sempre o mais recente). */
export function autoVideoShape(spec: AutoVideoSpec) {
  if ("list" in spec) return AUTO_VIDEO_SHAPE;
  const { count: _count, ...single } = AUTO_VIDEO_SHAPE;
  return single;
}

const MANUAL = { equals: "no", key: "auto" };
const AUTO = { equals: "yes", key: "auto" };

const KIND_OPTIONS = [
  { label: "Vídeos do canal", value: "videos" },
  { label: "Shorts", value: "shorts" },
  { label: "Lives (ao vivo e gravadas)", value: "lives" },
];

/** Campos do automático: switch, canal e o modal "Mais detalhes" (fixos no topo do painel, como no "Vídeos em alta"). */
export function autoVideoFields(spec: AutoVideoSpec): FieldDef[] {
  const list = "list" in spec;
  return [
    {
      help: list
        ? "Ligado: os últimos vídeos do canal entram sozinhos. Desligado: os links que você colou."
        : "Ligado: o vídeo mais recente do canal entra sozinho e troca quando sai outro. Desligado: o link que você colou.",
      key: "auto",
      kind: "switch",
      label:
        spec.label ??
        (list
          ? "Vídeos automáticos (do canal do YouTube)"
          : "Vídeo automático (do canal do YouTube)"),
      pin: true,
    },
    {
      key: "channel",
      kind: "youtubeChannel",
      label: "Canal do YouTube (nome, @canal ou link)",
      pin: true,
      showWhen: AUTO,
    },
    {
      guide: [
        {
          items: [
            "No painel da direita, com o bloco selecionado: ligue o automático e escreva o canal no campo que aparece.",
            "Vale o nome do canal, o @ dele (ex.: @meucanal) ou o link (youtube.com/@meucanal ou youtube.com/channel/UC…).",
            "Desligado, vale o link que você colou no bloco (YouTube, TikTok, Instagram, Facebook ou Vimeo).",
          ],
          title: "Onde fica",
        },
        {
          items: [
            "Vídeos do canal: os vídeos comuns (horizontais).",
            "Shorts: os vídeos curtos, em pé.",
            "Lives: transmissões ao vivo, agendadas e gravadas.",
            list
              ? "Os mais recentes vêm primeiro."
              : "Entra sempre o mais recente, com a capa dele.",
          ],
          title: "O que puxar do canal",
        },
        {
          items: [
            "No editor, os vídeos são buscados ao escolher o canal e de novo a cada 6 horas; ao publicar, o site sai com os mais recentes.",
            "Para ligar ou desligar o automático de todos os blocos de vídeo de uma vez: botão Vídeos → Automático (robô).",
            "Sem nenhum vídeo no canal (ou antes da primeira busca), aparece o que foi colado à mão.",
            "TikTok e Instagram não entram sozinhos: cole o link do vídeo com o automático desligado.",
          ],
          title: "Como funciona",
        },
      ],
      help: list
        ? "Escolha se o automático puxa vídeos, Shorts ou lives, e quantos mostrar."
        : "Escolha se o automático puxa vídeos, Shorts ou lives.",
      itemFields: [
        {
          key: "kind",
          kind: "select",
          label: "O que puxar do canal",
          options: KIND_OPTIONS,
        },
        ...(list
          ? [
              {
                key: "count",
                kind: "number" as const,
                label: `Quantos vídeos mostrar (1 a ${Math.min(spec.max, AUTO_FEED_MAX)})`,
              },
            ]
          : []),
      ],
      key: "autoDetails",
      kind: "modal",
      label: "Mais detalhes (vídeos, Shorts ou lives)",
      pin: true,
      showWhen: AUTO,
    },
  ];
}

/**
 * Campos do bloco com os do automático: entram no topo (fixos) e o campo manual do vídeo (e o da capa) só aparece
 * com o automático desligado — campo que já tem a sua condição fica como está.
 */
export function addAutoVideoFields(
  fields: FieldDef[],
  spec: AutoVideoSpec
): FieldDef[] {
  const manual = new Set(
    "list" in spec ? [spec.list] : [spec.url, spec.cover ?? ""]
  );
  return [
    ...autoVideoFields(spec),
    ...fields.map(f =>
      manual.has(f.key) && !f.showWhen ? { ...f, showWhen: MANUAL } : f
    ),
  ];
}

interface AutoProps {
  auto?: unknown;
  channel?: { id?: string };
  count?: unknown;
  feed?: Partial<HubVideosFeed>;
  kind?: unknown;
}

/** Vídeos do canal que o bloco mostra agora; `null` = manual (desligado, sem canal, ou nada buscado ainda). */
export function autoFeedItems(p: AutoProps): AutoFeedItem[] | null {
  const id = p.channel?.id;
  const feed = p.feed;
  if (p.auto !== "yes" || !id || !feed) return null;
  if (feed.channel !== id || feed.kind !== p.kind || !feed.items?.length)
    return null;
  return feed.items;
}

/** Props com o vídeo do canal no lugar do manual (as mesmas props quando o bloco está no manual). */
export function withAutoVideos<P extends Record<string, unknown>>(
  spec: AutoVideoSpec,
  props: P
): P {
  const items = autoFeedItems(props as AutoProps);
  if (!items) return props;
  if ("list" in spec) {
    const count = Number(props.count) || 6;
    return {
      ...props,
      [spec.list]: items
        .slice(0, Math.max(1, Math.min(count, spec.max, AUTO_FEED_MAX)))
        .map(spec.item),
    };
  }
  const video = items[0] as AutoFeedItem;
  return {
    ...props,
    [spec.url]: video.url,
    ...(spec.cover ? { [spec.cover]: videoThumb(video) } : {}),
  };
}
