import { z } from "zod";
import { display, table, para, type Material } from "./production";
export const figureSchema = z
  .object({
    data: z
      .string()
      .max(1100000)
      .regex(/^data:image\/png;base64,[A-Za-z0-9+/]+={0,2}$/),
    caption: z.string().trim().min(1).max(320),
    alt: z.string().trim().min(1).max(320),
    source: z.string().trim().min(1).max(300),
    align: z.enum(["left", "center", "right"]),
    width: z.number().int().min(25).max(100),
    include: z.boolean(),
  })
  .strict();
export type Figure = z.infer<typeof figureSchema>;
export const figuresSchema = z.array(figureSchema).max(10);
export type Entry = {
  id: string;
  kind: string;
  data: Record<string, unknown>;
  revision: number;
};
const score: Record<string, string> = {
  CONSISTENT: "C",
  INCONSISTENT: "I",
  NEUTRAL: "N",
};
export function achMatrix(entries: Entry[], exclude: string[] = []) {
  const by = (kind: string) =>
    entries
      .filter((x) => x.kind === kind)
      .sort(
        (a, b) =>
          Number(a.data.order ?? 0) - Number(b.data.order ?? 0) ||
          a.id.localeCompare(b.id),
      );
  const hypotheses = by("ACH_HYPOTHESIS"),
    all = by("ACH_EVIDENCE"),
    evidence = all.filter((x) => !exclude.includes(x.id));
  if (
    !hypotheses.length ||
    !evidence.length ||
    hypotheses.length > 18 ||
    evidence.length > 140
  )
    throw Error("Missing or oversized matrix. No rows were truncated.");
  const cells = new Map<string, string>();
  for (const { data: d } of by("ACH_CELL")) {
    const h = hypotheses.find((x) => x.id === d.memberId);
    const e = all.find((x) => x.id === d.evidenceId);
    if (
      !h ||
      !e ||
      d.hypothesisVersion !== h.data.hypothesisVersion ||
      Number(d.evidenceRevision) !== e.revision
    )
      throw Error("Stale ACH cell. Review the saved matrix first.");
    const key = e.id + ":" + h.id;
    if (cells.has(key)) throw Error("Duplicate ACH coordinate.");
    cells.set(key, score[String(d.state)] ?? "?");
  }
  return [
    [
      "Evidence",
      "Diagnosticity",
      ...hypotheses.map((x) => display(x.data.title)),
    ],
    ...evidence.map((e) => [
      display(e.data.statement),
      display(e.data.diagnosticity),
      ...hypotheses.map((h) => cells.get(e.id + ":" + h.id) ?? "?"),
    ]),
  ];
}
export function visualRows(kind: string, items: Material[]) {
  if (!items.length) throw Error("Select records first.");
  if (kind === "Timeline") {
    if (items.some((x) => x.kind !== "TIMELINE_EVENT"))
      throw Error("Choose timeline events only.");
    return [
      ["Event time", "Event", "Assessment", "Confidence", "Description"],
      ...[...items]
        .sort(
          (a, b) =>
            Number(!a.details.date) - Number(!b.details.date) ||
            String(a.details.date ?? "").localeCompare(
              String(b.details.date ?? ""),
            ),
        )
        .map((x) => [
          display(x.details.label) || display(x.details.date) || "Unknown",
          x.title,
          display(x.details.status),
          display(x.details.confidence),
          x.summary ?? "",
        ]),
    ];
  }
  const fields: Record<string, string[]> = {
    QIC_DIMENSION: [
      "dimension",
      "state",
      "rationale",
      "limitations",
      "reviewOn",
    ],
    ASSUMPTION: [
      "statement",
      "criticality",
      "necessity",
      "status",
      "rationale",
      "impact",
      "plan",
    ],
    SIGNPOST: [
      "title",
      "baseline",
      "expected",
      "trigger",
      "window",
      "reviewOn",
      "implications",
    ],
    FINDING: ["title", "statement", "rationale", "limitations"],
    OBSERVATION: ["date", "observation", "status", "rationale"],
  };
  if (!fields[kind] || items.some((x) => x.kind !== kind))
    throw Error("Select matching " + kind + " records.");
  return [
    fields[kind],
    ...items.map((x) => fields[kind].map((k) => display(x.details[k]))),
  ];
}
export function matrixReport(
  rows: string[][],
  excluded: string[],
  revision: number,
) {
  return [
    para(
      "ACH · " +
        (excluded.length ? "Sensitivity subset" : "Full matrix") +
        " · r" +
        revision,
      3,
    ),
    para(
      "C = consistent · I = inconsistent · N = neutral · ? = not assessed. No probability or winner implied.",
    ),
    ...(excluded.length
      ? [para("Excluded observations: " + excluded.join(" / "))]
      : []),
    table(rows),
    para(""),
  ];
}
