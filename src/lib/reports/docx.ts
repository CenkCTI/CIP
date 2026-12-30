import {
  Document,
  Packer,
  Paragraph,
  TextRun,
  HeadingLevel,
  Table,
  TableRow,
  TableCell,
  WidthType,
  Header,
  Footer,
  PageNumber,
  ImageRun,
  AlignmentType,
  SectionType,
} from "docx";
import type { JSONContent } from "@tiptap/react";
import { outline, type DocumentModel } from "./dissemination";

export async function renderDocx(model: DocumentModel) {
  function runs(n: JSONContent): TextRun[] {
    if (n.type === "hardBreak") return [new TextRun({ break: 1 })];
    if (n.text)
      return [
        new TextRun({
          text: n.text,
          bold: n.marks?.some((m) => m.type === "bold"),
          italics: n.marks?.some((m) => m.type === "italic"),
          font: n.marks?.some((m) => m.type === "code")
            ? "Consolas"
            : undefined,
        }),
      ];
    return (n.content ?? []).flatMap(runs);
  }
  function nodes(n: JSONContent, depth = 0): (Paragraph | Table)[] {
    const c = n.content ?? [];
    if (n.type === "table") {
      const count = Math.max(1, ...c.map((r) => r.content?.length ?? 0));
      return [
        new Table({
          width: { size: 100, type: WidthType.PERCENTAGE },
          rows: c.map(
            (r, i) =>
              new TableRow({
                tableHeader:
                  i === 0 &&
                  !!r.content?.some((cell) => cell.type === "tableHeader"),
                cantSplit: true,
                children: (r.content ?? []).map(
                  (cell) =>
                    new TableCell({
                      width: {
                        size: Math.floor(100 / count),
                        type: WidthType.PERCENTAGE,
                      },
                      children: (cell.content ?? []).flatMap((x) =>
                        nodes(x, depth + 1),
                      ) as Paragraph[],
                    }),
                ),
              }),
          ),
        }),
      ];
    }
    if (n.type === "heading")
      return [
        new Paragraph({
          heading:
            Number(n.attrs?.level) === 1
              ? HeadingLevel.HEADING_1
              : Number(n.attrs?.level) === 2
                ? HeadingLevel.HEADING_2
                : HeadingLevel.HEADING_3,
          children: runs(n),
        }),
      ];
    if (n.type === "paragraph" || n.type === "codeBlock")
      return [
        new Paragraph({
          children: runs(n),
          style: n.type === "codeBlock" ? "Code" : undefined,
        }),
      ];
    if (n.type === "bulletList" || n.type === "orderedList") {
      return c.flatMap((item) =>
        (item.content ?? []).map(
          (p) =>
            new Paragraph({
              children: runs(p),
              ...(n.type === "bulletList"
                ? { bullet: { level: Math.min(depth, 8) } }
                : {
                    numbering: {
                      reference: "numbered",
                      level: Math.min(depth, 8),
                    },
                  }),
            }),
        ),
      );
    }
    return c.flatMap((x) => nodes(x, depth));
  }
  const toc = outline(model.content);
  const children: (Paragraph | Table)[] = [
    new Paragraph({ text: model.title, heading: HeadingLevel.TITLE }),
    ...Object.entries(model.metadata)
      .filter(([k, v]) => v && k !== "citationIndex")
      .map(([k, v]) => new Paragraph(k + " · " + v)),
    ...(toc.length >= 3
      ? [
          new Paragraph({
            text: model.metadata.Language === "TR" ? "İçindekiler" : "Contents",
            heading: HeadingLevel.HEADING_1,
          }),
        ]
      : []),
    ...(toc.length >= 3 ? toc : []).map(
      (h) =>
        new Paragraph({ text: h.text, indent: { left: (h.level - 1) * 180 } }),
    ),
    new Paragraph({
      pageBreakBefore: toc.length >= 3,
      text: model.type + " · " + model.status,
    }),
    ...Object.entries(model.assessment ?? {}).flatMap(([label, value]) => [
      new Paragraph({ text: label, heading: HeadingLevel.HEADING_2 }),
      new Paragraph(value),
    ]),
    ...nodes(model.content),
  ];
  for (const [i, f] of model.figures.entries())
    if (f.include) {
      const bytes = Buffer.from(f.data.split(",")[1], "base64");
      const w = bytes.readUInt32BE(16),
        h = bytes.readUInt32BE(20),
        width = Math.round((580 * f.width) / 100),
        height = Math.min(650, Math.round((width * h) / w));
      children.push(
        new Paragraph({
          alignment:
            f.align === "center"
              ? AlignmentType.CENTER
              : f.align === "right"
                ? AlignmentType.RIGHT
                : AlignmentType.LEFT,
          children: [
            new ImageRun({
              type: "png",
              data: bytes,
              transformation: { width, height },
              altText: {
                name: f.caption,
                description: f.alt,
                title: f.caption,
              },
            }),
          ],
        }),
        new Paragraph(
          (model.metadata.Language === "TR" ? "Şekil " : "Figure ") +
            (i + 1) +
            " · " +
            f.caption +
            " — " +
            f.source,
        ),
      );
    }
  if (model.references.length) {
    children.push(
      new Paragraph({
        text: model.metadata.Language === "TR" ? "Kaynakça" : "References",
        heading: HeadingLevel.HEADING_1,
      }),
    );
    children.push(...model.references.map((r) => new Paragraph(r)));
  }
  const doc = new Document({
    creator: "CİTEM",
    title: model.title,
    styles: {
      paragraphStyles: [
        {
          id: "Code",
          name: "Code",
          basedOn: "Normal",
          run: { font: "Consolas", size: 20 },
        },
      ],
    },
    numbering: {
      config: [
        {
          reference: "numbered",
          levels: [
            {
              level: 0,
              format: "decimal",
              text: "%1.",
              alignment: AlignmentType.LEFT,
            },
          ],
        },
      ],
    },
    sections: [
      {
        properties: {
          type: SectionType.NEXT_PAGE,
          page: {
            size: { width: 11906, height: 16838 },
            margin: { top: 1300, bottom: 1300, left: 1100, right: 1100 },
          },
        },
        headers: {
          default: new Header({
            children: [new Paragraph("CİTEM · " + (model.metadata.TLP ?? ""))],
          }),
        },
        footers: {
          default: new Footer({
            children: [
              new Paragraph({
                alignment: AlignmentType.RIGHT,
                children: [new TextRun({ children: [PageNumber.CURRENT] })],
              }),
            ],
          }),
        },
        children,
      },
    ],
  });
  return Packer.toBuffer(doc);
}
