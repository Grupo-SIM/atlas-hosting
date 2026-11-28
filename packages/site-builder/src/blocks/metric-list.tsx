import { z } from "zod";
import type { Post } from "../model/index.js";
import {
  isMetricKey,
  isMetricPeriod,
  METRIC_PERIODS,
  METRICS,
  type MetricKey,
  type MetricPeriod,
} from "../renderer/metrics.js";
import { defineBlock } from "./define.js";
import { categoryOf, href, postPath, visiblePosts } from "./helpers.js";
import type { RenderContext } from "./types.js";

const METRIC_VALUES = METRICS.map(m => m.value) as [MetricKey, ...MetricKey[]];
const PERIOD_VALUES = METRIC_PERIODS.map(m => m.value) as [
  MetricPeriod,
  ...MetricPeriod[],
];

export const metricSchema = z.enum(METRIC_VALUES).default("views").catch("views");
export const periodSchema = z.enum(PERIOD_VALUES).default("7").catch("7");

export const METRIC_OPTIONS = METRICS.map(m => ({
  label: `${m.label} — ${m.description.toLowerCase()}`,
  value: m.value as string,
}));
export const PERIOD_OPTIONS = METRIC_PERIODS.map(m => ({
  label: m.label,
  value: m.value as string,
}));

/** O ranking tem dados para esta métrica e período (senão a lista mostra os mais recentes)? */
export const hasMetricData = (
  ctx: RenderContext,
  metric: string,
  period: string
): boolean =>
  isMetricKey(metric) &&
  isMetricPeriod(period) &&
  (ctx.metrics?.[metric]?.[period]?.length ?? 0) > 0;

/**
 * Posts na ordem da métrica (ex.: mais lidos nos últimos 7 dias), só entre os de `pool` (ex.: a categoria da página).
 * Faltando post com dado (site novo, poucas visitas), completa com os mais recentes — a lista nunca fica vazia.
 */
export function rankedPosts(
  ctx: RenderContext,
  metric: string,
  period: string,
  limit: number,
  pool: Post[] = visiblePosts(ctx.site, ctx.mode)
): Post[] {
  const ids =
    isMetricKey(metric) && isMetricPeriod(period)
      ? (ctx.metrics?.[metric]?.[period] ?? [])
      : [];
  const byId = new Map(pool.map(p => [p.id, p]));
  const ranked = ids.flatMap(id => byId.get(id) ?? []);
  const seen = new Set(ranked.map(p => p.id));
  return [...ranked, ...pool.filter(p => !seen.has(p.id))].slice(
    0,
    Math.max(1, limit)
  );
}

/**
 * Atributos que o script do site publicado usa para reordenar a lista ao vivo (`metrics-runtime.ts`): qual métrica,
 * período, quantidade e categoria. O `<template data-sb-metric-item>` dentro da lista é o molde de cada item.
 */
export const metricAttrs = (
  metric: string,
  period: string,
  limit: number,
  categoryId?: string
) => ({
  "data-cat": categoryId || undefined,
  "data-days": period,
  "data-limit": String(limit),
  "data-sb-metric": metric,
});

const yesNo = (d: "no" | "yes") =>
  z.enum(["yes", "no"]).default(d).catch(d);

function Item({
  ctx,
  image,
  n,
  number,
  post,
}: {
  ctx: RenderContext;
  image: boolean;
  n: number;
  number: boolean;
  post: Post | null;
}) {
  const url = post ? href(ctx, postPath(post)) : "#";
  const cat = post ? categoryOf(ctx.site, post)?.name : "";
  return (
    <li className="sb-metric-item">
      {number ? (
        <span className="sb-metric-n" data-m-n="">
          {n}
        </span>
      ) : null}
      {image ? (
        <a className="sb-metric-img" data-m-link="" href={url} tabIndex={-1}>
          <img
            alt=""
            data-m-img=""
            hidden={!post?.coverImage}
            loading="lazy"
            src={post?.coverImage || undefined}
          />
        </a>
      ) : null}
      <div>
        <span className="sb-metric-cat" data-m-cat="" hidden={!cat}>
          {cat}
        </span>
        <a className="sb-metric-link" data-m-link="" data-m-title="" href={url}>
          {post?.title}
        </a>
      </div>
    </li>
  );
}

