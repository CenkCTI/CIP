import type { JSONContent } from "@tiptap/react";
import { display, type Material } from "./production";
import { bibTitles, citationIndex, renumber } from "./publication";

type Row = Record<string, unknown>;
export const sections = [
  [
    "executiveSummary",
    "executive_summary_snapshot",
    "Executive summary",
    "Yönetici özeti",
    "özet|situation summary|durum özeti|threat overview|tehdit özeti",
  ],
  [
    "keyJudgments",
    "key_judgments_snapshot",
    "Key judgments",
    "Temel yargılar",
    "key intelligence judgments|judgments|analytical judgments|temel istihbarat yargıları|analitik yargılar|ana yargılar",
  ],
  [
    "confidence",
    "confidence_snapshot",
    "Confidence",
    "Güven",
    "analytical confidence|analitik güven|güven düzeyi|confidence and limitations|güven ve sınırlamalar",
  ],
  [
    "intelligenceGaps",
    "intelligence_gaps_snapshot",
    "Intelligence gaps",
    "İstihbarat boşlukları",
    "outstanding questions|açık sorular|bilgi boşlukları",
  ],
  [
    "recommendations",
    "recommendations_snapshot",
    "Recommendations",
    "Öneriler",
    "recommended actions|incident response|immediate recommendations|mitigation|önerilen adımlar|olay müdahalesi|acil öneriler|risk azaltma|müdahale",
  ],
] as const;
const normal = (s: string) =>
  s
    .toLowerCase()
    .replace(/\u0307/g, "")
    .replace(/ı/g, "i")
    .replace(/\s+/g, " ")
    .trim();
