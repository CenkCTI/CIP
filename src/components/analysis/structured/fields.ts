import { label, methodCodes, methods, statuses, type AnalysisSession } from "@/lib/analysis/structured/schema";
import { categoryLabels } from "@/lib/analysis/registry";
import type { AnalysisField, FieldOption } from "./mutation-form";

export const options = (values: readonly string[]): FieldOption[] => values.map(value => ({ value, label: label(value) }));
export const many = (key: string, label: string, options: FieldOption[]): AnalysisField => ({ key, label, type: "multi", options });
export const select = (key: string, label: string, options: FieldOption[], optional = false): AnalysisField => ({ key, label, type: "select", options, required: !optional, optional });
export const prose = (key: string, label: string, min: number, max: number): AnalysisField => ({ key, label, type: "textarea", required: min > 0, min, max });
export const short = (key: string, label: string, min: number, max: number): AnalysisField => ({ key, label, required: min > 0, min, max });
export const date = (key: string, label: string): AnalysisField => ({ key, label, type: "date", optional: true });
export const order = (): AnalysisField => ({ key: "order", label: "Display order", type: "number", min: 0, max: 10000, required: true });
export function sessionFields(questions: FieldOption[], session?: AnalysisSession): AnalysisField[] {
  return [
    select("method", "Method", (session ? [session.method] : methodCodes).map(value => ({ value, label: session ? methods[value].title : categoryLabels[methods[value].category]+" · "+methods[value].title }))),
    short("title", "Session title", 3, 160),
    prose("question", "Analytical question", 5, 2000),
    select("questionId", "Linked Intelligence Question", questions, true),
    select("status", "Lifecycle", options(session ? statuses : ["DRAFT"])),
    date("reviewOn", "Review date"),
    prose("objective", "Objective", 0, 2000),
    prose("scope", "Scope", 0, 3000),
    prose("limitations", "Limitations", 0, 3000),
  ];
}
