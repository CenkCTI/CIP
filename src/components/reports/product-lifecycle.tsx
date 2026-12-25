"use client";

import { QualityReview } from "./quality-review";
import { ReportPdfExportLink } from "@/components/reports/report-pdf-export-link";
import Link from "next/link";
import { useState } from "react";
import {
  createReportVersion,
  updateProductMetadata,
} from "@/app/projects/[id]/reports/version-actions";
import { requestAutosaveFlush } from "@/components/document-workspace/use-autosave";
import { lifecycleStatuses, productTypes } from "@/lib/reports/versioning";
type Row = Record<string, unknown>;
function reportSections(value: unknown) {
  const sections: Record<string, string> = {};
  const walk = (node: unknown): string => {
    if (!node || typeof node !== "object") return "";
    const item = node as { type?: string; text?: string; content?: unknown[] };
    if (item.type === "text") return item.text ?? "";
    const children = (item.content ?? []).map(walk).filter(Boolean);
    const text = children.join(item.type === "bulletList" || item.type === "orderedList" ? "\n• " : " ");
    if (item.type === "heading" && children[0]) sections[children[0].toLowerCase()] = "";
    else if (text) {
      const active = Object.keys(sections).at(-1);
      if (active) sections[active] = [sections[active], text].filter(Boolean).join("\n");
    }
    return text;
  };
  walk(value);
  return sections;
}
export function ProductLifecycle({
  projectId,
  report,
  versions,
  authoritativeVersion,
  view,
  draftRevision,
}: {
  view?: "Settings" | "Review" | "History" | "Export";
  draftRevision: () => number;
  projectId: string;
  report: Row;
  versions: Row[];
  authoritativeVersion: Row | null;
}) {
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const sections = reportSections(report.content);
  const pick = (...names: string[]) =>
    Object.entries(sections).find(([heading]) =>
      names.some((name) => heading.includes(name)),
    )?.[1] ?? "";
  const summary = pick("yönetici özeti", "executive summary", "özet");
  const judgments = pick("temel istihbarat yargıları", "key judgments", "judgments");
  const confidence = pick("güven", "confidence");
  const gaps = pick("istihbarat boşlukları", "intelligence gaps");
  const recommendations = pick("öneriler", "recommendations", "müdahale");
  const missing = "Not included in the current report.";
  const act = (p: Promise<{ error?: string; success?: string }>) =>
    p.then((x) => setMessage(x.error ?? x.success ?? ""));
  const flushDraft = async () => {
    const saved = await requestAutosaveFlush();
    if (!saved) setMessage("Save the current report draft before continuing.");
    return saved;
  };
  return (
    <div className="mt-6 space-y-6">
      <section hidden={view !== "Settings"} className="card">
        <h2 className="text-xl font-semibold">Product metadata</h2>
        <form
          className="mt-3 grid gap-3 grid-cols-1"
          action={async (fd) => {
            if (await flushDraft())
              await act(
                updateProductMetadata(projectId, String(report.id), {}, fd),
              );
          }}
        >
          <label>
            Product type
            <select
              className="field mt-1"
              name="productType"
              defaultValue={String(report.product_type)}
            >
              {productTypes.map((x) => (
                <option key={x}>{x}</option>
              ))}
            </select>
          </label>
          <label>
            Lifecycle status
            <select
              className="field mt-1"
              name="lifecycleStatus"
              defaultValue={String(report.lifecycle_status)}
            >
              {!lifecycleStatuses.includes(
                report.lifecycle_status as never,
              ) && (
                <option disabled>
                  {String(report.lifecycle_status)} (workflow controlled)
                </option>
              )}
              {lifecycleStatuses.map((x) => (
                <option key={x}>{x}</option>
              ))}
            </select>
          </label>
          <button className="rounded bg-cyan-400 px-4 py-2 font-semibold text-slate-950">
            Save product metadata
          </button>
        </form>
        <p className="mt-2 text-sm text-slate-400">
          Draft revision {draftRevision()} · Publication status:{" "}
          {authoritativeVersion
            ? `Version ${String(authoritativeVersion.version_number)} · ${String(authoritativeVersion.version_status)} · issued ${String(authoritativeVersion.published_at)}`
            : "No version has been issued"}
          .
        </p>
        {authoritativeVersion && (
          <div className="mt-2 flex flex-wrap items-end gap-3">
            <ReportPdfExportLink
              compact
              label="Authoritative PDF"
              href={`/api/projects/${projectId}/reports/${report.id}/export/pdf?scope=authoritative`}
            />
            {["md", "html"].map((f) => (
              <a
                className="text-sm text-cyan-300"
                key={f}
                href={`/api/projects/${projectId}/reports/${report.id}/export/${f}?scope=authoritative`}
              >
                Authoritative {f.toUpperCase()}
              </a>
            ))}
          </div>
        )}
      </section>
      <section hidden={view !== "Export"} className="card">
        <h2 className="text-xl font-semibold">Prepare a publishable version</h2>
        <p className="text-sm text-slate-400">
          One place for downloads and versions. Save the draft first, then download it or create a version and download that exact snapshot.
        </p>
        <button type="button" disabled={busy} className="mt-3 rounded border border-slate-600 px-4 py-2" onClick={async () => { setBusy(true); try { if (await flushDraft()) window.location.assign(`/api/projects/${projectId}/reports/${report.id}/export/pdf`); } finally { setBusy(false); } }}>Download current draft (PDF)</button>
        <form
          className="mt-3 grid gap-3"
          action={async (fd) => {
            if (!(await flushDraft())) return;
            setBusy(true);
            try {
              const result = await createReportVersion(projectId, String(report.id), {}, fd);
              setMessage(result.error ?? result.success ?? "");
              if (result.versionId && fd.get("downloadAfterSave") === "yes") {
                window.location.assign(`/api/projects/${projectId}/reports/${report.id}/export/pdf?versionId=${result.versionId}`);
              }
            } finally { setBusy(false); }
          }}
        >
          {[
            ["changeSummary", "Change summary"],
            ["executiveSummary", "Executive summary"],
            ["keyJudgments", "Key judgments"],
            ["confidence", "Confidence"],
            ["intelligenceGaps", "Intelligence gaps"],
            ["recommendations", "Recommendations"],
          ].map(([n, l]) => (
            <label key={n}>
              {l}
              <textarea
                maxLength={
                  n === "confidence"
                    ? 100
                    : n === "changeSummary"
                      ? 2000
                      : 20000
                }
                className="field mt-1"
                name={n}
                defaultValue={
                  n === "changeSummary"
                    ? `Prepared from the current report: ${String(report.title ?? "Untitled report")}`
                    : n === "executiveSummary"
                      ? summary || missing
                      : n === "keyJudgments"
                        ? judgments || missing
                        : n === "confidence"
                          ? confidence || "Not assessed"
                          : n === "intelligenceGaps"
                            ? gaps || missing
                            : recommendations || missing
                }
                placeholder="CİTEM could not find this section. Add it here before saving."
              />
            </label>
          ))}
          <div className="flex flex-wrap gap-2">
            <button type="submit" disabled={busy} className="rounded border border-slate-600 px-4 py-2">Create version</button>
            <button type="submit" name="downloadAfterSave" value="yes" disabled={busy} className="rounded bg-cyan-400 px-4 py-2 font-semibold text-slate-950">Create version &amp; download PDF</button>
          </div>
        </form>
      </section>
      <section hidden={view !== "History"} className="card">
        <h2 className="text-xl font-semibold">Version history</h2>
        <p className="text-sm text-amber-200">
          Publishing creates an immutable intelligence record. Later edits
          require a new version.
        </p>
        <div className="mt-3 space-y-2">
          {versions.length === 0 ? (
            <p className="text-slate-400">No versions yet.</p>
          ) : (
            versions.map((v) => (
              <div
                className="rounded border border-slate-700 p-3"
                key={String(v.id)}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <Link
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-cyan-300"
                    href={`/projects/${projectId}/reports/${report.id}/versions/${v.id}`}
                  >
                    Version {String(v.version_number)} ·{" "}
                    {String(v.version_status)}
                  </Link>
                  {v.id === report.authoritative_version_id && (
                    <strong>Authoritative</strong>
                  )}
                </div>
                {(!view || view === "History") && (
                  <QualityReview
                    project={projectId}
                    report={String(report.id)}
                    version={String(v.id)}
                  />
                )}
                <p>{String(v.change_summary)}</p>
                <p className="text-xs text-slate-400">
                  {String(v.product_type_snapshot)} ·{" "}
                  {String(v.confidence_snapshot)} · {String(v.created_at)}
                </p>
              </div>
            ))
          )}
        </div>
      </section>
      {(view === "Review" || view === "History") && (
        <section className="card">
          <h2 className="text-xl font-semibold">Review saved versions</h2>
          {versions.length === 0 && <p>No saved versions yet.</p>}
          {versions
            .filter((v) => v.version_status === "SAVED")
            .map((v) => (
              <div key={String(v.id)}>
                <h3>Version {String(v.version_number)}</h3>
                <QualityReview
                  project={projectId}
                  report={String(report.id)}
                  version={String(v.id)}
                />
              </div>
            ))}
        </section>
      )}
      <section hidden={view !== "Review"} className="card">
        <h2 className="text-xl font-semibold">Change awareness</h2>
        <p className="text-sm text-slate-400">
          Reference snapshots remain historical. Current records may be
          unchanged, updated, archived, unavailable, or newly added to the
          draft; changes never rewrite a version or its confidence.
        </p>
      </section>
      <p aria-live="polite" className="text-sm text-cyan-200">
        {message}
      </p>
    </div>
  );
}
