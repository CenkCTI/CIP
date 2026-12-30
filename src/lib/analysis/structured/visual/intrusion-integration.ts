import {storedIntrusionLink,type IntrusionLink} from "../intrusion-link";
import {diamondPinSet} from "../diamond";
import {killChainPhases,type KillChainPhase} from "../kill-chain";
import {pyramidTiers,type PyramidTier} from "../pyramid";
import {projectPyramid,effectiveCoverage,type DetectionRow} from "./pyramid-projection";
import {projectSession,type VisualState} from "./projection";
import type {AnalysisEntry,AnalysisSession,Material} from "../schema";
export type Population={session:AnalysisSession;entries:AnalysisEntry[];current:ReadonlyMap<string,Material|null>|null;warnings?:ReadonlySet<string>};
type LinkState="CURRENT"|"REVIEW_REQUIRED"|"UNAVAILABLE";
export type Linked={id:string;data:IntrusionLink;state:LinkState;coverage:string;targetTitle:string;coverageId?:string};
export type Usage={key:string;label:string;type:string;recordId:string;uses:{sessionId:string;method:string;recordId:string;title:string;revision:number;review:string;pinRevision:number}[]};
export type Integration={status:"ready";links:Linked[];usage:Usage[];cells:{phase:KillChainPhase;tier:PyramidTier;links:Linked[]}[];revisions:{id:string;method:string;revision:number}[]}|{status:"unavailable";message:string};
export function integration(projectId:string,chain:Population,diamond:Population|null,pyramid:Population|null):Integration{
 const unavailable={status:"unavailable" as const,message:"Integration unavailable: incomplete, mismatched or invalid saved records."};
 const populations=[chain,...(diamond?[diamond]:[]),...(pyramid?[pyramid]:[])];
 if(chain.session.method!=="CKC"||diamond&&diamond.session.method!=="DM"||pyramid&&pyramid.session.method!=="POP"||new Set(populations.map(p=>p.session.id)).size!==populations.length||populations.some(p=>p.session.project_id!==projectId||p.session.status==="ARCHIVED"||p.entries.length>600||new Set(p.entries.map(e=>e.id)).size!==p.entries.length||p.entries.some(e=>e.session_id!==p.session.id||e.revision>p.session.revision)))return unavailable;
 const projections=new Map<string,Extract<VisualState,{groups:unknown}>>();
 for(const p of populations){const v=projectSession(p.session,p.entries,p.current,p.warnings);if(v.status==="unavailable")return unavailable;projections.set(p.session.id,v);}
 const currentRecord=(s:string,id:string)=>projections.get(s)?.groups.data.records.find(r=>r.id===id);
 const pop=pyramid?projectPyramid(pyramid.session,pyramid.entries,projections.get(pyramid.session.id)!):null;
 if(pop?.status==="unavailable")return unavailable;
 const detections=new Map<string,DetectionRow>(pop?.status==="ready"?pop.rows.map(r=>[r.id,r]):[]);
 const links:Linked[]=[];
 const acceptable=(r:ReturnType<typeof currentRecord>)=>r&&(r.review==="NOT_APPLICABLE"||r.review==="NO_CHANGE_RECORDED");
 for(const e of chain.entries.filter(e=>!e.archived&&e.kind==="INTRUSION_LINK")){
  const parsed=storedIntrusionLink.safeParse(e.data);if(!parsed.success)return unavailable;const d=parsed.data;
  const targetPopulation=populations.find(p=>p.session.id===d.targetSessionId);
  const a=currentRecord(chain.session.id,d.phaseId),b=currentRecord(d.targetSessionId,d.targetId);
  const actual=targetPopulation?.entries.find(x=>x.id===d.targetId&&!x.archived);
  const phase=chain.entries.find(x=>x.id===d.phaseId&&!x.archived);
  let state:LinkState=!a||!b?"UNAVAILABLE":a.revision!==d.expectedPhaseRevision||b.revision!==d.expectedTargetRevision||!acceptable(a)||!acceptable(b)||currentRecord(chain.session.id,e.id)?.review==="REQUIRED"||d.pins.some(p=>{const r=currentRecord(chain.session.id,p.id);return !acceptable(r)||r?.revision!==p.revision;})?"REVIEW_REQUIRED":"CURRENT";
  if(a&&b&&(a.kind!=="CKC_PHASE_ASSESSMENT"||b.kind!==d.targetKind||phase?.data.phase!==d.phase||d.targetKind==="POP_DETECTION"&&actual?.data.tier!==d.tier))state="REVIEW_REQUIRED";
  const detection=d.targetKind==="POP_DETECTION"?detections.get(d.targetId):undefined;
  links.push({id:e.id,data:d,state,coverage:state!=="CURRENT"?state:detection?effectiveCoverage(detection):"UNKNOWN",targetTitle:d.recordPins[1].title,coverageId:detection?.coverage?.id});
 }
 // Group only exact canonical type + id. Sharing is not an inferred phase assignment.
 const uses=new Map<string,Usage>();
 for(const p of populations)for(const e of p.entries.filter(e=>!e.archived&&e.kind!=="MATERIAL"&&e.kind!=="INTRUSION_LINK")){
  const pins=diamondPinSet.safeParse(e.data.pins);if(!pins.success)continue;
  for(const pin of pins.data){const key=pin.type+":"+pin.recordId,record=currentRecord(p.session.id,e.id);if(!record)continue;
   const row=uses.get(key)??{key,label:pin.label,type:pin.type,recordId:pin.recordId,uses:[]};
   row.uses.push({sessionId:p.session.id,method:p.session.method,recordId:e.id,title:record.title,revision:e.revision,review:record.review,pinRevision:pin.revision});uses.set(key,row);
  }
 }
 const usage=[...uses.values()].filter(r=>new Set(r.uses.map(u=>u.method)).size>1).sort((a,b)=>a.key.localeCompare(b.key));
 return {status:"ready",links,usage,cells:killChainPhases.flatMap(phase=>pyramidTiers.map(tier=>({phase,tier,links:links.filter(l=>l.data.phase===phase&&l.data.tier===tier&&l.data.targetSessionId===pyramid?.session.id)}))),revisions:populations.map(p=>({id:p.session.id,method:p.session.method,revision:p.session.revision}))};
}
