import {diamondCorners,diamondStoredEvent,diamondStoredFeature,diamondLimits,type DiamondEventData,type DiamondFeatureData,type DiamondPin} from "../diamond";
import type {AnalysisEntry,AnalysisSession} from "../schema";
import type {VisualState} from "./projection";
export type DiamondReview="REQUIRED"|"UNKNOWN"|"NO_CHANGE_RECORDED"|"NOT_APPLICABLE";
export type DiamondFeature={id:string;revision:number;data:DiamondFeatureData;review:DiamondReview};
export type DiamondEvent={id:string;revision:number;data:DiamondEventData;features:DiamondFeature[];review:DiamondReview};
export type DiamondProjection={status:"ready";events:DiamondEvent[];revision:number;materialStates:Record<string,{revision:number;review:string}>}|{status:"unavailable";message:string};
export function projectDiamond(session:AnalysisSession,entries:readonly AnalysisEntry[],shared:VisualState,hypotheses:ReadonlyMap<string,string>|null):DiamondProjection{
 const unavailable={status:"unavailable" as const,message:"Diamond records or their identity are unavailable. Use canonical Records."};
 if(session.method!=="DM"||shared.status==="unavailable"||entries.length>600)return unavailable;
 if(shared.groups.projectId!==session.project_id||shared.groups.sessionId!==session.id||shared.groups.sourceRevision!==session.revision||shared.groups.method!=="DM")return unavailable;
 const active=entries.filter(e=>!e.archived);if(active.some(e=>e.session_id!==session.id)||new Set(active.map(e=>e.id)).size!==active.length)return unavailable;
 const activeById=new Map(active.map(e=>[e.id,e]));
 if(shared.groups.data.records.length!==active.length||shared.groups.data.records.some(r=>{const e=activeById.get(r.id);return !e||e.kind!==r.kind||e.revision!==r.revision;}))return unavailable;
 const states=Object.fromEntries(shared.groups.data.records.filter(r=>r.kind==="MATERIAL").map(r=>[r.id,{revision:r.revision,review:r.review}]));
 const review=(pins:DiamondPin[],hypothesis?:DiamondFeatureData["hypothesis"]):DiamondReview=>{
  if(pins.some(p=>!states[p.id]||states[p.id].revision!==p.revision||states[p.id].review==="REQUIRED")||hypothesis&&hypotheses?.has(hypothesis.id)&&hypotheses.get(hypothesis.id)!==hypothesis.version)return "REQUIRED";
  if(pins.some(p=>states[p.id].review==="UNKNOWN")||hypothesis&&!hypotheses?.has(hypothesis.id))return "UNKNOWN";
  return pins.length||hypothesis?"NO_CHANGE_RECORDED":"NOT_APPLICABLE";
 };
 const events:DiamondEvent[]=[];
 for(const e of active.filter(e=>e.kind==="DM_EVENT")){const d=diamondStoredEvent.safeParse(e.data);if(!d.success)return unavailable;events.push({id:e.id,revision:e.revision,data:d.data,features:[],review:review(d.data.pins)});}
 if(events.length>diamondLimits.events)return unavailable;
 const byId=new Map(events.map(e=>[e.id,e]));
 for(const e of active.filter(e=>e.kind==="DM_FEATURE")){const d=diamondStoredFeature.safeParse(e.data);if(!d.success)return unavailable;const event=byId.get(d.data.eventId);if(!event)return unavailable;event.features.push({id:e.id,revision:e.revision,data:d.data,review:review(d.data.pins,d.data.hypothesis)});if(event.features.length>diamondLimits.features)return unavailable;}
 for(const e of events)e.features.sort((a,b)=>a.data.corner.localeCompare(b.data.corner)||a.data.title.localeCompare(b.data.title)||a.id.localeCompare(b.id));
 return {status:"ready",events:events.sort((a,b)=>b.revision-a.revision||a.id.localeCompare(b.id)),revision:session.revision,materialStates:states};
}
export function compareDiamond(a:DiamondEvent,b:DiamondEvent){
 // Only explicit, same-corner canonical identity. Unknown or free-text descriptions are never matched.
 const identity=(f:DiamondFeature)=>{const p=f.data.pins.find(p=>p.id===f.data.canonicalId);return p?f.data.corner+"|"+p.type+"|"+p.recordId:null;};
 return diamondCorners.map(corner=>{const left=a.features.filter(f=>f.data.corner===corner),right=b.features.filter(f=>f.data.corner===corner),rightIds=new Set(right.map(identity).filter(Boolean)),leftIds=new Set(left.map(identity).filter(Boolean));
 return {corner,shared:left.filter(f=>identity(f)!==null&&rightIds.has(identity(f))),leftOnly:left.filter(f=>identity(f)===null||!rightIds.has(identity(f))),rightOnly:right.filter(f=>identity(f)===null||!leftIds.has(identity(f)))};});
}
