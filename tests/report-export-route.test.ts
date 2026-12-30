import { beforeEach, describe, expect, it, vi } from "vitest";
import JSZip from "jszip";
import { PDFDict, PDFDocument, PDFName } from "pdf-lib";
import { table } from "@/lib/reports/production";

const doc = {
  type: "doc",
  attrs: { version: 1 },
  content: [{ type: "paragraph", content: [{ type: "text", text: "hello" }] }],
};
let project: unknown = { id: "p1", owner_id: "u1" };
let report: unknown = {
  id: "r1",
  project_id: "p1",
  title: "Ops Report",
  type: "CTI",
  status: "FINAL",
  content: doc,
  updated_at: "2026-07-21",
};
let version: unknown = null;
let production: unknown = null;
function builder(table: string) {
  const chain: Record<string, unknown> & {
    select: unknown;
    eq: unknown;
    single: unknown;
    maybeSingle: unknown;
  } = {
    maybeSingle: vi.fn(async () => ({ data: table === "report_production" || table === "report_version_production" ? production : table === "report_version_provenance" && version
      ? { bindings: [{ purpose: "CONTEXT", snapshot: { kind: "JUDGMENT", title: "Frozen judgment", revision: 2 } }] }
      : null, error: null })),
    select: vi.fn(() => chain),
    eq: vi.fn(() => chain),
    single: vi.fn(async () =>
      table === "projects"
        ? { data: project, error: project ? null : { code: "PGRST116" } }
        : { data: table === "report_versions" ? version : report, error: report ? null : { code: "PGRST116" } },
    ),
  };
  return chain;
}
vi.mock("@/lib/auth", () => ({
  requireUser: vi.fn(async () => ({
    user: { id: "u1" },
    supabase: { from: (table: string) => builder(table) },
  })),
}));

