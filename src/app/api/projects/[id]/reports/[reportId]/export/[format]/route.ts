import {
  cleanBody,
  exportDetails,
  printDate,
  statusText,
  plain,
} from "@/lib/reports/export-document";
import { para } from "@/lib/reports/production";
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

import { NextResponse } from "next/server";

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
import { renderBrandedPdf } from "@/lib/reports/branded-pdf";
import { isReportPdfAppearance } from "@/lib/reports/pdf-appearance";
import { attributionDisclaimer } from "@/lib/reports/versioning";
export const runtime = "nodejs";
type Row = Record<string, unknown>;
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
  let assets = (
    versioned
      ? supabase
          .from("report_version_production")
          .select("figures,metadata,pins")
      : supabase
          .from("report_production")
          .select("figures,metadata,pins,revision")
  )
    .eq("project_id", id)
    .eq("report_id", reportId);
  if (versioned) assets = assets.eq("version_id", String(record.id));
  const { data: production, error: assetError } = await assets.maybeSingle();
  if (assetError && !["PGRST205", "42P01"].includes(assetError.code))
    return NextResponse.json(
      { error: "Unable to verify report figures." },
      { status: 503 },
    );
  if (
    !versioned &&
    ((url.searchParams.has("revision") &&
      url.searchParams.get("revision") !== String(report.draft_revision)) ||
      (url.searchParams.has("production") &&
        url.searchParams.get("production") !==
          String((production as Row | null)?.revision ?? 0)))
  )
    return NextResponse.json(
      { error: "Draft or attachments changed. Reload before downloading." },
      { status: 409 },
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
    if (
      provenanceError &&
      !["PGRST205", "42P01"].includes(provenanceError.code)
    )
      return NextResponse.json(
        { error: "Unable to verify version provenance." },
        { status: 503 },
      );
    const extra: Row[] = [];
    for (const binding of (provenance?.bindings ?? []) as Row[]) {
      const snapshot = (binding.snapshot ?? {}) as Row;
      extra.push({
        label_snapshot:
          snapshot.title ?? snapshot.outputType ?? "Analytical output",
      });
    }
    record = {
      ...record,
      report_version_references: [
        ...((record.report_version_references ?? []) as Row[]),
        ...extra,
      ],
    };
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
  const tr = info.data.Language === "TR";
  const content = cleanBody(parsed.data as JSONContent);
  const details = exportDetails(
    content,
    info.data,
    versioned ? record : {},
    production?.pins ?? {},
  );
  const kind = String(
    (versioned ? record.product_type_snapshot : report.type) ?? "OTHER",
  );
  const type =
    kind === "OTHER"
      ? tr
        ? "İstihbarat raporu"
        : "Intelligence report"
      : kind.replaceAll("_", " ");
  const status = versioned
    ? "v" +
      String(record.version_number) +
      " · " +
      statusText(record.version_status, tr)
    : statusText("DRAFT", tr);
  const model = projectDocument(
    {
      title: String(versioned ? record.title_snapshot : report.title),
      type,
      status,
      metadata: info.data,
      content,
      figures: figures.filter((f) => f.include),
      references: details.references,
      assessment: details.assessment,
    },
    profile as Profile,
  );
  if (profile === "internal") model.warnings.push(...details.warnings);
  const reportDate =
    profile === "internal"
      ? printDate(
          versioned
            ? record.published_at || record.created_at
            : report.updated_at,
          tr,
        )
      : "";
  const disclaimer =
    kind === "ATTRIBUTION_ASSESSMENT" ? attributionDisclaimer : "";
  const digest = createHash("sha256")
    .update(
      JSON.stringify({
        model,
        reportDate,
        disclaimer,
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
  const bodyText = plain(model.content);
  const parts = Object.entries(model.metadata).filter(
    ([k, v]) =>
      v &&
      k !== "citationIndex" &&
      k !== "Language" &&
      !bodyText.includes(k + " · " + v),
  );
  const props = parts.map(([k, v]) => para(k + " · " + v));
  const supplemental = Object.entries(model.assessment ?? {}).flatMap(
    ([k, v]) => [para(k, 2), para(v)],
  );
  const rendered = {
    ...model.content,
    content: [
      ...props,
      ...supplemental,
      ...(model.content.content ?? []),
      ...(model.references.length
        ? [
            para(tr ? "Kaynakça" : "References", 2),
            ...model.references.map((r) => para(r)),
          ]
        : []),
      ...(disclaimer ? [para(disclaimer)] : []),
    ],
  };
  figures = model.figures;
  const images = figures
    .map((f, i) =>
      f.include
        ? `<figure style="text-align:${f.align}"><img width="${f.width}%" alt="${escapeHtml(f.alt)}" src="${f.data}"><figcaption>${tr ? "Şekil" : "Figure"} ${i + 1} · ${escapeHtml(f.caption)} — ${escapeHtml(f.source)}</figcaption></figure>`
        : "",
    )
    .join("");
  const stem = versioned
    ? model.title + "-v" + String(record.version_number)
    : model.title;
  const headers = {
    "Cache-Control": "private, no-store",
    "Content-Disposition": `attachment; filename="${safeReportFilename(stem, ext)}"`,
  };
  if (format === "docx") {
    try {
      const data = await renderDocx({
        ...model,
        status: [model.status, reportDate].filter(Boolean).join(" · "),
        content: disclaimer
          ? {
              ...model.content,
              content: [...(model.content.content ?? []), para(disclaimer)],
            }
          : model.content,
      });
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
  const statusLine = [model.status, reportDate].filter(Boolean).join(" · ");
  if (format === "md")
    return new NextResponse(
      tiptapToMarkdown(
        {
          ...rendered,
          content: [para(model.type + " · " + statusLine), ...rendered.content],
        },
        model.title,
      ) + (images ? "\n\n" + images : ""),
      {
        headers: { ...headers, "Content-Type": "text/markdown; charset=utf-8" },
      },
    );
  if (format === "html")
    return new NextResponse(
      standaloneHtml(rendered, {
        title: model.title,
        type: model.type,
        status: statusLine,
        language: tr ? "tr" : "en",
      }).replace("</body>", () => images + "</body>"),
      { headers: { ...headers, "Content-Type": "text/html; charset=utf-8" } },
    );
  try {
    const buf = await renderBrandedPdf({
      record: {
        title: model.title,
        title_snapshot: model.title,
        type: model.type,
        product_type_snapshot: model.type,
        status: statusText("DRAFT", tr),
        version_status: statusText(record.version_status, tr),
        version_number: record.version_number,
        created_at: profile === "internal" ? record.created_at : null,
        updated_at: profile === "internal" ? record.updated_at : null,
        published_at: profile === "internal" ? record.published_at : null,
      },
      issued: versioned && !!record.published_at,
      tr,
      versioned,
      appearance,
      figures,
      marking,
      content: {
        ...rendered,
        content: [
          ...parts
            .filter(([k]) => k !== "TLP")
            .map(([k, v]) => para(k + " · " + v)),
          ...supplemental,
          ...(model.content.content ?? []),
        ],
      } as ReportDoc,
      references: model.references,
      disclaimer,
    });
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
