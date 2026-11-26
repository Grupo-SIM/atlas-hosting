/**
 * Métricas dos posts que os blocos automáticos mostram (ex.: "Mais lidos"). O sistema conta e ordena; o bloco só
 * escolhe qual métrica, o período e quantos. Para criar uma métrica nova ("mais comentados", "mais curtidos"):
 * acrescente aqui, conte no Atlas (`frontend/src/lib/site-builder/metrics.ts`) e ela aparece no bloco.
 */

export const METRICS = [
  {
    description: "Os posts com mais visualizações no período.",
    label: "Mais lidos",
    value: "views",
  },
] as const;

export type MetricKey = (typeof METRICS)[number]["value"];

export const METRIC_PERIODS = [
  { label: "Hoje", value: "1" },
  { label: "Últimos 7 dias", value: "7" },
  { label: "Últimos 30 dias", value: "30" },
  { label: "Desde sempre", value: "all" },
] as const;

export type MetricPeriod = (typeof METRIC_PERIODS)[number]["value"];

export const isMetricKey = (v: string): v is MetricKey =>
  METRICS.some(m => m.value === v);
export const isMetricPeriod = (v: string): v is MetricPeriod =>
  METRIC_PERIODS.some(m => m.value === v);

/**
 * Ranking de cada métrica e período: ids dos posts, do primeiro para o último. O Atlas lê na publicação (o HTML já
 * sai ordenado) e no editor; sem dados, os blocos mostram os posts mais recentes.
 */
export type SiteMetrics = Partial<
  Record<MetricKey, Partial<Record<MetricPeriod, string[]>>>
>;

/** Site publicado com métricas ao vivo: para onde ele avisa as visualizações e de onde busca o ranking. */
export interface MetricsLive {
  /** URL absoluta da rota de métricas do Atlas. */
  endpoint: string;
  siteId: string;
}
