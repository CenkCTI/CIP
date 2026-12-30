import type { JSONContent } from "@tiptap/react";
export type Material = {
  id: string;
  kind: string;
  token: string;
  title: string;
  summary: string | null;
  stamp?: string;
  details: Record<string, unknown>;
  direct_ids?: string[];
  inherited_ids?: string[];
};
export type Production = {
  revision: number;
  generation: number;
  pins: Record<string, Material>;
  metadata: Record<string, string>;
  figures: unknown[];
  irs: { id: string; requirement: string }[];
  sources: { id: string; title: string }[];
  sessions: { id: string; title: string }[];
};
export const keyOf = (row: Material) => row.kind + ":" + row.id;
export function display(x: unknown): string {
  if (Array.isArray(x)) return x.map(display).join(", ");
  if (x && typeof x === "object")
    return Object.entries(x)
      .filter(([k]) => !/(id|token|hash|fingerprint)$/i.test(k))
      .map(([k, v]) => k + " · " + display(v))
      .join(" / ");
  return String(x ?? "").replace(
    /[a-f\d]{8}-(?:[a-f\d]{4}-){3}[a-f\d]{12}/gi,
    "[internal reference]",
  );
}
export const defang = (x: string) =>
  x
    .replace(/^https?:/i, (t) =>
      t.toLowerCase() === "https:" ? "hxxps:" : "hxxp:",
    )
    .replace(/(?<!\[)\.(?!\])/g, "[.]")
    .replace(/(?<!\[)@(?!\])/g, "[@]");
export function csv(rows: string[][]) {
  return rows
    .map((row) =>
      row
        .map(
          (cell) =>
            '"' +
            (/^[\s\u0000-\u001f]*[=+@-]/.test(cell) ? "'" : "") +
            cell.replaceAll('"', '""') +
            '"',
        )
        .join(","),
    )
    .join("\r\n");
}
export function para(value: string, level?: number): JSONContent {
  return {
    type: level ? "heading" : "paragraph",
    ...(level ? { attrs: { level } } : {}),
    content: value ? [{ type: "text", text: value }] : [],
  };
}
export function table(rows: string[][]): JSONContent {
  if (
    !rows.length ||
    rows.length > 150 ||
    !rows[0].length ||
    rows[0].length > 20 ||
    rows.some((row) => row.length !== rows[0].length)
  )
    throw Error("Invalid or oversized table.");
  return {
    type: "table",
    content: rows.map((row, i) => ({
      type: "tableRow",
      content: row.map((text) => ({
        type: i ? "tableCell" : "tableHeader",
        attrs: { colspan: 1, rowspan: 1, colwidth: null, align: null },
        content: [para(text || "—")],
      })),
    })),
  };
}
export const columns = [
  "Indicator",
  "Type",
  "Context",
  "Source",
  "Confidence",
  "Verification",
  "First seen",
  "Last seen",
  "Relevance",
  "Analyst note",
];
export function materialRows(
  items: Material[],
  safe: boolean,
  fields: string[],
  group: boolean,
) {
  if (!items.length) return [];
  if (items.every((x) => x.kind === "INDICATOR")) {
    const seen = new Set<string>();
    const output: string[][] = [];
    for (const x of items) {
      const d = x.details;
      const key = display(d.type) + "|" + x.title.trim();
      if (seen.has(key)) continue;
      seen.add(key);
      output.push([
        safe ? defang(x.title) : x.title,
        display(d.type),
        display(d.roles),
        display(d.origin),
        display(d.confidence),
        display(d.verification) || "Unverified",
        display(d.first),
        display(d.last),
        display(d.relevance),
        x.summary ?? "",
      ]);
    }
    if (group) output.sort((a, b) => a[2].localeCompare(b[2]));
    return [columns, ...output].map((row) =>
      row.filter((_, i) => fields.includes(columns[i])),
    );
  }
  if (items.every((x) => x.kind === "MITRE")) {
    const output = items.map((x) => {
      const d = x.details;
      return [
        x.title,
        display(d.tactic),
        display(d.behavior) || "No reviewed behavior",
        display(d.campaigns) || "No campaign link",
        display(d.origin) || "Investigation technique",
        display(d.rationale),
        display(d.evidence),
        display(d.status) || "Unassessed",
        display(d.release),
      ];
    });
    if (group) output.sort((a, b) => a[1].localeCompare(b[1]));
    return [
      [
        "Technique",
        "Tactic",
        "Reported behavior",
        "Campaign",
        "Origin / scope",
        "Rationale",
        "Basis",
        "Assessment",
        "Release",
      ],
      ...output,
    ];
  }
  return [
    ["Kind", "Record", "Summary", "Status", "Confidence", "Revision"],
    ...items.map((x) => [
      x.kind,
      x.kind === "INDICATOR" && safe ? defang(x.title) : x.title,
      x.summary ?? "",
      display(x.details.status),
      display(x.details.confidence),
      display(x.details.revision),
    ]),
  ];
}
export function blocks(
  items: Material[],
  mode: string,
  rows: string[][],
): JSONContent[] {
  if (mode === "Table") return [table(rows), para("")];
  return items.flatMap((x) => {
    const d = x.details;
    if (x.kind === "INDICATOR")
      return [
        para(
          defang(x.title) + " · " + (display(d.verification) || "Unverified"),
        ),
      ];
    if (x.kind === "FROZEN") {
      const packet = d.packet as { rows?: unknown[] };
      if (!packet?.rows?.length)
        throw Error("Frozen output has no available rows.");
      return [
        para(x.title + " · selected frozen rows · r" + d.revision, 3),
        ...packet.rows.map((item) => para(display(item))),
      ];
    }
    const lines = [para(x.summary || x.title)];
    if (mode !== "Statement")
      lines.push(
        para(
          "Confidence · " +
            (display(d.confidence) || "Not assessed") +
            " / " +
            (display(d.status) || "No status"),
        ),
      );
    if (mode === "Full")
      for (const name of [
        "question",
        "confidenceRationale",
        "supporting",
        "contradicting",
        "limiting",
        "limitations",
        "gaps",
        "alternatives",
        "implications",
        "changeConditions",
        "rationale",
        "criticality",
        "expected",
        "plan",
        "trigger",
        "method",
        "revision",
      ]) {
        const value = display(d[name]);
        if (value) lines.push(para(name + " · " + value));
      }
    if (mode === "Card")
      return [{ type: "blockquote", content: [para(x.title), ...lines] }];
    return mode === "Statement" ? lines : [para(x.title, 3), ...lines];
  });
}
