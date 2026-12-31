import { SiteRenderer } from "@repo/site-builder";
import type { Metadata } from "next";
import { headers } from "next/headers";
import Link from "next/link";
import { notFound } from "next/navigation";
import { requireBuilderUser } from "@/lib/site-builder/access";
import { getReview } from "@/lib/site-builder/delegation";
import PreviewFrame from "../../../../components/PreviewFrame";
import PreviewStage from "../../../../components/PreviewStage";
import {
  frameSrc,
  isEmbedded,
  previewScreen,
  previewVersion,
  siteQuery,
} from "../../../../components/preview-screen";

export const metadata: Metadata = {
  title: "Pré-visualização da alteração - Atlas Hosting",
};

/**
 * Pré-visualização da revisão: o site como o admin o deixou (padrão) ou o site de hoje (`?v=atual`), para comparar.
 * Só o revisor e o admin autor da proposta veem.
 */
export default async function ChangePreviewPage({
  params,
  searchParams,
}: {
  params: Promise<{ path?: string[]; requestId: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const user = await requireBuilderUser();
  const { path = [], requestId } = await params;
  const review = await getReview(requestId, user);
  if (!review) notFound();
  const raw = await searchParams;
  const from = await headers();
  const current = previewVersion(raw, from) === "atual";
  const base = `/criador-de-sites/aprovacoes/${requestId}`;
  const site = (
    <SiteRenderer
      basePath={`${base}/previa`}
      path={`/${path.join("/")}`}
      query={siteQuery(raw)}
      site={current ? review.site.content : review.request.content}
    />
  );
  if (isEmbedded(raw, from)) return <PreviewFrame>{site}</PreviewFrame>;

  return (
    <PreviewStage
      {...previewScreen(raw)}
      actions={
        <>
          <Link
            className="rounded-md border px-3 py-1 text-sm"
            href={`${base}/previa${path.length ? `/${path.join("/")}` : ""}${current ? "" : "?v=atual"}`}
          >
            {current ? "Ver com a alteração" : "Ver o site de hoje"}
          </Link>
          <Link className="rounded-md border px-3 py-1 text-sm" href={base}>
            Voltar à revisão
          </Link>
        </>
      }
      frameSrc={frameSrc(`${base}/previa`, path, raw)}
      title={
        <>
          <span className="text-muted-foreground">
            {current ? "Site de hoje: " : "Como ficaria com a alteração: "}
          </span>
          <strong>{review.site.name}</strong>
        </>
      }
    >
      {site}
    </PreviewStage>
  );
}