describe("report export route", () => {
  beforeEach(() => {
    version = null;
    production = null;
    project = { id: "p1", owner_id: "u1" };
    report = {
      id: "r1",
      project_id: "p1",
      title: "Ops Report",
      type: "CTI",
      status: "FINAL",
      content: doc,
      updated_at: "2026-07-21",
    };
  });
  it("returns markdown content type and attachment filename", async () => {
    const { GET } =
      await import("@/app/api/projects/[id]/reports/[reportId]/export/[format]/route");
    const res = await GET(new Request("http://test"), {
      params: Promise.resolve({ id: "p1", reportId: "r1", format: "md" }),
    });
    expect(res.status).toBe(200);
    expect(res.headers.get("content-type")).toContain("text/markdown");
    expect(res.headers.get("content-disposition")).toContain("Ops-Report.md");
    expect(await res.text()).toContain("hello");
  });
  it("rejects unsupported formats", async () => {
    const { GET } =
      await import("@/app/api/projects/[id]/reports/[reportId]/export/[format]/route");
    const res = await GET(new Request("http://test"), {
      params: Promise.resolve({ id: "p1", reportId: "r1", format: "zip" }),
    });
    expect(res.status).toBe(400);
  });
  it("rejects invalid PDF appearance independently of signed-in project ownership",async()=>{
    const {GET}=await import("@/app/api/projects/[id]/reports/[reportId]/export/[format]/route");
    const res=await GET(new Request("http://test/?appearance=invalid-dark"),{
      params:Promise.resolve({id:"p1",reportId:"r1",format:"pdf"}),
    });
    expect(res.status).toBe(400);
    expect(await res.json()).toEqual({error:"Unsupported PDF appearance."});
  });
  it("requires project ownership without leaking report details", async () => {
    project = { id: "p1", owner_id: "other" };
    const { GET } =
      await import("@/app/api/projects/[id]/reports/[reportId]/export/[format]/route");
    const res = await GET(new Request("http://test"), {
      params: Promise.resolve({ id: "p1", reportId: "r1", format: "html" }),
    });
    expect(res.status).toBe(404);
    expect(await res.json()).toEqual({ error: "Not found" });
  });
  it("returns non-empty PDF with PDF signature and EOF", async () => {
    const { GET } =
      await import("@/app/api/projects/[id]/reports/[reportId]/export/[format]/route");
    const res = await GET(new Request("http://test"), {
      params: Promise.resolve({ id: "p1", reportId: "r1", format: "pdf" }),
    });
    const bytes = Buffer.from(await res.arrayBuffer());
    expect(res.headers.get("content-type")).toContain("application/pdf");
    expect(bytes.length).toBeGreaterThan(100);
    expect(bytes.subarray(0, 4).toString()).toBe("%PDF");
    expect(bytes.includes(Buffer.from("%%EOF"))).toBe(true);
  });

  it.each(["original", "forest", "night"])(
    "embeds the CİTEM logo on a single cover page (%s)",
    async (appearance) => {
      report = {
        ...(report as Record<string, unknown>),
        title: "Microsoft 365 Kesintisi Temalı Kimlik Avı Kampanyası — " +
          "Kurumsal E-posta Güvenliği, Kimlik Bilgileri ve Olay Müdahalesi ".repeat(2),
      };
      const { GET } = await import(
        "@/app/api/projects/[id]/reports/[reportId]/export/[format]/route"
      );
      const res = await GET(new Request("http://test/?appearance=" + appearance), {
        params: Promise.resolve({ id: "p1", reportId: "r1", format: "pdf" }),
      });
      expect(res.status).toBe(200);
      const pdf = await PDFDocument.load(await res.arrayBuffer());
      expect(pdf.getPageCount()).toBe(2);
      const [cover, body] = pdf.getPages();
      expect(cover.getWidth()).toBeCloseTo(595.28, 1);
      expect(cover.getHeight()).toBeCloseTo(841.89, 1);
      expect(
        cover.node.Resources()?.lookupMaybe(PDFName.of("XObject"), PDFDict)?.keys().length,
      ).toBeGreaterThan(0);
      expect(
        body.node.Resources()?.lookupMaybe(PDFName.of("XObject"), PDFDict)?.keys().length ?? 0,
      ).toBe(0);
    },
  );

  it("exports frozen assessment and analytical provenance to editable Word", async () => {
    version = { id: "v1", version_number: 1, version_status: "SAVED",
      title_snapshot: "Frozen report", product_type_snapshot: "CTI",
      content_snapshot: doc, executive_summary_snapshot: "Frozen summary",
      report_version_references: [] };
    const { GET } = await import("@/app/api/projects/[id]/reports/[reportId]/export/[format]/route");
    const res = await GET(new Request("http://test/?versionId=v1"), {
      params: Promise.resolve({ id: "p1", reportId: "r1", format: "docx" }),
    });
    expect(res.status).toBe(200);
    const zip = await JSZip.loadAsync(await res.arrayBuffer());
    const xml = await zip.file("word/document.xml")!.async("string");
    expect(xml).toContain("Frozen summary");
    expect(xml).toContain("Frozen judgment");
  });
  it("requires a matching external preview digest", async () => {
    const { GET } = await import("@/app/api/projects/[id]/reports/[reportId]/export/[format]/route");
    const call = (query: string) => GET(new Request("http://test/?" + query), {
      params: Promise.resolve({ id: "p1", reportId: "r1", format: "md" }),
    });
    expect((await call("profile=external")).status).toBe(409);
    const preview = await (await call("profile=external&preview=1")).json();
    expect((await call("profile=external&reviewed=" + preview.digest + "&confirm=yes")).status).toBe(200);
    expect((await call("profile=external&reviewed=stale&confirm=yes")).status).toBe(409);
  });

  it("renders Turkish text and an analytical table across export formats", async () => {
    report = { ...(report as Record<string, unknown>), content: {
      type: "doc", attrs: { version: 1 }, content: [
        { type: "paragraph", content: [{ type: "text", text: "Şüpheli bağlantı incelendi." }] },
        table([["Kanıt", "Durum"], ["İleti", "Belirsiz"]]),
      ],
    }};
    production = { metadata: { Language: "TR", TLP: "TLP:GREEN" }, pins: {}, figures: [{
      data: "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAgAAAAICAYAAADED76LAAAAEUlEQVR4nGNgmFH6Hy8eGQoANbWDAWFiBwcAAAAASUVORK5CYII=",
      caption: "Şekil", alt: "Örnek", source: "Analist", width: 85, align: "center", include: true,
    }] };
    const { GET } = await import("@/app/api/projects/[id]/reports/[reportId]/export/[format]/route");
    for (const format of ["md", "html", "docx", "pdf"]) {
      const res = await GET(new Request("http://test/"), {
        params: Promise.resolve({ id: "p1", reportId: "r1", format }),
      });
      expect(res.status, format).toBe(200);
      const bytes = await res.arrayBuffer();
      if (format === "pdf") {
        const pdf = await PDFDocument.load(bytes);
        expect(pdf.getPageCount()).toBeGreaterThan(0);
        expect(pdf.getPages().some(p => Boolean(p.node.Resources()?.get(PDFName.of("XObject"))))).toBe(true);
      } else if (format === "docx") {
        const zip = await JSZip.loadAsync(bytes);
        const xml = await zip.file("word/document.xml")!.async("string");
        expect(xml).toContain("Şüpheli bağlantı incelendi.");
        expect(xml).toContain("<w:tbl>");
      } else {
        const text = new TextDecoder().decode(bytes);
        expect(text).toContain(format === "md" ? "Şüpheli bağlantı incelendi\\." : "Şüpheli bağlantı incelendi.");
        expect(text).toContain("Belirsiz");
      }
    }
  });
});

