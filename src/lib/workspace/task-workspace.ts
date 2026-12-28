import { z } from "zod";

export const statuses = ["TODO", "IN_PROGRESS", "BLOCKED", "IN_REVIEW", "COMPLETED"] as const;
export const priorities = ["LOW", "MEDIUM", "HIGH"] as const;
export const taskTypes = ["COLLECTION", "VALIDATION", "ENRICHMENT", "ANALYSIS", "HYPOTHESIS_TESTING", "MONITORING", "REPORTING", "REVIEW", "OTHER"] as const;
export const outcomes = ["NOT_ASSESSED", "OBTAINED", "PARTIAL", "NOT_FOUND", "INCONCLUSIVE"] as const;
export const linkKinds = ["note", "source", "evidence", "question", "requirement"] as const;
export type LinkKind = typeof linkKinds[number];
export const linkColumns = { note: "note_id", source: "source_id", evidence: "evidence_id", question: "question_id", requirement: "requirement_id" } as const;
export const linkLabels = { note: "Notes", source: "Sources", evidence: "Evidence", question: "Intelligence questions", requirement: "Collection requirements" } as const;
export const stepSchema = z.array(z.object({ title: z.string().trim().min(1).max(240), done: z.boolean() })).max(50);
export const taskInputSchema = z.object({
  task_name: z.string().trim().min(1).max(180),
  description: z.string().max(10000),
  status: z.enum(statuses),
  priority: z.enum(priorities),
  task_type: z.enum(taskTypes),
  outcome: z.enum(outcomes),
  outcome_notes: z.string().max(10000),
  deadline: z.string().refine(v => !v || !Number.isNaN(Date.parse(v)), "Invalid deadline").transform(v => v ? new Date(v).toISOString() : null),
  subtasks: stepSchema,
});
export const taskLinkSchema = z.object({ kind: z.enum(linkKinds), target: z.string().uuid() });
export type Step = z.infer<typeof stepSchema>[number];
export type Task = z.output<typeof taskInputSchema> & { id: string; updated_at: string };
export type ResearchLink = { id: string; task_id: string } & Record<typeof linkColumns[LinkKind], string | null>;
export type LinkOption = { id: string; label: string };
export type Catalog = Record<LinkKind, LinkOption[]>;
export function humanize(value: string) { return value.toLowerCase().replaceAll("_", " ").replace(/^./, c => c.toUpperCase()); }
