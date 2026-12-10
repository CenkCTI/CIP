import {isNetworkKind,parseNetwork,isDirected,diamondNetworkLimits,pivotRowSchema,type NetworkRelation,type NetworkContainer,type NetworkMembership,type PivotRow} from "../diamond-network";
import type {AnalysisEntry,AnalysisSession,Material} from "../schema";
import type {VisualState} from "./projection";
import type {DiamondProjection,DiamondEvent,DiamondReview} from "./diamond-projection";
type Saved<T>={id:string;revision:number;data:T;review:DiamondReview};
export type SavedRelation=Saved<NetworkRelation>;
export type SavedContainer=Saved<NetworkContainer>&{kind:"DM_THREAD"|"DM_GROUP"};
export type SavedMembership=Saved<NetworkMembership>;
export type NetworkEvent={id:string;title:string;revision:number;canonical:{anchorId:string;corner:string;type:string;recordId:string;label:string;featureId:string}[];supporting:string[]};
export type NetworkReady={status:"ready";projectId:string;sessionId:string;revision:number;events:NetworkEvent[];relations:SavedRelation[];containers:SavedContainer[];memberships:SavedMembership[];materialLabels:Record<string,string>;external:{rows:PivotRow[];total:number|null;unavailable:boolean}};
export type NetworkProjection=NetworkReady|{status:"unavailable";message:string};
export function projectNetwork(session:AnalysisSession,entries:readonly AnalysisEntry[],shared:VisualState,diamond:DiamondProjection,external:{rows:unknown[];total:number|null;unavailable:boolean}):NetworkProjection{
 const unavailable={status:"unavailable" as const,message:"Diamond network records unavailable; use canonical Records."};
 if(session.method!=="DM"||diamond.status!=="ready"||shared.status==="unavailable"||shared.groups.projectId!==session.project_id||shared.groups.sessionId!==session.id||shared.groups.sourceRevision!==session.revision||entries.length>600)return unavailable;
 const active=entries.filter(e=>!e.archived);if(active.some(e=>e.session_id!==session.id)||new Set(active.map(e=>e.id)).size!==active.length)return unavailable;
 const map=new Map(shared.groups.data.records.map(r=>[r.id,r]));
 const records=new Map(active.map(e=>[e.id,e]));
 const relations:SavedRelation[]=[],containers:SavedContainer[]=[],memberships:SavedMembership[]=[];
 for(const e of active.filter(e=>isNetworkKind(e.kind))){const p=parseNetwork(e.kind,e.data),r=map.get(e.id);if(!p||!r)return unavailable;
  if(p.data.recordPins.some(pin=>records.get(pin.id)?.kind!==pin.kind))return unavailable;
  const meta={id:e.id,revision:e.revision,review:r.review};
  if(p.kind==="DM_RELATION")relations.push({...meta,data:p.data});
  else if(p.kind==="DM_MEMBERSHIP")memberships.push({...meta,data:p.data});
  else containers.push({...meta,kind:p.kind,data:p.data});
 }
 if(containers.filter(c=>c.kind==="DM_THREAD").length>20||containers.filter(c=>c.kind==="DM_GROUP").length>20)return unavailable;
 const materialLabels=Object.fromEntries(active.filter(e=>e.kind==="MATERIAL").map(e=>[e.id,String((e.data.basis as Material|undefined)?.label??e.data.type)]));
 const event=(e:DiamondEvent):NetworkEvent=>({id:e.id,title:e.data.title,revision:e.revision,canonical:e.features.flatMap(f=>{const p=f.data.pins.find(p=>p.id===f.data.canonicalId);return p&&f.data.assessment!=="UNKNOWN"&&records.get(p.id)?.kind==="MATERIAL"?[{anchorId:p.id,corner:f.data.corner,type:p.type,recordId:p.recordId,label:p.label,featureId:f.id}]:[];}),supporting:[...new Set([...e.data.supporting,...e.features.flatMap(f=>f.data.supporting)])].filter(id=>records.get(id)?.kind==="MATERIAL")});
 const events=diamond.events.map(event);
 const rows:PivotRow[]=[];let bad=external.unavailable;
 for(const raw of external.rows.slice(0,diamondNetworkLimits.external)){const p=pivotRowSchema.safeParse(raw);if(!p.success||p.data.project_id!==session.project_id||p.data.session_id===session.id){bad=true;continue;}rows.push(p.data);}
 const sort=<T extends {id:string}>(xs:T[])=>xs.sort((a,b)=>a.id.localeCompare(b.id));
 return {status:"ready",projectId:session.project_id,sessionId:session.id,revision:session.revision,events,relations:sort(relations),containers:sort(containers),memberships:sort(memberships),materialLabels,external:{rows:bad?[]:rows,total:external.total,unavailable:bad}};
}
export function pivotResults(data:NetworkReady,eventId:string,anchorId:string){
 const event=data.events.find(e=>e.id===eventId),anchor=event?.canonical.find(c=>c.anchorId===anchorId);
 if(!event)return null;
 const matches=data.events.filter(e=>e.id!==event.id).flatMap(e=>anchor&&e.canonical.some(c=>c.corner===anchor.corner&&c.type===anchor.type&&c.recordId===anchor.recordId)?[{event:e,anchor,type:anchor.corner==="INFRASTRUCTURE"?"SHARES_INFRASTRUCTURE":anchor.corner==="CAPABILITY"?"SHARES_CAPABILITY":"POSSIBLY_RELATED"}]:[]);
 const external=anchor?data.external.rows.filter(r=>r.corner===anchor.corner&&r.canonical_type===anchor.type&&r.canonical_record_id===anchor.recordId):[];
 const related=data.relations.filter(r=>r.data.fromEventId===event.id||r.data.toEventId===event.id);
 const findDecision=(other:string,source:string,anchor:string,type:string)=>related.find(r=>[r.data.fromEventId,r.data.toEventId].includes(other)&&r.data.source===source&&r.data.anchorId===anchor&&r.data.type===type);
 const candidates=data.events.filter(e=>e.id!==event.id).flatMap(e=>event.supporting.filter(id=>e.supporting.includes(id)).map(id=>({event:e,anchorId:id,label:data.materialLabels[id]??"Linked material",existing:findDecision(e.id,"SHARED_MATERIAL",id,"POSSIBLY_RELATED")}))).filter(c=>!c.existing);
 return {event,anchor,exact:matches.map(m=>({...m,existing:findDecision(m.event.id,"EXACT_MATCH",m.anchor.anchorId,m.type)})),external,recorded:related.filter(r=>r.data.decision==="ACCEPTED"),reviewed:related.filter(r=>r.data.decision!=="ACCEPTED"),candidates};
}
export function threadGraph(data:NetworkReady,threadId:string,focus:string=""){
 const members=data.memberships.filter(m=>m.data.containerId===threadId&&m.data.state==="INCLUDED").sort((a,b)=>a.data.order-b.data.order||a.id.localeCompare(b.id));
 const all=members.flatMap(m=>{const event=data.events.find(e=>e.id===m.data.eventId);return event?[{id:event.id,title:event.title,order:m.data.order,membershipId:m.id,review:m.review}]:[];});
 const allIds=new Set(all.map(n=>n.id));
 const links=data.relations.filter(r=>r.data.threadId===threadId&&r.data.decision==="ACCEPTED"&&isDirected(r.data.type)&&allIds.has(r.data.fromEventId)&&allIds.has(r.data.toEventId));
 const neighbors=new Set(links.filter(r=>r.data.fromEventId===focus||r.data.toEventId===focus).flatMap(r=>[r.data.fromEventId,r.data.toEventId]));
 const ordered=focus&&allIds.has(focus)?[...all.filter(n=>n.id===focus),...all.filter(n=>n.id!==focus&&neighbors.has(n.id)),...all.filter(n=>n.id!==focus&&!neighbors.has(n.id))]:all;
 const nodes=ordered.slice(0,diamondNetworkLimits.nodes).sort((a,b)=>a.order-b.order||a.id.localeCompare(b.id)),shown=new Set(nodes.map(n=>n.id));
 const edges=links.filter(r=>shown.has(r.data.fromEventId)&&shown.has(r.data.toEventId)).slice(0,diamondNetworkLimits.edges);
 return {nodes,edges,totalNodes:all.length,totalEdges:links.length,omittedNodes:all.length-nodes.length,omittedEdges:links.length-edges.length};
}
