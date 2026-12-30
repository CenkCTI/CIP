import { describe, expect, it } from "vitest";
import { taskInputSchema, taskLinkSchema, stepSchema } from "@/lib/workspace/task-workspace";

const valid = { task_name: "Collect regional reports", description: "", status: "IN_REVIEW", priority: "HIGH", task_type: "COLLECTION", outcome: "NOT_FOUND", outcome_notes: "No credible sources", deadline: "", subtasks: [{ title: "Check CERT", done: true }] };

describe("research task workspace", () => {
  it("keeps activity status independent of collection outcome", () => {
    expect(taskInputSchema.parse({ ...valid, status: "COMPLETED" })).toMatchObject({ status: "COMPLETED", outcome: "NOT_FOUND", deadline: null });
  });
  it("validates workflow and rejects invalid deadlines", () => {
    expect(taskInputSchema.safeParse({ ...valid, status: "UNKNOWN" }).success).toBe(false);
    expect(taskInputSchema.safeParse({ ...valid, deadline: "invalid" }).success).toBe(false);
    expect(taskInputSchema.safeParse({ ...valid, task_name: " " }).success).toBe(false);
  });
  it("bounds and validates checklist items", () => {
    expect(stepSchema.safeParse(Array(51).fill({ title: "Step", done: false })).success).toBe(false);
    expect(stepSchema.safeParse([{ title: " ", done: true }]).success).toBe(false);
    expect(stepSchema.safeParse([{ title: "Step", done: "true" }]).success).toBe(false);
  });
  it("accepts only supported link types and UUID targets", () => {
    expect(taskLinkSchema.safeParse({ kind: "note", target: "c791f880-1d1b-4ce8-817f-498b62094fa3" }).success).toBe(true);
    expect(taskLinkSchema.safeParse({ kind: "projects", target: "c791f880-1d1b-4ce8-817f-498b62094fa3" }).success).toBe(false);
    expect(taskLinkSchema.safeParse({ kind: "note", target: "invalid" }).success).toBe(false);
  });
});
