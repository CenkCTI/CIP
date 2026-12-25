import { it, expect } from "vitest";
import {
  defang,
  csv,
  columns,
  materialRows,
  blocks,
  table,
  type Material,
} from "@/lib/reports/production";
import { parseJsonDoc } from "@/lib/reports/schema";
const ioc: Material = {
  kind: "INDICATOR",
  id: "a",
  token: "x",
  title: "https://example.test/a",
  summary: null,
  details: { verification: "UNVERIFIED" },
};
it("defangs only the displayed value and deduplicates", () => {
  const rows = materialRows([ioc, ioc], true, columns, false);
  expect(rows).toHaveLength(2);
  expect(rows[1][0]).toBe("hxxps://example[.]test/a");
  expect(rows[1][5]).toBe("UNVERIFIED");
  expect(ioc.title).toBe("https://example.test/a");
  expect(defang("192.0.2.10")).toBe("192[.]0[.]2[.]10");
  expect(csv([["=formula"]])).toBe('"\'=formula"');
  expect(
    parseJsonDoc({ type: "doc", attrs: { version: 1 }, content: [table(rows)] })
      .success,
  ).toBe(true);
});
it("keeps a judgment statement separate from analyst edits", () => {
  const row = {
    ...ioc,
    kind: "JUDGMENT",
    summary: "Possible activity",
    details: {
      revision: 3,
      confidence: "LOW",
      status: "IN_REVIEW",
      limitations: "Incomplete",
    },
  };
  expect(JSON.stringify(blocks([row], "Full", []))).toContain("Incomplete");
  expect(JSON.stringify(blocks([row], "Statement", []))).not.toContain("LOW");
});
