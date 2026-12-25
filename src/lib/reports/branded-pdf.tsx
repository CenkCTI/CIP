import { printDate, plain, exportDetails, sections } from "./export-document";
import type { JSONContent } from "@tiptap/react";
import type { Figure } from "./visuals";
import path from "node:path";
import React from "react";
import {
  Document,
  renderToBuffer,
  Page,
  Text,
  View,
  StyleSheet,
  Image as PdfImage,
} from "@react-pdf/renderer";

import { ensureCitemReportFonts, CITEM_REPORT_FONT_FAMILY } from "./pdf-fonts";
import type { ReportDoc } from "./schema";
import {
  reportPdfColors,
  tiptapToPdfElements,
  type ReportPdfColors,
} from "./render";
import type { ReportPdfAppearance } from "./pdf-appearance";
import { attributionDisclaimer } from "./versioning";

type Row = Record<string, unknown>;

function createBrandedPdfStyles(
  C: ReportPdfColors,
  appearance: ReportPdfAppearance,
) {
  const coverText = appearance === "original" ? C.white : C.ink;
  return StyleSheet.create({
    cover: {
      height: 841.89,
      backgroundColor: C.charcoal,
      color: coverText,
      fontFamily: CITEM_REPORT_FONT_FAMILY,
      paddingHorizontal: 56,
      paddingTop: 46,
      paddingBottom: 45,
    },
    coverAccent: {
      position: "absolute",
      top: 0,
      left: 0,
      width: 5,
      height: 215,
      backgroundColor: C.amber,
    },
    coverRule: {
      width: 45,
      height: 2,
      backgroundColor: C.amber,
      marginTop: 35,
      marginBottom: 21,
    },
    coverBrandRow: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "center",
    },
    coverBrandLockup: {
      flex: 1,
      paddingRight: 20,
    },
    coverOrganisation: {
      fontSize: 9,
      letterSpacing: 2.2,
      color: "#B4B8B9",
      marginBottom: 8,
    },
    coverLogo: {
      width: 105,
      height: 133,
      objectFit: "contain",
    },
    coverBrand: {
      fontSize: 29,
      fontWeight: 700,
      letterSpacing: 3,
      color: C.amberLight,
    },
    coverBrandSub: {
      fontSize: 11,
      lineHeight: 1.4,
      marginTop: 7,
      color: "#CFD0CD",
    },
    coverKicker: {
      fontSize: 10,
      fontWeight: 700,
      letterSpacing: 1.6,
      color: C.amberLight,
      marginBottom: 16,
    },
    coverTitle: {
      fontWeight: 700,
      lineHeight: 1.2,
      color: coverText,
      marginBottom: 19,
    },
    coverType: { fontSize: 11, lineHeight: 1.7, color: "#CFD0CD" },
    coverDivider: {
      marginTop: "auto",
      borderTopWidth: 1,
      borderTopColor: C.amber,
      paddingTop: 19,
    },
    coverGrid: { flexDirection: "row", justifyContent: "space-between" },
    coverMetaLabel: {
      color: C.amberLight,
      fontSize: 8,
      letterSpacing: 1.2,
      marginBottom: 6,
    },
    coverMetaValue: { color: coverText, fontSize: 10.4, lineHeight: 1.5 },
    coverWarning: {
      borderLeftWidth: 3,
      borderLeftColor: C.amber,
      marginTop: 24,
      paddingLeft: 10,
      paddingVertical: 3,
      fontSize: 9,
      color: "#DFD0B0",
      lineHeight: 1.5,
    },
    body: {
      backgroundColor: C.paper,
      color: C.ink,
      fontFamily: CITEM_REPORT_FONT_FAMILY,
      fontSize: 10.3,
      lineHeight: 1.48,
      paddingTop: 77,
      paddingBottom: 63,
      paddingHorizontal: 51,
    },
    runningHeader: {
      position: "absolute",
      top: 29,
      left: 51,
      right: 51,
      borderBottomWidth: 1,
      borderBottomColor: C.rule,
      paddingBottom: 12,
      flexDirection: "row",
      justifyContent: "space-between",
    },
    runningBrand: {
      fontSize: 10.5,
      color: C.amberDark,
      fontWeight: 700,
      letterSpacing: 1.6,
    },
    runningType: { fontSize: 8.2, color: C.secondary },
    runningFooter: {
      position: "absolute",
      top: 785,
      left: 51,
      right: 51,
      borderTopWidth: 1,
      borderTopColor: C.rule,
      paddingTop: 10,
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "center",
    },
    footerLabel: { color: C.secondary, fontSize: 8.2 },
    footerNo: {
      position: "absolute",
      top: 795,
      right: 51,
      color: C.amberDark,
      fontWeight: 700,
      fontSize: 8.8,
    },
    section: { marginBottom: 19 },
    sectionKicker: {
      fontSize: 8,
      color: C.amberDark,
      fontWeight: 700,
      letterSpacing: 1.6,
      marginBottom: 7,
    },
    sectionTitle: {
      fontSize: 17.2,
      fontWeight: 700,
      lineHeight: 1.3,
      color: appearance === "original" ? C.charcoal : C.ink,
      marginBottom: 10,
    },
    sectionRule: {
      height: 2,
      width: 42,
      backgroundColor: C.amber,
      marginBottom: 15,
    },
    metaBox: {
      borderTopWidth: 1,
      borderBottomWidth: 1,
      borderColor: C.rule,
      paddingVertical: 11,
      marginBottom: 26,
    },
    metaRow: { flexDirection: "row", marginBottom: 6 },
    metaKey: { width: 107, color: C.secondary, fontSize: 9, fontWeight: 700 },
    metaValue: { flex: 1, color: C.ink, fontSize: 9 },
    assessment: {
      marginBottom: 12,
      paddingVertical: 10,
      paddingHorizontal: 13,
      backgroundColor: C.panel,
      borderLeftWidth: 2,
      borderLeftColor: C.amber,
    },
    assessmentLabel: {
      color: C.amberDark,
      fontSize: 9,
      fontWeight: 700,
      marginBottom: 5,
    },
    assessmentValue: { fontSize: 10.1, color: C.ink, lineHeight: 1.5 },
    appendix: { marginTop: 13 },
    reference: {
      borderBottomWidth: 1,
      borderBottomColor: C.rule,
      paddingBottom: 11,
      marginBottom: 11,
    },
    referenceType: {
      color: C.amberDark,
      fontWeight: 700,
      fontSize: 8.4,
      marginBottom: 5,
    },
    referenceTitle: {
      fontSize: 10.2,
      color: C.ink,
      fontWeight: 700,
      marginBottom: 4,
    },
    referenceMeta: { color: C.secondary, fontSize: 8.7, lineHeight: 1.48 },
    disclaimer: {
      borderLeftWidth: 3,
      borderLeftColor: C.amber,
      backgroundColor: C.panel,
      padding: 12,
      marginTop: 6,
      color: C.ink,
      fontSize: 9.3,
      lineHeight: 1.5,
    },
    empty: { color: C.secondary, fontSize: 9.6, marginBottom: 10 },
  });
}

