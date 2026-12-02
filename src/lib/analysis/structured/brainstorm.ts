import { z } from "zod";
import { referenceIds, text } from "./validation";

export const ideaCategories = ["ALTERNATIVE_EXPLANATION","ASSUMPTION","UNKNOWN","COLLECTION_IDEA","EXPECTED_DEVELOPMENT","POTENTIAL_CONCLUSION","OTHER"] as const;
export const ideaStatuses = ["UNREVIEWED","RETAINED","DEFERRED","DISCARDED"] as const;
export const necessities = ["ESSENTIAL","CONTRIBUTING","NONESSENTIAL","UNKNOWN"] as const;
export const criticalities = ["LOW","MEDIUM","HIGH","CRITICAL"] as const;
export const assumptionStatuses = ["UNTESTED","SUPPORTED","CHALLENGED","INVALIDATED"] as const;
export const conversionTargets = {
  ALTERNATIVE_EXPLANATION:"HYPOTHESIS",ASSUMPTION:"KAC",UNKNOWN:"INFORMATION_GAP",
  COLLECTION_IDEA:"COLLECTION_REQUIREMENT",EXPECTED_DEVELOPMENT:"ISC",POTENTIAL_CONCLUSION:"JUDGMENT",OTHER:null,
} as const;

export const brainstormSchemas = {
  IDEA: z.strictObject({
    statement:text(3,3000), category:z.enum(ideaCategories), group:text(0,120), rationale:text(0,2000),
    status:z.enum(ideaStatuses), evaluation:text(0,2000), order:z.number().int().min(0).max(10000), material:referenceIds, related:referenceIds,
  }).refine(d=>d.status==="UNREVIEWED" || d.evaluation.length>=10),
  ASSUMPTION: z.strictObject({
    statement:text(5,3000),rationale:text(10,2000),necessity:z.enum(necessities),criticality:z.enum(criticalities),
    status:z.enum(assumptionStatuses),supporting:referenceIds,contradicting:referenceIds,invalidating:text(0,2000),
    impact:text(0,2000),plan:text(0,2000),reviewOn:z.iso.date().nullable(),hypothesisId:z.uuid().nullable(),relatedSessionId:z.uuid().nullable(),
  }),
  CONVERSION: z.strictObject({
    originId:z.uuid(),targetType:z.enum(["HYPOTHESIS","KAC","INFORMATION_GAP","COLLECTION_REQUIREMENT","ISC","JUDGMENT"]),
    statement:text(5,3000),title:text(0,160),test:text(0,2000),rationale:text(10,2000),targetSession:z.uuid().nullable(),
    targetExpected:z.number().int().positive().nullable(),
  }),
};
