import "server-only";
import {z} from "zod";
import type {requireOwnedProject} from "@/lib/projects/ownership";
import type {Judgment,JudgmentBasis} from "../judgments";
import type {AnalysisEntry,AnalysisSession} from "../schema";
import {projectJudgment,type SessionContext} from "./judgment-projection";
type Context=Awaited<ReturnType<typeof requireOwnedProject>>;
export async function loadJudgmentVisual(context:Context,shown:Judgment,latest:Judgment,rows:JudgmentBasis[]|null,timeline:Judgment[],total:number,compareId:unknown,contextId:unknown){
 const {supabase,projectId}=context,judgmentId=shown.judgment_id;
 const requested=z.uuid().safeParse(compareId),focus=z.uuid().safeParse(contextId);
 const compare=requested.success?requested.data:compareId!==undefined?undefined:timeline.filter(j=>j.revision<shown.revision).sort((a,b)=>b.revision-a.revision)[0]?.id;
 const sessions=[...new Set((rows??[]).map(r=>r.binding.sessionId).filter((s):s is string=>typeof s==="string"&&z.uuid().safeParse(s).success))];
 const [other,otherBasis,methodRows]=await Promise.all([
  compare?supabase.from("structured_judgment_revisions").select("id,project_id,judgment_id,revision,title,confidence,status,question_id,data,saved_at,saved_by,reviewed_at").eq("project_id",projectId).eq("judgment_id",judgmentId).eq("id",compare).maybeSingle():{data:null,error:null},
  compare?supabase.from("structured_judgment_basis").select("*").eq("project_id",projectId).eq("judgment_id",judgmentId).eq("version_id",compare).limit(180):{data:[],error:null},
  Promise.all(Array.from({length:Math.ceil(sessions.length/80)},(_,i)=>supabase.from("structured_analysis_sessions").select("id,method").eq("project_id",projectId).in("id",sessions.slice(i*80,i*80+80)))),
 ]);
 let ctx:SessionContext|null=null;
 if(focus.success&&rows?.some(r=>r.role==="SESSION"&&r.record_id===focus.data)){
  const [s,e]=await Promise.all([
   supabase.from("structured_analysis_sessions").select("*").eq("project_id",projectId).eq("id",focus.data).maybeSingle(),
   supabase.from("structured_analysis_entries").select("*",{count:"exact"}).eq("project_id",projectId).eq("session_id",focus.data).eq("archived",false).order("revision",{ascending:false}).order("id").limit(600),
  ]);
  if(!s.error&&s.data)ctx={session:s.data as AnalysisSession,entries:(e.data??[]) as AnalysisEntry[],total:e.count??0,unavailable:Boolean(e.error)};
 }
 const methods=new Map<string,string>(methodRows.flatMap(r=>(r.data??[]).map(x=>[String(x.id),String(x.method)] as [string,string])));
 const result=projectJudgment(shown,latest,rows,timeline,total,other.data&&!other.error&&!otherBasis.error?{judgment:other.data as Judgment,rows:(otherBasis.data??[]) as JudgmentBasis[]}:null,methods,ctx);
 if(result.status==="ready"){
  if(compareId!==undefined&&!requested.success||compare&&(!other.data||other.error||otherBasis.error))result.warnings.push("Requested comparison revision unavailable.");
  if(focus.success&&!ctx)result.warnings.push("Requested linked session context unavailable.");
  if(methodRows.some(r=>r.error))result.warnings.push("Some containing-session method labels could not be retrieved.");
 }
 return result;
}