export const REPORT_PDF_SECTIONS = sections.map(
  ([, key, en]) => [en, key] as const,
);

function value(v: unknown, fallback = "Not provided"): string {
  if (v === undefined || v === null || v === "") return fallback;
  return typeof v === "string"
    ? v
    : typeof v === "number"
      ? String(v)
      : JSON.stringify(v);
}
function date(v: unknown) {
  return printDate(v);
}
function label(v: unknown) {
  return value(v).replace(/_/g, " ");
}
export function reportPdfMetadata(record: Row, versioned: boolean) {
  const title = value(
    versioned ? record.title_snapshot : record.title,
    "Untitled report",
  );
  const type = label(versioned ? record.product_type_snapshot : record.type);
  const status = label(versioned ? record.version_status : record.status);
  const issued = versioned ? date(record.published_at) : "Not issued";
  const created = versioned ? date(record.created_at) : date(record.updated_at);
  return {
    title,
    type,
    status,
    issued,
    created,
    version: versioned ? value(record.version_number) : null,
    draft: !versioned || !record.published_at,
  };
}

type LayoutNode = { props?: { id?: string }; children?: LayoutNode[] };
type PageMap = Map<string, number>;
function headings(doc: ReportDoc) {
  return ((doc as JSONContent).content ?? []).flatMap((node, i) =>
    node.type === "heading" && plain(node).trim()
      ? [
          {
            id: "b-" + i,
            text: plain(node),
            level: Number(node.attrs?.level ?? 1),
          },
        ]
      : [],
  );
}
// First measure actual wrapped pages. The reserved number column has identical
// width on both passes so page labels never change line breaks.
export async function renderBrandedPdf(
  props: React.ComponentProps<typeof BrandedReportPdf>,
) {
  const pages: PageMap = new Map();
  const render = () =>
    renderToBuffer(<BrandedReportPdf {...props} pages={pages} />);
  const data = await render();
  return pages.size ? render() : data;
}

