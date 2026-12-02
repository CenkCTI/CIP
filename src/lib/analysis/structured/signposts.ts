import { z } from "zod";
import { referenceIds, text } from "./validation";
export const observationStates = ["OBSERVED","PARTIALLY_OBSERVED","NOT_OBSERVED","UNKNOWN"] as const;
export const coverageStates = ["ADEQUATE","PARTIAL","INADEQUATE","UNKNOWN"] as const;
export const triggerStates = ["MET","PARTIAL","NOT_MET","UNKNOWN"] as const;
export const signpostSchemas = {
  SIGNPOST:z.strictObject({
    title:text(3,160),description:text(5,3000),baseline:text(0,2000),expected:text(0,2000),trigger:text(10,2000),monitoring:referenceIds,
    window:text(0,2000),implications:text(0,2000),alternatives:text(0,2000),reviewOn:z.iso.date().nullable(),
    hypothesisId:z.uuid().nullable(),assumptionId:z.uuid().nullable(),
  }),
  OBSERVATION:z.strictObject({
    signpostId:z.uuid(),observedOn:z.iso.date().nullable(),from:z.iso.date().nullable(),through:z.iso.date().nullable(),
    observed:text(5,3000),coverage:z.enum(coverageStates),coverageNotes:text(10,2000),state:z.enum(observationStates),
    triggerState:z.enum(triggerStates),rationale:text(10,2000),implications:text(0,2000),material:referenceIds,
  }).superRefine((entry,ctx)=>{
    if (Boolean(entry.from)!==Boolean(entry.through) || (entry.from && entry.through && entry.from>entry.through)
      || (!entry.from && !entry.observedOn))
      ctx.addIssue({code:"custom",message:"Provide a valid event date or observation window."});
    if ((entry.state==="NOT_OBSERVED"||entry.triggerState==="NOT_MET") && (entry.coverage!=="ADEQUATE"||!entry.from))
      ctx.addIssue({code:"custom",message:"A negative observation requires adequate coverage and a defined window."});
  }),
};
