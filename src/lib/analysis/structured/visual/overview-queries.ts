import "server-only";
import type {requireOwnedProject} from "@/lib/projects/ownership";
import {methodCodes,statuses,type AnalysisSession} from "../schema";
import {judgmentStatuses} from "../judgments";
import {buildOverview,parseFocus,nodeKey,type OverviewData,type OverviewMetrics,type Metric,type ScopedRecord,type OverviewPopulation} from "./overview-projection";
type Context=Awaited<ReturnType<typeof requireOwnedProject>>;
const count=(r:{count:number|null;error:unknown})=>r.error?null:r.count;
const sum=(values:(number|null)[])=>values.some(v=>v===null)?null:values.reduce<number>((n,v)=>n+(v??0),0);
export async function overviewMetrics({supabase,projectId}:Context):Promise<OverviewMetrics>{
 const asOf=new Date().toISOString().slice(0,10);
 const sessions=()=>supabase.from("structured_analysis_directory_v1").select("id",{count:"exact",head:true}).eq("project_id",projectId);
 const judgments=()=>supabase.from("structured_judgment_current_v1").select("judgment_id",{count:"exact",head:true}).eq("project_id",projectId);
 const assumptions=()=>supabase.from("structured_assumption_dependencies_v1").select("id",{count:"exact",head:true}).eq("project_id",projectId);
 const feedback=()=>supabase.from("structured_analysis_dependencies_v1").select("id",{count:"exact",head:true}).eq("project_id",projectId).eq("kind","FEEDBACK");
 const entryDue=(kind:string)=>supabase.from("structured_analysis_entries").select("id",{count:"exact",head:true}).eq("project_id",projectId).eq("archived",false).eq("kind",kind).lt("data->>reviewOn",asOf);
 const result=await Promise.all([
  ...methodCodes.map(m=>sessions().eq("method",m)),...statuses.map(s=>sessions().eq("status",s)),...judgmentStatuses.map(s=>judgments().eq("status",s)),
  sessions().neq("status","ARCHIVED").eq("review_required",true),
  supabase.from("analytic_hypothesis_current_v1").select("hypothesis_id",{count:"exact",head:true}).eq("project_id",projectId),
  assumptions().eq("data->>criticality","CRITICAL").or("data->>status.in.(UNTESTED,CHALLENGED,INVALIDATED),review_required.eq.true"),
  feedback().eq("data->>type","INFORMATION_GAP").in("current_basis->>status",["OPEN","PARTIALLY_RESOLVED"]),
  feedback().eq("data->>type","COLLECTION_REQUIREMENT").in("current_basis->>status",["OPEN","COLLECTING"]),
  supabase.from("structured_analysis_sessions").select("id",{count:"exact",head:true}).eq("project_id",projectId).neq("status","ARCHIVED").lt("review_on",asOf),
  entryDue("ASSUMPTION"),entryDue("QIC_DIMENSION"),entryDue("SIGNPOST"),
 ]);
 let i=0;const metric=(label:string):Metric=>({label,count:count(result[i++])});
 const byMethod=methodCodes.map(metric),lifecycle=statuses.map(metric),byJudgment=judgmentStatuses.map(metric);
 const attention=[metric("Sessions requiring review"),metric("Canonical hypotheses"),metric("Critical assumptions requiring attention")];
 attention.push({label:"Outstanding collection feedback",count:sum([count(result[i++]),count(result[i++])])});
 const overdue=[metric("Session reviews"),metric("Assumption reviews"),metric("QIC dimension reviews"),metric("Signpost reviews")];
 return {sessions:byMethod,lifecycle,judgments:byJudgment,attention,overdue,asOf};
}
export async function loadOverview(context:Context,sessions:AnalysisSession[],sessionTotal:number|null,focusValue:unknown):Promise<OverviewData>{
 const {supabase,projectId}=context,focus=parseFocus(focusValue),warnings:string[]=[];
 const q=await Promise.all([
  overviewMetrics(context),
  supabase.from("investigation_questions").select("id,project_id,question,status",{count:"exact"}).eq("project_id",projectId).order("id").limit(8),
  supabase.from("analytic_hypothesis_current_v1").select("hypothesis_id,project_id,title,status,revision",{count:"exact"}).eq("project_id",projectId).order("hypothesis_id").limit(8),
  supabase.from("structured_judgment_current_v1").select("id,judgment_id,project_id,title,status,revision,review_required,question_id",{count:"exact"}).eq("project_id",projectId).order("judgment_id").limit(8),
  supabase.from("investigation_information_gaps").select("id,project_id,description,status",{count:"exact"}).eq("project_id",projectId).order("id").limit(8),
  supabase.from("collection_requirements").select("id,project_id,requirement,status",{count:"exact"}).eq("project_id",projectId).order("id").limit(8),
 ]);
 const [metrics,qs,hs,js,gs,rs]=q;
 const questions=(qs.data??[]).map(r=>({...r,title:r.question})),hypotheses=(hs.data??[]).map(r=>({...r,id:r.hypothesis_id})),judgments=(js.data??[]).map(r=>({...r,id:r.judgment_id,data:{versionId:r.id}})),gaps=(gs.data??[]).map(r=>({...r,title:r.description})),requirements=(rs.data??[]).map(r=>({...r,title:r.requirement}));
 const selectedSessions:ScopedRecord[]=sessions.map(s=>({...s}));
 let focusedFeedback:ScopedRecord|null=null;
 // Keep the focus record even if it is outside the directory page/sample. All reads scoped.
 if(focus){
  const target=focus.id;
  if(focus.kind==="SESSION"&&!selectedSessions.some(s=>s.id===target)){
   const r=await supabase.from("structured_analysis_directory_v1").select("id,project_id,title,status,method,revision,review_required,question_id").eq("project_id",projectId).eq("id",target).maybeSingle();
   if(r.data&&!r.error)selectedSessions.unshift(r.data);
  }
  if(focus.kind==="FEEDBACK"){const r=await supabase.from("structured_analysis_entries").select("id,project_id,session_id,revision,data").eq("project_id",projectId).eq("kind","FEEDBACK").eq("archived",false).eq("id",target).maybeSingle();if(r.data&&!r.error){focusedFeedback={...r.data,status:"FEEDBACK",title:String(r.data.data?.reason??"Collection feedback")};if(!selectedSessions.some(s=>s.id===r.data!.session_id)){const s=await supabase.from("structured_analysis_directory_v1").select("id,project_id,title,status,method,revision,review_required,question_id").eq("project_id",projectId).eq("id",r.data.session_id).maybeSingle();if(s.data&&!s.error)selectedSessions.unshift(s.data);}}}
  if(focus.kind==="QUESTION"&&!questions.some(x=>x.id===target)){const r=await supabase.from("investigation_questions").select("id,project_id,question,status").eq("project_id",projectId).eq("id",target).maybeSingle();if(r.data&&!r.error)questions.unshift({...r.data,title:r.data.question});}
  if(focus.kind==="HYPOTHESIS"&&!hypotheses.some(x=>x.id===target)){const r=await supabase.from("analytic_hypothesis_current_v1").select("hypothesis_id,project_id,title,status,revision").eq("project_id",projectId).eq("hypothesis_id",target).maybeSingle();if(r.data&&!r.error)hypotheses.unshift({...r.data,id:r.data.hypothesis_id});}
  if(focus.kind==="JUDGMENT"&&!judgments.some(x=>x.id===target)){const r=await supabase.from("structured_judgment_current_v1").select("id,judgment_id,project_id,title,status,revision,review_required,question_id").eq("project_id",projectId).eq("judgment_id",target).maybeSingle();if(r.data&&!r.error)judgments.unshift({...r.data,id:r.data.judgment_id,data:{versionId:r.data.id}});}
  if(focus.kind==="GAP"&&!gaps.some(x=>x.id===target)){const r=await supabase.from("investigation_information_gaps").select("id,project_id,description,status").eq("project_id",projectId).eq("id",target).maybeSingle();if(r.data&&!r.error)gaps.unshift({...r.data,title:r.data.description});}
  if(focus.kind==="REQUIREMENT"&&!requirements.some(x=>x.id===target)){const r=await supabase.from("collection_requirements").select("id,project_id,requirement,status").eq("project_id",projectId).eq("id",target).maybeSingle();if(r.data&&!r.error)requirements.unshift({...r.data,title:r.data.requirement});}
 }
 // Focused reads supplement the bounded directory sample; direct/incoming references are prioritized.
 const focusedEntries=()=>supabase.from("structured_analysis_entries").select("id,project_id,session_id,kind,revision,data",{count:"exact"}).eq("project_id",projectId).eq("archived",false).in("kind",["RELATION","FEEDBACK","CONVERSION","ASSUMPTION","ACH_HYPOTHESIS","SIGNPOST","MATERIAL"]);
 const focusedQuery=focus?.kind==="SESSION"?focusedEntries().or("session_id.eq."+focus.id+",data->>sessionId.eq."+focus.id+",data->>relatedSessionId.eq."+focus.id+",data->>targetSession.eq."+focus.id):focus?.kind==="HYPOTHESIS"?focusedEntries().or("data->>hypothesisId.eq."+focus.id+",data->>recordId.eq."+focus.id):focus?.kind==="GAP"||focus?.kind==="REQUIREMENT"||focus?.kind==="JUDGMENT"?focusedEntries().eq("data->>recordId",focus.id):null;
 const focusedRows=focusedQuery?await focusedQuery.order("id").limit(100):{data:[],count:0,error:null};
 if(focusedRows.error)warnings.push("Focused relationship read unavailable.");
 if((focusedRows.count??0)>100)warnings.push("Focused relationship sample limited to 100 of "+focusedRows.count+" matching rows.");
 const sessionIds=selectedSessions.map(s=>s.id),versions=judgments.map(j=>String(j.data.versionId));
 const [entryRows,basisRows,links]=await Promise.all([
  sessionIds.length?supabase.from("structured_analysis_entries").select("id,project_id,session_id,kind,revision,data",{count:"exact"}).eq("project_id",projectId).eq("archived",false).in("session_id",sessionIds).in("kind",["RELATION","FEEDBACK","CONVERSION","ASSUMPTION","ACH_HYPOTHESIS","SIGNPOST","MATERIAL"]).order("id").limit(300):{data:[],count:0,error:null},
  versions.length?supabase.from("structured_judgment_basis").select("project_id,judgment_id,version_id,role,record_id,binding",{count:"exact"}).eq("project_id",projectId).in("version_id",versions).order("id").limit(300):{data:[],count:0,error:null},
  supabase.from("collection_requirement_gap_links").select("id,project_id,requirement_id,gap_id",{count:"exact"}).eq("project_id",projectId).order("id").limit(100),
 ]);
 const entries:ScopedRecord[]=[...new Map([...(focusedRows.data??[]),...(entryRows.data??[])].map(r=>[r.id,r])).values()].map(r=>({id:r.id,project_id:r.project_id,session_id:r.session_id,status:r.kind,revision:r.revision,title:r.kind==="FEEDBACK"?String(r.data?.reason??"Collection feedback"):r.kind,data:r.data}));
 if(focusedFeedback&&!entries.some(e=>e.id===focusedFeedback!.id))entries.unshift(focusedFeedback);
 // Fetch exact referenced endpoints for the bounded relationship population; no project-wide recursive traversal.
 const extra={SESSION:new Set<string>(),QUESTION:new Set<string>(),HYPOTHESIS:new Set<string>(),JUDGMENT:new Set<string>(),GAP:new Set<string>(),REQUIREMENT:new Set<string>()};
 const add=(k:keyof typeof extra,id:unknown)=>{if(typeof id==="string"&&/^[0-9a-f-]{36}$/i.test(id))extra[k].add(id);};
 for(const s of [...selectedSessions,...judgments])add("QUESTION",s.question_id);
 for(const e of entries){add("SESSION",e.session_id);const d=e.data??{};if(e.status==="RELATION")add("SESSION",d.sessionId);if(e.status==="ASSUMPTION")add("SESSION",d.relatedSessionId);if(["ASSUMPTION","SIGNPOST","ACH_HYPOTHESIS"].includes(e.status))add("HYPOTHESIS",d.hypothesisId);
  if(e.status==="FEEDBACK"||e.status==="MATERIAL"){if(d.type==="INFORMATION_GAP")add("GAP",d.recordId);if(d.type==="COLLECTION_REQUIREMENT")add("REQUIREMENT",d.recordId);}
  if(e.status==="CONVERSION"){if(d.targetType==="HYPOTHESIS")add("HYPOTHESIS",d.recordId);if(d.targetType==="JUDGMENT")add("JUDGMENT",d.recordId);if(d.targetType==="INFORMATION_GAP")add("GAP",d.recordId);if(d.targetType==="COLLECTION_REQUIREMENT")add("REQUIREMENT",d.recordId);if(d.targetType==="ISC"||d.targetType==="KAC")add("SESSION",d.targetSession);}
 }
 for(const b of basisRows.data??[]){if(b.role==="SESSION")add("SESSION",b.record_id);if(b.role==="HYPOTHESIS")add("HYPOTHESIS",b.record_id);if(b.role==="GAP")add("GAP",b.record_id);if(["SUPPORTING","CONTRADICTING","LIMITATION"].includes(b.role))add("SESSION",b.binding?.sessionId);}
 for(const l of links.data??[]){if(requirements.some(r=>r.id===l.requirement_id)||gaps.some(g=>g.id===l.gap_id)){add("GAP",l.gap_id);add("REQUIREMENT",l.requirement_id);}}
 const ids=(k:keyof typeof extra,rows:ScopedRecord[])=>[...extra[k]].filter(id=>!rows.some(r=>r.id===id)).slice(0,40);
 const si=ids("SESSION",selectedSessions),qi=ids("QUESTION",questions),hi=ids("HYPOTHESIS",hypotheses),ji=ids("JUDGMENT",judgments),gi=ids("GAP",gaps),ri=ids("REQUIREMENT",requirements);
 const [es,eq,eh,ej,eg,er]=await Promise.all([
  si.length?supabase.from("structured_analysis_directory_v1").select("id,project_id,title,status,method,revision,review_required,question_id").eq("project_id",projectId).in("id",si):{data:[],error:null},
  qi.length?supabase.from("investigation_questions").select("id,project_id,question,status").eq("project_id",projectId).in("id",qi):{data:[],error:null},
  hi.length?supabase.from("analytic_hypothesis_current_v1").select("hypothesis_id,project_id,title,status,revision").eq("project_id",projectId).in("hypothesis_id",hi):{data:[],error:null},
  ji.length?supabase.from("structured_judgment_current_v1").select("id,judgment_id,project_id,title,status,revision,review_required,question_id").eq("project_id",projectId).in("judgment_id",ji):{data:[],error:null},
  gi.length?supabase.from("investigation_information_gaps").select("id,project_id,description,status").eq("project_id",projectId).in("id",gi):{data:[],error:null},
  ri.length?supabase.from("collection_requirements").select("id,project_id,requirement,status").eq("project_id",projectId).in("id",ri):{data:[],error:null},
 ]);
 const results=[qs,hs,js,gs,rs,entryRows,basisRows,links];if([...results,es,eq,eh,ej,eg,er].some(r=>r.error))warnings.push("Some scoped graph reads failed; available records only.");
 const truncated=results.reduce((n,r)=>n+Math.max(0,(r.count??0)-(r.data??[]).length),0);
 if(truncated)warnings.push("At least "+truncated+" rows from bounded seed/relationship queries were not retrieved (includes relationship rows, not unique nodes).");
 if(sessionTotal===null)warnings.push("Matching session total unavailable.");
 const p:OverviewPopulation={projectId,sessions:[...selectedSessions,...(es.data??[])],questions:[...questions,...(eq.data??[]).map(r=>({...r,title:r.question}))],hypotheses:[...hypotheses,...(eh.data??[]).map(r=>({...r,id:r.hypothesis_id}))],judgments:[...judgments,...(ej.data??[]).map(r=>({...r,id:r.judgment_id,data:{versionId:r.id}}))],gaps:[...gaps,...(eg.data??[]).map(r=>({...r,title:r.description}))],requirements:[...requirements,...(er.data??[]).map(r=>({...r,title:r.requirement}))],entries,basis:basisRows.data??[],requirementLinks:links.data??[],scope:"Current filtered directory page ("+sessions.length+" of "+(sessionTotal??"unknown")+" matching sessions), bounded project seeds and one explicit endpoint expansion. Maximum 48 nodes / 120 edges; selected focus supplements the sample with bounded matching entry references, not a complete investigation graph.",warnings,omitted:0,focus:focus?nodeKey(focus.kind,focus.id):null};
 return {metrics,graph:buildOverview(p)};
}
