import type { JSONContent } from "@tiptap/react";
import { cleanBody, exportDetails } from "@/lib/reports/export-document";
import { readFigures } from "@/lib/reports/figure-png";
import { FigureGallery } from "@/components/reports/figure-gallery";
import Link from "next/link";
import { notFound } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { parseJsonDoc } from "@/lib/reports/schema";
import { tiptapToHtml } from "@/lib/reports/render";
import { attributionDisclaimer } from "@/lib/reports/versioning";
export default async function VersionPage({
  params,
}: {
  params: Promise<{ id: string; reportId: string; versionId: string }>;
}) {
  const { id, reportId, versionId } = await params;
  const { supabase, user } = await requireUser();
  const { data: p } = await supabase
    .from("projects")
    .select("owner_id")
    .eq("id", id)
    .single();
  if (!p || p.owner_id !== user.id) notFound();
  const { data: v } = await supabase
    .from("report_versions")
    .select("*,report_version_references(*)")
    .eq("project_id", id)
    .eq("report_id", reportId)
    .eq("id", versionId)
    .single();
  if (!v) notFound();
  const doc = parseJsonDoc(v.content_snapshot);
  if (!doc.success) notFound();
  const { data: production } = await supabase
    .from("report_version_production")
    .select("metadata,figures,pins")
    .eq("project_id", id)
    .eq("report_id", reportId)
    .eq("version_id", versionId)
    .maybeSingle();
  const content = cleanBody(doc.data as JSONContent);
  const details = exportDetails(
    content,
    production?.metadata ?? {},
    v,
    production?.pins ?? {},
  );
  const gallery = readFigures(production?.figures);
  return (
    <main className="mx-auto max-w-5xl">
      <Link
        className="text-cyan-300"
        href={`/projects/${id}/reports/${reportId}`}
      >
        ← Report workspace
      </Link>
      <article className="card mt-4">
        <h1 className="text-3xl font-bold">{v.title_snapshot}</h1>
        <p>
          {v.product_type_snapshot} · Version {v.version_number} ·{" "}
          {v.version_status}
        </p>
        {production?.metadata && (
          <dl>
            {Object.entries(production.metadata)
              .filter(
                ([k, value]) =>
                  k !== "citationIndex" && value && typeof value === "string",
              )
              .map(([k, value]) => (
                <div key={k} className="flex gap-2">
                  <dt>{k}</dt>
                  <dd>{String(value)}</dd>
                </div>
              ))}
          </dl>
        )}
        <dl className="mt-4 grid gap-3">
          {Object.entries(details.assessment).map(([k, value]) => (
            <div key={k}>
              <dt>{k}</dt>
              <dd>{value}</dd>
            </div>
          ))}
          {details.warnings.map((x) => (
            <div key={x}>
              <dt>Review</dt>
              <dd>{x}</dd>
            </div>
          ))}
        </dl>
        <div
          className="prose prose-invert mt-6"
          dangerouslySetInnerHTML={{ __html: tiptapToHtml(content) }}
        />
        {gallery.invalid && (
          <p role="alert">Invalid figure data has been withheld.</p>
        )}
        <FigureGallery figures={gallery.figures} />
        {details.references.length > 0 && (
          <>
            <h2 className="mt-6 text-xl font-semibold">References</h2>
            <ul>
              {details.references.map((x) => (
                <li key={x}>{x}</li>
              ))}
            </ul>
          </>
        )}
        {v.product_type_snapshot === "ATTRIBUTION_ASSESSMENT" && (
          <p className="mt-4 text-sm text-amber-200">{attributionDisclaimer}</p>
        )}
      </article>
    </main>
  );
}
