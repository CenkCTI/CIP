import { SendToAnalysis } from "@/components/analysis/structured/send-to-analysis";
import { loadAnnotationQuality } from "@/lib/analysis/annotation-credibility/queries";
import { notFound } from "next/navigation";
import { z } from "zod";
import Link from "next/link";
import { ExistingSourceEditor } from "@/components/investigations/sources/existing-source-editor";

import { SourceReaderWorkspace } from "@/components/investigations/source-reader/source-reader-workspace";
import { requireOwnedProject } from "@/lib/projects/ownership";
import { SourceReliabilityPanel } from "@/components/analysis/source-reliability-panel";

const uuidSchema = z.string().uuid();

export default async function SourceDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string; sourceId: string }>;
  searchParams?: Promise<{ annotation?: string; process?: string; asset?: string }>;
}) {
  const { id, sourceId } = await params;
  const query = (await searchParams) ?? {};
  if (!uuidSchema.safeParse(sourceId).success) notFound();
  const context = await requireOwnedProject(id).catch(() => notFound());

  const [
    sourceResult,
    assetResult,
    gapsResult,
    requirementsResult,
    sourceGapLinksResult,
    sourceRequirementLinksResult,
    notesResult,
    annotationsResult,
    annotationFragmentsResult,
    annotationGapLinksResult,
    annotationRequirementLinksResult,
  ] = await Promise.all([
    context.supabase
      .from("sources")
      .select("*")
      .eq("project_id", context.projectId)
      .eq("id", sourceId)
      .single(),
    context.supabase
      .from("source_assets")
      .select("*")
      .eq("project_id", context.projectId)
      .eq("source_id", sourceId)
      .eq("asset_role", "ORIGINAL")
      .eq("state", "READY")
      .order("created_at", { ascending: false })
      .order("id", { ascending: false }),
    context.supabase
      .from("investigation_information_gaps")
      .select("id,description,status")
      .eq("project_id", context.projectId)
      .order("sort_order", { ascending: true }),
    context.supabase
      .from("collection_requirements")
      .select("id,requirement,status,priority")
      .eq("project_id", context.projectId)
      .order("sort_order", { ascending: true }),
    context.supabase
      .from("source_gap_links")
      .select("gap_id")
      .eq("project_id", context.projectId)
      .eq("source_id", sourceId),
    context.supabase
      .from("source_requirement_links")
      .select("requirement_id")
      .eq("project_id", context.projectId)
      .eq("source_id", sourceId),
    context.supabase
      .from("source_notes")
      .select("*")
      .eq("project_id", context.projectId)
      .eq("source_id", sourceId)
      .order("sort_order", { ascending: true })
      .order("created_at", { ascending: true }),
    context.supabase
      .from("source_annotations")
      .select("*")
      .eq("project_id", context.projectId)
      .eq("source_id", sourceId)
      .order("page_number", { ascending: true, nullsFirst: false })
      .order("created_at", { ascending: true }),
    context.supabase
      .from("source_annotation_fragments")
      .select("*")
      .eq("project_id", context.projectId)
      .eq("source_id", sourceId)
      .order("page_number", { ascending: true })
      .order("created_at", { ascending: true }),
    context.supabase
      .from("source_annotation_gap_links")
      .select("annotation_id,gap_id")
      .eq("project_id", context.projectId),
    context.supabase
      .from("source_annotation_requirement_links")
      .select("annotation_id,requirement_id")
      .eq("project_id", context.projectId),
  ]);

  if (sourceResult.error || !sourceResult.data) notFound();

  const [evidenceResult, observationCount, enrichmentCount] = await Promise.all([
    sourceResult.data.evidence_id
      ? context.supabase
          .from("evidence")
          .select("id,title,type")
          .eq("project_id", context.projectId)
          .eq("id", sourceResult.data.evidence_id)
          .single()
      : Promise.resolve({ data: null, error: null }),
    context.supabase
      .from("indicator_observations")
      .select("id", { count: "exact", head: true })
      .eq("project_id", context.projectId)
      .eq("source_id", sourceId),
    context.supabase
      .from("enrichment_results")
      .select("id", { count: "exact", head: true })
      .eq("project_id", context.projectId)
      .eq("source_id", sourceId),
  ]);
  const legacyReferenceError =
    evidenceResult.error || observationCount.error || enrichmentCount.error;

  const failed = [
    assetResult,
    gapsResult,
    requirementsResult,
    sourceGapLinksResult,
    sourceRequirementLinksResult,
    notesResult,
    annotationsResult,
    annotationFragmentsResult,
    annotationGapLinksResult,
    annotationRequirementLinksResult,
  ].some((result) => result.error) || Boolean(legacyReferenceError);

  if (failed) {
    return (
      <section className="mx-auto max-w-6xl">
        <div className="card text-red-300">
          Kaynak Okuyucu yüklenemedi. Stage 2.1 migration 055'in uygulanmış olduğunu
          doğrulayın.
        </div>
      </section>
    );
  }

  const assets = assetResult.data ?? [];
  const focused = (annotationsResult.data ?? []).find(row => row.id === query.annotation);
  const requestedAsset = focused?.asset_id ?? query.asset;
  const asset = assets.find(row => row.id === requestedAsset) ?? assets[0] ?? null;
  let signedUrl: string | null = null;
  if (asset?.storage_path) {
    const { data } = await context.supabase.storage
      .from("source-assets")
      .createSignedUrl(String(asset.storage_path), 60 * 60);
    signedUrl = data?.signedUrl ?? null;
  }

  const annotationIds = new Set(
    (annotationsResult.data ?? []).filter(annotation => annotation.asset_id === asset?.id).map((annotation) => annotation.id),
  );

  const [
    timelineEventsResult,
    annotationTimelineLinksResult,
    processingOutputsResult,
    processingIndicatorsResult,
    processingMalwareResult,
    processingCvesResult,
    processingMitreResult,
    processingCampaignsResult,
    processingActorsResult,
    sourceClaimAssertionsResult,
    processingSourceClaimsResult,
  ] = await Promise.all([
    context.supabase
      .from("timeline_events")
      .select("id,event_name,event_date,time_precision,time_label")
      .eq("project_id", context.projectId)
      .order("event_date", { ascending: true })
      .limit(500),
    annotationIds.size
      ? context.supabase
          .from("timeline_event_source_annotations")
          .select("id,timeline_event_id,source_annotation_id,timeline_events(event_name)")
          .eq("project_id", context.projectId)
          .in("source_annotation_id", [...annotationIds])
      : Promise.resolve({ data: [], error: null }),
    annotationIds.size
      ? context.supabase
          .from("source_annotation_outputs")
          .select("*")
          .eq("project_id", context.projectId)
          .in("source_annotation_id", [...annotationIds])
          .order("created_at", { ascending: true })
      : Promise.resolve({ data: [], error: null }),
    context.supabase
      .from("indicators")
      .select("id,value,normalized_value,type")
      .eq("project_id", context.projectId)
      .order("type", { ascending: true })
      .order("normalized_value", { ascending: true })
      .limit(500),
    context.supabase
      .from("malware")
      .select("id,name,family")
      .eq("project_id", context.projectId)
      .order("name", { ascending: true })
      .limit(500),
    context.supabase
      .from("cves")
      .select("id,cve_id,severity")
      .eq("project_id", context.projectId)
      .order("cve_id", { ascending: true })
      .limit(500),
    context.supabase
      .from("mitre_techniques")
      .select("id,technique_id,technique_name,tactic")
      .eq("project_id", context.projectId)
      .order("technique_id", { ascending: true })
      .limit(500),
    context.supabase
      .from("campaigns")
      .select("id,name")
      .eq("project_id", context.projectId)
      .order("name", { ascending: true })
      .limit(500),
    context.supabase
      .from("threat_actors")
      .select("id,name,aliases")
      .eq("project_id", context.projectId)
      .order("name", { ascending: true })
      .limit(500),
    annotationIds.size
      ? context.supabase
          .from("source_claim_assertions")
          .select(
            "id,source_claim_id,source_annotation_id,stance,source_qualifier,mapping_origin,assertion_action,source_claims(id,claim_summary,claim_kind)",
          )
          .eq("project_id", context.projectId)
          .in("source_annotation_id", [...annotationIds])
          .order("created_at", { ascending: true })
      : Promise.resolve({ data: [], error: null }),
    context.supabase
      .from("source_claims")
      .select("id,claim_summary,claim_kind,updated_at")
      .eq("project_id", context.projectId)
      .order("updated_at", { ascending: false })
      .limit(500),
  ]);

  if (
    [
      timelineEventsResult,
      annotationTimelineLinksResult,
      processingOutputsResult,
      processingIndicatorsResult,
      processingMalwareResult,
      processingCvesResult,
      processingMitreResult,
      processingCampaignsResult,
      processingActorsResult,
      sourceClaimAssertionsResult,
      processingSourceClaimsResult,
    ].some((result) => result.error)
  ) {
    return (
      <section className="mx-auto max-w-6xl">
        <div className="card text-red-300">
          Stage 3 processing context could not be loaded. Apply migrations 057–060 and retry.
        </div>
      </section>
    );
  }

  const annotationQuality = await loadAnnotationQuality(context, [...annotationIds]);

  const requestedAnnotation = uuidSchema.safeParse(query.annotation).success
    ? String(query.annotation)
    : null;
  const initialFocusedAnnotationId =
    requestedAnnotation && annotationIds.has(requestedAnnotation) ? requestedAnnotation : null;

  return (
    <>
      <div className="mx-auto mb-3 max-w-[1700px] px-3">
        <SendToAnalysis projectId={context.projectId} type="SOURCE" recordId={sourceId}/>
        <SourceReliabilityPanel projectId={context.projectId} sourceId={sourceId} />
        <ExistingSourceEditor key={sourceId} projectId={context.projectId} source={sourceResult.data} />
        {assets.length > 0 && <nav aria-label="Kaynak dosyaları" className="card mt-3 flex flex-wrap items-center gap-2">
          <span className="text-sm text-stone-400">Kaynak dosyaları ({assets.length})</span>
          {assets.map(row => <Link key={row.id} href={`/projects/${context.projectId}/sources/${sourceId}?asset=${row.id}`} aria-current={row.id === asset?.id ? "page" : undefined} className={row.id === asset?.id ? "citem-button" : "citem-button-ghost"}>{row.original_filename}</Link>)}
        </nav>}
      </div>
      <SourceReaderWorkspace
      key={asset?.id ?? sourceId}
      projectId={context.projectId}
      source={sourceResult.data}
      asset={asset}
      signedUrl={signedUrl}
      gaps={gapsResult.data ?? []}
      requirements={requirementsResult.data ?? []}
      sourceGapIds={(sourceGapLinksResult.data ?? []).map((link) => link.gap_id)}
      sourceRequirementIds={(sourceRequirementLinksResult.data ?? []).map(
        (link) => link.requirement_id,
      )}
      notes={notesResult.data ?? []}
      annotations={(annotationsResult.data ?? []).filter(row => annotationIds.has(row.id))}
      annotationQuality={annotationQuality}
      annotationFragments={(annotationFragmentsResult.data ?? []).filter(row => annotationIds.has(row.annotation_id))}
      annotationGapLinks={(annotationGapLinksResult.data ?? []).filter((link) =>
        annotationIds.has(link.annotation_id),
      )}
      annotationRequirementLinks={(annotationRequirementLinksResult.data ?? []).filter(
        (link) => annotationIds.has(link.annotation_id),
      )}
      timelineEvents={timelineEventsResult.data ?? []}
      annotationTimelineLinks={annotationTimelineLinksResult.data ?? []}
      processingOutputs={processingOutputsResult.data ?? []}
      sourceClaimAssertions={sourceClaimAssertionsResult.data ?? []}
      processingOptions={{
        indicator: processingIndicatorsResult.data ?? [],
        malware: processingMalwareResult.data ?? [],
        cve: processingCvesResult.data ?? [],
        mitre: processingMitreResult.data ?? [],
        campaign: processingCampaignsResult.data ?? [],
        actor: processingActorsResult.data ?? [],
        source_claim: processingSourceClaimsResult.data ?? [],
      }}
      initialFocusedAnnotationId={initialFocusedAnnotationId}
      initialProcessingAnnotationId={query.process === "1" ? initialFocusedAnnotationId : null}
    />
    </>
  );
}
