import {z} from "zod";
import {qicDimensions,type QicDimension} from "../qic";
import type {AnalysisEntry,AnalysisSession} from "../schema";
import type {VisualState} from "./projection";
export const qualityFamilies={
 source:{title:"Source reliability A–F",grades:["A","B","C","D","E","F","Not evaluated","Unavailable"]},
 annotation:{title:"Annotation credibility 1–6",grades:["1","2","3","4","5","6","Not evaluated","Unavailable"]},
 assertion:{title:"Assertion credibility 1–6",grades:["1","2","3","4","5","6","Not evaluated","Unavailable"]},
 lineage:{title:"Recorded reporting lineage",grades:["CITES","DERIVED_FROM","SHARES_PRIMARY_SOURCE","INDEPENDENT_OBSERVATION","UNCLEAR"]},
} as const;
export type QualityFamily=keyof typeof qualityFamilies;
export const families=Object.keys(qualityFamilies) as QualityFamily[];
export const qicViews=["dashboard","lineage","history","summary"] as const;
export type QicView=typeof qicViews[number];
const count=z.number().int().nonnegative().safe();
const token=z.string().regex(/^[a-f0-9]{64}$/);
export const snapshotSchema=z.object({scope:z.enum(["SELECTED","INVESTIGATION"]),counts:z.record(z.string(),z.record(z.string(),count)),stale:z.record(z.string(),count),token,eligibleIndependent:count.optional()}).superRefine((s,ctx)=>{
 for(const [family,grades] of Object.entries(s.counts)){
  if(!families.includes(family as QualityFamily)||Object.keys(grades).some(g=>!(qualityFamilies[family as QualityFamily].grades as readonly string[]).includes(g)))ctx.addIssue({code:"custom",message:"Unknown canonical quality category"});
 }
 for(const [family,n] of Object.entries(s.stale)){
  if(!families.includes(family as QualityFamily)||n>Object.values(s.counts[family]??{}).reduce((a,b)=>a+b,0)||(family==="lineage"&&n!==0))ctx.addIssue({code:"custom",message:"Invalid stale denominator"});
 }
 if(s.eligibleIndependent!==undefined&&s.eligibleIndependent>(s.counts.lineage?.INDEPENDENT_OBSERVATION??0))ctx.addIssue({code:"custom",message:"Invalid independence denominator"});
});
export type QualitySnapshot=z.infer<typeof snapshotSchema>;
export const total=(s:QualitySnapshot,f:QualityFamily)=>Object.values(s.counts[f]??{}).reduce((a,b)=>a+b,0);
export const gradeCount=(s:QualitySnapshot,f:QualityFamily,g:string|null)=>g===null?total(s,f):g==="STALE"?s.stale[f]??0:s.counts[f]?.[g]??0;
export function qualityMetrics(s:QualitySnapshot,f:Exclude<QualityFamily,"lineage">){
 const population=total(s,f),unassessed=gradeCount(s,f,"Not evaluated"),unavailable=gradeCount(s,f,"Unavailable");
 return {population,assessed:population-unassessed-unavailable,unassessed,unavailable,stale:s.stale[f]??0};
}
export function qualitySelection(f:unknown,g:unknown,p:unknown,v:unknown,t:unknown,scopeRevisionInput?:unknown){
 const view:QicView=qicViews.includes(v as QicView)?v as QicView:"dashboard";
 const family:QualityFamily|null=view==="lineage"?"lineage":families.includes(f as QualityFamily)?f as QualityFamily:null;
 const grade=family&&typeof g==="string"&&((qualityFamilies[family].grades as readonly string[]).includes(g)||(g==="STALE"&&family!=="lineage"))?g:null;
 const page=typeof p==="string"&&/^[1-9]\d{0,2}$/.test(p)?Math.min(500,Number(p)):1;
 const scopeRevision=typeof scopeRevisionInput==="string"&&/^[1-9]\d{0,9}$/.test(scopeRevisionInput)&&Number(scopeRevisionInput)<=2147483647?Number(scopeRevisionInput):null;
 return {view,family,grade,page,token:typeof t==="string"&&token.safeParse(t).success?t:null,...(scopeRevision?{scopeRevision}:{} as {scopeRevision?:number})};
}
export type QualitySelection=ReturnType<typeof qualitySelection>;
const detail=z.object({label:z.string().max(500),sourceId:z.uuid().nullish(),reviewId:z.uuid().nullish(),archived:z.boolean().optional(),subjectStatus:z.string().nullish(),claimId:z.uuid().nullish(),stance:z.string().nullish(),fromAssertionId:z.uuid().optional(),toAssertionId:z.uuid().optional(),fromSourceId:z.uuid().optional(),toSourceId:z.uuid().optional(),fromSourceTitle:z.string().optional(),toSourceTitle:z.string().optional(),fromClaimId:z.uuid().optional(),toClaimId:z.uuid().optional(),reviewedAt:z.string().optional(),revision:z.number().int().positive().optional(),rationale:z.string().max(4000).optional(),reviewState:z.enum(["RECORDED","CONTEXT_CHANGED"]).optional(),usableIndependent:z.boolean().optional()});
const row=z.object({id:z.uuid(),grade:z.string(),stale:z.boolean(),detail});
export type QualityRow=z.infer<typeof row>;
const drillSchema=z.object({status:z.literal("ready"),token,scopeRevision:z.number().int().positive(),family:z.enum(["source","annotation","assertion","lineage"]),grade:z.string().nullable(),page:z.number().int().min(1).max(500),pageSize:z.literal(20),total:count,rows:z.array(row).max(20)});
export type QualityPage=z.infer<typeof drillSchema>;
export type DrillState={status:"none"|"unavailable"|"changed";message?:string}|QualityPage;
export function reconcileDrill(raw:unknown,snapshot:QualitySnapshot,revision:number,selection:QualitySelection):DrillState{
 if(raw&&typeof raw==="object"&&"status" in raw&&raw.status==="changed")return {status:"changed",message:"Quality inputs or scope changed; refresh the current selection."};
 const p=drillSchema.safeParse(raw);
 if(!p.success)return {status:"unavailable",message:"Quality record details unavailable."};
 const d=p.data,expected=selection.family?gradeCount(snapshot,selection.family,selection.grade):null;
 if(d.token!==snapshot.token||d.scopeRevision!==revision||d.family!==selection.family||d.grade!==selection.grade||d.page!==selection.page||d.total!==expected||d.rows.length!==Math.min(20,Math.max(0,d.total-(d.page-1)*20))||new Set(d.rows.map(r=>r.id)).size!==d.rows.length||d.rows.some(r=>!(qualityFamilies[d.family].grades as readonly string[]).includes(r.grade)||(d.grade==="STALE"?!r.stale:d.grade!==null&&r.grade!==d.grade)))return {status:"changed",message:"The drill-down no longer reconciles with the displayed distribution. Reload before interpreting it."};
 return d;
}
export type Scope={id:string;revision:number;mode:"SELECTED"|"INVESTIGATION";definition:string;material:string[]};
export type Dimension={key:QicDimension;id:string|null;revision:number|null;state:string|null;rationale:string;limitations:string;material:{id:string;label:string;review:string}[];reviewOn:string|null;savedAt:string|null;snapshot:QualitySnapshot|null;scope:Scope|null;review:"REQUIRED"|"UNKNOWN"|"NO_CHANGE_RECORDED"|"NOT_ASSESSED"};
export type QicData={status:"ready";projectId:string;sessionId:string;revision:number;question:string;limitations:string;scope:Scope|null;snapshot:QualitySnapshot|null;readAt:string;dimensions:Dimension[];warnings:string[];drill:DrillState;selection:QualitySelection}|{status:"unavailable";message:string};
const scopeSchema=z.object({id:z.uuid(),revision:z.number().int().positive(),mode:z.enum(["SELECTED","INVESTIGATION"]),definition:z.string().max(2000),material:z.array(z.uuid()).max(100)});
const str=(v:unknown)=>typeof v==="string"?v:"";
export function sameScope(a:Scope|null,b:Scope|null){
 return Boolean(a&&b&&a.id===b.id&&a.revision===b.revision&&a.mode===b.mode&&a.definition===b.definition&&JSON.stringify([...a.material].sort())===JSON.stringify([...b.material].sort()));
}
export function projectQic(session:AnalysisSession,entries:readonly AnalysisEntry[],shared:VisualState,raw:unknown,readAt:string,selection:QualitySelection,drillRaw?:unknown):QicData{
 if(session.method!=="QIC"||entries.length>600||entries.some(e=>e.session_id!==session.id)||new Set(entries.map(e=>e.id)).size!==entries.length)return {status:"unavailable",message:"Invalid QIC session record set."};
 const active=entries.filter(e=>!e.archived);
 const scopes=active.filter(e=>e.kind==="QIC_SCOPE");
 if(scopes.length>1)return {status:"unavailable",message:"Conflicting saved QIC scope records."};
 const e=scopes[0];
 const parsed=e?scopeSchema.safeParse({id:e.id,revision:e.revision,mode:e.data.scope,definition:e.data.definition,material:e.data.material}):null;
 const scope=parsed?.success?parsed.data:null;
 const snap=snapshotSchema.safeParse(raw);
 const snapshot=scope&&snap.success&&snap.data.scope===scope.mode?snap.data:null;
 const warnings:string[]=[];
 if(!scope)warnings.push(e?"Saved quality scope is invalid or unavailable.":"Set an evaluation scope in Records before interpreting quality.");
 else if(!snapshot)warnings.push("Current quality snapshot unavailable. Counts are not zero; current assessments cannot be verified.");
 const records=shared.status==="unavailable"?[]:shared.groups.data.records;
 const dimensions:Dimension[]=[];
 for(const key of Object.keys(qicDimensions) as QicDimension[]){
  const matches=active.filter(e=>e.kind==="QIC_DIMENSION"&&e.data.dimension===key);
  if(matches.length>1)return {status:"unavailable",message:"Conflicting QIC dimension records."};
  const item=matches[0];
  const d=item?.data;
  const old=snapshotSchema.safeParse(d?.snapshot);
  const oldScope=scopeSchema.safeParse({id:d?.scopeId,revision:d?.scopeRevision,mode:old.success?old.data.scope:null,definition:d?.scopeDefinition,material:d?.scopeMaterial});
  const state=item&&(qicDimensions[key] as readonly string[]).includes(str(d?.state))?str(d?.state):null;
  const reviewOn=typeof d?.reviewOn==="string"?d.reviewOn:null;
  const historical=oldScope.success?oldScope.data:null;
  const review:Dimension["review"]=!item?"NOT_ASSESSED":!snapshot||!scope||!old.success||!historical||!state?"UNKNOWN":!sameScope(scope,historical)||old.data.token!==snapshot.token||Boolean(reviewOn&&reviewOn<=readAt.slice(0,10))?"REQUIRED":"NO_CHANGE_RECORDED";
  const material=Array.isArray(d?.material)?d.material.filter((x):x is string=>typeof x==="string").slice(0,100).map(id=>{const r=records.find(r=>r.id===id&&r.kind==="MATERIAL");return {id,label:r?.title??"Referenced material unavailable",review:r?.review??"UNKNOWN"};}):[];
  dimensions.push({key,id:item?.id??null,revision:item?.revision??null,state,rationale:str(d?.rationale),limitations:str(d?.limitations),material,reviewOn,savedAt:item?.updated_at??null,snapshot:old.success?old.data:null,scope:historical,review});
 }
 let drill:DrillState={status:"none"};
 if(selection.family&&scope&&snapshot){
  drill=(selection.token&&selection.token!==snapshot.token)||(selection.scopeRevision&&selection.scopeRevision!==scope.revision)?{status:"changed",message:"Snapshot changed since selection; refresh before inspecting rows."}:reconcileDrill(drillRaw,snapshot,scope.revision,selection);
 }
 return {status:"ready",projectId:session.project_id,sessionId:session.id,revision:session.revision,question:session.question,limitations:session.limitations,scope,snapshot,readAt,dimensions,warnings,drill,selection};
}
export function qualityHref(base:string,output:boolean,selection:QualitySelection,tokenValue?:string){
 const params=new URLSearchParams({workspace:output?"output":"visual",qicView:selection.view});
 if(selection.family)params.set("qicFamily",selection.family);
 if(selection.grade)params.set("qicGrade",selection.grade);
 if(selection.page>1)params.set("qicPage",String(selection.page));
 if(tokenValue)params.set("qicToken",tokenValue);
 if(selection.scopeRevision)params.set("qicScopeRevision",String(selection.scopeRevision));
 return base+(base.includes("?")?"&":"?")+params.toString();
}
