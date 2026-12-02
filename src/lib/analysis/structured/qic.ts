import { z } from "zod";
import { referenceIds, text } from "./validation";
export const qicDimensions = {
  SOURCE_DIVERSITY:["BROAD","LIMITED","NARROW","UNKNOWN"],
  INDEPENDENT_CORROBORATION:["ESTABLISHED","PARTIAL","NOT_ESTABLISHED","UNKNOWN"],
  INFORMATION_SUFFICIENCY:["SUFFICIENT","PARTIAL","INSUFFICIENT","UNKNOWN"],
  TEMPORAL_RELEVANCE:["CURRENT","MIXED","OUTDATED","UNKNOWN"],
  POTENTIAL_BIAS:["IDENTIFIED","POSSIBLE","NOT_IDENTIFIED","UNKNOWN"],
  COLLECTION_LIMITATIONS:["MATERIAL","LIMITED","NONE_IDENTIFIED","UNKNOWN"],
  CONTRADICTORY_INFORMATION:["IDENTIFIED","NONE_IDENTIFIED","UNKNOWN"],
} as const;
export type QicDimension = keyof typeof qicDimensions;
export type QicSnapshot = {
  scope:"SELECTED"|"INVESTIGATION"; counts:Record<string,Record<string,number>>; stale:Record<string,number>; token:string;
};
export const qicSchemas = {
  QIC_SCOPE: z.strictObject({scope:z.enum(["SELECTED","INVESTIGATION"]),material:referenceIds,definition:text(10,2000)}),
  QIC_DIMENSION: z.strictObject({
    dimension:z.enum(Object.keys(qicDimensions) as [QicDimension,...QicDimension[]]),
    state:text(1,24),rationale:text(10,2000),limitations:text(0,2000),reviewOn:z.iso.date().nullable(),material:referenceIds,
  }).superRefine((entry,ctx)=>{
    if (!(qicDimensions[entry.dimension] as readonly string[]).includes(entry.state))
      ctx.addIssue({code:"custom",path:["state"],message:"Invalid assessment for that dimension."});
    if (entry.dimension==="INDEPENDENT_CORROBORATION" && entry.state==="ESTABLISHED" && !entry.material.length)
      ctx.addIssue({code:"custom",path:["material"],message:"Cite the independently corroborating material."});
  }),
};
