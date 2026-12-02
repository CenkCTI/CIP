import { z } from "zod";
import { mappingOrigins } from "@/lib/processing/types";
export const mappingContexts=["REPORTED_USE","REPORTED_DENIAL","MENTION_ONLY","HYPOTHETICAL","ANALYST_BEHAVIOR_MAPPING","REFERENCE_ASSOCIATION"] as const;
export const mappingInput=z.object({
  technique_id:z.string().trim().toUpperCase().regex(/^T\d{4}(?:\.\d{3})?$/),
  mapping_origin:z.enum(mappingOrigins),
  mapping_context:z.enum(mappingContexts),
  mapping_rationale:z.string().trim().min(10).max(4000),
  expected_source_wording:z.string().max(20000),
});
export type CatalogSearchItem={
  attackId:string;name:string;description:string;officialUrl:string;parentAttackId:string|null;
  tacticIds:string[];platforms:string[];revoked:boolean;deprecated:boolean;existing:boolean;
};
export type CatalogSearchResponse={
  version:string;items:CatalogSearchItem[];total:number;tactics:{id:string;name:string}[];platforms:string[];
  sourceTitle:string;quality:{source_reliability:string|null;source_reliability_stale:boolean|null;credibility:number|null;stale:boolean;subject_status:string}|null;
};
