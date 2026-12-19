import { afterEach, describe, expect, it, vi } from "vitest";
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { ReportEditor } from "@/components/reports/report-editor";
vi.mock("@/components/reports/quality-review", () => ({
  QualityReview: () => null,
}));
const push = vi.hoisted(() => vi.fn());
vi.mock("next/navigation", () => ({ useRouter: () => ({ push }) }));
vi.mock("@/app/projects/[id]/reports/version-actions", () => ({
  createReportVersion: vi.fn(),
  publishReportVersion: vi.fn(),
  updateProductMetadata: vi.fn(),
}));
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});
async function mount() {
  const { container } = render(
    <ReportEditor
      projectId="p"
      report={{
        id: "a",
        title: "Draft",
        draft_revision: 8,
        product_type: "TECHNICAL_NOTE",
        lifecycle_status: "IN_REVIEW",
        content: {
          type: "doc",
          content: [
            {
              type: "heading",
              attrs: { level: 2 },
              content: [{ type: "text", text: "Basis" }],
            },
            {
              type: "paragraph",
              content: [{ type: "text", text: "Original" }],
            },
          ],
        },
      }}
      insertables={{}}
      files={[{ id: "b", title: "Other" }]}
      bindings={[
        {
          id: "x",
          revision: 2,
          latestRevision: 3,
          label: "Evaluation",
          purpose: "LIMITATION",
        },
      ]}
    />,
  );
  await screen.findByText("Original");
  return container;
}
function click(label: string) {
  fireEvent.click(screen.getAllByRole("button", { name: label })[0]);
}
describe("Report workspace", () => {
  it("keeps the editor, manual checks and unfinished version form mounted across views", async () => {
    const root = await mount();
    const initial = root.querySelector(".ProseMirror");
    const checked = screen.getByLabelText("Mark complete: Basis");
    fireEvent.click(checked);
    click("Review");
    fireEvent.change(screen.getByLabelText("Change summary"), {
      target: { value: "Pending" },
    });
    click("History");
    click("Focus");
    click("Exit focus");
    click("Preview");
    expect(initial).toHaveAttribute("contenteditable", "false");
    click("Edit draft");
    click("Review");
    expect(screen.getByLabelText("Change summary")).toHaveValue("Pending");
    expect(root.querySelector(".ProseMirror")).toBe(initial);
    expect(initial).toHaveAttribute("contenteditable", "true");
    expect(checked).toBeChecked();
    click("1 reference");
    expect(screen.getByText(/Newer revision available/)).toBeInTheDocument();
  });
  it("flushes before switching reports and stays on conflicts", async () => {
    const save = vi.fn(async () =>
      Response.json({ code: "EDIT_CONFLICT" }, { status: 409 }),
    );
    vi.stubGlobal("fetch", save);
    await mount();
    fireEvent.change(screen.getByLabelText("Report title"), {
      target: { value: "Local title" },
    });
    fireEvent.change(screen.getByLabelText("Report files"), {
      target: { value: "b" },
    });
    await screen.findByText("Changed elsewhere · Reload");
    expect(save).toHaveBeenCalledWith(
      "/api/projects/p/reports/a/draft",
      expect.objectContaining({
        body: expect.stringContaining('"baseRevision":8'),
      }),
    );
    expect(push).not.toHaveBeenCalled();
  });
  it("navigates only after a successful save", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => Response.json({ revision: 9 })),
    );
    await mount();
    fireEvent.change(screen.getByLabelText("Report title"), {
      target: { value: "Saved title" },
    });
    fireEvent.change(screen.getByLabelText("Report files"), {
      target: { value: "b" },
    });
    await waitFor(() =>
      expect(push).toHaveBeenCalledWith("/projects/p/reports/b"),
    );
  });
});
