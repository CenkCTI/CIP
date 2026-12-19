import { createRoot } from "react-dom/client";
import { ReportEditor } from "../../src/components/reports/report-editor";
import { QualityReview } from "../../src/components/reports/quality-review";

const report = {
  id: "00000000-0000-4000-8000-000000000003",
  title: "Synthetic report",
  type: "CTI",
  product_type: "TECHNICAL_NOTE",
  lifecycle_status: "IN_REVIEW",
  status: "DRAFT",
  draft_revision: 4,
  content: { type: "doc", attrs: { version: 1 }, content: [
    { type: "heading", attrs: { level: 1 }, content: [{ type: "text", text: "Assessment" }] },
    { type: "paragraph", content: [{ type: "text", text: "Synthetic observation." }] },
  ] },
};
createRoot(document.getElementById("app")!).render(
  <>
    <ReportEditor projectId="00000000-0000-4000-8000-000000000001" report={report}
      files={[]} bindings={[]} versions={[]} insertables={{}} />
    <QualityReview project={report.id} report={report.id} version={report.id} />
  </>,
);
