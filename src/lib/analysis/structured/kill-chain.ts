import {z} from "zod";
import {text,referenceIds} from "./validation";
import {diamondConfidence,diamondPinSet} from "./diamond";
export const killChainPhases=["RECONNAISSANCE","WEAPONIZATION","DELIVERY","EXPLOITATION","INSTALLATION","COMMAND_AND_CONTROL","ACTIONS_ON_OBJECTIVES"] as const;
export type KillChainPhase=typeof killChainPhases[number];
export const phaseNames:Record<KillChainPhase,string>={RECONNAISSANCE:"Reconnaissance",WEAPONIZATION:"Weaponization",DELIVERY:"Delivery",EXPLOITATION:"Exploitation",INSTALLATION:"Installation",COMMAND_AND_CONTROL:"Command & Control",ACTIONS_ON_OBJECTIVES:"Actions on Objectives"};
export const phaseStatuses=["UNKNOWN","SUSPECTED","OBSERVED","NOT_OBSERVED","NOT_APPLICABLE"] as const;
export type PhaseStatus=typeof phaseStatuses[number];
export const telemetryCoverage=["UNKNOWN","INSUFFICIENT","PARTIAL","ADEQUATE"] as const;
export const defensiveActions=["DETECT","DENY","DISRUPT","DEGRADE","DECEIVE"] as const;
export const controlLifecycle=["PROPOSED","IMPLEMENTED","TEST_PENDING","TESTED"] as const;
export const controlCoverage=["UNKNOWN","GAP","PARTIAL","VERIFIED"] as const;
export const testResults=["PASS","PARTIAL","FAIL"] as const;
export const killChainKinds=["CKC_PHASE_ASSESSMENT","CKC_ACTIVITY","CKC_CONTROL"] as const;
export type KillChainKind=typeof killChainKinds[number];
export const isKillChainKind=(k:string):k is KillChainKind=>killChainKinds.includes(k as KillChainKind);
export const evidenceTypes=["SOURCE","ANNOTATION","SOURCE_CLAIM","SOURCE_CLAIM_ASSERTION","EVIDENCE","TIMELINE_EVENT","RESEARCH_NOTE","BEHAVIOR_ASSESSMENT"] as const;
export const telemetryTypes=["SOURCE","ANNOTATION","SOURCE_CLAIM_ASSERTION","EVIDENCE","TIMELINE_EVENT","RESEARCH_NOTE"] as const;
export const contextTypes=["TIMELINE_EVENT","INDICATOR","MALWARE","CVE","MITRE","BEHAVIOR_ASSESSMENT","INFRASTRUCTURE_CLUSTER","CAMPAIGN","ACTOR"] as const;
const refs=referenceIds.refine(v=>v.length<=8);
const time=z.union([z.iso.date(),z.iso.datetime({precision:0})]).nullable();
const common={title:text(3,160),phase:z.enum(killChainPhases),rationale:text(10,2000),limitations:text(0,1000),supporting:refs,contradicting:refs,gaps:refs,context:refs};
const assessment=z.strictObject({...common,status:z.enum(phaseStatuses),confidence:z.enum(diamondConfidence).nullable(),observedFrom:time,observedThrough:time,coverage:z.enum(telemetryCoverage),telemetry:text(0,2000),telemetryEvidence:refs});
const activity=z.strictObject({...common,status:z.enum(["SUSPECTED","OBSERVED"]),confidence:z.enum(diamondConfidence),from:time,through:time});
const control=z.strictObject({...common,action:z.enum(defensiveActions),lifecycle:z.enum(controlLifecycle),coverage:z.enum(controlCoverage),scope:text(10,2000),telemetry:text(0,2000),testOn:z.iso.date().nullable(),testScope:text(0,2000),testResult:z.enum(testResults).nullable(),testEvidence:refs});
function refsValid(v:{supporting:string[];contradicting:string[];gaps:string[];context:string[];telemetryEvidence?:string[];testEvidence?:string[]}){
 const ids=[...v.supporting,...v.contradicting,...v.gaps,...v.context,...(v.telemetryEvidence??[]),...(v.testEvidence??[])];
 return ids.length<=16&&new Set(ids).size===ids.length;
}
const ordered=(a:string|null,b:string|null)=>!b||!!a&&Date.parse(a)<=Date.parse(b);
const validAssessment=(v:z.infer<typeof assessment>)=>refsValid(v)&&ordered(v.observedFrom,v.observedThrough)&&
 (v.status==="OBSERVED"||v.status==="SUSPECTED"?!!v.confidence&&v.supporting.length>0:v.status==="NOT_OBSERVED"?!!v.confidence&&!!v.observedFrom&&!!v.observedThrough&&Date.parse(v.observedFrom)<Date.parse(v.observedThrough)&&v.coverage==="ADEQUATE"&&v.telemetry.length>=10&&v.telemetryEvidence.length>0:v.confidence===null);
