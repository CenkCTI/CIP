import "server-only";
import {z} from "zod";
import type {requireOwnedProject} from "@/lib/projects/ownership";
import type {AnalysisEntry,AnalysisSession} from "../schema";
import type {HypothesisVersion} from "../../hypotheses/schema";
import type {DefinitionRevision,AssumptionRef} from "./isc-projection";
export async function iscContext(context:Awaited<ReturnType<typeof requireOwnedProject>>,session:AnalysisSession,entries:AnalysisEntry[]){
 const {supabase,projectId}=context;
 const archived=await supabase.from("structured_analysis_entries").select("*").eq("project_id",projectId).eq("session_id",session.id).eq("kind","SIGNPOST").eq("archived",true).limit(600);
 const all=[...entries,...(archived.data??[]) as AnalysisEntry[]];
 const defs=all.filter(e=>e.kind==="SIGNPOST");
 const needed=[...new Set(all.filter(e=>e.kind==="OBSERVATION").map(e=>e.data.signpostRevision).filter((r):r is number=>typeof r==="number"&&Number.isInteger(r)&&r>0))];
 const chunks=<T,>(ids:T[])=>Array.from({length:Math.ceil(ids.length/80)},(_,i)=>ids.slice(i*80,i*80+80));
 const hids=[...new Set(defs.map(e=>e.data.hypothesisId).filter((id):id is string=>typeof id==="string"&&z.uuid().safeParse(id).success))],aids=[...new Set(defs.map(e=>e.data.assumptionId).filter((id):id is string=>typeof id==="string"&&z.uuid().safeParse(id).success))];
 const [revisions,hs,as]=await Promise.all([
  Promise.all(chunks(needed).map(ids=>supabase.from("structured_analysis_revisions").select("revision,saved_at,change").eq("project_id",projectId).eq("session_id",session.id).in("revision",ids))),
  Promise.all(chunks(hids).map(ids=>supabase.from("analytic_hypothesis_current_v1").select("*").eq("project_id",projectId).in("hypothesis_id",ids))),
  Promise.all(chunks(aids).map(ids=>supabase.from("structured_analysis_entries").select("id,session_id,revision,data").eq("project_id",projectId).eq("kind","ASSUMPTION").eq("archived",false).in("id",ids))),
 ]);
 const history:DefinitionRevision[]=revisions.flatMap(r=>(r.data??[]).flatMap(row=>{const e=row.change?.entry;if(!e||e.kind!=="SIGNPOST"||e.session_id!==session.id||!defs.some(d=>d.id===e.id)||e.revision!==row.revision||!e.data)return [];return [{id:e.id,revision:e.revision,savedAt:row.saved_at,data:e.data as Record<string,unknown>}];}));
 return {entries:all,history,historyIncomplete:Boolean(archived.error||revisions.some(r=>r.error)),hypotheses:hs.flatMap(r=>r.data??[]) as HypothesisVersion[],assumptions:as.flatMap(r=>r.data??[]) as AssumptionRef[]};
}
