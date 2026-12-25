import type { JSONContent } from "@tiptap/react";
import { z } from "zod";
import { para, keyOf, display, type Material } from "./production";
export const markings = [
  "",
  "TLP:CLEAR",
  "TLP:GREEN",
  "TLP:AMBER",
  "TLP:AMBER+STRICT",
  "TLP:RED",
] as const;
export const fields = [
  "Subtitle",
  "Identifier",
  "Author display name",
  "Organization",
  "Audience",
  "Purpose",
  "Scope",
  "Reporting period",
  "Analytical confidence",
  "Confidence rationale",
  "Review date",
  "Handling notes",
  "Keywords",
] as const;
export const levels = ["Strategic", "Operational", "Tactical", "Technical"];
export const metadataSchema = z
  .record(z.string().max(40), z.string().max(16000))
  .refine(
    (m) =>
      Object.keys(m).every((k) =>
        [...fields, "Language", "TLP", "Levels", "citationIndex"].includes(k),
      ) &&
      markings.some((t) => t === (m.TLP ?? "")) &&
      ["EN", "TR"].includes(m.Language ?? "EN") &&
      (!m.Levels || m.Levels.split(",").every((x) => levels.includes(x))) &&
      Object.entries(m).every(
        ([k, v]) => k === "citationIndex" || v.length <= 1200,
      ),
  );
export const templates = [
  [
    "Technical threat intelligence",
    "Report metadata|Executive Summary|Key Intelligence Judgments|Campaign Overview|Targeting|Technical Analysis|Attack Chain|IOC|MITRE ATT&CK|Detection Opportunities|Incident Response|Intelligence Gaps|Analytical Methodology|References",
    "Rapor bilgileri|Yönetici özeti|Temel istihbarat yargıları|Kampanya özeti|Hedefleme|Teknik analiz|Saldırı zinciri|IOC|MITRE ATT&CK|Tespit fırsatları|Olay müdahalesi|İstihbarat boşlukları|Analitik yöntem|Kaynaklar",
  ],
  [
    "Executive intelligence brief",
    "Key Judgments|Business Impact|Risk Assessment|Recommended Actions|Confidence and Limitations",
    "Temel yargılar|İş etkisi|Risk değerlendirmesi|Önerilen adımlar|Güven ve sınırlamalar",
  ],
  [
    "IOC brief",
    "Threat Overview|Indicators|Context|Verification|Recommended Usage|Limitations",
    "Tehdit özeti|Göstergeler|Bağlam|Doğrulama|Önerilen kullanım|Sınırlamalar",
  ],
  [
    "Campaign assessment",
    "Campaign Overview|Objectives|Targeting|Infrastructure|TTPs|Related Campaigns|Analytical Judgments|Intelligence Gaps",
    "Kampanya özeti|Amaçlar|Hedefleme|Altyapı|TTP’ler|İlgili kampanyalar|Analitik yargılar|İstihbarat boşlukları",
  ],
  [
    "Infrastructure assessment",
    "Infrastructure Overview|Technical Findings|Clusters and Relationships|IOC|Attribution Limitations",
    "Altyapı özeti|Teknik bulgular|Kümeler ve ilişkiler|IOC|Atıf sınırlamaları",
  ],
  [
    "Incident intelligence update",
    "Situation Summary|New Findings|Operational Impact|Immediate Recommendations|Outstanding Questions|Next Update",
    "Durum özeti|Yeni bulgular|Operasyonel etki|Acil öneriler|Açık sorular|Sonraki güncelleme",
  ],
  [
    "AI security threat report",
    "System and Threat Context|Attack Surface|Threat Scenarios|Security Findings|Evidence|Impact|Mitigation|Limitations",
    "Sistem ve tehdit bağlamı|Saldırı yüzeyi|Tehdit senaryoları|Güvenlik bulguları|Kanıt|Etki|Risk azaltma|Sınırlamalar",
  ],
];
export function template(index: number, lang: string) {
  return templates[index][lang === "TR" ? 2 : 1]
    .split("|")
    .flatMap((name) => [para(name, 2), para("")]);
}
export type IndexEntry = { key: string; records: string[]; locators: string[] };
export function citationIndex(meta: Record<string, string>): IndexEntry[] {
  const schema = z
    .array(
      z.object({
        key: z.string().max(150),
        records: z.array(z.string().max(150)).max(100),
        locators: z.array(z.string().max(150)).max(40),
      }),
    )
    .max(100);
  return schema.parse(JSON.parse(meta.citationIndex || "[]"));
}
export function register(
  entries: IndexEntry[],
  items: Material[],
  locator: string,
) {
  const copy = structuredClone(entries);
  const numbers = new Set<number>();
  for (const item of items) {
    if (!["SOURCE", "ANNOTATION", "SOURCE_CLAIM"].includes(item.kind))
      throw Error("Choose sources, claims or annotations only.");
    const id = keyOf(item);
    const source = item.kind === "SOURCE" ? item.id : item.details.source;
    const key = source ? "SOURCE:" + source : id;
    let entry = copy.find((e) => e.key === key);
    if (!entry) {
      entry = { key, records: [], locators: [] };
      copy.push(entry);
    }
    if (!entry.records.includes(id)) entry.records.push(id);
    for (const loc of [
      item.details.page ? "p. " + item.details.page : "",
      locator.trim(),
    ])
      if (loc && !entry.locators.includes(loc)) entry.locators.push(loc);
    numbers.add(copy.indexOf(entry) + 1);
  }
  return {
    entries: copy,
    text: [...numbers].map((n) => "[" + n + "]").join(""),
  };
}
export function citationText(text: string): JSONContent {
  return { type: "text", text, marks: [{ type: "bold" }, { type: "italic" }] };
}
export const bibTitles = ["References · CİTEM", "Kaynakça · CİTEM"];
const marked = (node: JSONContent) =>
  node.type === "text" &&
  node.marks?.length === 2 &&
  ["bold", "italic"].every((kind) => node.marks?.some((m) => m.type === kind));
