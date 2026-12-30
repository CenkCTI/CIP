import { readFigures } from "@/lib/reports/figure-png";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ReportDeleteForm } from "@/components/reports/report-delete";
import { ReportEditor } from "@/components/reports/report-editor";
import { requireUser } from "@/lib/auth";
import { parseJsonDoc } from "@/lib/reports/schema";
import { reportInsertSources } from "@/lib/reports/insert-sources";

import { AnalyticalReferences } from "@/components/reports/analytical-references";

type Row = Record<string, unknown>;

export default async function ReportPage({
  params,
}: {
  params: Promise<{ id: string; reportId: string }>;
}) {
  const { id, reportId } = await params;
  const { supabase, user } = await requireUser();
  const { data: project } = await supabase
    .from("projects")
    .select("id,name,owner_id")
    .eq("id", id)
    .single();
  if (!project || project.owner_id !== user.id) notFound();
  const { data: report, error } = await supabase
    .from("reports")
    .select("*")
    .eq("project_id", id)
    .eq("id", reportId)
    .single();
  if (error || !report) notFound();
  const parsed = parseJsonDoc(report.content);
  if (!parsed.success)
    return (
      <section className="mx-auto max-w-6xl">
        <Link
          href={`/projects/${id}?tab=reports`}
          className="text-sm text-cyan-300"
        >
          ← Reports
        </Link>
        <div className="card mt-4 text-red-300" role="alert">
          This report contains invalid structured content and cannot be opened
          until the stored document is repaired.
        </div>
      </section>
    );
  const results = await Promise.all(
    reportInsertSources.map(([t, select]) =>
      supabase
        .from(t)
        .select(select)
        .eq("project_id", id)
        .order("id", { ascending: true })
        .limit(100),
    ),
  );
  const failed = results.find((r) => r.error);
  if (failed)
    return (
      <section className="mx-auto max-w-6xl">
        <Link
          href={`/projects/${id}?tab=reports`}
          className="text-sm text-cyan-300"
        >
          ← Reports
        </Link>
        <div className="card mt-4 text-red-300" role="alert">
          Unable to load safe project insertion metadata. Refresh and try again.
        </div>
      </section>
    );
  const insertables = Object.fromEntries(
    reportInsertSources.map(([t], i) => [
      t,
      (results[i].data ?? []) as unknown as Row[],
    ]),
  );
  const { data: versions, error: versionsError } = await supabase
    .from("report_versions")
    .select("*,report_version_references(count)")
    .eq("project_id", id)
    .eq("report_id", reportId)
    .order("version_number", { ascending: false });
  if (versionsError) notFound();
  const authoritativeVersion =
    (versions ?? []).find((v) => v.id === report.authoritative_version_id) ??
    null;
  const baselineVersion = authoritativeVersion ?? (versions ?? [])[0] ?? null;
  const [
    { data: draftReferences, error: draftReferenceError },
    { data: versionReferences, error: versionReferenceError },
  ] = await Promise.all([
    supabase
      .from("report_references")
      .select("*")
      .eq("project_id", id)
      .eq("report_id", reportId)
      .order("created_at"),
    baselineVersion
      ? supabase
          .from("report_version_references")
          .select("*")
          .eq("project_id", id)
          .eq("report_version_id", baselineVersion.id)
      : Promise.resolve({ data: [], error: null }),
  ]);
  if (draftReferenceError || versionReferenceError) notFound();
  const candidateResults = await Promise.all([
    supabase
      .from("sources")
      .select("id,title,archived_at,updated_at")
      .eq("project_id", id)
      .limit(200),
    supabase
      .from("evidence")
      .select("id,title,updated_at")
      .eq("project_id", id)
      .limit(200),
    supabase
      .from("indicators")
      .select("id,value,updated_at")
      .eq("project_id", id)
      .limit(200),
    supabase
      .from("enrichment_results")
      .select("id,category,indicator_id,created_at")
      .eq("project_id", id)
      .limit(200),
    supabase
      .from("infrastructure_clusters")
      .select("id,name,archived_at,updated_at")
      .eq("project_id", id)
      .limit(200),
    supabase
      .from("timeline_events")
      .select("id,event_name,updated_at")
      .eq("project_id", id)
      .limit(200),
    supabase
      .from("campaigns")
      .select("id,name,updated_at")
      .eq("project_id", id)
      .limit(200),
    supabase
      .from("threat_actors")
      .select("id,name,updated_at")
      .eq("project_id", id)
      .limit(200),
    supabase
      .from("malware")
      .select("id,name,updated_at")
      .eq("project_id", id)
      .limit(200),
    supabase
      .from("cves")
      .select("id,cve_id,updated_at")
      .eq("project_id", id)
      .limit(200),
    supabase
      .from("mitre_techniques")
      .select("id,technique_id,technique_name,updated_at")
      .eq("project_id", id)
      .limit(200),
    supabase
      .from("attribution_hypotheses")
      .select("id,campaign_id,title,archived_at,updated_at")
      .eq("project_id", id)
      .limit(200),
    supabase
      .from("campaign_attribution_assessments")
      .select("id,campaign_id,assessment_status,updated_at")
      .eq("project_id", id)
      .limit(200),
  ]);
  if (candidateResults.some((x) => x.error)) notFound();
  const candidateTypes = [
    "SOURCE",
    "EVIDENCE",
    "INDICATOR",
    "ENRICHMENT_RESULT",
    "INFRASTRUCTURE_CLUSTER",
    "TIMELINE_EVENT",
    "CAMPAIGN",
    "THREAT_ACTOR",
    "MALWARE",
    "CVE",
    "MITRE_TECHNIQUE",
    "ATTRIBUTION_HYPOTHESIS",
    "ATTRIBUTION_ASSESSMENT",
  ] as const;
  const labelKeys = [
    "title",
    "title",
    "value",
    "category",
    "name",
    "event_name",
    "name",
    "name",
    "name",
    "cve_id",
    "technique_id",
    "title",
    "assessment_status",
  ] as const;
  const candidates = Object.fromEntries(
    candidateTypes.map((type, i) => [
      type,
      ((candidateResults[i].data ?? []) as unknown as Row[]).map((x) => ({
        id: String(x.id),
        label:
          type === "MITRE_TECHNIQUE"
            ? `${String(x.technique_id)} — ${String(x.technique_name)}`
            : type === "ENRICHMENT_RESULT"
              ? `Enrichment ${String(x.category)}`
              : type === "ATTRIBUTION_ASSESSMENT"
                ? `Attribution assessment · ${String(x.assessment_status)}`
                : String(x[labelKeys[i]]),
        updated_at: x.updated_at ?? x.created_at,
        archived_at: x.archived_at ?? null,
        routeContext:
          type === "ENRICHMENT_RESULT"
            ? { indicatorId: String(x.indicator_id) }
            : type === "ATTRIBUTION_HYPOTHESIS" ||
                type === "ATTRIBUTION_ASSESSMENT"
              ? { campaignId: String(x.campaign_id) }
              : undefined,
      })),
    ]),
  );
  const { count: relationshipCount, error: relationshipCountError } =
    await supabase
      .from("entity_relationships")
      .select("id", { count: "exact", head: true })
      .eq("project_id", id)
      .or(
        `and(source_type.eq.REPORT,source_id.eq.${reportId}),and(target_type.eq.REPORT,target_id.eq.${reportId})`,
      );
  if (relationshipCountError)
    return (
      <section className="mx-auto max-w-6xl">
        <Link
          href={`/projects/${id}?tab=reports`}
          className="text-sm text-cyan-300"
        >
          ← Reports
        </Link>
        <div className="card mt-4 text-red-300" role="alert">
          Unable to load Report relationship impact. Refresh and try again.
        </div>
      </section>
    );
  const [files, judgments, sessions, claims, basis, production] =
    await Promise.all([
      supabase
        .from("reports")
        .select("id,title")
        .eq("project_id", id)
        .order("updated_at", { ascending: false })
        .order("id")
        .limit(100),
      supabase
        .from("structured_judgment_current_v1")
        .select("judgment_id,title,status,confidence,revision,review_required")
        .eq("project_id", id)
        .order("saved_at", { ascending: false })
        .limit(50),
      supabase
        .from("structured_analysis_sessions")
        .select("id,title,method,status,revision")
        .eq("project_id", id)
        .order("updated_at", { ascending: false })
        .limit(50),
      supabase
        .from("source_claims")
        .select("id,claim_summary,claim_kind")
        .eq("project_id", id)
        .order("updated_at", { ascending: false })
        .limit(50),
      supabase.rpc("read_report_basis_v1", { p: id, r: reportId, v: null }),
      supabase
        .from("report_production")
        .select("figures")
        .eq("project_id", id)
        .eq("report_id", reportId)
        .maybeSingle(),
    ]);
  const gallery = readFigures(production.data?.figures);
  return (
    <section className="min-w-0">
      <h1 className="sr-only">Edit report</h1>
      {gallery.invalid && (
        <p role="alert">Invalid figure data has been withheld.</p>
      )}
      <ReportEditor
        key={reportId}
        projectId={id}
        report={{ ...(report as Row), content: parsed.data }}
        insertables={insertables}
        figures={gallery.figures}
        files={files.data}
        versions={versions ?? []}
        authoritativeVersion={authoritativeVersion}
        materials={{
          Judgments: judgments.data,
          "Structured Analysis": sessions.data,
          Claims: claims.data,
          Sources: candidates.SOURCE,
        }}
        bindings={
          Array.isArray(basis.data?.bindings) ? basis.data.bindings : null
        }
        referenceCount={draftReferences?.length ?? 0}
        references={
          <AnalyticalReferences
            projectId={id}
            reportId={reportId}
            references={(draftReferences ?? []) as Row[]}
            snapshots={(versionReferences ?? []) as Row[]}
            candidates={candidates as Record<string, Row[]>}
          />
        }
        management={
          <>
            {versions?.length ? (
              <div className="card mt-6 border-amber-900/60">
                <h2 className="font-semibold text-amber-200">
                  Historical record preserved
                </h2>
                <p className="mt-2 text-sm text-slate-400">
                  This Report has permanent versions and cannot be deleted.
                  Archive it instead.
                </p>
              </div>
            ) : (
              <div className="card mt-6 border-red-900/60">
                <h2 className="font-semibold text-red-200">Delete report</h2>
                <p className="mt-2 text-sm text-slate-400">
                  Type the current report title to confirm:{" "}
                  {String(report.title)}
                </p>
                <ReportDeleteForm
                  projectId={id}
                  reportId={reportId}
                  title={String(report.title)}
                  relationshipCount={relationshipCount ?? 0}
                />
              </div>
            )}
          </>
        }
      />
    </section>
  );
}
