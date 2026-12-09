import "server-only";
import {z} from "zod";
import type {requireOwnedProject} from "@/lib/projects/ownership";
import type {AnalysisEntry} from "../schema";
import {destinationKey,readConversions,type DestinationState} from "./brainstorm-projection";

// Bound URL length for PostgREST IN filters; no per-record queries. Failed batches stay unavailable.
async function batches<T,R>(keys:readonly T[],read:(part:T[])=>PromiseLike<{data:R[]|null;error:unknown}>):Promise<R[]>{
 const parts=Array.from({length:Math.ceil(keys.length/80)},(_,i)=>keys.slice(i*80,(i+1)*80));
 const rows=await Promise.all(parts.map(part=>read(part)));
 return rows.flatMap(r=>r.error?[]:r.data??[]);
}

export async function brainstormTargets({supabase,projectId}:Awaited<ReturnType<typeof requireOwnedProject>>,entries:AnalysisEntry[]){
 const conversions=readConversions(entries);
 const ids=(type:string)=>[...new Set(conversions.filter(c=>c.targetType===type).map(c=>c.recordId))];
 const hypotheses=ids("HYPOTHESIS"),gaps=ids("INFORMATION_GAP"),requirements=ids("COLLECTION_REQUIREMENT"),judgments=ids("JUDGMENT");
 const methodIds=[...ids("KAC"),...ids("ISC")];
 // Bounded batch reads per canonical family, not a query per idea. All reads retain the owned-project predicate.
 const [h,g,r,j,m]=await Promise.all([
  batches(hypotheses,part=>supabase.from("analytic_hypothesis_current_v1").select("hypothesis_id,title,status").eq("project_id",projectId).in("hypothesis_id",part)),
  batches(gaps,part=>supabase.from("investigation_information_gaps").select("id,description,status").eq("project_id",projectId).in("id",part)),
  batches(requirements,part=>supabase.from("collection_requirements").select("id,requirement,status").eq("project_id",projectId).in("id",part)),
  batches(judgments,part=>supabase.from("structured_judgment_current_v1").select("judgment_id,title,status").eq("project_id",projectId).in("judgment_id",part)),
  batches(methodIds,part=>supabase.from("structured_analysis_entries").select("id,session_id,kind,archived,data").eq("project_id",projectId).in("id",part)),
 ]);
 const result=new Map<string,DestinationState>();
 const add=(key:string,title:unknown,status:unknown)=>result.set(key,{title:typeof title==="string"?title.slice(0,3000):"Canonical record",status:typeof status==="string"?status:"Status not available",available:true});
 for(const x of h)add("HYPOTHESIS:"+x.hypothesis_id,x.title,x.status);
 for(const x of g)add("INFORMATION_GAP:"+x.id,x.description,x.status);
 for(const x of r)add("COLLECTION_REQUIREMENT:"+x.id,x.requirement,x.status);
 for(const x of j)add("JUDGMENT:"+x.judgment_id,x.title,x.status);
 for(const x of m){
  const c=conversions.find(c=>c.recordId===x.id&&c.targetSession===x.session_id&&((c.targetType==="KAC"&&x.kind==="ASSUMPTION")||(c.targetType==="ISC"&&x.kind==="SIGNPOST")));
  if(c)add(destinationKey(c),x.data.title??x.data.statement,x.archived?"ARCHIVED":x.kind==="SIGNPOST"?"Recorded signpost (no lifecycle state)":x.data.status);
 }
 return result;
}

// A conversion pins the source IDEA entry revision, which is also the session journal revision.
// Fetch only those immutable snapshots under the same owner/project/session boundary.
export async function brainstormOrigins({supabase,projectId}:Awaited<ReturnType<typeof requireOwnedProject>>,sessionId:string,entries:AnalysisEntry[]){
 const conversions=readConversions(entries);
 const revisions=[...new Set(conversions.map(c=>c.originRevision))];
 const result=new Map<string,string>();
 if(!revisions.length)return result;
 const data=await batches(revisions,part=>supabase.from("structured_analysis_revisions").select("revision,change").eq("project_id",projectId).eq("session_id",sessionId).in("revision",part));
 const snapshot=z.object({entry:z.object({id:z.uuid(),session_id:z.uuid(),kind:z.literal("IDEA"),revision:z.number().int().positive(),data:z.object({statement:z.string().min(3).max(3000)})})});
 for(const row of data){
  const parsed=snapshot.safeParse(row.change);
  if(!parsed.success)continue;
  const e=parsed.data.entry;
  if(e.session_id===sessionId&&e.revision===row.revision&&conversions.some(c=>c.originId===e.id&&c.originRevision===e.revision))result.set(e.id+":"+e.revision,e.data.statement);
 }
 return result;
}
