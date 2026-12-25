import { describe, it, expect } from "vitest";
import { para, type Material } from "@/lib/reports/production";
import {
  sourceMatches,
  cleanBody,
  extractAssessment,
  exportDetails,
  plain,
} from "@/lib/reports/export-document";
import { createVersionSchema } from "@/lib/reports/versioning";
const source = (id: string, publisher: string): Material => ({
  id,
  kind: "SOURCE",
  title: "Bulletin " + id,
  summary: null,
  token: "a".repeat(32),
  details: {
    publisher,
    published: "2026-02-13",
    accessed: "2026-03-05",
    url: "https://reports.example.org/path",
  },
});
describe("One-screen export", () => {
  it("extracts each leaf once and preserves a long rationale in the report", () => {
    const reason = "Orta güven — " + "Açıklama. ".repeat(45);
    const doc = {
      type: "doc",
      content: [
        para("1. YÖNETİCİ ÖZETİ", 2),
        para("Bulgu"),
        para("Key Intelligence Judgments", 2),
        {
          type: "bulletList",
          content: [
            { type: "listItem", content: [para("Item A")] },
            { type: "listItem", content: [para("Item B")] },
          ],
        },
        para("Analitik güven", 2),
        para(reason),
        para("İstihbarat boşlukları", 2),
        para("Eksik bilgi"),
        para("Recommended Actions", 2),
        para("Doğrula"),
      ],
    };
    const { fields, missing } = extractAssessment(doc, { Language: "TR" });
    expect(missing).toEqual([]);
    expect(fields.keyJudgments).toBe("Item A\nItem B");
    expect(fields.executiveSummary).toBe("Bulgu");
    expect(fields.confidence).toBe("Orta");
    expect(plain(doc)).toContain(reason);
    expect(createVersionSchema.safeParse(fields).success).toBe(true);
    expect(
      exportDetails(
        doc,
        {},
        {
          confidence_snapshot: fields.confidence,
          executive_summary_snapshot: "Bulgu Bulgu",
        },
        {},
      ).assessment,
    ).toEqual({});
  });
  it("suppresses only standalone front-matter status, never changes original evidence", () => {
    const doc = {
      type: "doc",
      content: [
        para("Campaign", 1),
        {
          type: "bulletList",
          content: [{ type: "listItem", content: [para("Durum: Taslak")] }],
        },
        para("Evidence", 2),
        para("Status: Draft"),
        para("Narrative Durum: Taslak"),
      ],
    };
    const copy = cleanBody(doc);
    expect(copy.content.length).toBe(4);
    expect(plain(copy)).toContain("Status: Draft");
    expect(plain(doc).match(/Durum: Taslak/g)).toHaveLength(2);
  });
  it("links only unique labels, never assigns by source order, and preserves frozen dates", () => {
    const a = source("a", "First"),
      b = source("b", "Second");
    const doc = {
      type: "doc",
      content: [
        para("See [SRC-001–SRC-003, SRC-005]"),
        para("SRC-001 — First"),
        para("SRC-002 — Second"),
      ],
    };
    const links = sourceMatches(doc, [b, a]);
    expect(links.matched.get("SRC-001")).toBe(a);
    expect(links.unresolved).toEqual(["SRC-003", "SRC-005"]);
    expect(
      sourceMatches(doc, [a, b, source("c", "First")]).unresolved,
    ).toContain("SRC-001");
    const details = exportDetails(
      doc,
      { Language: "TR" },
      { report_version_references: [{ label_snapshot: a.title }] },
      { a, b },
    );
    expect(details.references).toHaveLength(2);
    expect(details.references[0]).toContain("SRC-001 · First · Bulletin a");
    expect(details.references[0]).toContain("Erişim");
    expect(details.references[0]).toContain("https://reports.example.org/path");
  });
  it("flags missing fields and clipped legacy text without inventing a rationale", () => {
    const doc = { type: "doc", content: [para("Text")] };
    expect(extractAssessment(doc).missing).toHaveLength(5);
    const out = exportDetails(
      doc,
      {},
      {
        confidence_snapshot: "MODERATE — ".padEnd(100, "x"),
        recommendations_snapshot: "—",
        key_judgments_snapshot: "Not included in the current report.",
      },
      {},
    );
    expect(out.assessment).toEqual({ Confidence: "MODERATE" });
    expect(out.warnings.length).toBe(1);
  });
});
it("restores a numbered bibliography from a frozen pin without changing the report", () => {
  const a = source("a", "First");
  const doc = {
    type: "doc",
    content: [
      {
        type: "paragraph",
        content: [
          {
            type: "text",
            text: "[1]",
            marks: [{ type: "italic" }, { type: "bold" }],
          },
        ],
      },
    ],
  };
  const meta = {
    citationIndex: JSON.stringify([
      { key: "SOURCE:a", records: ["SOURCE:a"], locators: ["p. 7"] },
    ]),
  };
  const result = exportDetails(doc, meta, {}, { "SOURCE:a": a });
  expect(result.references).toHaveLength(1);
  expect(result.references[0]).toContain("[1] First · Bulletin a");
  expect(result.references[0]).toContain("p. 7");
  expect(plain(doc)).toEqual("[1]");
});
