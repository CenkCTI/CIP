import {z} from "zod";
import {text,referenceIds} from "./validation";
export const diamondCorners=["ADVERSARY","INFRASTRUCTURE","CAPABILITY","VICTIM"] as const;
export type DiamondCorner=typeof diamondCorners[number];
export const diamondAssessments=["UNKNOWN","OBSERVED","REPORTED","INFERRED"] as const;
export const diamondConfidence=["LOW","MODERATE","HIGH"] as const;
export const diamondPhases=["UNKNOWN","RECONNAISSANCE","WEAPONIZATION","DELIVERY","EXPLOITATION","INSTALLATION","COMMAND_AND_CONTROL","ACTIONS_ON_OBJECTIVES"] as const;
export const diamondResults=["UNKNOWN","SUCCESS","FAILURE"] as const;
export const diamondEventStates=["DRAFT","IN_PROGRESS","COMPLETED"] as const;
export const diamondCanonicalTypes:Record<DiamondCorner,readonly string[]>={ADVERSARY:["ACTOR"],INFRASTRUCTURE:["INDICATOR","INFRASTRUCTURE_CLUSTER"],CAPABILITY:["MALWARE","MITRE","CVE","BEHAVIOR_ASSESSMENT"],VICTIM:[]};
export const diamondLimits={events:100,features:24,references:16} as const;
// Unknown timestamps remain null. UTC seconds or a calendar date, never synthesized time.
const time=z.union([z.iso.date(),z.iso.datetime({precision:0})]).nullable();
const refs=referenceIds.refine(v=>v.length<=8);
const base={title:text(3,160),confidence:z.enum(diamondConfidence).nullable(),rationale:text(0,2000),supporting:refs,contradicting:refs,gaps:refs};
const event=z.strictObject({...base,status:z.enum(diamondEventStates),from:time,through:time,phase:z.enum(diamondPhases),result:z.enum(diamondResults),direction:text(0,300),methodology:text(0,1000),resources:text(0,1000),technology:text(0,1000),socioPolitical:text(0,1000),limitations:text(0,1000)});
const feature=z.strictObject({...base,eventId:z.uuid(),corner:z.enum(diamondCorners),assessment:z.enum(diamondAssessments),canonicalId:z.uuid().nullable(),hypothesisId:z.uuid().nullable(),firstSeen:time,lastSeen:time,notes:text(0,1000)});
const ordered=(a:string|null,b:string|null)=>!a||!b||Date.parse(a)<=Date.parse(b);
const distinct=(v:{supporting:string[];contradicting:string[];gaps:string[]})=>{const ids=[...v.supporting,...v.contradicting,...v.gaps];return ids.length<=diamondLimits.references&&new Set(ids).size===ids.length;};
export const diamondSchemas={
 DM_EVENT:event.refine(v=>ordered(v.from,v.through)&&distinct(v)&&(!v.confidence||(v.rationale.length>=10&&v.supporting.length>0)),"Check interval, distinct references and confidence rationale."),
 DM_FEATURE:feature.refine(v=>ordered(v.firstSeen,v.lastSeen)&&distinct(v)&&(!v.hypothesisId||v.corner==="ADVERSARY")&&!(v.canonicalId&&v.hypothesisId)&&(!v.canonicalId||diamondCanonicalTypes[v.corner].length>0)&&(v.assessment==="UNKNOWN"?v.confidence===null:Boolean(v.confidence&&v.rationale.length>=10&&v.supporting.length>0)),"Check component, evidence, assessment, confidence and interval."),
};
export type DiamondEventInput=z.infer<typeof diamondSchemas.DM_EVENT>;
export type DiamondFeatureInput=z.infer<typeof diamondSchemas.DM_FEATURE>;
const pin=z.strictObject({id:z.uuid(),revision:z.number().int().positive(),type:z.string().min(1).max(80),recordId:z.uuid(),label:z.string().max(160),version:z.string().nullable(),availability:z.literal("AVAILABLE"),fingerprint:z.string().regex(/^[0-9a-f]{64}$/),sourceGrade:z.string().nullable(),sourceReview:z.string().nullable(),annotationGrade:z.string().nullable(),annotationReview:z.string().nullable(),assertionGrade:z.string().nullable(),assertionReview:z.string().nullable(),behaviorReview:z.string().nullable()});
export type DiamondPin=z.infer<typeof pin>;
const hypothesis=z.strictObject({id:z.uuid(),version:z.uuid(),revision:z.number().int().positive(),title:z.string().max(160)});
export const diamondPinSet=z.array(pin).max(17);
const pinSet=diamondPinSet;
export const diamondStoredEvent=event.extend({pins:pinSet}).refine(v=>diamondSchemas.DM_EVENT.safeParse(Object.fromEntries(Object.keys(event.shape).map(k=>[k,v[k as keyof typeof v]]))).success&&pinsMatch(v));
export const diamondStoredFeature=feature.extend({pins:pinSet,hypothesis:hypothesis.nullable()}).refine(v=>diamondSchemas.DM_FEATURE.safeParse(Object.fromEntries(Object.keys(feature.shape).map(k=>[k,v[k as keyof typeof v]]))).success&&pinsMatch(v)&&(!v.hypothesisId?v.hypothesis===null:v.hypothesis?.id===v.hypothesisId)&&(!v.canonicalId||diamondCanonicalTypes[v.corner].includes(v.pins.find(p=>p.id===v.canonicalId)?.type??"")));
export function pinsMatch(v:{pins:DiamondPin[];supporting:string[];contradicting:string[];gaps:string[];canonicalId?:string|null}){
 const ids=new Set([...v.supporting,...v.contradicting,...v.gaps,...(v.canonicalId?[v.canonicalId]:[])]);
 return v.pins.length===ids.size&&new Set(v.pins.map(p=>p.id)).size===ids.size&&v.pins.every(p=>ids.has(p.id))&&v.gaps.every(id=>v.pins.find(p=>p.id===id)?.type==="INFORMATION_GAP");
}
export type DiamondEventData=z.infer<typeof diamondStoredEvent>;
export type DiamondFeatureData=z.infer<typeof diamondStoredFeature>;
