import { z } from "zod";
import { referenceIds, text } from "./validation";

export const consistencyStates = ["CONSISTENT","INCONSISTENT","NEUTRAL","NOT_ASSESSED"] as const;
export const diagnosticities = ["NOT_ASSESSED","LOW","MEDIUM","HIGH"] as const;
const displayOrder = z.number().int().min(0).max(10000);
export const achSchemas = {
  ACH_HYPOTHESIS: z.strictObject({hypothesisId:z.uuid(),order:displayOrder}),
  ACH_EVIDENCE: z.strictObject({statement:text(8,3000),rationale:text(10,2000),diagnosticity:z.enum(diagnosticities),
    diagnosticRationale:text(0,2000),material:referenceIds.refine(ids=>ids.length>=1&&ids.length<=12),order:displayOrder})
    .refine(d=>d.diagnosticity==="NOT_ASSESSED"||d.diagnosticRationale.length>=10),
  ACH_CELL: z.strictObject({evidenceId:z.uuid(),memberId:z.uuid(),state:z.enum(consistencyStates),rationale:text(10,2000)}),
  ACH_ASSUMPTION: z.strictObject({assumptionId:z.uuid(),rationale:text(10,2000)}),
};
