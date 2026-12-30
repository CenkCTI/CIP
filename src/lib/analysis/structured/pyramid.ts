import {z} from "zod";
import {text,referenceIds} from "./validation";
import {diamondConfidence,diamondPinSet} from "./diamond";
import {evidenceTypes,telemetryTypes,controlLifecycle,controlCoverage,testResults} from "./kill-chain";
export const pyramidTiers=["HASH","IP","DOMAIN","ARTIFACTS","TOOLS","TTP"] as const;
export type PyramidTier=typeof pyramidTiers[number];
export const tierNames:Record<PyramidTier,string>={HASH:"Hash Values",IP:"IP Addresses",DOMAIN:"Domain Names",ARTIFACTS:"Network & Host Artifacts",TOOLS:"Tools",TTP:"TTPs"};
export const targetKinds=["HASH","IP","DOMAIN","NETWORK_ARTIFACT","HOST_ARTIFACT","TOOL","BEHAVIOR"] as const;
export type TargetKind=typeof targetKinds[number];
export const tierForTarget:Record<TargetKind,PyramidTier>={HASH:"HASH",IP:"IP",DOMAIN:"DOMAIN",NETWORK_ARTIFACT:"ARTIFACTS",HOST_ARTIFACT:"ARTIFACTS",TOOL:"TOOLS",BEHAVIOR:"TTP"};
export const targetMaterialTypes:Record<TargetKind,readonly string[]>={HASH:["INDICATOR"],IP:["INDICATOR"],DOMAIN:["INDICATOR"],NETWORK_ARTIFACT:["INDICATOR","EVIDENCE","BEHAVIOR_ASSESSMENT"],HOST_ARTIFACT:["INDICATOR","EVIDENCE","BEHAVIOR_ASSESSMENT"],TOOL:["MALWARE","EVIDENCE","SOURCE","ANNOTATION","RESEARCH_NOTE"],BEHAVIOR:["MITRE","BEHAVIOR_ASSESSMENT"]};
export const indicatorKinds=["HASH","IP","DOMAIN","URL","EMAIL","FILE","REGISTRY"] as const;
export function targetCompatible(kind:TargetKind,type:string,indicatorType:string|null){
 if(!targetMaterialTypes[kind].includes(type))return false;
 if(type!=="INDICATOR")return indicatorType===null;
 if(kind==="HASH"||kind==="IP"||kind==="DOMAIN")return kind===indicatorType;
 return kind==="NETWORK_ARTIFACT"?["URL","EMAIL"].includes(indicatorType??""):kind==="HOST_ARTIFACT"?["FILE","REGISTRY"].includes(indicatorType??""):false;
}
export const pyramidKinds=["POP_DETECTION","POP_COVERAGE_REVIEW","POP_PRIORITY"] as const;
export const isPyramidKind=(k:string):k is typeof pyramidKinds[number]=>pyramidKinds.includes(k as typeof pyramidKinds[number]);
export const telemetryStates=["UNKNOWN","MISSING","PARTIAL","ADEQUATE"] as const;
export const ordinalLevels=["UNKNOWN","LOW","MODERATE","HIGH"] as const;
export const pyramidLimit=200;
const refs=referenceIds.refine(v=>v.length<=8);
const common={title:text(3,160),rationale:text(10,2000),limitations:text(0,1000),supporting:refs,contradicting:refs,gaps:refs};
const detection=z.strictObject({...common,targetKind:z.enum(targetKinds),targetId:z.uuid(),targetDefinition:text(10,2000),classificationRationale:text(10,2000),confidence:z.enum(diamondConfidence).nullable(),falsePositives:text(0,2000),requiredTelemetry:text(10,2000),reviewOn:z.iso.date().nullable()});
const coverage=z.strictObject({...common,detectionId:z.uuid(),lifecycle:z.enum(controlLifecycle),coverage:z.enum(controlCoverage),scope:text(10,2000),telemetryStatus:z.enum(telemetryStates),availableTelemetry:text(0,2000),missingTelemetry:text(0,2000),testOn:z.iso.date().nullable(),testScope:text(0,2000),testResult:z.enum(testResults).nullable(),testEvidence:refs,reviewOn:z.iso.date().nullable()});
const priority=z.strictObject({...common,detectionId:z.uuid(),friction:z.enum(ordinalLevels),relevance:z.enum(ordinalLevels),effort:z.enum(ordinalLevels),priority:z.enum(ordinalLevels),reviewOn:z.iso.date().nullable()});
type RefInput={supporting:string[];contradicting:string[];gaps:string[];testEvidence?:string[];targetId?:string};
const allRefs=(v:RefInput)=>[...v.supporting,...v.contradicting,...v.gaps,...(v.testEvidence??[]),...(v.targetId?[v.targetId]:[])];
const validRefs=(v:RefInput)=>allRefs(v).length<=16&&new Set(allRefs(v)).size===allRefs(v).length;
const validDetection=(v:z.infer<typeof detection>)=>validRefs(v)&&v.supporting.length>0;
const validCoverage=(v:z.infer<typeof coverage>)=>validRefs(v)&&
 (v.lifecycle==="PROPOSED"||v.supporting.length>0)&&
 (v.telemetryStatus==="UNKNOWN"||v.supporting.length>0)&&
 (v.telemetryStatus==="ADEQUATE"?v.availableTelemetry.length>=10&&!v.missingTelemetry:v.telemetryStatus==="MISSING"||v.telemetryStatus==="PARTIAL"?v.missingTelemetry.length>=10:true)&&
 (v.telemetryStatus!=="PARTIAL"||v.availableTelemetry.length>=10)&&
 (v.lifecycle==="TESTED"?!!v.testOn&&v.testScope.length>=10&&!!v.testResult&&v.testEvidence.length>0:!v.testOn&&!v.testScope&&!v.testResult&&!v.testEvidence.length)&&
 (v.coverage==="VERIFIED"?v.lifecycle==="TESTED"&&v.testResult==="PASS"&&v.telemetryStatus==="ADEQUATE":v.coverage==="PARTIAL"?v.lifecycle!=="PROPOSED"&&v.supporting.length>0:v.coverage==="GAP"?v.supporting.length>0:true);
