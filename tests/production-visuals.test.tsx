import { it, expect } from "vitest";
import { achMatrix, visualRows, type Entry } from "@/lib/reports/visuals";
import { cleanPng, validatedFigures } from "@/lib/reports/figure-png";

it("validates actual PNG bytes, rejects remote, spoofed, truncated and oversized input", () => {
  const data =
    "data:image/png;base64," +
    "iVBORw0KGgoAAAANSUhEUgAAAAgAAAAICAYAAADED76LAAAAEUlEQVR4nGNgmFH6Hy8eGQoANbWDAWFiBwcAAAAASUVORK5CYII=";
  expect(cleanPng(cleanPng(data))).toEqual(cleanPng(data));
  for (const bad of [
    "https://example.test/x",
    "data:image/png;base64,PHN2Zy8+",
    data.slice(0, -8),
    data + "AAAA",
    "data:image/png;base64," + "0".repeat(1100000),
  ])
    expect(() => cleanPng(bad)).toThrow();
  expect(() => validatedFigures([{ data }])).toThrow();
});
it("keeps the complete ACH matrix and rejects stale observations", () => {
  const entries: Entry[] = [
    {
      id: "h",
      revision: 1,
      kind: "ACH_HYPOTHESIS",
      data: { title: "H1", hypothesisVersion: "v1" },
    },
    ...Array.from({ length: 6 }, (_, i) => ({
      id: "e" + i,
      revision: 1,
      kind: "ACH_EVIDENCE",
      data: { statement: "E" + i },
    })),
    {
      id: "c",
      revision: 1,
      kind: "ACH_CELL",
      data: {
        memberId: "h",
        hypothesisVersion: "v1",
        evidenceId: "e0",
        evidenceRevision: 1,
        state: "CONSISTENT",
      },
    },
  ];
  const matrix = achMatrix(entries);
  expect(matrix).toHaveLength(7);
  expect(matrix[1][2]).toBe("C");
  expect(matrix[2][2]).toBe("?");
  expect(achMatrix(entries, ["e0"])).toHaveLength(6);
  entries[1].revision = 2;
  expect(() => achMatrix(entries)).toThrow("Stale");
});
it("keeps undated events explicitly unknown", () => {
  const row = {
    kind: "TIMELINE_EVENT",
    id: "a",
    title: "Event",
    summary: null,
    token: "",
    details: {},
  };
  const rows = visualRows("Timeline", [
    row,
    { ...row, details: { date: "2025-02-01" } },
  ]);
  expect(rows[1][0]).toBe("2025-02-01");
  expect(rows[2][0]).toBe("Unknown");
});

it("renders each SAT table with its method-specific fields", () => {
  const cases: [string, string][] = [
    ["ASSUMPTION", "statement"], ["QIC_DIMENSION", "dimension"],
    ["SIGNPOST", "trigger"], ["FINDING", "limitations"], ["OBSERVATION", "observation"],
  ];
  for (const [kind, field] of cases) {
    const rows = visualRows(kind, [{
      kind, id: "fixture", token: "r1", title: "Synthetic", summary: null,
      details: { [field]: "Reviewed sample" },
    }]);
    expect(rows[0]).toContain(field);
    expect(rows[1]).toContain("Reviewed sample");
  }
});
