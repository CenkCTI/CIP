import "server-only";
import {z} from "zod";
import type {requireOwnedProject} from "@/lib/projects/ownership";
import type {AnalysisEntry,AnalysisSession} from "../schema";
import {kacNodeKey,type DependencyNode,type KacExternal,type ReviewState} from "./kac-projection";

const ids=(values:unknown[])=>[...new Set(values.filter((v):v is string=>typeof v==="string"&&z.uuid().safeParse(v).success))].sort();
const review=(x:unknown):ReviewState=>x===true?"REQUIRED":x===false?"NO_CHANGE_RECORDED":"UNKNOWN";
const str=(v:unknown,fallback:string)=>typeof v==="string"?v.slice(0,3000):fallback;
async function batches<R>(keys:string[],read:(part:string[])=>PromiseLike<{data:R[]|null;error:unknown}>,label:string,warnings:string[],cap=600):Promise<R[]>{
 const chunks=Array.from({length:Math.ceil(keys.length/80)},(_,i)=>keys.slice(i*80,i*80+80));
 const result=await Promise.all(chunks.map(part=>read(part)));
 if(result.some(r=>r.error))warnings.push(label+" partially unavailable.");
 const rows=result.flatMap(r=>r.error?[]:r.data??[]);
 if(rows.length>=cap)warnings.push(label+" reached the bounded read limit; additional dependencies may exist.");
 return rows.slice(0,cap);
}
export async function loadKacDependencies({supabase,projectId}:Awaited<ReturnType<typeof requireOwnedProject>>,session:AnalysisSession,entries:AnalysisEntry[]):Promise<KacExternal>{
 const out:KacExternal={hypotheses:[],sessions:[],ach:[],judgments:[],warnings:[]};
 const root="/projects/"+projectId;
 const assumptions=entries.filter(e=>e.kind==="ASSUMPTION"&&!e.archived);
 const assumptionIds=ids(assumptions.map(e=>e.id));
 const hypothesisIds=ids(assumptions.map(e=>e.data.hypothesisId));
 const relatedIds=ids(assumptions.map(e=>e.data.relatedSessionId));
 // Only explicit reverse ACH references; all queries are project-scoped and bounded.
 const [hypotheses,ach]=await Promise.all([
  batches(hypothesisIds,part=>supabase.from("analytic_hypothesis_current_v1").select("hypothesis_id,title,revision,status").eq("project_id",projectId).in("hypothesis_id",part),"Hypothesis links",out.warnings),
  batches(assumptionIds,part=>supabase.from("structured_analysis_entries").select("id,session_id,revision,data").eq("project_id",projectId).eq("kind","ACH_ASSUMPTION").eq("archived",false).in("data->>assumptionId",part).order("id").limit(600),"ACH dependencies",out.warnings),
 ]);
 const [sessions,achReviews,judgmentLinks]=await Promise.all([
  batches(ids([...relatedIds,...ach.map(e=>e.session_id)]),part=>supabase.from("structured_analysis_directory_v1").select("id,title,method,status,revision,review_required").eq("project_id",projectId).in("id",part),"Related sessions",out.warnings),
  batches(ids(ach.map(e=>e.id)),part=>supabase.from("structured_ach_dependencies_v1").select("id,review_required").eq("project_id",projectId).eq("kind","ACH_ASSUMPTION").in("id",part),"ACH review warnings",out.warnings),
  batches(ids([session.id,...relatedIds,...ach.map(e=>e.session_id)]),part=>supabase.from("structured_judgment_sessions_v1").select("judgment_id,title,status,session_id").eq("project_id",projectId).in("session_id",part).order("judgment_id").limit(600),"Judgment session basis",out.warnings),
 ]);
 const judgments=await batches(ids(judgmentLinks.map(j=>j.judgment_id)),part=>supabase.from("structured_judgment_current_v1").select("judgment_id,title,status,revision,review_required,data").eq("project_id",projectId).in("judgment_id",part),"Judgment review warnings",out.warnings);
 out.hypotheses=hypotheses.map(h=>({id:kacNodeKey("HYPOTHESIS",h.hypothesis_id),kind:"HYPOTHESIS",title:h.title,href:root+"/analysis/hypotheses/"+h.hypothesis_id,revision:h.revision,status:h.status,review:"UNKNOWN"}));
 out.sessions=sessions.map(s=>({id:kacNodeKey("SESSION",s.id),kind:"SESSION",title:s.title,href:root+"/analysis/"+s.id,revision:s.revision,status:s.status,review:review(s.review_required)}));
 const achWarning=new Map(achReviews.map(a=>[a.id,review(a.review_required)]));
 const bySession=new Map(sessions.map(s=>[s.id,s]));
 for(const e of ach){
  const d=e.data;
  if(!assumptionIds.includes(String(d.assumptionId))||d.targetSession!==session.id||bySession.get(e.session_id)?.method!=="ACH")continue;
  const node:DependencyNode={id:kacNodeKey("ACH_ASSUMPTION",e.id),kind:"ACH_ASSUMPTION",title:str(d.rationale,"ACH assumption dependency"),href:root+"/analysis/"+e.session_id+"?workspace=records&record="+e.id+"#"+e.id,revision:e.revision,status:typeof d.assumptionRevision==="number"?"Pinned assumption rev "+d.assumptionRevision:"Pinned revision unavailable",review:achWarning.get(e.id)??"UNKNOWN"};
  out.ach.push({node,assumptionId:String(d.assumptionId),sessionId:e.session_id,pinnedRevision:typeof d.assumptionRevision==="number"?d.assumptionRevision:null});
 }
 const byJudgment=new Map(judgments.map(j=>[j.judgment_id,j]));
 for(const link of judgmentLinks){
  const j=byJudgment.get(link.judgment_id);
  if(j&&(!Array.isArray(j.data?.sessions)||!j.data.sessions.includes(link.session_id))){out.warnings.push("A judgment basis changed during retrieval; reload to reconcile.");continue;}
  out.judgments.push({sessionId:link.session_id,node:{id:kacNodeKey("JUDGMENT",link.judgment_id),kind:"JUDGMENT",title:j?.title??link.title,href:root+"/judgments/"+link.judgment_id,revision:j?.revision,status:j?.status??link.status,review:review(j?.review_required)}});
 }
 out.warnings=[...new Set(out.warnings)].sort();
 return out;
}
