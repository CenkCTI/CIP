import {z} from "zod";
import {achSchemas,consistencyStates,diagnosticities} from "../ach";
import type {AnalysisEntry,AnalysisSession,Material} from "../schema";
import type {HypothesisVersion} from "../../hypotheses/schema";
export type Consistency=typeof consistencyStates[number];
export type Diagnosticity=typeof diagnosticities[number];
export type Review="REQUIRED"|"UNKNOWN"|"NO_CHANGE_RECORDED";
export type AchMember={id:string;revision:number;hypothesisId:string;version:string;hypothesisRevision:number;title:string;order:number;pinned:HypothesisVersion|null;current:HypothesisVersion|null;review:Review};
export type AchMaterial={id:string;kind:"MATERIAL"|"FINDING";label:string;revision:number;pinned:Material|null;current:Material|null;missing:boolean;supporting:string[];contradicting:string[]};
export type AchEvidence={id:string;revision:number;statement:string;rationale:string;diagnosticity:Diagnosticity;diagnosticRationale:string;order:number;material:string[];review:Review;materialToken:string};
export type AchCell={id:string;revision:number;evidenceId:string;memberId:string;state:Consistency;rationale:string;evidenceRevision:number;hypothesisVersion:string;assessmentHypothesis:HypothesisVersion|null;review:Review};
export type AchAssumption={id:string;assumptionId:string;targetSession:string;revision:number;pinnedRevision:number;title:string;status:string|null;currentRevision:number|null;rationale:string;review:Review};
export type AchReady={status:"ready";session:AnalysisSession;members:AchMember[];evidence:AchEvidence[];cells:AchCell[];materials:AchMaterial[];assumptions:AchAssumption[];warnings:string[]};
export type AchData=AchReady|{status:"unavailable";message:string};
export type AchFilters={query:string;diagnosticity:string;state:string;review:string;material:string;member:string;assumptions:string};
export const defaultAchFilters:AchFilters={query:"",diagnosticity:"",state:"",review:"",material:"",member:"",assumptions:""};
export type AchWarningRow={id:string;review_required:boolean|null};
export type AssumptionLookup={id:string;session_id:string;revision:number;data:Record<string,unknown>};
const uuid=z.uuid(),rev=z.number().int().positive();
const order=(a:{order:number;id:string},b:{order:number;id:string})=>a.order-b.order||a.id.localeCompare(b.id);
const str=(v:unknown)=>typeof v==="string"?v:"";
const refs=(v:unknown)=>Array.isArray(v)?v.filter((x):x is string=>typeof x==="string"&&uuid.safeParse(x).success).slice(0,100):[];
export const pairKey=(row:string,member:string)=>row+":"+member;
export function projectAch(session:AnalysisSession,entries:readonly AnalysisEntry[],hypotheses:readonly HypothesisVersion[],versions:readonly HypothesisVersion[],warnings:readonly AchWarningRow[]|null,assumptions:readonly AssumptionLookup[]|null,current:ReadonlyMap<string,Material|null>|null):AchData{
 const invalid:AchData={status:"unavailable",message:"ACH record set unavailable or inconsistent. No matrix counts can be inferred."};
 if(session.method!=="ACH"||entries.length>600||entries.some(e=>e.session_id!==session.id)||new Set(entries.map(e=>e.id)).size!==entries.length)return invalid;
 const active=entries.filter(e=>!e.archived);
 const reviews=new Map((warnings??[]).map(r=>[r.id,r.review_required]));
 const review=(id:string):Review=>reviews.get(id)===true?"REQUIRED":reviews.get(id)===false?"NO_CHANGE_RECORDED":"UNKNOWN";
 const members:AchMember[]=[],evidence:AchEvidence[]=[],cells:AchCell[]=[],dependencies:AchAssumption[]=[],materials:AchMaterial[]=[];
 const hmap=new Map(hypotheses.map(h=>[h.hypothesis_id,h])),vmap=new Map(versions.map(h=>[h.id,h]));
 const lookup=new Map((assumptions??[]).map(a=>[a.id,a]));
 for(const e of active){
  const d=e.data;
  if(e.kind==="ACH_HYPOTHESIS"){
   const p=achSchemas.ACH_HYPOTHESIS.safeParse({hypothesisId:d.hypothesisId,order:d.order});
   if(!p.success||!uuid.safeParse(d.hypothesisVersion).success||!rev.safeParse(d.hypothesisRevision).success)return invalid;
   const h=hmap.get(p.data.hypothesisId)??null,v=vmap.get(String(d.hypothesisVersion))??(h?.id===d.hypothesisVersion?h:null);
   const pinned=v&&v.hypothesis_id===p.data.hypothesisId&&v.revision===d.hypothesisRevision?v:null;
   members.push({id:e.id,revision:e.revision,...p.data,version:String(d.hypothesisVersion),hypothesisRevision:Number(d.hypothesisRevision),title:str(d.title)||pinned?.title||"Unavailable hypothesis",pinned,current:h,review:review(e.id)==="REQUIRED"||h&&(h.id!==d.hypothesisVersion||h.status==="RETIRED")?"REQUIRED":!h||!pinned?"UNKNOWN":review(e.id)});
  }else if(e.kind==="ACH_EVIDENCE"){
   const p=achSchemas.ACH_EVIDENCE.safeParse({statement:d.statement,rationale:d.rationale,diagnosticity:d.diagnosticity,diagnosticRationale:d.diagnosticRationale,material:d.material,order:d.order});
   if(!p.success||typeof d.materialToken!=="string")return invalid;
   evidence.push({id:e.id,revision:e.revision,...p.data,materialToken:d.materialToken,review:review(e.id)});
  }else if(e.kind==="ACH_ASSUMPTION"){
   const p=achSchemas.ACH_ASSUMPTION.safeParse({assumptionId:d.assumptionId,rationale:d.rationale});
   if(!p.success||!uuid.safeParse(d.targetSession).success||!rev.safeParse(d.assumptionRevision).success)return invalid;
   const a=lookup.get(p.data.assumptionId),match=a&&a.session_id===d.targetSession?a:null;
   dependencies.push({id:e.id,revision:e.revision,...p.data,targetSession:String(d.targetSession),pinnedRevision:Number(d.assumptionRevision),title:match?str(match.data.statement):"Referenced assumption unavailable",status:match?str(match.data.status):null,currentRevision:match?.revision??null,review:review(e.id)==="REQUIRED"||match&&(match.revision!==d.assumptionRevision||match.data.status==="INVALIDATED")?"REQUIRED":!match?"UNKNOWN":review(e.id)});
  }else if(e.kind==="MATERIAL"||e.kind==="FINDING"){
   const pinned=e.kind==="MATERIAL"&&d.basis&&typeof d.basis==="object"?d.basis as Material:null;
   materials.push({id:e.id,kind:e.kind,label:str(d.title)||pinned?.label||str(d.statement)||e.kind,revision:e.revision,pinned,current:current?.get(e.id)??null,missing:false,supporting:refs(d.supporting),contradicting:refs(d.contradicting)});
  }
 }
 if(members.length>8||evidence.length>40||new Set(members.map(m=>m.hypothesisId)).size!==members.length)return invalid;
 members.sort(order);evidence.sort(order);
 const rowMap=new Map(evidence.map(e=>[e.id,e])),memberMap=new Map(members.map(m=>[m.id,m]));
 const pairs=new Set<string>();
 for(const e of active.filter(e=>e.kind==="ACH_CELL")){
  const d=e.data,p=achSchemas.ACH_CELL.safeParse({evidenceId:d.evidenceId,memberId:d.memberId,state:d.state,rationale:d.rationale});
  if(!p.success||!rev.safeParse(d.evidenceRevision).success||!uuid.safeParse(d.hypothesisVersion).success)return invalid;
  const r=rowMap.get(p.data.evidenceId),m=memberMap.get(p.data.memberId);
  // Archived parent rows/columns are outside the active comparison population.
  if(!r||!m)continue;
  if(d.hypothesisId!==m.hypothesisId)return invalid;
  const key=pairKey(r.id,m.id);if(pairs.has(key))return invalid;pairs.add(key);
  const stale=r.review==="REQUIRED"||m.review==="REQUIRED"||d.evidenceRevision!==r.revision||d.hypothesisVersion!==m.version||d.materialToken!==r.materialToken;
  cells.push({id:e.id,revision:e.revision,...p.data,evidenceRevision:Number(d.evidenceRevision),hypothesisVersion:String(d.hypothesisVersion),assessmentHypothesis:(()=>{const v=vmap.get(String(d.hypothesisVersion))??(m.pinned?.id===d.hypothesisVersion?m.pinned:null);return v?.hypothesis_id===m.hypothesisId?v:null;})(),review:stale?"REQUIRED":r.review==="UNKNOWN"||m.review==="UNKNOWN"?"UNKNOWN":"NO_CHANGE_RECORDED"});
 }
 const materialIds=new Set(materials.map(m=>m.id));
 for(const id of new Set(evidence.flatMap(r=>r.material)))if(!materialIds.has(id))materials.push({id,kind:"MATERIAL",label:"Referenced record unavailable",revision:0,pinned:null,current:null,missing:true,supporting:[],contradicting:[]});
 const messages:string[]=[];
 if(members.filter(m=>m.current&&m.current.status!=="RETIRED").length<2)messages.push("Comparative analysis needs at least two active alternatives.");
 if(warnings===null||[...members,...evidence,...dependencies].some(r=>r.review==="UNKNOWN"))messages.push("Some canonical dependency review states are unavailable.");
 if(current===null)messages.push("Current material provenance unavailable; pinned basis remains separate.");
 if(members.some(m=>!m.pinned)||cells.some(c=>!c.assessmentHypothesis))messages.push("Some assessment-time hypothesis propositions are unavailable.");
 return {status:"ready",session,members,evidence,cells,materials,assumptions:dependencies,warnings:messages};
}
export function cellMap(data:AchReady){return new Map(data.cells.map(c=>[pairKey(c.evidenceId,c.memberId),c]));}
export function comparisonProfile(data:AchReady,rows:readonly AchEvidence[]){
 const cells=cellMap(data);
 return data.members.map(m=>{
  const counts:Record<Consistency,number>={CONSISTENT:0,INCONSISTENT:0,NEUTRAL:0,NOT_ASSESSED:0};
  let stale=0,unknown=0,missing=0,savedNotAssessed=0,highInconsistent=0,highInconsistentStale=0,highInconsistentUnknown=0;
  for(const r of rows){const c=cells.get(pairKey(r.id,m.id));const state=c?.state??"NOT_ASSESSED";counts[state]++;if(!c)missing++;else{if(state==="NOT_ASSESSED")savedNotAssessed++;if(c.review==="REQUIRED")stale++;if(c.review==="UNKNOWN")unknown++;}if(state==="INCONSISTENT"&&r.diagnosticity==="HIGH"){highInconsistent++;if(c?.review==="REQUIRED")highInconsistentStale++;if(c?.review==="UNKNOWN")highInconsistentUnknown++;}}
  return {memberId:m.id,title:m.title,population:rows.length,counts,stale,unknown,missing,savedNotAssessed,highInconsistent,highInconsistentStale,highInconsistentUnknown};
 });
}
export function filterAch(data:AchReady,f:AchFilters){
 const map=cellMap(data),q=f.query.trim().toLowerCase(),columns=data.members.filter(m=>!f.member||m.id===f.member);
 return data.evidence.filter(r=>{
  if(q&&!([r.statement,r.rationale,r.diagnosticRationale].some(v=>v.toLowerCase().includes(q))))return false;
  if(f.diagnosticity&&r.diagnosticity!==f.diagnosticity)return false;
  if(f.material&&!r.material.includes(f.material)&&!r.material.some(id=>data.materials.some(m=>m.id===id&&m.kind==="FINDING"&&(m.supporting.includes(f.material)||m.contradicting.includes(f.material)))))return false;
  // Canonical ACH assumption links are session-level, not evidence/cell-level.
  if(f.assumptions==="linked"&&!data.assumptions.length||f.assumptions==="review"&&!data.assumptions.some(a=>a.review==="REQUIRED"))return false;
  if(f.state||f.review)return columns.some(m=>{const c=map.get(pairKey(r.id,m.id));return (!f.state||(c?.state??"NOT_ASSESSED")===f.state)&&(!f.review||c?.review===f.review);});
  return !f.member||columns.length>0;
 });
}
export function sensitivity(data:AchReady,excluded:ReadonlySet<string>){
 const included=data.evidence.filter(r=>!excluded.has(r.id)),removed=data.evidence.filter(r=>excluded.has(r.id));
 const full=comparisonProfile(data,data.evidence),filtered=comparisonProfile(data,included);
 return {full,filtered,removed,included,deltas:full.map((r,i)=>({memberId:r.memberId,inconsistent:filtered[i].counts.INCONSISTENT-r.counts.INCONSISTENT,highInconsistent:filtered[i].highInconsistent-r.highInconsistent}))};
}
export function canEditCell(data:AchReady,row:AchEvidence,member:AchMember){return data.session.status!=="ARCHIVED"&&row.review==="NO_CHANGE_RECORDED"&&member.review==="NO_CHANGE_RECORDED"&&member.current!==null&&member.current.status!=="RETIRED";}
export const symbols:Record<Consistency,string>={CONSISTENT:"C",INCONSISTENT:"I",NEUTRAL:"N",NOT_ASSESSED:"?"};
