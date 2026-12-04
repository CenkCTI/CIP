import "server-only";
import type { requireOwnedProject } from "@/lib/projects/ownership";
import { queuePageSize,type QueueFilters } from "./queue-filters";

type Context=Awaited<ReturnType<typeof requireOwnedProject>>;
export type QueueRow={
  annotation_id:string;source_id:string;source_title:string;annotation_type:string;anchor_kind:string;
  page_number:number|null;processing_state:string;processed_at:string|null;preview:string;eligible:boolean;
  output_types:string[];output_count:number;has_mitre:boolean;subject_status?:string|null;review_id?:string|null;
  credibility?:number|null;stale?:boolean|null;source_reliability?:string|null;source_reliability_stale?:boolean|null;
};
export async function loadProcessingQueue({supabase,projectId}:Context,f:QueueFilters) {
  const count=(table:string)=>supabase.from(table).select("*",{head:true,count:"exact"}).eq("project_id",projectId);
  const metrics={
    unprocessed:count("processing_queue_v1").eq("eligible",true).eq("processing_state","UNPROCESSED"),
    processed:count("processing_queue_v1").eq("processing_state","PROCESSED"),
    ignored:count("processing_queue_v1").eq("processing_state","IGNORED"),
    mapped:count("processing_queue_v1").eq("has_mitre",true),
    techniques:count("processing_mapped_techniques_v1"),
    unevaluated:count("processing_queue_quality_v1").eq("subject_status","ACTIVE").is("review_id",null),
    stale:count("processing_queue_quality_v1").eq("stale",true),
  };
  const qualityProbe=await count("processing_queue_quality_v1");
  const qualityAvailable=!qualityProbe.error;
  const table=qualityAvailable?"processing_queue_quality_v1":"processing_queue_v1";
  // A quality filter may never silently degrade to unfiltered results.
  const qualityBlocked=Boolean(f.quality&&!qualityAvailable);
  let query=supabase.from(table).select(qualityAvailable?
    "annotation_id,source_id,source_title,annotation_type,anchor_kind,page_number,processing_state,processed_at,preview,eligible,output_types,output_count,has_mitre,subject_status,review_id,credibility,stale,source_reliability,source_reliability_stale":
    "annotation_id,source_id,source_title,annotation_type,anchor_kind,page_number,processing_state,processed_at,preview,eligible,output_types,output_count,has_mitre",{count:"exact"}).eq("project_id",projectId);
  if(f.state==="INELIGIBLE")query=query.eq("eligible",false);
  else if(f.state!=="ALL")query=query.eq("eligible",true).eq("processing_state",f.state);
  if(f.source)query=query.eq("source_id",f.source);
  if(f.type)query=query.eq("annotation_type",f.type);
  if(f.output)query=query.contains("output_types",[f.output]);
  if(f.mitre)query=query.eq("has_mitre",f.mitre==="yes");
  if(f.q)query=query.ilike("search_text",`%${f.q.replace(/[\\%_]/g,"\\$&")}%`);
  if(qualityAvailable&&f.quality==="pending")query=query.eq("subject_status","ACTIVE").is("review_id",null);
  else if(qualityAvailable&&f.quality==="stale")query=query.eq("stale",true);
  else if(qualityAvailable&&f.quality)query=query.eq("credibility",Number(f.quality));
  const offset=(f.page-1)*queuePageSize;
  const [results,rows,sources]=await Promise.all([
    Promise.all(Object.entries(metrics).map(async ([key,req])=>{const r=await req;return [key,r.error?null:r.count] as const;})),
    qualityBlocked?Promise.resolve(null):query.order("created_at",{ascending:false}).order("annotation_id",{ascending:true}).range(offset,offset+queuePageSize-1),
    supabase.from("sources").select("id,title").eq("project_id",projectId).order("title").order("id").limit(200),
  ]);
  return {metrics:Object.fromEntries(results) as Record<keyof typeof metrics,number|null>,qualityAvailable,qualityBlocked,
    rows:rows?.error||!rows?null:(rows.data??[]) as unknown as QueueRow[],
    total:rows?.error||!rows?null:rows.count,sources:sources.error?null:sources.data??[]};
}