const validPriority=(v:z.infer<typeof priority>)=>validRefs(v)&& (v.priority==="UNKNOWN"||v.supporting.length>0);
export const pyramidSchemas={POP_DETECTION:detection.refine(validDetection,"A detection needs a distinct canonical target, supporting material and a rationale."),POP_COVERAGE_REVIEW:coverage.refine(validCoverage,"Check lifecycle, test evidence, telemetry and coverage."),POP_PRIORITY:priority.refine(validPriority,"Check priority evidence and rationale.")};
const recordPin=z.strictObject({id:z.uuid(),kind:z.literal("POP_DETECTION"),revision:z.number().int().positive(),title:z.string().min(1).max(160)});
const pinned={pins:diamondPinSet};
const childPins={...pinned,recordPins:z.tuple([recordPin])};
type RefPinned=RefInput&{pins:z.infer<typeof diamondPinSet>};
function validPins(v:RefPinned){
 const groups:[string[],readonly string[]][]=[[v.supporting,evidenceTypes],[v.contradicting,evidenceTypes],[v.gaps,["INFORMATION_GAP"]],[v.testEvidence??[],telemetryTypes]];
 const all=allRefs(v),byId=new Map(v.pins.map(p=>[p.id,p]));
 return v.pins.length===all.length&&byId.size===all.length&&all.every(id=>byId.has(id))&&groups.every(([ids,types])=>ids.every(id=>types.includes(byId.get(id)?.type??"")));
}
export const storedDetection=detection.extend({...pinned,tier:z.enum(pyramidTiers),indicatorType:z.enum(indicatorKinds).nullable()}).refine(v=>validDetection(v)&&validPins(v)&&v.tier===tierForTarget[v.targetKind]&&targetCompatible(v.targetKind,v.pins.find(p=>p.id===v.targetId)?.type??"",v.indicatorType));
export const storedCoverage=coverage.extend(childPins).refine(v=>validCoverage(v)&&validPins(v)&&v.recordPins[0].id===v.detectionId);
export const storedPriority=priority.extend(childPins).refine(v=>validPriority(v)&&validPins(v)&&v.recordPins[0].id===v.detectionId);
export type DetectionData=z.infer<typeof storedDetection>;
export type CoverageData=z.infer<typeof storedCoverage>;
export type PriorityData=z.infer<typeof storedPriority>;
export type PyramidRecord={kind:"POP_DETECTION";data:DetectionData}|{kind:"POP_COVERAGE_REVIEW";data:CoverageData}|{kind:"POP_PRIORITY";data:PriorityData};
export function parsePyramid(k:string,d:unknown):PyramidRecord|null{
 if(k==="POP_DETECTION"){const p=storedDetection.safeParse(d);return p.success?{kind:k,data:p.data}:null;}
 if(k==="POP_COVERAGE_REVIEW"){const p=storedCoverage.safeParse(d);return p.success?{kind:k,data:p.data}:null;}
 if(k==="POP_PRIORITY"){const p=storedPriority.safeParse(d);return p.success?{kind:k,data:p.data}:null;}
 return null;
}
