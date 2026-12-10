import {killChainPhases,phaseStatuses,defensiveActions,parseKillChain,isKillChainKind,storedPhase,type KillChainPhase,type PhaseData,type ActivityData,type ControlData,type PhaseStatus} from "../kill-chain";
import type {AnalysisEntry,AnalysisSession} from "../schema";
import type {VisualState} from "./projection";
type Review="REQUIRED"|"UNKNOWN"|"NO_CHANGE_RECORDED"|"NOT_APPLICABLE";
type Saved<T>={id:string;revision:number;data:T;review:Review};
export type PhaseRow={phase:KillChainPhase;status:PhaseStatus;saved:Saved<PhaseData>|null;activities:Saved<ActivityData>[];controls:Saved<ControlData>[]};
export type ChainProjection={status:"ready";revision:number;title:string;phases:PhaseRow[];counts:Record<PhaseStatus,number>;materialStates:Record<string,{revision:number;review:Review}>}|{status:"unavailable";message:string};
export function projectKillChain(session:AnalysisSession,entries:readonly AnalysisEntry[],shared:VisualState):ChainProjection{
 const unavailable={status:"unavailable" as const,message:"Kill Chain records unavailable. Use canonical Records."};
 if(session.method!=="CKC"||shared.status==="unavailable"||shared.groups.projectId!==session.project_id||shared.groups.sessionId!==session.id||shared.groups.sourceRevision!==session.revision||entries.length>600)return unavailable;
 const active=entries.filter(e=>!e.archived);
 if(active.some(e=>e.session_id!==session.id)||new Set(active.map(e=>e.id)).size!==active.length||shared.groups.data.records.length!==active.length)return unavailable;
 const byId=new Map(shared.groups.data.records.map(r=>[r.id,r]));
 if(active.some(e=>{const r=byId.get(e.id);return !r||r.kind!==e.kind||r.revision!==e.revision;}))return unavailable;
 const materialStates=Object.fromEntries(shared.groups.data.records.filter(r=>r.kind==="MATERIAL").map(r=>[r.id,{revision:r.revision,review:r.review}]));
 const phases:PhaseRow[]=killChainPhases.map(phase=>({phase,status:"UNKNOWN",saved:null,activities:[],controls:[]}));
 for(const e of active.filter(e=>isKillChainKind(e.kind))){
  const p=parseKillChain(e.kind,e.data),r=byId.get(e.id);if(!p||!r||r.kind!==e.kind||r.revision!==e.revision)return unavailable;
  const phase=phases.find(x=>x.phase===p.data.phase)!;
  const base={id:e.id,revision:e.revision,review:r.review};
  if(p.kind==="CKC_PHASE_ASSESSMENT"){if(phase.saved)return unavailable;phase.saved={...base,data:p.data};phase.status=p.data.status;}
  else if(p.kind==="CKC_ACTIVITY")phase.activities.push({...base,data:p.data});
  else phase.controls.push({...base,data:p.data});
 }
 for(const p of phases){p.activities.sort((a,b)=>a.id.localeCompare(b.id));p.controls.sort((a,b)=>a.id.localeCompare(b.id));}
 const counts=Object.fromEntries(phaseStatuses.map(status=>[status,phases.filter(p=>p.status===status).length])) as Record<PhaseStatus,number>;
 return {status:"ready",revision:session.revision,title:session.title,phases,counts,materialStates};
}
export function defensiveMatrix(phases:PhaseRow[]){
 return phases.map(p=>({phase:p.phase,cells:defensiveActions.map(action=>{
  const controls=p.controls.filter(c=>c.data.action===action);
  const counts={verified:controls.filter(c=>c.data.coverage==="VERIFIED"&&c.review==="NO_CHANGE_RECORDED").length,review:controls.filter(c=>c.review==="REQUIRED"||c.review==="UNKNOWN").length,gap:controls.filter(c=>c.data.coverage==="GAP").length,partial:controls.filter(c=>c.data.coverage==="PARTIAL").length,unknown:controls.filter(c=>c.data.coverage==="UNKNOWN").length};
  return {action,controls,counts};
 })}));
}
export function timelineOverlay(phases:PhaseRow[]){
 const rows=phases.flatMap(p=>[...(p.saved?[p.saved]:[]),...p.activities].flatMap(r=>r.data.timelinePins.map(t=>({id:r.id+"|"+t.id,phase:p.phase,recordId:r.id,title:r.data.title,materialId:t.id,from:t.from,through:t.through,precision:t.precision,label:t.label,review:r.review}))));
 // Recorded start sort is an index, not an inference of sequence or precision.
 return rows.sort((a,b)=>a.from.localeCompare(b.from)||a.id.localeCompare(b.id));
}
export type ChainComparison={title:string;revision:number;phases:{phase:KillChainPhase;status:PhaseStatus;saved:boolean}[]};
export function chainComparison(session:AnalysisSession,entries:AnalysisEntry[]):ChainComparison|null{
 if(session.method!=="CKC"||entries.length>7||entries.some(e=>e.session_id!==session.id||e.kind!=="CKC_PHASE_ASSESSMENT"||e.archived||e.revision>session.revision))return null;
 const phases:ChainComparison["phases"]=killChainPhases.map(phase=>({phase,status:"UNKNOWN",saved:false}));
 for(const e of entries){const d=storedPhase.safeParse(e.data);if(!d.success)return null;const p=phases.find(p=>p.phase===d.data.phase)!;if(p.saved)return null;p.saved=true;p.status=d.data.status;}
 return {title:session.title,revision:session.revision,phases};
}