export function BrandedReportPdf({
  record,
  content,
  versioned,
  figures = [],
  marking = "",
  appearance = "original",
  tr = false,
  issued,
  disclaimer,
  references,
  pages,
}: {
  pages?: PageMap;
  tr?: boolean;
  issued?: boolean;
  disclaimer?: string;
  references?: string[];
  figures?: Figure[];
  marking?: string;
  record: Row;
  content: ReportDoc;
  versioned: boolean;
  appearance?: ReportPdfAppearance;
}) {
  ensureCitemReportFonts();
  const s = createBrandedPdfStyles(reportPdfColors(appearance), appearance);
  const meta = reportPdfMetadata(record, versioned);
  const legacy =
    references === undefined
      ? exportDetails(content as JSONContent, {}, versioned ? record : {}, {})
      : null;
  const refs = references ?? legacy?.references ?? [];
  const unpublished = issued === undefined ? meta.draft : !issued;
  const legal =
    disclaimer ??
    (record.product_type_snapshot === "ATTRIBUTION_ASSESSMENT"
      ? attributionDisclaimer
      : "");
  const toc = headings(content);
  const showContents = toc.length >= 3;
  const measure =
    showContents && pages && !pages.size
      ? (data: unknown) => {
          const layout = (data as { _INTERNAL__LAYOUT__DATA_?: LayoutNode })
            ._INTERNAL__LAYOUT__DATA_;
          layout?.children?.forEach((page, i) => {
            function walk(node: LayoutNode) {
              const id = node.props?.id;
              if (id && !pages!.has(id)) pages!.set(id, i + 1);
              node.children?.forEach(walk);
            }
            walk(page);
          });
        }
      : undefined;
  return (
    <Document
      onRender={measure}
      title={meta.title}
      subject={meta.type}
      creator="CİTEM Report Export"
      producer="CİTEM / BAYKUSH"
    >
      <Page size="A4" style={s.cover}>
        <View style={s.coverAccent} />
        <View style={s.coverBrandRow}>
          <View style={s.coverBrandLockup}>
            <Text style={s.coverOrganisation}>BAYKUSH</Text>
            <Text style={s.coverBrand}>CİTEM</Text>
            <Text style={s.coverBrandSub}>
              Cyber Threat Evaluating &amp; Monitoring
            </Text>
          </View>
          <PdfImage
            src={path.join(
              process.cwd(),
              "src",
              "lib",
              "reports",
              "assets",
              "citem-cover-logo.png",
            )}
            style={s.coverLogo}
          />
        </View>
        <View style={s.coverRule} />
        <Text style={s.coverKicker}>
          {tr ? "ANALİTİK RAPOR" : "ANALYTICAL REPORT"}
        </Text>
        <Text
          style={[
            s.coverTitle,
            {
              fontSize:
                meta.title.length > 130 ? 23 : meta.title.length > 78 ? 28 : 33,
            },
          ]}
        >
          {meta.title}
        </Text>
        <Text style={s.coverType}>
          {meta.type}
          {marking ? " · " + marking : ""}
        </Text>
        <View style={s.coverDivider}>
          <View style={s.coverGrid}>
            <View style={{ width: "52%" }}>
              <Text style={s.coverMetaLabel}>
                {tr ? "BELGE DURUMU" : "DOCUMENT STATUS"}
              </Text>
              <Text style={s.coverMetaValue}>{meta.status}</Text>
            </View>
            <View style={{ width: "43%" }}>
              <Text style={s.coverMetaLabel}>
                {meta.version
                  ? tr
                    ? "SÜRÜM"
                    : "VERSION"
                  : tr
                    ? "GÜNCELLEME"
                    : "LAST UPDATED"}
              </Text>
              <Text style={s.coverMetaValue}>
                {meta.version ?? (printDate(record.updated_at, tr) || "—")}
              </Text>
            </View>
          </View>
          <View style={[s.coverGrid, { marginTop: 20 }]}>
            {meta.version ? (
              <View style={{ width: "52%" }}>
                <Text style={s.coverMetaLabel}>
                  {tr ? "KAYIT TARİHİ" : "DATE"}
                </Text>
                <Text style={s.coverMetaValue}>
                  {printDate(record.created_at, tr) || "—"}
                </Text>
              </View>
            ) : null}
            <View style={{ width: meta.version ? "43%" : "52%" }}>
              <Text style={s.coverMetaLabel}>
                {tr ? "YAYIN TARİHİ" : "ISSUED"}
              </Text>
              <Text style={s.coverMetaValue}>
                {printDate(record.published_at, tr) || "—"}
              </Text>
            </View>
          </View>
        </View>
        {unpublished ? (
          <Text style={s.coverWarning}>
            {tr ? "YAYIMLANMAMIŞ KOPYA" : "WORKING / UNPUBLISHED COPY"}
          </Text>
        ) : null}
      </Page>
      <Page size="A4" style={s.body} wrap>
        <View fixed style={s.runningHeader}>
          <Text style={s.runningBrand}>CİTEM</Text>
          <Text style={s.runningType}>
            {meta.type} / {meta.status} {marking}
          </Text>
        </View>
        <View fixed style={s.runningFooter}>
          <Text style={s.footerLabel}>
            BAYKUSH / CİTEM · {meta.title.slice(0, 48)}
          </Text>
        </View>
        <Text
          fixed
          style={s.footerNo}
          render={({ pageNumber, totalPages }) =>
            `${tr ? "SAYFA" : "PAGE"} ${pageNumber} / ${totalPages}`
          }
        />
        {showContents && (
          <>
            <Text style={s.sectionTitle} minPresenceAhead={42}>
              {tr ? "İçindekiler" : "Contents"}
            </Text>
            {toc.map((h) => (
              <View
                key={h.id}
                wrap={false}
                style={{ flexDirection: "row", marginBottom: 5 }}
              >
                <Text
                  style={{
                    width: "92%",
                    fontSize: 10,
                    paddingLeft: (h.level - 1) * 10,
                  }}
                >
                  {h.text}
                </Text>
                <Text style={{ width: "8%", textAlign: "right", fontSize: 10 }}>
                  {pages?.get(h.id) ?? " "}
                </Text>
              </View>
            ))}
            <View style={s.sectionRule} />
          </>
        )}
        {Object.entries(legacy?.assessment ?? {}).map(([label, text]) => (
          <View key={label} style={s.assessment}>
            <Text style={s.assessmentLabel}>{label}</Text>
            <Text style={s.assessmentValue}>{text}</Text>
          </View>
        ))}
        <View style={{ marginBottom: 20 }}>
          {tiptapToPdfElements(content, appearance)}
        </View>
        {figures.map((f, i) =>
          f.include ? (
            <View
              key={i}
              wrap={false}
              style={{
                marginBottom: 15,
                alignItems:
                  f.align === "left"
                    ? "flex-start"
                    : f.align === "right"
                      ? "flex-end"
                      : "center",
              }}
            >
              <PdfImage
                src={f.data}
                style={{
                  width: Math.floor((460 * f.width) / 100),
                  maxHeight: 420,
                  objectFit: "contain",
                }}
              />
              <Text>
                {tr ? "Şekil" : "Figure"} {i + 1} · {f.caption} — {f.source}
              </Text>
            </View>
          ) : null,
        )}
        {refs.length > 0 && (
          <>
            <Text style={s.sectionTitle} minPresenceAhead={60}>
              {tr ? "Kaynakça" : "References"}
            </Text>
            {refs.map((line, i) => (
              <View key={i} style={s.reference}>
                <Text style={s.referenceTitle}>{line}</Text>
              </View>
            ))}
          </>
        )}
        {legal && <Text style={s.disclaimer}>{legal}</Text>}
      </Page>
    </Document>
  );
}
