import {z} from "zod";
import {text,referenceIds} from "./validation";
import {diamondConfidence,diamondPinSet,pinsMatch,diamondCorners} from "./diamond";
export const diamondNetworkKinds=["DM_RELATION","DM_THREAD","DM_GROUP","DM_MEMBERSHIP"] as const;
export type DiamondNetworkKind=typeof diamondNetworkKinds[number];
export const diamondRelationTypes=["PRECEDES","ENABLES","SHARES_INFRASTRUCTURE","SHARES_CAPABILITY","POSSIBLY_RELATED"] as const;
export const diamondRelationDecisions=["PENDING","ACCEPTED","REJECTED"] as const;
export const diamondRelationSources=["MANUAL","EXACT_MATCH","SHARED_MATERIAL"] as const;
export const diamondMembershipStates=["INCLUDED","EXCLUDED"] as const;
export const diamondNetworkLimits={threads:20,groups:20,memberships:100,nodes:48,edges:120,external:600} as const;
const refs=referenceIds.refine(v=>v.length<=8);
const base={title:text(3,160),confidence:z.enum(diamondConfidence).nullable(),rationale:text(10,2000),supporting:refs,contradicting:refs,gaps:refs};
const relation=z.strictObject({...base,fromEventId:z.uuid(),toEventId:z.uuid(),type:z.enum(diamondRelationTypes),source:z.enum(diamondRelationSources),anchorId:z.uuid().nullable(),decision:z.enum(diamondRelationDecisions),threadId:z.uuid().nullable()});
const container=z.strictObject({...base,question:text(5,2000),criteria:text(10,2000)});
const membership=z.strictObject({...base,containerId:z.uuid(),eventId:z.uuid(),state:z.enum(diamondMembershipStates),order:z.number().int().min(0).max(10000)});
const validBasis=(v:{supporting:string[];contradicting:string[];gaps:string[];confidence:string|null})=>{const ids=[...v.supporting,...v.contradicting,...v.gaps];return ids.length<=16&&new Set(ids).size===ids.length&&(!v.confidence||v.supporting.length>0);};
export const isDirected=(v:string)=>v==="PRECEDES"||v==="ENABLES";
const validRelation=(v:z.infer<typeof relation>)=>validBasis(v)&&v.fromEventId!==v.toEventId&&(v.source==="MANUAL"?v.anchorId===null:v.anchorId!==null)&&(v.decision==="ACCEPTED"?Boolean(v.confidence&&v.supporting.length):v.confidence===null)&&(!v.threadId||v.decision==="ACCEPTED"&&isDirected(v.type))&&(v.source!=="SHARED_MATERIAL"||v.type==="POSSIBLY_RELATED");
export const diamondNetworkSchemas={
 DM_RELATION:relation.refine(validRelation,"Check endpoints, source, decision, thread, evidence and confidence."),
 DM_THREAD:container.refine(validBasis),
 DM_GROUP:container.refine(validBasis),
 DM_MEMBERSHIP:membership.refine(validBasis),
};
const recordPin=z.strictObject({id:z.uuid(),kind:z.enum(["DM_EVENT","DM_THREAD","DM_GROUP"]),revision:z.number().int().positive(),title:z.string().min(1).max(160)});
const recordPins=z.array(recordPin).max(3);
const pinned={pins:diamondPinSet,recordPins};
const witnessPin=z.strictObject({id:z.uuid(),kind:z.enum(["DM_EVENT","DM_FEATURE"]),revision:z.number().int().positive(),title:z.string().min(1).max(160),eventId:z.uuid()});
const witnessPins=z.array(witnessPin).max(2);
const validRecordPins=(v:{recordPins:z.infer<typeof recordPins>},expected:Record<string,readonly string[]>)=>v.recordPins.length===Object.keys(expected).length&&new Set(v.recordPins.map(p=>p.id)).size===v.recordPins.length&&v.recordPins.every(p=>expected[p.id]?.includes(p.kind));
export const storedNetworkRelation=relation.extend({...pinned,witnessPins}).refine(v=>validRelation(v)&&pinsMatch({...v,canonicalId:v.anchorId})&&validRecordPins(v,{[v.fromEventId]:["DM_EVENT"],[v.toEventId]:["DM_EVENT"],...(v.threadId?{[v.threadId]:["DM_THREAD"]}:{})})&&(v.source==="MANUAL"?v.witnessPins.length===0:v.witnessPins.length===2&&new Set(v.witnessPins.map(p=>p.eventId)).size===2&&v.witnessPins.every(p=>[v.fromEventId,v.toEventId].includes(p.eventId)&&(p.kind!=="DM_EVENT"||p.id===p.eventId)&&(v.source!=="EXACT_MATCH"||p.kind==="DM_FEATURE"))));
export const storedNetworkContainer=container.extend(pinned).refine(v=>validBasis(v)&&pinsMatch(v)&&v.recordPins.length===0);
export const storedNetworkMembership=membership.extend(pinned).refine(v=>validBasis(v)&&pinsMatch(v)&&validRecordPins(v,{[v.containerId]:["DM_THREAD","DM_GROUP"],[v.eventId]:["DM_EVENT"]})&&(!v.recordPins.some(p=>p.kind==="DM_THREAD")||v.state==="INCLUDED"));
export type NetworkRelation=z.infer<typeof storedNetworkRelation>;
export type NetworkContainer=z.infer<typeof storedNetworkContainer>;
export type NetworkMembership=z.infer<typeof storedNetworkMembership>;
export type NetworkRecord=
 | {kind:"DM_RELATION";data:NetworkRelation}
 | {kind:"DM_THREAD"|"DM_GROUP";data:NetworkContainer}
 | {kind:"DM_MEMBERSHIP";data:NetworkMembership};
export function parseNetwork(kind:string,value:unknown):NetworkRecord|null{
 if(kind==="DM_RELATION"){const p=storedNetworkRelation.safeParse(value);return p.success?{kind,data:p.data}:null;}
 if(kind==="DM_THREAD"||kind==="DM_GROUP"){const p=storedNetworkContainer.safeParse(value);return p.success?{kind,data:p.data}:null;}
 if(kind==="DM_MEMBERSHIP"){const p=storedNetworkMembership.safeParse(value);return p.success?{kind,data:p.data}:null;}
 return null;
}
export const isNetworkKind=(kind:string):kind is DiamondNetworkKind=>diamondNetworkKinds.includes(kind as DiamondNetworkKind);
// A read-only inventory of saved canonical references, never a proof of live attribution.
export const pivotRowSchema=z.object({project_id:z.uuid(),session_id:z.uuid(),event_id:z.uuid(),event_title:text(1,160),event_revision:z.number().int().positive(),feature_id:z.uuid(),feature_title:text(1,160),feature_revision:z.number().int().positive(),corner:z.enum(diamondCorners),canonical_type:text(1,80),canonical_record_id:z.uuid(),canonical_label:text(1,160),assessment:z.enum(["OBSERVED","REPORTED","INFERRED"])});
export type PivotRow=z.infer<typeof pivotRowSchema>;