export function plain(node: JSONContent): string {
  if (node.type === "hardBreak") return "\n";
  return (
    node.text ??
    (node.content ?? [])
      .map(plain)
      .join(node.type === "paragraph" || node.type === "heading" ? "" : "\n")
  );
}
function rating(text: string) {
  return (
    text
      .trim()
      .match(
        /^(?:very\s+|çok\s+)?(?:high|medium|moderate|low|yüksek|orta|düşük)(?=$|[\s.,—–:;(-])/iu,
      )?.[0] ?? ""
  );
}
export function extractAssessment(
  doc: JSONContent,
  metadata: Record<string, string> = {},
  note = "",
) {
  const parts = {
    executiveSummary: "",
    keyJudgments: "",
    confidence: "",
    intelligenceGaps: "",
    recommendations: "",
  };
  let active: keyof typeof parts | undefined;
  let inline = "";
  for (const node of doc.content ?? []) {
    const text = plain(node).trim();
    const heading = normal(
      text.replace(/^(?:\d+[.)]?\s+|#+\s*)/, "").replace(/:$/, ""),
    );
    const field = sections.find(([, , en, tr, aliases]) =>
      normal([en, tr, aliases].join("|")).split("|").includes(heading),
    );
    if (node.type === "heading" || (node.type === "paragraph" && field)) {
      active = field?.[0];
      continue;
    }
    if (!text) continue;
    const line = text.match(
      /^(?:(?:analytical )?confidence|(?:analitik )?güven(?: düzeyi)?)\s*[:—–-]\s*(.+)/imu,
    );
    if (line) inline = line[1];
    if (active)
      parts[active] = [parts[active], text].filter(Boolean).join("\n");
  }
  const confidence =
    metadata["Analytical confidence"]?.trim() || inline || parts.confidence;
  parts.confidence =
    rating(confidence) || (confidence.length <= 100 ? confidence : "");
  const tr = metadata.Language === "TR";
  const missing = sections
    .filter(([key]) => !parts[key])
    .map((s) => s[tr ? 3 : 2]);
  // Legacy RPC requires nonempty fields. Keep absent values distinguishable
  // from prose and never substitute an analytical statement.
  const fields = {
    ...parts,
    changeSummary:
      note.trim() ||
      (tr
        ? "Rapor düzenleyicisinden kaydedildi"
        : "Saved from the report editor"),
  };
  // The complete document is always snapshotted. Do not truncate large sections
  // to fit the smaller, optional display fields.
  for (const [key] of sections)
    if (!fields[key] || fields[key].length > 20000) fields[key] = "—";
  return { parts, fields, missing };
}

export function printDate(value: unknown, tr = false) {
  if (typeof value !== "string" || !value) return "";
  const d = new Date(value);
  return Number.isNaN(d.getTime())
    ? ""
    : d.toLocaleDateString(tr ? "tr-TR" : "en-GB", {
        day: "numeric",
        month: "short",
        year: "numeric",
        timeZone: "UTC",
      });
}
export function statusText(value: unknown, tr: boolean) {
  const code = String(value);
  return (
    (tr
      ? (
          {
            DRAFT: "Taslak",
            SAVED: "Kaydedildi",
            PUBLISHED: "Yayımlandı",
            SUPERSEDED: "Önceki sürüm",
            WITHDRAWN: "Geri çekildi",
            REVIEW: "İncelemede",
            FINAL: "Son taslak",
          } as Record<string, string>
        )[code]
      : undefined) ?? code.replaceAll("_", " ")
  );
}

export function sourceMatches(doc: JSONContent, sources: Material[]) {
  const text = plain(doc);
  const codes = new Set<string>();
  const labels = new Map<string, Set<string>>();
  for (const match of text.matchAll(
    /\bSRC-(\d{1,6})\b(?:\s*(?:–|—|-|\.\.)\s*(?:SRC-)?(\d{1,6})\b)?/gi,
  )) {
    const start = Number(match[1]),
      end = Number(match[2] ?? match[1]);
    if (codes.size > 500) {
      codes.add("…");
      break;
    }
    if (end < start || end - start > 100) {
      codes.add(match[0]);
      continue;
    }
    for (let i = start; i <= end; i++)
      codes.add("SRC-" + String(i).padStart(match[1].length, "0"));
  }
  for (const line of text.split("\n")) {
    const m = line.trim().match(/^\[?(SRC-\d{1,6})\]?\s*[-:–—·]\s*(.+)$/i);
    if (!m) continue;
    const code = m[1].toUpperCase();
    const names = labels.get(code) ?? new Set<string>();
    labels.set(code, names.add(normal(m[2])));
  }
  const matched = new Map<string, Material>(),
    unresolved: string[] = [];
  const index = new Map<string, Material[]>();
  for (const source of sources) {
    const title = source.details.sourceTitle || source.title;
    const prefix = String(title).match(/^\[?(SRC-\d{1,6})\b/i)?.[1];
    for (const label of new Set(
      [title, source.details.publisher, prefix]
        .filter(Boolean)
        .map((x) => normal(String(x))),
    )) {
      const hits = index.get(label) ?? [];
      hits.push(source);
      index.set(label, hits);
    }
  }
  for (const code of codes) {
    const names = labels.get(code);
    const hits = index.get(normal(code)) ?? [];
    const byName = names?.size === 1 ? (index.get([...names][0]) ?? []) : [];
    const options = hits.length ? hits : byName;
    if (
      (names?.size ?? 0) > 1 ||
      options.length !== 1 ||
      (hits.length && byName.length && !byName.includes(hits[0]))
    )
      unresolved.push(code);
    else matched.set(code, options[0]);
  }
  return { matched, unresolved };
}

// Only remove stand-alone workflow labels in the report front matter.
// Preserve quotations, evidence, tables and narrative uses of the same words.
export function cleanBody(doc: JSONContent) {
  let front = true,
    first = true;
  function visit(n: JSONContent): JSONContent[] {
    if (n.type === "heading") {
      front =
        (first && n.attrs?.level === 1) ||
        /^(?:\d+[.)]?\s*)?(?:report metadata|rapor bilgileri|rapor künyesi|metadata)$/i.test(
          normal(plain(n)),
        );
      first = false;
    }
    if (
      !front ||
      !["paragraph", "bulletList", "orderedList", "listItem"].includes(
        n.type ?? "",
      )
    )
      return [n];
    if (n.type === "paragraph")
      return /^(?:durum|status)\s*:\s*(?:taslak|draft|saved|kaydedildi|published|yayımlandı|yayınlandı)$/i.test(
        plain(n).trim(),
      )
        ? []
        : [n];
    const content = n.content?.flatMap(visit);
    return content?.length ? [{ ...n, content }] : [];
  }
  return { ...doc, content: doc.content?.flatMap(visit) ?? [] };
}
export function exportDetails(
  doc: JSONContent,
  meta: Record<string, string>,
  record: Row,
  pins: Record<string, Material>,
) {
  const tr = meta.Language === "TR";
  const { parts } = extractAssessment(doc, meta);
  const assessment: Record<string, string> = {};
  const warnings: string[] = [];
  const body = normal(plain(doc));
  for (const [key, col, en, turkish] of sections) {
    let value = String(record[col] ?? "").trim();
    if (
      !value ||
      [
        "—",
        "Not included in the current report.",
        "Not assessed",
        "Not provided",
      ].includes(value)
    )
      continue;
    if (
      key === "confidence" &&
      value.length === 100 &&
      !body.includes(normal(value))
    ) {
      warnings.push(
        tr
          ? "Eski sürümün güven açıklaması eksik olabilir."
          : "Historical confidence may be incomplete.",
      );
      value = rating(value);
    }
    if (
      parts[key] &&
      normal(value).startsWith(normal(parts[key])) &&
      !normal(value).split(normal(parts[key])).join("").trim()
    )
      continue;
    if (
      !value ||
      body.includes(normal(value)) ||
      (key === "confidence" && normal(parts.confidence) === normal(value))
    )
      continue;
    assessment[tr ? turkish : en] = value;
  }
  const refs = new Set<string>();
  const sources = new Map<string, Material>();
  for (const item of Object.values(pins)) {
    const id = item.kind === "SOURCE" ? item.id : item.details?.source;
    if (typeof id === "string") sources.set(id, { ...item, id });
  }
  const { matched, unresolved } = sourceMatches(doc, [...sources.values()]);
  if (unresolved.length) warnings.push("Unlinked: " + unresolved.join(", "));
  const generated = bibTitles.some((t) => body.includes(normal(t)));
  const covered = new Set<string>();
  if (meta.citationIndex)
    try {
      const index = citationIndex(meta);
      if (generated) for (const entry of index) covered.add(entry.key);
      else {
        // Restore a missing numbered bibliography only when all stored markers
        // still have their original numbering. Never mutate the saved document.
        const rebuilt = renumber(doc, index, pins, meta.Language);
        if (rebuilt.index.some((entry, i) => entry.key !== index[i]?.key))
          warnings.push("Check citation order.");
        else if (rebuilt.index.length) {
          const bib = rebuilt.body.at(-1);
          for (const row of bib?.content?.slice(1) ?? []) refs.add(plain(row));
          for (const entry of rebuilt.index) covered.add(entry.key);
        }
      }
    } catch {
      warnings.push("Check the citation index.");
    }
  const aliases = new Map<string, string[]>();
  for (const [code, item] of matched)
    aliases.set(item.id, [...(aliases.get(item.id) ?? []), code]);
  for (const item of [...matched.values(), ...sources.values()]) {
    const key = "SOURCE:" + item.id;
    if (covered.has(key)) continue;
    covered.add(key);
    const labels = aliases.get(item.id) ?? [];
    const d = item.details;
    const line = [
      d.publisher,
      d.sourceTitle || item.title,
      printDate(d.published, tr),
      printDate(d.accessed, tr)
        ? (tr ? "Erişim " : "Accessed ") + printDate(d.accessed, tr)
        : "",
      typeof d.url === "string" &&
      /^https?:\/\/[^?@#\s]+$/i.test(d.url) &&
      !/supabase|storage\/v1/i.test(d.url)
        ? d.url
        : "",
    ]
      .map(display)
      .filter(Boolean)
      .join(" · ");
    if (line && !body.includes(normal(line)))
      refs.add([...labels, line].join(" · "));
  }
  for (const ref of (record.report_version_references ?? []) as Row[]) {
    if (ref.source_id && covered.has("SOURCE:" + ref.source_id)) continue;
    const title = display(ref.label_snapshot);
    if (
      title &&
      !body.includes(normal(title)) &&
      ![...sources.values()].some(
        (s) => s.title === title || s.details.sourceTitle === title,
      )
    )
      refs.add(title);
  }
  return { assessment, references: [...refs], warnings };
}