/**
 * Lista de métricas pronta (a mesma do bloco "Lista automática"): os posts na ordem da métrica, com os atributos e o
 * molde que o site publicado usa para se reordenar ao vivo. Usada também pela barra lateral do post.
 */
export function MetricList({
  categoryId,
  ctx,
  image = true,
  limit,
  metric,
  number = true,
  period,
  pool,
}: {
  categoryId?: string;
  ctx: RenderContext;
  image?: boolean;
  limit: number;
  metric: string;
  number?: boolean;
  period: string;
  pool?: Post[];
}) {
  const posts = rankedPosts(ctx, metric, period, limit, pool);
  return (
    <ol
      className="sb-metric-list"
      {...metricAttrs(metric, period, limit, categoryId)}
    >
      {posts.map((post, i) => (
        <Item
          ctx={ctx}
          image={image}
          key={post.id}
          n={i + 1}
          number={number}
          post={post}
        />
      ))}
      <template data-sb-metric-item="">
        <Item ctx={ctx} image={image} n={0} number={number} post={null} />
      </template>
    </ol>
  );
}

const metricList = defineBlock(
  z.object({
    fromCategory: yesNo("no"),
    limit: z.coerce.number().min(1).max(20).default(5).catch(5),
    metric: metricSchema,
    period: periodSchema,
    showImage: yesNo("yes"),
    showNumber: yesNo("yes"),
    title: z.string().default("Mais lidos"),
  }),
  {
    fields: [
      { key: "title", kind: "text", label: "Título (vazio = sem título)" },
      {
        key: "metric",
        kind: "select",
        label: "O que a lista mostra",
        options: METRIC_OPTIONS,
      },
      {
        key: "period",
        kind: "select",
        label: "Período",
        options: PERIOD_OPTIONS,
      },
      { key: "limit", kind: "number", label: "Quantidade (1–20)" },
      {
        key: "fromCategory",
        kind: "select",
        label: "Só da categoria da página (no layout das categorias)",
        options: [
          { label: "Não", value: "no" },
          { label: "Sim", value: "yes" },
        ],
      },
      {
        key: "showNumber",
        kind: "select",
        label: "Número da posição",
        options: [
          { label: "Mostrar", value: "yes" },
          { label: "Esconder", value: "no" },
        ],
      },
      {
        key: "showImage",
        kind: "select",
        label: "Imagem do post",
        options: [
          { label: "Mostrar", value: "yes" },
          { label: "Esconder", value: "no" },
        ],
      },
    ],
    group: "blog",
    label: "Lista automática (mais lidos…)",
    render: (p, ctx) => {
      const category =
        p.fromCategory === "yes" ? ctx.current.category : undefined;
      const pool = visiblePosts(ctx.site, ctx.mode).filter(
        post => !category || post.categoryId === category.id
      );
      const posts = rankedPosts(ctx, p.metric, p.period, p.limit, pool);
      if (posts.length === 0 && ctx.mode !== "edit") return null;
      const image = p.showImage === "yes";
      const number = p.showNumber === "yes";
      return (
        <section className="sb-container sb-metric">
          {p.title ? <h3 className="sb-metric-title">{p.title}</h3> : null}
          <MetricList
            categoryId={category?.id}
            ctx={ctx}
            image={image}
            limit={p.limit}
            metric={p.metric}
            number={number}
            period={p.period}
            pool={pool}
          />
          {ctx.mode === "edit" ? (
            <p className="sb-metric-note">
              {posts.length === 0
                ? "Sem posts publicados ainda."
                : hasMetricData(ctx, p.metric, p.period)
                  ? "Lista automática: a ordem vem das visitas do site e se atualiza sozinha."
                  : "Ainda sem visitas contadas neste período: mostrando os posts mais recentes. Depois de publicado, a ordem passa a vir das visitas, sozinha."}
            </p>
          ) : null}
        </section>
      );
    },
    type: "metricList",
  }
);

export const metricBlocks = [metricList];
