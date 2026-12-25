import { describe, it, expect } from "vitest";
import {
  projectDocument,
  publicText,
  outline,
} from "@/lib/reports/dissemination";
import { renderDocx } from "@/lib/reports/docx";
import JSZip from "jszip";
const id = "2b577cd0-5080-4b65-9fd1-db977442ff70";
const model = {
  title: "İstihbarat " + id,
  type: "CTI",
  status: "DRAFT",
  metadata: {
    TLP: "TLP:GREEN",
    Language: "TR",
    "Author display name": "Private analyst",
  },
  references: ["Internal " + id],
  figures: [],
  content: {
    type: "doc",
    content: [
      {
        type: "heading",
        attrs: { level: 1 },
        content: [{ type: "text", text: "Bulgular" }],
      },
      {
        type: "paragraph",
        content: [
          {
            type: "text",
            text: "https://private.example/path?token=abc " + id,
            marks: [
              { type: "link", attrs: { href: "https://private.example" } },
            ],
          },
        ],
      },
      {
        type: "table",
        content: [
          {
            type: "tableRow",
            content: [
              {
                type: "tableHeader",
                content: [
                  {
                    type: "paragraph",
                    content: [{ type: "text", text: "IOC" }],
                  },
                ],
              },
            ],
          },
        ],
      },
    ],
  },
};
describe("dissemination", () => {
  it("removes internal identities, links and appendices from external projection without changing the original", () => {
    const p = projectDocument(model, "external");
    expect(JSON.stringify(p)).not.toContain(id);
    expect(JSON.stringify(p)).not.toContain("private.example");
    expect(JSON.stringify(p)).not.toContain("Private analyst");
    expect(p.references).toEqual([]);
    expect(p.figures).toEqual([]);
    expect(model.title).toContain(id);
    expect(publicText("192.0.2.10 example.test")).toBe(
      "192[.]0[.]2[.]10 example[.]test",
    );
    expect(outline(p.content)[0].text).toBe("Bulgular");
  });
  it("creates editable Word headings and tables with headers and page fields", async () => {
    const buf = await renderDocx(projectDocument(model, "external"));
    const zip = await JSZip.loadAsync(buf);
    const xml = await zip.file("word/document.xml")!.async("string");
    expect(xml).toContain("<w:tbl>");
    expect(xml).toContain("Heading1");
    expect(xml).toContain("Bulgular");
    expect(xml).not.toContain(id);
    expect(xml).not.toContain("private.example");
    expect(
      Object.keys(zip.files).some((x) => x.startsWith("word/footer")),
    ).toBe(true);
  });
});