it("rejects a stale draft or figure revision before rendering",async()=>{
 const {GET}=await import("@/app/api/projects/[id]/reports/[reportId]/export/[format]/route");
 report={id:"r1",project_id:"p1",title:"Changed",type:"CTI",content:doc,draft_revision:5};
 production={revision:8,figures:[],metadata:{},pins:{}};
 const call=(query:string)=>GET(new Request("http://test?"+query),{params:Promise.resolve({id:"p1",reportId:"r1",format:"md"})});
 expect((await call("revision=4&production=8")).status).toBe(409);
 expect((await call("revision=5&production=7")).status).toBe(409);
 expect((await call("revision=5&production=8")).status).toBe(200);
});
it("prints the issued snapshot once and keeps internal notes out of shared copies",async()=>{
 const {GET}=await import("@/app/api/projects/[id]/reports/[reportId]/export/[format]/route");
 const {para}=await import("@/lib/reports/production");
 version={id:"v7",title_snapshot:"Test",version_number:7,version_status:"PUBLISHED",product_type_snapshot:"OTHER",published_at:"2026-12-01T10:00:00Z",created_by:"internal-owner",change_summary:"internal-note",executive_summary_snapshot:"Frozen assessment",content_snapshot:{...doc,content:[para("Durum: Taslak"),para("Yönetici özeti",2),para("Frozen assessment")]},report_version_references:[{label_snapshot:"private report"}]};
 production={figures:[],metadata:{Language:"TR",TLP:"TLP:GREEN"},pins:{}};
 const call=(query:string)=>GET(new Request("http://test?versionId=v7&"+query),{params:Promise.resolve({id:"p1",reportId:"r1",format:"html"})});
 const html=await (await call("")).text();
 expect(html).toContain("Yayımlandı");
 expect(html).toContain("private report");
 expect(html).toContain("TLP:GREEN");
 expect(html.match(/Frozen assessment/g)).toHaveLength(1);
 expect(html).not.toMatch(/internal-owner|internal-note|Taslak|OTHER/);
 const {digest}=await (await call("profile=external&preview=1")).json();
 const shared=await (await call("profile=external&confirm=yes&reviewed="+digest)).text();
 expect(shared).toContain("Yayımlandı");
 expect(shared).not.toMatch(/private report|Frozen judgment|internal-owner|internal-note|Taslak/);
});
