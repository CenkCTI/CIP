import { z } from "zod";

export const queueStates = ["UNPROCESSED","PROCESSED","IGNORED","ALL","INELIGIBLE"] as const;
export const queueTypes = ["HIGHLIGHT","UNDERLINE","REGION","NOTE"] as const;
export const queueOutputs = ["INDICATOR","MALWARE","CVE","MITRE_TECHNIQUE","CAMPAIGN","THREAT_ACTOR","ATTRIBUTION_CLAIM","TIMELINE_EVENT","SOURCE_CLAIM"] as const;
const schema = z.object({
  state:z.enum(queueStates).catch("UNPROCESSED"),
  source:z.union([z.uuid(),z.literal("")]).catch(""),
  type:z.union([z.enum(queueTypes),z.literal("")]).catch(""),
  output:z.union([z.enum(queueOutputs),z.literal("")]).catch(""),
  mitre:z.enum(["","yes","no"]).catch(""),
  quality:z.enum(["","2","3","4","5","6","pending","stale"]).catch(""),
  q:z.string().trim().max(200).catch(""),
  page:z.coerce.number().int().min(1).max(10000).catch(1),
});
export function parseQueueFilters(input:Record<string,string|string[]|undefined>) {
  return schema.parse(Object.fromEntries(Object.entries(input).filter(([,v])=>typeof v==="string")));
}
export type QueueFilters = ReturnType<typeof parseQueueFilters>;
export const queuePageSize=25;
export function queueHref(projectId:string, filters:QueueFilters, page:number) {
  const params=new URLSearchParams();
  for(const [key,value] of Object.entries({...filters,page})) if(value!=="") params.set(key,String(value));
  return `/projects/${projectId}/processing?${params}`;
}