const validActivity=(v:z.infer<typeof activity>)=>refsValid(v)&&ordered(v.from,v.through)&&v.supporting.length>0;
const validControl=(v:z.infer<typeof control>)=>refsValid(v)&&
 (v.lifecycle==="PROPOSED"||v.supporting.length>0)&&
 (v.lifecycle==="TESTED"?!!v.testOn&&v.testScope.length>=10&&!!v.testResult&&v.testEvidence.length>0:!v.testOn&&!v.testResult&&!v.testEvidence.length&&!v.testScope)&&
 (v.coverage==="VERIFIED"?v.lifecycle==="TESTED"&&v.testResult==="PASS"&&v.telemetry.length>=10:v.coverage==="PARTIAL"?v.lifecycle!=="PROPOSED"&&v.supporting.length>0:v.coverage==="GAP"?v.supporting.length>0:true);
export const killChainSchemas={
 CKC_PHASE_ASSESSMENT:assessment.refine(validAssessment,"Check phase evidence, confidence, observation window and telemetry coverage."),
 CKC_ACTIVITY:activity.refine(validActivity,"Activity requires evidence and a valid time window."),
 CKC_CONTROL:control.refine(validControl,"Check lifecycle, evidence, test result, test scope and coverage."),
};
// Timestamp strings from canonical timeline are saved with precision and original label.
// Approximate/month/year/day precision is not upgraded into exact time by the UI.
const timelinePin=z.strictObject({id:z.uuid(),recordId:z.uuid(),from:z.iso.datetime({offset:true}),through:z.iso.datetime({offset:true}).nullable(),precision:z.enum(["EXACT","DAY","MONTH","YEAR","APPROXIMATE","RANGE"]),label:z.string().max(240)});
const pinned={pins:diamondPinSet,timelinePins:z.array(timelinePin).max(16)};
type RefData={supporting:string[];contradicting:string[];gaps:string[];context:string[];telemetryEvidence?:string[];testEvidence?:string[];pins:z.infer<typeof diamondPinSet>;timelinePins:z.infer<typeof pinned.timelinePins>};
function validPins(v:RefData){
 const groups:[[string[],readonly string[]],[string[],readonly string[]],[string[],readonly string[]],[string[],readonly string[]],[string[],readonly string[]],[string[],readonly string[]]]=[[v.supporting,evidenceTypes],[v.contradicting,evidenceTypes],[v.gaps,["INFORMATION_GAP"]],[v.context,contextTypes],[v.telemetryEvidence??[],telemetryTypes],[v.testEvidence??[],telemetryTypes]];
 const all=groups.flatMap(([ids])=>ids);
 const map=new Map(v.pins.map(p=>[p.id,p]));
 if(map.size!==all.length||v.pins.length!==all.length||!groups.every(([ids,types])=>ids.every(id=>types.includes(map.get(id)?.type??""))))return false;
 const times=v.pins.filter(p=>p.type==="TIMELINE_EVENT");
 return v.timelinePins.length===times.length&&new Set(v.timelinePins.map(p=>p.id)).size===times.length&&v.timelinePins.every(p=>map.get(p.id)?.type==="TIMELINE_EVENT"&&map.get(p.id)?.recordId===p.recordId);
}
export const storedPhase=assessment.extend(pinned).refine(v=>validAssessment(v)&&validPins(v));
export const storedActivity=activity.extend(pinned).refine(v=>validActivity(v)&&validPins(v));
export const storedControl=control.extend(pinned).refine(v=>validControl(v)&&validPins(v));
export type PhaseData=z.infer<typeof storedPhase>;
export type ActivityData=z.infer<typeof storedActivity>;
export type ControlData=z.infer<typeof storedControl>;
export type KillChainRecord={kind:"CKC_PHASE_ASSESSMENT";data:PhaseData}|{kind:"CKC_ACTIVITY";data:ActivityData}|{kind:"CKC_CONTROL";data:ControlData};
export function parseKillChain(kind:string,value:unknown):KillChainRecord|null{
 if(kind==="CKC_PHASE_ASSESSMENT"){const p=storedPhase.safeParse(value);return p.success?{kind,data:p.data}:null;}
 if(kind==="CKC_ACTIVITY"){const p=storedActivity.safeParse(value);return p.success?{kind,data:p.data}:null;}
 if(kind==="CKC_CONTROL"){const p=storedControl.safeParse(value);return p.success?{kind,data:p.data}:null;}
 return null;
}
