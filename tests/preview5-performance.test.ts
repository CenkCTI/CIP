import { it, expect } from "vitest";
import { parseJsonDoc } from "@/lib/reports/schema";
import { tiptapToMarkdown } from "@/lib/reports/render";
import { achMatrix, matrixReport, type Entry } from "@/lib/reports/visuals";

it("handles a near-limit report and a large complete ACH matrix", () => {
  const started = performance.now();
  const doc = { type: "doc", attrs: { version: 1 }, content: Array.from({ length: 120 }, (_, i) => ({
    type: "paragraph", content: [{ type: "text", text: ("Analytical observation " + i + " ").repeat(35) }],
  })) };
  const parsed = parseJsonDoc(doc);
  expect(parsed.success).toBe(true);
  if (!parsed.success) throw Error("Invalid fixture");
  expect(tiptapToMarkdown(parsed.data).length).toBeGreaterThan(90000);
  const hypotheses: Entry[] = Array.from({ length: 18 }, (_, i) => ({
    id: "h" + i, kind: "ACH_HYPOTHESIS", revision: 1, data: { title: "H" + i, hypothesisVersion: "v1" },
  }));
  const evidence: Entry[] = Array.from({ length: 140 }, (_, i) => ({
    id: "e" + i, kind: "ACH_EVIDENCE", revision: 1, data: { statement: "E" + i },
  }));
  const cells: Entry[] = evidence.flatMap(e => hypotheses.map(h => ({
    id: e.id + h.id, kind: "ACH_CELL", revision: 1,
    data: { memberId: h.id, evidenceId: e.id, hypothesisVersion: "v1", evidenceRevision: 1, state: "NEUTRAL" },
  })));
  const matrix = achMatrix([...hypotheses, ...evidence, ...cells]);
  expect(matrix).toHaveLength(141);
  expect(matrix[140]).toHaveLength(20);
  expect(matrixReport(matrix, [], 1).length).toBeGreaterThan(1);
  console.info("PREVIEW-5 synthetic large report and ACH (ms)", Math.round(performance.now() - started));
});
