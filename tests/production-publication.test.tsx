import { it, expect } from "vitest";
import {
  register,
  renumber,
  citationText,
  template,
  templates,
  metadataSchema,
} from "@/lib/reports/publication";
import { type Material } from "@/lib/reports/production";
import { parseJsonDoc } from "@/lib/reports/schema";
const source = (id: string): Material => ({
  kind: "SOURCE",
  id,
  token: "v1",
  title: id,
  summary: null,
  details: {
    publisher: "Yayıncı",
    url: "https://example.test/private?token=secret",
  },
});
it("renumbers B A B in first-use order without duplicating bibliography entries", () => {
  const a = source("a"),
    b = source("b");
  const { entries } = register([], [a, b], "§3");
  const input = {
    type: "doc",
    content: [{ type: "paragraph", content: [citationText("[2][1][2]")] }],
  };
  const pins = { "SOURCE:a": a, "SOURCE:b": b };
  const result = renumber(input, entries, pins, "TR");
  expect(result.body[0].content?.[0].text).toBe("[1][2][1]");
  expect(result.index.map((x) => x.key)).toEqual(["SOURCE:b", "SOURCE:a"]);
  expect(JSON.stringify(result.body)).not.toContain("secret");
  expect(JSON.stringify(result.body)).toContain("Kaynakça");
  expect(renumber({ content: result.body }, result.index, pins, "TR")).toEqual(
    result,
  );
  expect(() => renumber(input, entries, {}, "EN")).toThrow("Missing");
  expect(() => renumber(input, [], pins, "EN")).toThrow("Orphan");
});
it("deduplicates claim and annotation citations for a known source", () => {
  const a = source("a");
  expect(
    register(
      [],
      [
        a,
        { ...a, kind: "SOURCE_CLAIM", details: { source: "a" } },
        { ...a, kind: "ANNOTATION", details: { source: "a", page: 5 } },
      ],
      "",
    ).text,
  ).toBe("[1]");
});
it("validates markings and all bilingual outlines", () => {
  expect(metadataSchema.safeParse({ TLP: "TLP:WHITE" }).success).toBe(false);
  expect(
    metadataSchema.safeParse({ TLP: "TLP:AMBER+STRICT", Language: "TR" })
      .success,
  ).toBe(true);
  for (const language of ["TR", "EN"])
    templates.forEach((_, i) =>
      expect(
        parseJsonDoc({
          type: "doc",
          attrs: { version: 1 },
          content: template(i, language),
        }).success,
      ).toBe(true),
    );
});