export function renumber(
  doc: JSONContent,
  entries: IndexEntry[],
  pins: Record<string, Material>,
  lang: string,
) {
  const order: number[] = [];
  const body = structuredClone(doc.content ?? []);
  const bib = body.filter(
    (node) =>
      node.type === "blockquote" &&
      bibTitles.includes(node.content?.[0]?.content?.[0]?.text ?? ""),
  );
  if (bib.length > 1)
    throw Error("Multiple generated bibliographies. Review before rebuilding.");
  if (bib.length) body.splice(body.indexOf(bib[0]), 1);
  function visit(node: JSONContent) {
    if (marked(node) && node.text)
      node.text = node.text.replace(/\[(\d+)\]/g, (_, digits) => {
        const old = Number(digits) - 1;
        if (!entries[old])
          throw Error(
            "Orphan citation [" +
              digits +
              "]. Restore the source or remove this marker.",
          );
        if (!order.includes(old)) order.push(old);
        return "[" + (order.indexOf(old) + 1) + "]";
      });
    node.content?.forEach(visit);
  }
  body.forEach(visit);
  const index = order.map((i) => entries[i]);
  const lines = index.map((e, i) => {
    if (e.records.some((key) => !Object.hasOwn(pins, key)))
      throw Error("Missing citation snapshot. Restore the selected source.");
    const item = pins[e.records[0]];
    if (!item) throw Error("Missing citation record.");
    const d = item.details;
    let url = "";
    try {
      const u = new URL(String(d.url));
      if (
        ["http:", "https:"].includes(u.protocol) &&
        !u.username &&
        !u.password &&
        !u.search &&
        !u.hash &&
        !/supabase|storage\/v1|[a-f0-9]{8}-[a-f0-9]{4}-/i.test(u.href)
      )
        url = u.href;
    } catch {}
    const label = [
      d.publisher,
      d.sourceTitle || item.title,
      d.published,
      d.accessed ? (lang === "TR" ? "Erişim " : "Accessed ") + d.accessed : "",
      ...e.locators,
      url,
    ]
      .map(display)
      .filter(Boolean)
      .join(" · ");
    return para("[" + (i + 1) + "] " + label);
  });
  if (lines.length)
    body.push({
      type: "blockquote",
      content: [para(bibTitles[lang === "TR" ? 1 : 0]), ...lines],
    });
  return { body, index };
}
