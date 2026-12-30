import {z} from "zod";
import {methodCodes,statuses,methods,relationTypes,type AnalysisSession} from "../schema";
import {judgmentStatuses} from "../judgments";
export const guidance=[["Generate alternative explanations","SB"],["Challenge key assumptions","KAC"],["Assess information sufficiency","QIC"],["Compare competing hypotheses","ACH"],["Define developments to watch","ISC"],["Communicate an assessment","JUDGMENT"]] as const;
export const liveGuidance=[...guidance.slice(0,-1),["Investigate intrusion relationships","DM"],["Assess attack phases","CKC"],["Prioritize detection targets","POP"],guidance[guidance.length-1]] as const;
export type Metric={label:string;count:number|null};
export type OverviewMetrics={sessions:Metric[];lifecycle:Metric[];judgments:Metric[];attention:Metric[];overdue:Metric[];asOf:string};
export const nodeKinds=["QUESTION","SESSION","HYPOTHESIS","JUDGMENT","GAP","REQUIREMENT","FEEDBACK"] as const;
export type NodeKind=typeof nodeKinds[number];
export type OverviewNode={id:string;kind:NodeKind;title:string;status:string;method?:string;review?:boolean;revision?:number;href:string};
export type OverviewEdge={from:string;to:string;role:string;record:string;context:boolean};
export type OverviewGraph={nodes:OverviewNode[];edges:OverviewEdge[];scope:string;omitted:number;warnings:string[];focus:string|null};
export type OverviewData={metrics:OverviewMetrics;graph:OverviewGraph};
export type ScopedRecord={id:string;project_id:string;title:string;status:string;method?:string;review_required?:boolean;revision?:number;question_id?:string|null;session_id?:string;data?:Record<string,unknown>};
export type OverviewPopulation={projectId:string;sessions:ScopedRecord[];questions:ScopedRecord[];hypotheses:ScopedRecord[];judgments:ScopedRecord[];gaps:ScopedRecord[];requirements:ScopedRecord[];entries:ScopedRecord[];basis:{project_id:string;judgment_id:string;version_id:string;role:string;record_id:string;binding?:{sessionId?:string}}[];requirementLinks:{project_id:string;requirement_id:string;gap_id:string;id:string}[];scope:string;warnings:string[];omitted:number;focus:string|null};
const uuid=z.uuid(),valid=(v:unknown):v is string=>uuid.safeParse(v).success;
export const nodeKey=(kind:NodeKind,id:string)=>kind+"|"+id;
export function parseFocus(s:unknown){if(typeof s!=="string")return null;const [kind,id,extra]=s.split("|");return !extra&&nodeKinds.includes(kind as NodeKind)&&valid(id)?{kind:kind as NodeKind,id}:null;}
export function groupSessions(sessions:AnalysisSession[]){return methodCodes.map(method=>({method,title:methods[method].title,rows:sessions.filter(s=>s.method===method)})).filter(g=>g.rows.length);}
export function filterSessions(sessions:AnalysisSession[],q:string,method:string,status:string,review:boolean){return sessions.filter(s=>(!method||s.method===method)&&(!status||s.status===status)&&(!review||s.review_required===true)&&(!q||s.title.toLowerCase().includes(q.toLowerCase())));}
export function buildOverview(p:OverviewPopulation):OverviewGraph{
 const root="/projects/"+p.projectId,ns=new Map<string,OverviewNode>(),edges=new Map<string,OverviewEdge>(),warnings=[...p.warnings];
 const validRow=(r:ScopedRecord)=>r.project_id===p.projectId&&valid(r.id);
 const add=(kind:NodeKind,r:ScopedRecord,href:string)=>{
  if(!validRow(r))return;
  const id=nodeKey(kind,r.id);if(ns.has(id))return;
  ns.set(id,{id,kind,title:r.title.slice(0,200),status:r.status,method:r.method,review:r.review_required,revision:r.revision,href});
 };
 const addRows=(kind:NodeKind,rows:ScopedRecord[],url:(r:ScopedRecord)=>string)=>rows.forEach(r=>add(kind,r,url(r)));
 addRows("SESSION",p.sessions,r=>root+"/analysis/"+r.id);addRows("QUESTION",p.questions,()=>root+"/collection");
 addRows("HYPOTHESIS",p.hypotheses,r=>root+"/analysis/hypotheses/"+r.id);addRows("JUDGMENT",p.judgments,r=>root+"/judgments/"+r.id);
 addRows("GAP",p.gaps,r=>root+"/collection?gap="+r.id);addRows("REQUIREMENT",p.requirements,r=>root+"/collection?requirement="+r.id);
 const entries=p.entries.filter(validRow);
 for(const e of entries.filter(e=>e.status==="FEEDBACK"))if(e.session_id&&ns.has(nodeKey("SESSION",e.session_id)))add("FEEDBACK",e,root+"/analysis/"+e.session_id+"?workspace=records&record="+e.id+"#collection-feedback");
 let missing=0;
 const edge=(from:NodeKind,a:unknown,to:NodeKind,b:unknown,role:string,record:string,context=false)=>{
  if(!valid(a)||!valid(b))return;
  const x=nodeKey(from,a),y=nodeKey(to,b);if(x===y)return;if(!ns.has(x)||!ns.has(y)){missing++;return;}
  const key=x+"|"+role+"|"+y+"|"+record;
  if(!edges.has(key))edges.set(key,{from:x,to:y,role,record,context});
 };
 for(const s of p.sessions.filter(validRow))edge("SESSION",s.id,"QUESTION",s.question_id,"ADDRESSES_QUESTION",s.id);
 for(const j of p.judgments.filter(validRow))edge("JUDGMENT",j.id,"QUESTION",j.question_id,"ADDRESSES_QUESTION",j.id);
 for(const e of entries){
  const d=e.data??{},s=e.session_id;
  if(e.status==="RELATION"&&relationTypes.includes(d.type as typeof relationTypes[number]))edge("SESSION",s,"SESSION",d.sessionId,String(d.type),e.id);
  if(["ACH_HYPOTHESIS","ASSUMPTION","SIGNPOST"].includes(e.status))edge("SESSION",s,"HYPOTHESIS",d.hypothesisId,e.status==="ACH_HYPOTHESIS"?"ACH_MEMBERSHIP":e.status==="ASSUMPTION"?"ASSUMPTION_HYPOTHESIS":"SIGNPOST_HYPOTHESIS",e.id,e.status==="ACH_HYPOTHESIS");
  if(e.status==="ASSUMPTION")edge("SESSION",s,"SESSION",d.relatedSessionId,"ASSUMPTION_RELATED_SESSION",e.id);
  if(e.status==="FEEDBACK"){
   edge("SESSION",s,"FEEDBACK",e.id,"SESSION_FEEDBACK",e.id,true);
   if(d.type==="INFORMATION_GAP"||d.type==="COLLECTION_REQUIREMENT")edge("FEEDBACK",e.id,d.type==="INFORMATION_GAP"?"GAP":"REQUIREMENT",d.recordId,"FEEDBACK_TARGET",e.id);
  }
  if(e.status==="MATERIAL"&&(d.type==="INFORMATION_GAP"||d.type==="COLLECTION_REQUIREMENT"))edge("SESSION",s,d.type==="INFORMATION_GAP"?"GAP":"REQUIREMENT",d.recordId,"MATERIAL_"+String(d.role??"CONTEXT"),e.id);
  if(e.status==="CONVERSION"){
   const target=({HYPOTHESIS:"HYPOTHESIS",INFORMATION_GAP:"GAP",COLLECTION_REQUIREMENT:"REQUIREMENT",JUDGMENT:"JUDGMENT"} as Record<string,NodeKind>)[String(d.targetType)];
   if(target)edge("SESSION",s,target,d.recordId,"CONVERTED_TO",e.id);
   else if(d.targetType==="KAC"||d.targetType==="ISC")edge("SESSION",s,"SESSION",d.targetSession,"CONVERTED_TO_SESSION",e.id);
  }
 }
 for(const b of p.basis)if(b.project_id===p.projectId&&p.judgments.some(j=>validRow(j)&&j.id===b.judgment_id&&j.data?.versionId===b.version_id)){
  if(b.role==="SESSION")edge("JUDGMENT",b.judgment_id,"SESSION",b.record_id,"JUDGMENT_SESSION_BASIS",b.record_id);
  if(b.role==="HYPOTHESIS")edge("JUDGMENT",b.judgment_id,"HYPOTHESIS",b.record_id,"JUDGMENT_HYPOTHESIS",b.record_id);
  if(b.role==="GAP")edge("JUDGMENT",b.judgment_id,"GAP",b.record_id,"JUDGMENT_GAP",b.record_id);
  if(["SUPPORTING","CONTRADICTING","LIMITATION"].includes(b.role)&&b.binding?.sessionId)edge("JUDGMENT",b.judgment_id,"SESSION",b.binding.sessionId,"CONTAINS_"+b.role+"_RECORD",b.record_id,true);
 }
 for(const r of p.requirementLinks)if(r.project_id===p.projectId)edge("REQUIREMENT",r.requirement_id,"GAP",r.gap_id,"COLLECTS_FOR_GAP",r.id);
 const all=[...ns.values()],links=[...edges.values()];
 const focus=p.focus&&ns.has(p.focus)?p.focus:null;
 if(p.focus&&!focus)warnings.push("Requested focus is unavailable or outside the retrieved scope.");
 // One-hop neighborhood first; deterministic fallback to isolated records. No synthetic edges.
 const groups=nodeKinds.map(k=>all.filter(n=>n.kind===k)),interleaved:string[]=[];
 for(let i=0;i<Math.max(0,...groups.map(g=>g.length));i++)for(const g of groups)if(g[i])interleaved.push(g[i].id);
 const order=focus?[focus,...new Set(links.filter(e=>e.from===focus||e.to===focus).map(e=>e.from===focus?e.to:e.from)),...interleaved]:interleaved;
 const keys=[...new Set(order)].slice(0,48),selected=new Set(keys),visible=links.filter(e=>selected.has(e.from)&&selected.has(e.to)).sort((a,b)=>focus?Number(b.from===focus||b.to===focus)-Number(a.from===focus||a.to===focus):0).slice(0,120);
 const omitted=p.omitted+Math.max(0,all.length-keys.length);
 if(missing||links.length>visible.length)warnings.push((missing+links.length-visible.length)+" retrieved relationship references are outside the displayed scope or unavailable; no substitute edges drawn.");
 return {nodes:keys.map(k=>ns.get(k)!),edges:visible,scope:p.scope,omitted,warnings,focus};
}
export function localMetrics(sessions:ScopedRecord[],judgments:ScopedRecord[],hypotheses:ScopedRecord[],critical:number,feedback:number,overdue:Metric[],asOf:string):OverviewMetrics{
 return {sessions:methodCodes.map(m=>({label:m,count:sessions.filter(s=>s.method===m).length})),lifecycle:statuses.map(s=>({label:s,count:sessions.filter(r=>r.status===s).length})),judgments:judgmentStatuses.map(s=>({label:s,count:judgments.filter(r=>r.status===s).length})),attention:[{label:"Sessions requiring review",count:sessions.filter(s=>s.status!=="ARCHIVED"&&s.review_required).length},{label:"Canonical hypotheses",count:hypotheses.length},{label:"Critical assumptions requiring attention",count:critical},{label:"Outstanding collection feedback",count:feedback}],overdue,asOf};
}
