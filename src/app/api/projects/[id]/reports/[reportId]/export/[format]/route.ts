import { createHash } from "node:crypto";
import {
  projectDocument,
  outline,
  type Profile,
} from "@/lib/reports/dissemination";
import { renderDocx } from "@/lib/reports/docx";
import type { JSONContent } from "@tiptap/react";
import { metadataSchema } from "@/lib/reports/publication";
import { validatedFigures } from "@/lib/reports/figure-png";
import React from "react";
import { NextResponse } from "next/server";
import { Document, renderToBuffer } from "@react-pdf/renderer";
import { requireUser } from "@/lib/auth";
import {
  parseJsonDoc,
  safeReportFilename,
  type ReportDoc,
} from "@/lib/reports/schema";
import {
  escapeHtml,
  standaloneHtml,
  tiptapToMarkdown,
} from "@/lib/reports/render";
import { BrandedReportPdf } from "@/lib/reports/branded-pdf";
import { isReportPdfAppearance } from "@/lib/reports/pdf-appearance";
import { attributionDisclaimer } from "@/lib/reports/versioning";
export const runtime = "nodejs";
type Row = Record<string, unknown>;
const assessmentFields = [
  ["Executive summary", "executive_summary_snapshot"],
  ["Key judgments", "key_judgments_snapshot"],
  ["Confidence", "confidence_snapshot"],
  ["Intelligence gaps", "intelligence_gaps_snapshot"],
  ["Recommendations", "recommendations_snapshot"],
  ["Change summary", "change_summary"],
] as const;
function appendix(v: Row) {
  return ((v.report_version_references as Row[]) ?? []).map(
    (r) =>
      `${String(r.reference_type)}: ${String(r.label_snapshot)} | state ${JSON.stringify(r.state_snapshot)} | source updated ${String(r.source_updated_at)}`,
  );
}
function versionMarkdown(v: Row, content: ReportDoc) {
  const fields = assessmentFields
    .map(([label, key]) => `## ${label}\n\n${String(v[key])}`)
    .join("\n\n");
  const disclaimer =
    v.product_type_snapshot === "ATTRIBUTION_ASSESSMENT"
      ? `\n\n## Attribution disclaimer\n\n${attributionDisclaimer}`
      : "";
  return `# ${String(v.title_snapshot)}\n\n**Product type:** ${String(v.product_type_snapshot)}  \n**Version:** ${String(v.version_number)} (${String(v.version_status)})  \n**Created:** ${String(v.created_at)}  \n**Issued:** ${String(v.published_at ?? "Not issued")}  \n**Author:** Analyst ${String(v.created_by)}\n\n${fields}\n\n## Frozen report content\n\n${tiptapToMarkdown(content)}\n\n## Referenced-record appendix\n\n${
    appendix(v)
      .map((x) => `- ${x}`)
      .join("\n") || "No references."
  }${disclaimer}\n`;
}
function versionHtml(v: Row, content: Parameters<typeof standaloneHtml>[0]) {
  const body =
    assessmentFields
      .map(
        ([label, key]) =>
          `<h2>${escapeHtml(label)}</h2><p>${escapeHtml(String(v[key]))}</p>`,
      )
      .join("") +
    `<h2>Frozen report content</h2>` +
    standaloneHtml(content, {
      title: String(v.title_snapshot),
      type: String(v.product_type_snapshot),
      status: `Version ${String(v.version_number)} · ${String(v.version_status)}`,
      updated_at: String(v.created_at),
    }).match(/<body>([\s\S]*)<\/body>/)?.[1] +
    `<h2>Referenced-record appendix</h2><ul>${appendix(v)
      .map((x) => `<li>${escapeHtml(x)}</li>`)
      .join("")}</ul>` +
    (v.product_type_snapshot === "ATTRIBUTION_ASSESSMENT"
      ? `<h2>Attribution disclaimer</h2><p>${escapeHtml(attributionDisclaimer)}</p>`
      : "");
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>${escapeHtml(String(v.title_snapshot))} v${String(v.version_number)}</title><style>body{font-family:Arial,sans-serif;line-height:1.55;max-width:900px;margin:40px auto;color:#111827}table{border-collapse:collapse;width:100%}td,th{border:1px solid #cbd5e1;padding:6px}</style></head><body><h1>${escapeHtml(String(v.title_snapshot))}</h1><p><strong>${escapeHtml(String(v.product_type_snapshot))}</strong> · Version ${String(v.version_number)} · ${escapeHtml(String(v.version_status))}<br>Created ${escapeHtml(String(v.created_at))} · Issued ${escapeHtml(String(v.published_at ?? "Not issued"))} · Analyst ${escapeHtml(String(v.created_by))}</p>${body}</body></html>`;
}
export async function GET(
  request: Request,
  {
    params,
  }: { params: Promise<{ id: string; reportId: string; format: string }> },
) {
  const { id, reportId, format } = await params;
  const { supabase, user } = await requireUser();
  const { data: project } = await supabase
    .from("projects")
    .select("owner_id")
    .eq("id", id)
    .single();
  if (!project || project.owner_id !== user.id)
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  const { data: report } = await supabase
    .from("reports")
    .select("*")
    .eq("project_id", id)
    .eq("id", reportId)
    .single();
  if (!report)
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  const url = new URL(request.url),
    versionId = url.searchParams.get("versionId"),
    authoritative = url.searchParams.get("scope") === "authoritative";
  let record: Row = report,
    versioned = false;
  if (versionId || authoritative) {
    let q = supabase
      .from("report_versions")
      .select("*,report_version_references(*)")
      .eq("project_id", id)
      .eq("report_id", reportId);
    q = versionId
      ? q.eq("id", versionId)
      : q.eq("id", report.authoritative_version_id ?? "");
    const { data: v } = await q.single();
    if (!v) return NextResponse.json({ error: "Not found" }, { status: 404 });
    record = v;
    versioned = true;
  }
  let assets = supabase
    .from(versioned ? "report_version_production" : "report_production")
    .select("figures,metadata,pins")
    .eq("project_id", id)
    .eq("report_id", reportId);
  if (versioned) assets = assets.eq("version_id", String(record.id));
  const { data: production, error: assetError } = await assets.maybeSingle();
  if (assetError && !["PGRST205", "42P01"].includes(assetError.code))
    return NextResponse.json(
      { error: "Unable to verify report figures." },
      { status: 503 },
    );
  let figures;
  try {
    figures = validatedFigures(production?.figures);
  } catch {
    return NextResponse.json(
      { error: "Invalid report figures." },
      { status: 422 },
    );
  }
  if (versioned) {
    const { data: provenance, error: provenanceError } = await supabase
      .from("report_version_provenance")
      .select("bindings")
      .eq("project_id", id)
      .eq("report_id", reportId)
      .eq("version_id", String(record.id))
      .maybeSingle();
    if (provenanceError && !["PGRST205", "42P01"].includes(provenanceError.code))
      return NextResponse.json({ error: "Unable to verify version provenance." }, { status: 503 });
    const extra: Row[] = [];
    for (const binding of (provenance?.bindings ?? []) as Row[]) {
      const snapshot = (binding.snapshot ?? {}) as Row;
      extra.push({
        reference_type: snapshot.kind ?? "ANALYTICAL",
        label_snapshot: snapshot.title ?? snapshot.outputType ?? "Analytical output",
        source_updated_at: snapshot.savedAt,
        state_snapshot: { revision: snapshot.revision, purpose: binding.purpose, status: snapshot.status },
      });
    }
    for (const pin of Object.values(production?.pins ?? {}) as Row[])
      extra.push({ reference_type: pin.kind, label_snapshot: pin.title,
        source_updated_at: pin.stamp, state_snapshot: { revision: (pin.details as Row | undefined)?.revision } });
    record = { ...record, report_version_references: [
      ...((record.report_version_references ?? []) as Row[]), ...extra,
    ] };
  }
  const appearanceParam = url.searchParams.get("appearance");
  if (
    format === "pdf" &&
    appearanceParam !== null &&
    !isReportPdfAppearance(appearanceParam)
  )
    return NextResponse.json(
      { error: "Unsupported PDF appearance." },
      { status: 400 },
    );
  const appearance =
    format === "pdf" && isReportPdfAppearance(appearanceParam)
      ? appearanceParam
      : "original";
  const parsed = parseJsonDoc(
    versioned ? record.content_snapshot : record.content,
  );
  if (!parsed.success)
    return NextResponse.json(
      { error: "Report content is invalid." },
      { status: 422 },
    );
  const ext =
    format === "docx"
      ? "docx"
      : format === "md"
        ? "md"
        : format === "html"
          ? "html"
          : format === "pdf"
            ? "pdf"
            : "";
  if (!ext)
    return NextResponse.json(
      { error: "Unsupported export format." },
      { status: 400 },
    );
  const info = metadataSchema.safeParse(production?.metadata ?? {});
  if (!info.success)
    return NextResponse.json(
      { error: "Invalid product metadata." },
      { status: 422 },
    );
  const profile = url.searchParams.get("profile") ?? "internal";
  if (profile !== "internal" && profile !== "external")
    return NextResponse.json({ error: "Invalid profile." }, { status: 400 });
  const rawModel = {
    title: String(versioned ? record.title_snapshot : report.title),
    type: String(versioned ? record.product_type_snapshot : report.type),
    status: String(versioned ? record.version_status : report.status),
    metadata: info.data,
    content: parsed.data as JSONContent,
    figures,
    references: versioned ? appendix(record) : [],
    assessment: versioned ? Object.fromEntries(assessmentFields.map(([label, key]) => [label, String(record[key] ?? "Not provided")])) : undefined,
  };
  const model = projectDocument(rawModel, profile as Profile);
  const digest = createHash("sha256")
    .update(
      JSON.stringify({
        model,
        version: versioned ? record.id : report.draft_revision,
      }),
    )
    .digest("hex");
  if (url.searchParams.get("preview") === "1")
    return NextResponse.json(
      { model, digest, outline: outline(model.content) },
      { headers: { "Cache-Control": "no-store" } },
    );
  if (
    profile === "external" &&
    (url.searchParams.get("reviewed") !== digest ||
      url.searchParams.get("confirm") !== "yes")
  )
    return NextResponse.json(
      { error: "Review the current external preview before downloading." },
      { status: 409 },
    );
  const marking = model.metadata.TLP ?? "";
  const props = Object.entries(model.metadata)
    .filter(([k, v]) => v && k !== "citationIndex")
    .map(([k, v]) => ({
      type: "paragraph",
      content: [{ type: "text", text: k + " · " + v }],
    }));
  const rendered = {
    ...model.content,
    content: [...props, ...(model.content.content ?? [])],
  };
  figures = model.figures;
  const images = figures
    .map((f, i) =>
      f.include
        ? `<figure style="text-align:${f.align}"><img width="${f.width}%" alt="${escapeHtml(f.alt)}" src="${f.data}"><figcaption>Figure ${i + 1} · ${escapeHtml(f.caption)} — ${escapeHtml(f.source)}</figcaption></figure>`
        : "",
    )
    .join("");
  const stem = versioned
    ? `${String(record.title_snapshot)}-v${String(record.version_number)}`
    : String(record.title);
  const headers = {
    "Content-Disposition": `attachment; filename="${safeReportFilename(stem, ext)}"`,
  };
  if (format === "docx") {
    try {
      const data = await renderDocx(model);
      return new NextResponse(new Uint8Array(data), {
        headers: {
          ...headers,
          "Content-Type":
            "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
        },
      });
    } catch {
      return NextResponse.json(
        { error: "Unable to generate DOCX." },
        { status: 500 },
      );
    }
  }
  if (profile === "external") {
    // Use only projected fields for every format, including cover metadata.
    record = {
      title: model.title,
      title_snapshot: model.title,
      type: model.type,
      product_type_snapshot: model.type,
      status: model.status,
      version_status: model.status,
      version_number: versioned ? record.version_number : undefined,
      created_at: "",
      updated_at: "",
      published_at: "",
      created_by: "",
      report_version_references: [],
    };
    versioned = false;
  }
  if (format === "md")
    return new NextResponse(
      (versioned
        ? versionMarkdown(record, rendered)
        : tiptapToMarkdown(rendered, model.title)) +
        (images ? "\n\n" + images : ""),
      {
        headers: { ...headers, "Content-Type": "text/markdown; charset=utf-8" },
      },
    );
  if (format === "html")
    return new NextResponse(
      (versioned
        ? versionHtml(record, rendered)
        : standaloneHtml(rendered, {
            title: model.title,
            type: String(report.type),
            status: String(report.status),
            updated_at: String(report.updated_at ?? ""),
          })
      ).replace("</body>", () => images + "</body>"),
      { headers: { ...headers, "Content-Type": "text/html; charset=utf-8" } },
    );
  try {
    const buf = await renderToBuffer(
      React.createElement(BrandedReportPdf, {
        record,
        content: rendered,
        versioned,
        appearance,
        figures,
        marking,
      }) as React.ReactElement<React.ComponentProps<typeof Document>>,
    );
    if (
      !buf.subarray(0, 4).equals(Buffer.from("%PDF")) ||
      !buf.includes(Buffer.from("%%EOF"))
    )
      throw new Error();
    return new NextResponse(new Uint8Array(buf), {
      headers: { ...headers, "Content-Type": "application/pdf" },
    });
  } catch {
    return NextResponse.json(
      { error: "Unable to generate PDF export." },
      { status: 500 },
    );
  }
}
