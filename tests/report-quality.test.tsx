import { it, expect, vi, afterEach } from "vitest";
import {
  render,
  screen,
  fireEvent,
  cleanup,
  waitFor,
} from "@testing-library/react";
import { QualityReview } from "@/components/reports/quality-review";
const actions = vi.hoisted(() => ({
  read: vi.fn(),
  record: vi.fn(),
  publish: vi.fn(),
}));
vi.mock("@/app/projects/[id]/reports/quality-actions", () => ({
  readQuality: actions.read,
  recordQuality: actions.record,
  publishQuality: actions.publish,
}));
afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});
it("requires acknowledgement and rationale before approval", async () => {
  const quality = {
    fingerprint: "a".repeat(64),
    status: "SAVED",
    review: null,
    findings: [
      {
        id: "ioc",
        severity: "REVIEW",
        category: "Indicators",
        message: "Unverified indicator",
      },
      {
        id: "gap",
        severity: "ADVISORY",
        category: "Gaps",
        message: "Open gap",
      },
    ],
  };
  actions.read.mockResolvedValue({ ok: true, quality });
  actions.record.mockResolvedValue({
    ok: true,
    quality: {
      ...quality,
      review: {
        decision: "APPROVE",
        fingerprint: quality.fingerprint,
        rationale: "Checked",
      },
    },
  });
  render(<QualityReview project="p" report="r" version="v" />);
  fireEvent.click(screen.getByText("Run checks"));
  const approve = await screen.findByText("Approve version");
  expect(approve).toBeDisabled();
  fireEvent.change(screen.getByLabelText("Review rationale"), {
    target: { value: "Checked" },
  });
  expect(approve).toBeDisabled();
  fireEvent.click(screen.getByRole("checkbox"));
  expect(approve).toBeEnabled();
  fireEvent.click(approve);
  await waitFor(() =>
    expect(actions.record).toHaveBeenCalledWith(
      expect.objectContaining({
        accepted: ["ioc"],
        reason: "Checked",
        decision: "APPROVE",
      }),
    ),
  );
  expect(await screen.findByText("Publish reviewed version")).toBeEnabled();
  expect(actions.publish).not.toHaveBeenCalled();
});
