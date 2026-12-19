import type { JSONContent } from "@tiptap/react";
import type { Figure } from "./visuals";
import { metadataSchema } from "./publication";

export type Profile = "internal" | "external";
export type DocumentModel = {
  title: string;
  type: string;
  status: string;
  metadata: Record<string, string>;
  content: JSONContent;
  figures: Figure[];
  references: string[];
  assessment?: Record<string, string>;
  warnings: string[];
};
const uuid = /\b[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}\b/gi;
const urls = /https?:\/\/[^\s<>"']+/gi;
export function publicText(value: string) {
  return value
    .replace(urls, "[link removed]")
    .replace(uuid, "[identifier removed]")
    .replace(/\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi, "[email removed]")
    .replace(
      /(?:s3|gs|supabase):\/\/[^\s]+|(?:\/storage\/v1\/[^\s]+)|(?:\b(?:private|uploads|buckets)\/[^\s]+)/gi,
      "[path removed]",
    )
    .replace(/\bhttps?:/gi, "[link removed]")
    .replace(
      /\b(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})\b/g,
      "$1[.]$2[.]$3[.]$4",
    )
    .replace(/\b([a-z0-9-]+)\.([a-z]{2,})(?=\b)/gi, "$1[.]$2");
}
export function projectDocument(
  input: Omit<DocumentModel, "warnings">,
  profile: Profile,
): DocumentModel {
  const metadata = metadataSchema.parse(input.metadata);
  if (profile === "internal") return { ...input, metadata, warnings: [] };
  const warnings = [
    "Review free text for sensitive information before sharing. All links, internal references and figures are excluded.",
  ];
  function visit(n: JSONContent): JSONContent {
    const out = { ...n };
    if (out.text) out.text = publicText(out.text);
    if (out.marks) out.marks = out.marks.filter((m) => m.type !== "link");
    if (out.content) out.content = out.content.map(visit);
    return out;
  }
  const safeMeta = Object.fromEntries(
    Object.entries(metadata)
      .filter(([k]) =>
        [
          "Subtitle",
          "Language",
          "TLP",
          "Purpose",
          "Scope",
          "Reporting period",
          "Analytical confidence",
          "Confidence rationale",
          "Levels",
        ].includes(k),
      )
      .map(([k, v]) => [k, publicText(v)]),
  );
  return {
    ...input,
    title: publicText(input.title),
    metadata: safeMeta,
    content: visit(input.content),
    figures: [],
    references: [],
    assessment: undefined,
    warnings,
  };
}
export function outline(doc: JSONContent) {
  const rows: { level: number; text: string }[] = [];
  const text = (n: JSONContent): string =>
    n.text ?? (n.content ?? []).map(text).join("");
  function walk(n: JSONContent) {
    if (n.type === "heading")
      rows.push({ level: Number(n.attrs?.level ?? 1), text: text(n) });
    n.content?.forEach(walk);
  }
  walk(doc);
  return rows;
}
