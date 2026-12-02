import { z } from "zod";
import { loadCollectionMetrics } from "@/lib/analysis/annotation-credibility/collection-metrics";
import { notFound } from "next/navigation";

import { CollectionWorkspace } from "@/components/investigations/collection/collection-workspace";
import { requireOwnedProject } from "@/lib/projects/ownership";

export default async function CollectionPage({
  params, searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams?: Promise<{ gap?:string; requirement?:string }>;
}) {
  const { id } = await params;
  const context = await requireOwnedProject(id).catch(() => notFound());
  const query = await searchParams;
  const gap = z.uuid().safeParse(query?.gap);
  const requirement = z.uuid().safeParse(query?.requirement);
  const focus = gap.success ? gap.data : requirement.success ? requirement.data : null;
  const related = focus ? await context.supabase.from("structured_analysis_entries")
    .select("session_id").eq("project_id",context.projectId).eq("archived",false)
    .in("kind",["FEEDBACK","CONVERSION"]).eq("data->>recordId",focus).limit(30) : {data:[],error:null};
  const analysisIds=[...new Set((related.data??[]).map(row=>row.session_id))];
  const analyses=analysisIds.length ? await context.supabase.from("structured_analysis_sessions")
    .select("id,title").eq("project_id",context.projectId).in("id",analysisIds) : {data:[],error:null};

  const [
    projectResult,
    questionsResult,
    gapsResult,
    requirementsResult,
    requirementGapLinksResult,
    sourcesResult,
    sourceGapLinksResult,
    sourceRequirementLinksResult,
    metrics,
  ] = await Promise.all([
    context.supabase
      .from("projects")
      .select("id,name,research_question,purpose,priority,due_at")
      .eq("id", context.projectId)
      .single(),
    context.supabase
      .from("investigation_questions")
      .select("id,question,status,sort_order")
      .eq("project_id", context.projectId)
      .order("sort_order", { ascending: true })
      .order("created_at", { ascending: true }),
    context.supabase
      .from("investigation_information_gaps")
      .select("id,description,status,sort_order,resolved_at")
      .eq("project_id", context.projectId)
      .order("sort_order", { ascending: true })
      .order("created_at", { ascending: true }),
    context.supabase
      .from("collection_requirements")
      .select("*")
      .eq("project_id", context.projectId)
      .order("sort_order", { ascending: true })
      .order("created_at", { ascending: true }),
    context.supabase
      .from("collection_requirement_gap_links")
      .select("requirement_id,gap_id")
      .eq("project_id", context.projectId),
    context.supabase
      .from("sources")
      .select("id,title,source_type,publisher,collection_rationale,archived_at")
      .eq("project_id", context.projectId)
      .order("updated_at", { ascending: false }),
    context.supabase
      .from("source_gap_links")
      .select("source_id,gap_id")
      .eq("project_id", context.projectId),
    context.supabase
      .from("source_requirement_links")
      .select("source_id,requirement_id")
      .eq("project_id", context.projectId),
    loadCollectionMetrics(context),
  ]);

  if (projectResult.error || !projectResult.data) notFound();

  const failed = [
    questionsResult,
    gapsResult,
    requirementsResult,
    requirementGapLinksResult,
    sourcesResult,
    sourceGapLinksResult,
    sourceRequirementLinksResult,
  ].some((result) => result.error);

  if (failed) {
    return (
      <section className="mx-auto max-w-6xl">
        <div className="card text-red-300">
          Collection workspace yüklenemedi. Stage 2 migration 054'ün uygulanmış
          olduğunu ve Supabase API schema cache'in yenilendiğini doğrulayın.
        </div>
      </section>
    );
  }

  return (
    <CollectionWorkspace
      key={focus ?? id}
      focusedGapId={gap.success ? gap.data : undefined}
      focusedRequirementId={requirement.success ? requirement.data : undefined}
      originatingAnalyses={analyses.data ?? []}
      projectId={context.projectId}
      project={projectResult.data}
      metrics={metrics}
      questions={questionsResult.data ?? []}
      gaps={gapsResult.data ?? []}
      requirements={requirementsResult.data ?? []}
      requirementGapLinks={requirementGapLinksResult.data ?? []}
      sources={sourcesResult.data ?? []}
      sourceGapLinks={sourceGapLinksResult.data ?? []}
      sourceRequirementLinks={sourceRequirementLinksResult.data ?? []}
    />
  );
}
