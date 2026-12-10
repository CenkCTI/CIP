import { z } from "zod";
import { materialTypes, methodCodes, type AnalysisEntry, type AnalysisSession, type Material } from "../schema";
import {methodAllowsEntry,methods} from "../../registry";
import {diamondStoredEvent,diamondStoredFeature} from "../diamond";
import {isNetworkKind,parseNetwork} from "../diamond-network";
import {isKillChainKind,parseKillChain} from "../kill-chain";
import {isPyramidKind,parsePyramid} from "../pyramid";
import {storedIntrusionLink} from "../intrusion-link";

const kinds = ["MATERIAL","IDEA","CONVERSION","ASSUMPTION","QIC_SCOPE","QIC_DIMENSION","ACH_HYPOTHESIS","ACH_EVIDENCE","ACH_CELL","ACH_ASSUMPTION","SIGNPOST","OBSERVATION","FINDING","FEEDBACK","RELATION","DM_EVENT","DM_FEATURE","DM_RELATION","DM_THREAD","DM_GROUP","DM_MEMBERSHIP","CKC_PHASE_ASSESSMENT","CKC_ACTIVITY","CKC_CONTROL","POP_DETECTION","POP_COVERAGE_REVIEW","POP_PRIORITY","INTRUSION_LINK"] as const;
const recordKind = z.enum(kinds);
const detail = z.strictObject({ label:z.string().min(1).max(80), value:z.string().max(4000) });
const record = z.strictObject({
  id:z.uuid(), kind:recordKind, title:z.string().min(1).max(3000), revision:z.number().int().positive(),
  state:z.string().max(120).nullable(), details:z.array(detail).max(40),
  review:z.enum(["REQUIRED","NO_CHANGE_RECORDED","UNKNOWN","NOT_APPLICABLE"]),
});
const graphNode = record.omit({details:true});
const group = z.strictObject({ kind:recordKind, recordIds:z.array(z.uuid()).max(600) });
const edge = z.strictObject({
  from:z.uuid(), to:z.uuid(), role:z.enum(["LINKED_MATERIAL","EVIDENCE_BASIS","RELATED_IDEA","SUPPORTING","CONTRADICTING","RELATED_OBJECT","CONVERTED_FROM","ACH_EVIDENCE","ACH_MEMBERSHIP","OBSERVES_SIGNPOST","MONITORING_MATERIAL","FEEDBACK_ORIGIN","SCOPE_MATERIAL","DM_EVENT_MEMBER","DM_RELATION_ENDPOINT","DM_CANDIDATE_ENDPOINT","DM_MEMBERSHIP_CONTAINER","DM_THREAD_CONTEXT","CKC_CONTEXT","CKC_TELEMETRY","CKC_TEST_EVIDENCE","POP_TARGET","POP_ASSESSMENT","POP_TEST_EVIDENCE","INTRUSION_PHASE"]),
});
const common = {
  schemaVersion:z.literal(1), method:z.enum(methodCodes), projectId:z.uuid(), sessionId:z.uuid(),
  sourceRevision:z.number().int().positive(), sourceUpdatedAt:z.string().min(1).max(100),
  title:z.string().min(1).max(160), question:z.string().max(2000), scope:z.string().max(3000),
  limitations:z.array(z.string().max(3000)).max(12),
};
export const visualProjectionSchema = z.discriminatedUnion("visualizationType",[
  z.strictObject({...common,visualizationType:z.literal("RECORD_GROUPS"),data:z.strictObject({records:z.array(record).max(600),groups:z.array(group).max(kinds.length)})}),
  z.strictObject({...common,visualizationType:z.literal("EXPLICIT_RELATIONSHIPS"),data:z.strictObject({nodes:z.array(graphNode).max(600),edges:z.array(edge).max(14400),unresolvedLinks:z.number().int().nonnegative(),omittedLinks:z.number().int().nonnegative()})}),
]).superRefine((projection,ctx)=>{
  const records=projection.visualizationType==="RECORD_GROUPS"?projection.data.records:projection.data.nodes;
  const byId=new Map(records.map(r=>[r.id,r]));
  if(byId.size!==records.length)ctx.addIssue({code:"custom",message:"Duplicate visual identity"});
  if(projection.visualizationType==="RECORD_GROUPS") {
    const seen=new Set<string>();
    const seenKinds=new Set<string>();
    for(const group of projection.data.groups) {
      if(seenKinds.has(group.kind)||!group.recordIds.length)ctx.addIssue({code:"custom",message:"Invalid record group"});
      seenKinds.add(group.kind);
      for(const id of group.recordIds) {
        if(seen.has(id)||byId.get(id)?.kind!==group.kind)ctx.addIssue({code:"custom",message:"Invalid group identity"});
        seen.add(id);
      }
    }
    if(seen.size!==records.length)ctx.addIssue({code:"custom",message:"Group population differs from record population"});
  } else {
    const seen=new Set<string>();
    for(const link of projection.data.edges) {
      const key=link.from+"|"+link.role+"|"+link.to;
      if(seen.has(key)||!byId.has(link.from)||!byId.has(link.to)||link.from===link.to)ctx.addIssue({code:"custom",message:"Invalid or duplicate relationship"});
      seen.add(key);
    }
  }
});
export type VisualProjection = z.infer<typeof visualProjectionSchema>;
export type RecordGroups = Extract<VisualProjection,{visualizationType:"RECORD_GROUPS"}>;
export type RelationshipProjection = Extract<VisualProjection,{visualizationType:"EXPLICIT_RELATIONSHIPS"}>;
export type VisualRecord = z.infer<typeof record>;
export type VisualRecordSummary = z.infer<typeof graphNode>;
export type VisualEdge = z.infer<typeof edge>;
export type VisualKind = z.infer<typeof recordKind>;
export type VisualState =
  | {status:"unavailable"; message:string}
  | {status:"ready"|"empty"; groups:RecordGroups; relationships:RelationshipProjection};

const cmp = (a:string,b:string) => a<b?-1:a>b?1:0;
const str = (v:unknown,limit=4000) => typeof v==="string"?v.slice(0,limit):"";
const stringOrNull = (v:unknown) => typeof v==="string"&&v.length?v.slice(0,120):null;
const ids = (v:unknown) => Array.isArray(v)?v.filter((x):x is string=>typeof x==="string"):[];

// Only selected analyst-facing fields are projected. Do not copy arbitrary entry JSON,
// credentials, URLs, source payloads or internal actor identifiers to the visual contract.
const fields:Partial<Record<VisualKind,readonly string[]>> = {
  IDEA:["statement","category","group","rationale","evaluation"],
  CONVERSION:["originId","originRevision","targetType","targetSession","recordId","reason","scope"],
  ASSUMPTION:["statement","rationale","necessity","criticality","invalidating","impact","plan","reviewOn"],
  QIC_SCOPE:["scope","definition"],
  QIC_DIMENSION:["dimension","rationale","limitations","reviewOn","scopeRevision"],
  ACH_HYPOTHESIS:["title","hypothesisVersion","order"],
  ACH_EVIDENCE:["statement","rationale","diagnosticity","diagnosticRationale"],
  ACH_CELL:["rationale","evidenceRevision","hypothesisVersion"],
  ACH_ASSUMPTION:["rationale"],
  SIGNPOST:["description","baseline","expected","trigger","window","implications","alternatives","reviewOn"],
  OBSERVATION:["observed","observedOn","from","through","coverage","coverageNotes","triggerState","rationale","implications","signpostRevision"],
  FINDING:["statement","type","rationale","limitations"],
  FEEDBACK:["type","description","reason"],
  RELATION:["type","reason"],
  MATERIAL:["role","reason"],
  DM_EVENT:["from","through","phase","result","direction","methodology","resources","technology","socioPolitical","confidence","rationale","limitations"],
  DM_FEATURE:["corner","assessment","confidence","rationale","firstSeen","lastSeen","notes"],
  DM_RELATION:["type","source","decision","confidence","rationale"],DM_THREAD:["question","criteria","confidence","rationale"],DM_GROUP:["question","criteria","confidence","rationale"],DM_MEMBERSHIP:["state","order","confidence","rationale"],
  CKC_PHASE_ASSESSMENT:["phase","status","confidence","rationale","limitations","observedFrom","observedThrough","coverage","telemetry"],CKC_ACTIVITY:["phase","status","confidence","rationale","limitations","from","through"],CKC_CONTROL:["phase","action","lifecycle","coverage","scope","telemetry","testOn","testScope","testResult","rationale","limitations"],
  POP_DETECTION:["tier","targetKind","indicatorType","targetDefinition","classificationRationale","confidence","requiredTelemetry","falsePositives","rationale","limitations","reviewOn"],POP_COVERAGE_REVIEW:["lifecycle","coverage","scope","telemetryStatus","availableTelemetry","missingTelemetry","testOn","testScope","testResult","rationale","limitations","reviewOn"],POP_PRIORITY:["friction","relevance","effort","priority","rationale","limitations","reviewOn"],INTRUSION_LINK:["phase","tier","targetKind","rationale"],
};
const stateKey:Partial<Record<VisualKind,string>> = {
  IDEA:"status",ASSUMPTION:"status",QIC_DIMENSION:"state",ACH_EVIDENCE:"diagnosticity",ACH_CELL:"state",OBSERVATION:"state",
  DM_EVENT:"status",DM_FEATURE:"assessment",DM_RELATION:"decision",DM_MEMBERSHIP:"state",CKC_PHASE_ASSESSMENT:"status",CKC_ACTIVITY:"status",CKC_CONTROL:"lifecycle",POP_DETECTION:"tier",POP_COVERAGE_REVIEW:"coverage",POP_PRIORITY:"priority",MATERIAL:"role",RELATION:"type",CONVERSION:"targetType",FEEDBACK:"type",QIC_SCOPE:"scope",
};
const materialBasis = (value:unknown):Material|null => {
  if (!value||typeof value!=="object") return null;
  const m=value as Material;
  return materialTypes.includes(m.type)&&z.uuid().safeParse(m.id).success&&typeof m.label==="string"&&typeof m.availability==="string"?m:null;
};
const canonicalJson = (value:unknown):string => {
  if(Array.isArray(value)) return "["+value.map(canonicalJson).join(",")+"]";
  if(value!==null&&typeof value==="object") return "{"+Object.entries(value).sort(([a],[b])=>cmp(a,b)).map(([k,v])=>JSON.stringify(k)+":"+canonicalJson(v)).join(",")+"}";
  return JSON.stringify(value)??"null";
};
const getTitle = (e:AnalysisEntry,kind:VisualKind,basis:Material|null) => {
  if(basis) return str(basis.label,3000)||"Material";
  if(kind==="ACH_CELL") return "Consistency assessment";
  if(kind==="QIC_DIMENSION") return str(e.data.dimension,3000)||"Quality dimension";
  return str(e.data.title,3000)||str(e.data.statement,3000)||str(e.data.observed,3000)||str(e.data.description,3000)||kind.replaceAll("_"," ");
};

function projectRecord(e:AnalysisEntry,kind:VisualKind,current:ReadonlyMap<string,Material|null>|null,warnings:ReadonlySet<string>,methodWarningsUnavailable:boolean):VisualRecord {
  const basis=materialBasis(e.data.basis);
  const details:{label:string;value:string}[]=[];
  const add=(label:string,value:unknown)=>{
    if(typeof value==="string"&&value.length) details.push({label,value:value.slice(0,4000)});
    else if(typeof value==="number"&&Number.isFinite(value)) details.push({label,value:String(value)});
  };
  for(const field of fields[kind]??[]) add(field,e.data[field]);
  let review:VisualRecord["review"]=warnings.has(e.id)?"REQUIRED":methodWarningsUnavailable?"UNKNOWN":"NOT_APPLICABLE";
  if(kind==="MATERIAL"||kind==="FEEDBACK") {
    if(basis) {
      add("Material type",basis.type);
      add("Pinned availability",basis.availability);
      add("Pinned version",basis.version??"Not captured");
      for(const [label,quality] of [["Source reliability",basis.source],["Annotation credibility",basis.annotation],["Assertion credibility",basis.assertion]] as const) {
        if(quality) add(label,(quality.status&&quality.status!=="ACTIVE"?"Unavailable":String(quality.grade??"Not evaluated"))+(quality.stale?" · Stale":""));
      }
      if(basis.type==="BEHAVIOR_ASSESSMENT") {
        add("Pinned assessment revision",basis.attack?.assessmentRevision);
        add("Assessment context",basis.attack?.context);
        add("Semantic limitation","Analyst assessment, not confirmed attribution or source quality.");
      }
    }
    const live=current?.get(e.id);
    add("Current availability",live?.availability??"Unavailable");
    add("Current version",live?.version??"Not available");
    if(live) {
      for(const [label,quality] of [["Current source reliability",live.source],["Current annotation credibility",live.annotation],["Current assertion credibility",live.assertion]] as const) {
        if(quality) add(label,(quality.status&&quality.status!=="ACTIVE"?"Unavailable":String(quality.grade??"Not evaluated"))+(quality.stale?" · Stale":""));
      }
      if(live.type==="BEHAVIOR_ASSESSMENT") add("Current assessment revision",live.attack?.assessmentRevision);
    }
    if(basis?.attack?.reviewRequired||live?.attack?.reviewRequired||warnings.has(e.id)) review="REQUIRED";
    else if(!basis||!live||live.availability!=="AVAILABLE") review="UNKNOWN";
    else review=canonicalJson(basis)!==canonicalJson(live)?"REQUIRED":"NO_CHANGE_RECORDED";
  }
  if(kind==="DM_EVENT"||kind==="DM_FEATURE") {
    const parsed=kind==="DM_EVENT"?diamondStoredEvent.safeParse(e.data):diamondStoredFeature.safeParse(e.data);
    if(parsed.success){for(const p of parsed.data.pins) {const roles=[parsed.data.supporting.includes(p.id)?"Supporting":"",parsed.data.contradicting.includes(p.id)?"Contradicting":"",parsed.data.gaps.includes(p.id)?"Gap":"",e.data.canonicalId===p.id?"Canonical component":""].filter(Boolean).join(" / ");add("Pinned "+roles,p.label+" · "+p.type+" · r"+p.revision+" · "+(p.version??"No version")+" · Source "+(p.sourceGrade??"Unrated")+" · Annotation "+(p.annotationGrade??"Unrated")+" · Assertion "+(p.assertionGrade??"Unrated"));}}
    const feature=kind==="DM_FEATURE"?diamondStoredFeature.safeParse(e.data):null;
    if(feature?.success&&feature.data.hypothesis) add("Pinned hypothesis",feature.data.hypothesis.title+" · r"+feature.data.hypothesis.revision);
  }
  if(isNetworkKind(kind)){
    const parsed=parseNetwork(kind,e.data);
    if(parsed){for(const p of parsed.data.pins){const roles=[parsed.data.supporting.includes(p.id)?"Supporting":"",parsed.data.contradicting.includes(p.id)?"Contradicting":"",parsed.data.gaps.includes(p.id)?"Gap":"",parsed.kind==="DM_RELATION"&&parsed.data.anchorId===p.id?"Pivot anchor":""].filter(Boolean).join(" / ");add("Pinned "+roles,p.label+" · "+p.type+" · r"+p.revision+" · "+(p.version??"No version"));}
      for(const p of parsed.data.recordPins)add("Pinned "+p.kind,p.title+" · r"+p.revision);
      if(parsed.kind==="DM_RELATION")for(const p of parsed.data.witnessPins)add("Pinned correlation witness",p.title+" · "+p.kind+" · r"+p.revision);}
  }
  if(isKillChainKind(kind)){
    const parsed=parseKillChain(kind,e.data);
    if(parsed){const d=parsed.data;for(const p of d.pins){const role=d.supporting.includes(p.id)?"Supporting":d.contradicting.includes(p.id)?"Contradicting":d.gaps.includes(p.id)?"Gap":d.context.includes(p.id)?"Context":parsed.kind==="CKC_PHASE_ASSESSMENT"?"Telemetry evidence":"Test evidence";add("Pinned "+role,p.label+" · "+p.type+" · r"+p.revision+" · "+(p.version??"No version"));}
      if(d.timelinePins.length)add("Pinned timeline references",d.timelinePins.map(t=>t.precision+": "+(t.label||t.from+(t.through?" → "+t.through:""))).join(" | "));}
  }
  if(isPyramidKind(kind)){
    const parsed=parsePyramid(kind,e.data);
    if(parsed){const d=parsed.data;for(const p of d.pins){const role=d.supporting.includes(p.id)?"Supporting":d.contradicting.includes(p.id)?"Contradicting":d.gaps.includes(p.id)?"Gap":parsed.kind==="POP_DETECTION"?"Detection target":"Test evidence";add("Pinned "+role,p.label+" · "+p.type+" · r"+p.revision+" · "+(p.version??"No version"));}
      if(parsed.kind!=="POP_DETECTION")for(const p of parsed.data.recordPins)add("Pinned detection",p.title+" · r"+p.revision);}
  }
  if(kind==="INTRUSION_LINK"){const p=storedIntrusionLink.safeParse(e.data);if(p.success){for(const r of p.data.recordPins)add("Pinned "+r.kind,r.title+" · r"+r.revision);for(const r of p.data.pins)add("Pinned link evidence",r.label+" · r"+r.revision);}review="UNKNOWN";}
  return {id:e.id,kind,title:getTitle(e,kind,basis),revision:e.revision,state:stringOrNull(e.data[stateKey[kind]??""]),details,review};
}

type EdgeSpec = [VisualEdge["role"],unknown];
function storedLinks(e:AnalysisEntry):EdgeSpec[] {
  const d=e.data;
  switch(e.kind) {
    case "IDEA": return [["LINKED_MATERIAL",d.material],["RELATED_IDEA",d.related]];
    case "ASSUMPTION": return [["SUPPORTING",d.supporting],["CONTRADICTING",d.contradicting]];
    case "CONVERSION": return [["CONVERTED_FROM",[d.originId]]];
    case "FINDING": return [["SUPPORTING",d.supporting],["CONTRADICTING",d.contradicting],["RELATED_OBJECT",d.objects]];
    case "QIC_SCOPE": return [["SCOPE_MATERIAL",d.material]];
    case "QIC_DIMENSION": return [["LINKED_MATERIAL",d.material]];
    case "ACH_EVIDENCE": return [["EVIDENCE_BASIS",d.material]];
    case "ACH_CELL": return [["ACH_EVIDENCE",[d.evidenceId]],["ACH_MEMBERSHIP",[d.memberId]]];
    case "SIGNPOST": return [["MONITORING_MATERIAL",d.monitoring]];
    case "OBSERVATION": return [["OBSERVES_SIGNPOST",[d.signpostId]],["LINKED_MATERIAL",d.material]];
    case "DM_EVENT": return [["SUPPORTING",d.supporting],["CONTRADICTING",d.contradicting],["LINKED_MATERIAL",d.gaps]];
    case "DM_FEATURE": return [["DM_EVENT_MEMBER",[d.eventId]],["LINKED_MATERIAL",[d.canonicalId,...ids(d.gaps)]],["SUPPORTING",d.supporting],["CONTRADICTING",d.contradicting]];
    case "DM_RELATION":return [[d.decision==="ACCEPTED"?"DM_RELATION_ENDPOINT":"DM_CANDIDATE_ENDPOINT",[d.fromEventId,d.toEventId]],["DM_THREAD_CONTEXT",[d.threadId]],["LINKED_MATERIAL",[d.anchorId,...ids(d.gaps)]],["SUPPORTING",d.supporting],["CONTRADICTING",d.contradicting]];
    case "DM_THREAD":case "DM_GROUP":return [["SUPPORTING",d.supporting],["CONTRADICTING",d.contradicting],["LINKED_MATERIAL",d.gaps]];
    case "DM_MEMBERSHIP":return [["DM_EVENT_MEMBER",[d.eventId]],["DM_MEMBERSHIP_CONTAINER",[d.containerId]],["SUPPORTING",d.supporting],["CONTRADICTING",d.contradicting],["LINKED_MATERIAL",d.gaps]];
    case "CKC_PHASE_ASSESSMENT":case "CKC_ACTIVITY":case "CKC_CONTROL":return [["SUPPORTING",d.supporting],["CONTRADICTING",d.contradicting],["LINKED_MATERIAL",d.gaps],["CKC_CONTEXT",d.context],["CKC_TELEMETRY",d.telemetryEvidence],["CKC_TEST_EVIDENCE",d.testEvidence]];
    case "POP_DETECTION":return [["POP_TARGET",[d.targetId]],["SUPPORTING",d.supporting],["CONTRADICTING",d.contradicting],["LINKED_MATERIAL",d.gaps]];
    case "POP_COVERAGE_REVIEW":case "POP_PRIORITY":return [["POP_ASSESSMENT",[d.detectionId]],["SUPPORTING",d.supporting],["CONTRADICTING",d.contradicting],["LINKED_MATERIAL",d.gaps],["POP_TEST_EVIDENCE",d.testEvidence]];
    case "INTRUSION_LINK":return [["INTRUSION_PHASE",[d.phaseId]],["SUPPORTING",d.supporting]];
    case "FEEDBACK": return [["FEEDBACK_ORIGIN",[d.originId]]];
    default:return [];
  }
}
function allowedTarget(role:VisualEdge["role"],target:VisualKind) {
  switch(role) {
    case "LINKED_MATERIAL":case "SCOPE_MATERIAL":case "MONITORING_MATERIAL":case "CKC_CONTEXT":case "CKC_TELEMETRY":case "CKC_TEST_EVIDENCE":case "POP_TARGET":case "POP_TEST_EVIDENCE":case "SUPPORTING":case "CONTRADICTING":return target==="MATERIAL";
    case "EVIDENCE_BASIS":return target==="MATERIAL"||target==="FINDING";
    case "RELATED_IDEA":case "CONVERTED_FROM":return target==="IDEA";
    case "ACH_EVIDENCE":return target==="ACH_EVIDENCE";
    case "ACH_MEMBERSHIP":return target==="ACH_HYPOTHESIS";
    case "OBSERVES_SIGNPOST":return target==="SIGNPOST";
    case "DM_EVENT_MEMBER":case "DM_RELATION_ENDPOINT":case "DM_CANDIDATE_ENDPOINT":return target==="DM_EVENT";
    case "DM_MEMBERSHIP_CONTAINER":return target==="DM_THREAD"||target==="DM_GROUP";
    case "DM_THREAD_CONTEXT":return target==="DM_THREAD";
    case "INTRUSION_PHASE":return target==="CKC_PHASE_ASSESSMENT";
    case "POP_ASSESSMENT":return target==="POP_DETECTION";
    case "RELATED_OBJECT":return ["IDEA","ASSUMPTION","QIC_DIMENSION","ACH_EVIDENCE","SIGNPOST","OBSERVATION"].includes(target);
    case "FEEDBACK_ORIGIN":return ["FINDING","IDEA","ASSUMPTION","QIC_DIMENSION","ACH_EVIDENCE","SIGNPOST","OBSERVATION","DM_EVENT","DM_FEATURE","DM_RELATION","DM_THREAD","DM_GROUP","DM_MEMBERSHIP","CKC_PHASE_ASSESSMENT","CKC_ACTIVITY","CKC_CONTROL","POP_DETECTION","POP_COVERAGE_REVIEW","POP_PRIORITY","INTRUSION_LINK","MATERIAL"].includes(target);
  }
}

// Input is the already-authorized session read, never a client-provided snapshot.
// The output is deterministic for the same records, dependencies and revision.
export function projectSession(session:AnalysisSession,entries:readonly AnalysisEntry[],current:ReadonlyMap<string,Material|null>|null,warnings:ReadonlySet<string>=new Set(),methodWarningsUnavailable=false):VisualState {
  const unavailable:VisualState={status:"unavailable",message:"Visual projection unavailable. Existing records remain accessible."};
  if(entries.length>600) return unavailable;
  const unique=new Map<string,AnalysisEntry>();
  for(const entry of entries) {
    if(entry.session_id!==session.id) return unavailable;
    if(entry.archived) continue;
    const duplicate=unique.get(entry.id);
    if(duplicate&&canonicalJson(duplicate)!==canonicalJson(entry)) return unavailable;
    unique.set(entry.id,entry);
  }
  const active=[...unique.values()].sort((a,b)=>cmp(a.kind,b.kind)||cmp(a.id,b.id));
  const records:VisualRecord[]=[];
  for(const e of active) {
    const kind=recordKind.safeParse(e.kind);
    if(!kind.success || ((methods[session.method]?.foundationOnly||session.method==="DM"||session.method==="CKC"||session.method==="POP"||e.kind.startsWith("DM_")||isKillChainKind(e.kind)||isPyramidKind(e.kind)||e.kind==="INTRUSION_LINK") && !methodAllowsEntry(session.method,e.kind))) return unavailable;
    if(e.kind==="DM_EVENT"&&!diamondStoredEvent.safeParse(e.data).success||e.kind==="DM_FEATURE"&&!diamondStoredFeature.safeParse(e.data).success)return unavailable;
    if(isNetworkKind(e.kind)&&!parseNetwork(e.kind,e.data))return unavailable;
    if(isKillChainKind(e.kind)&&!parseKillChain(e.kind,e.data))return unavailable;
    if(isPyramidKind(e.kind)&&!parsePyramid(e.kind,e.data))return unavailable;
    if(e.kind==="INTRUSION_LINK"){const p=storedIntrusionLink.safeParse(e.data);if(!p.success||p.data.recordPins[0].sessionId!==session.id)return unavailable;}
    records.push(projectRecord(e,kind.data,current,warnings,methodWarningsUnavailable));
  }
  const byId=new Map(records.map(r=>[r.id,r]));
  for(const e of active.filter(e=>e.kind==="DM_EVENT"||e.kind==="DM_FEATURE")){
    const row=byId.get(e.id)!;
    const parsed=e.kind==="DM_EVENT"?diamondStoredEvent.safeParse(e.data):diamondStoredFeature.safeParse(e.data);
    if(!parsed.success)return unavailable;
    const pins=parsed.data.pins;
    if(pins.some(p=>unique.get(p.id)?.revision!==p.revision||byId.get(p.id)?.review==="REQUIRED"||Boolean(current?.get(p.id)&&current.get(p.id)?.availability!=="AVAILABLE")))row.review="REQUIRED";
    else if(pins.some(p=>byId.get(p.id)?.review==="UNKNOWN")||e.kind==="DM_FEATURE"&&e.data.hypothesisId)row.review="UNKNOWN";
    else if(pins.length&&row.review==="NOT_APPLICABLE")row.review="NO_CHANGE_RECORDED";
  }
  for(const e of active.filter(e=>isNetworkKind(e.kind))){const parsed=parseNetwork(e.kind,e.data);if(!parsed)return unavailable;const row=byId.get(e.id)!;const pins=parsed.data.pins,recordPins=[...parsed.data.recordPins,...(parsed.kind==="DM_RELATION"?parsed.data.witnessPins:[])];
    if(pins.some(p=>unique.get(p.id)?.revision!==p.revision||byId.get(p.id)?.review==="REQUIRED"||Boolean(current?.get(p.id)&&current.get(p.id)?.availability!=="AVAILABLE"))||recordPins.some(p=>unique.get(p.id)?.revision!==p.revision||byId.get(p.id)?.review==="REQUIRED"))row.review="REQUIRED";
    else if(pins.some(p=>byId.get(p.id)?.review==="UNKNOWN")||recordPins.some(p=>byId.get(p.id)?.review==="UNKNOWN"))row.review="UNKNOWN";
    else if((pins.length||recordPins.length)&&row.review==="NOT_APPLICABLE")row.review="NO_CHANGE_RECORDED";
  }
  for(const e of active.filter(e=>isKillChainKind(e.kind))){const parsed=parseKillChain(e.kind,e.data);if(!parsed)return unavailable;const row=byId.get(e.id)!;const pins=parsed.data.pins;
    if(pins.some(p=>unique.get(p.id)?.revision!==p.revision||byId.get(p.id)?.review==="REQUIRED"||Boolean(current?.get(p.id)&&current.get(p.id)?.availability!=="AVAILABLE")))row.review="REQUIRED";
    else if(pins.some(p=>byId.get(p.id)?.review==="UNKNOWN"))row.review="UNKNOWN";
    else if(pins.length&&row.review==="NOT_APPLICABLE")row.review="NO_CHANGE_RECORDED";
  }
  // Parent review is computed before child review, regardless of record ordering.
  for(const e of [...active.filter(e=>e.kind==="POP_DETECTION"),...active.filter(e=>e.kind==="POP_COVERAGE_REVIEW"||e.kind==="POP_PRIORITY")]){const parsed=parsePyramid(e.kind,e.data);if(!parsed)return unavailable;const row=byId.get(e.id)!;const pins=parsed.data.pins,parents=parsed.kind==="POP_DETECTION"?[]:parsed.data.recordPins;
    if(pins.some(p=>unique.get(p.id)?.revision!==p.revision||byId.get(p.id)?.review==="REQUIRED"||Boolean(current?.get(p.id)&&current.get(p.id)?.availability!=="AVAILABLE"))||parents.some(p=>unique.get(p.id)?.revision!==p.revision||byId.get(p.id)?.review==="REQUIRED"))row.review="REQUIRED";
    else if(row.review!=="REQUIRED"&&(pins.some(p=>byId.get(p.id)?.review==="UNKNOWN")||parents.some(p=>byId.get(p.id)?.review==="UNKNOWN")))row.review="UNKNOWN";
    else if((pins.length||parents.length)&&row.review==="NOT_APPLICABLE")row.review="NO_CHANGE_RECORDED";
  }
  for(const e of active.filter(e=>e.kind==="INTRUSION_LINK")){const p=storedIntrusionLink.parse(e.data),r=byId.get(e.id)!;if(unique.get(p.phaseId)?.revision!==p.expectedPhaseRevision||byId.get(p.phaseId)?.review==="REQUIRED"||p.pins.some(x=>unique.get(x.id)?.revision!==x.revision||byId.get(x.id)?.review==="REQUIRED"))r.review="REQUIRED";}
  const edges=new Map<string,VisualEdge>();
  const unresolved=new Set<string>();
  for(const e of active) for(const [role,targets] of storedLinks(e)) for(const to of ids(targets)) {
    const key=e.id+"|"+role+"|"+to;
    const target=byId.get(to);
    if(!target||!allowedTarget(role,target.kind)||to===e.id) {unresolved.add(key);continue;}
    edges.set(key,{from:e.id,to,role});
  }
  const groups=kinds.flatMap(kind=>{
    const recordIds=records.filter(r=>r.kind===kind).map(r=>r.id);
    return recordIds.length?[{kind,recordIds}]:[];
  });
  // A bounded projection does not replace the complete stored references. Retain up to 24 outgoing links per entry and disclose the exact omitted count.
  const perOrigin=new Map<string,number>();
  const projectedEdges=[...edges.entries()].sort(([a],[b])=>cmp(a,b)).flatMap(([,e])=>{
    const count=perOrigin.get(e.from)??0;
    if(count>=24)return [];
    perOrigin.set(e.from,count+1);
    return [e];
  });
  const omittedLinks=edges.size-projectedEdges.length;
  const nodes=records.map(r=>({id:r.id,kind:r.kind,title:r.title.slice(0,160),revision:r.revision,state:r.state,review:r.review}));
  const meta={
    schemaVersion:1 as const,method:session.method,projectId:session.project_id,sessionId:session.id,sourceRevision:session.revision,
    sourceUpdatedAt:session.updated_at,title:session.title,question:session.question,scope:session.scope,
    limitations:[...(session.limitations?[session.limitations]:[]),
      "Counts describe active session records, not independent evidence, truth or analytical confidence.",
      "Only explicit within-session references are edges; external dependencies are inspected through existing records.",
      ...(current===null?["Current material provenance unavailable."]:[]),
      ...(methodWarningsUnavailable?["Some method dependency checks are unavailable."]:[]),
      ...(unresolved.size?["Some stored references do not resolve to an active record in this projection."]:[]),
      ...(omittedLinks?["Relationship projection is bounded to 24 outgoing links per record; additional references remain in the canonical records."]:[])],
  };
  const board=visualProjectionSchema.safeParse({...meta,visualizationType:"RECORD_GROUPS",data:{records,groups}});
  const graph=visualProjectionSchema.safeParse({...meta,visualizationType:"EXPLICIT_RELATIONSHIPS",data:{nodes,edges:projectedEdges,unresolvedLinks:unresolved.size,omittedLinks}});
  if(!board.success||!graph.success||board.data.visualizationType!=="RECORD_GROUPS"||graph.data.visualizationType!=="EXPLICIT_RELATIONSHIPS") return unavailable;
  return {status:records.length?"ready":"empty",groups:board.data,relationships:graph.data};
}

export function filterRecords(records:readonly VisualRecord[],query:string,kind:string) {
  const term=query.trim().toLowerCase();
  return records.filter(r=>(!kind||r.kind===kind)&&(!term||[r.title,r.kind,r.state??"",...r.details.map(d=>d.value)].some(v=>v.toLowerCase().includes(term))));
}

// Bounded, deterministic neighborhood. Never create an edge to a hidden node.
export function graphNeighborhood(graph:RelationshipProjection,visibleIds:ReadonlySet<string>,selected:string|null,limit=48) {
  const bound=Math.max(1,Math.min(60,Math.floor(limit)));
  const visible=graph.data.nodes.filter(n=>visibleIds.has(n.id));
  const edges=graph.data.edges.filter(e=>visibleIds.has(e.from)&&visibleIds.has(e.to));
  const focus=selected&&visibleIds.has(selected)?selected:null;
  const neighbors=new Set<string>();
  if(focus) for(const e of edges) {
    if(e.from===focus) neighbors.add(e.to);
    if(e.to===focus) neighbors.add(e.from);
  }
  const ordered=focus?[...visible.filter(n=>n.id===focus),...visible.filter(n=>neighbors.has(n.id)&&n.id!==focus)]:visible;
  const nodes=ordered.slice(0,bound);
  const shown=new Set(nodes.map(n=>n.id));
  const scopedEdges=edges.filter(e=>shown.has(e.from)&&shown.has(e.to));
  if(focus)scopedEdges.sort((a,b)=>Number(b.from===focus||b.to===focus)-Number(a.from===focus||a.to===focus));
  // Bound rendered edges independently of node count. Keep the validated projection.
  return {nodes,edges:scopedEdges.slice(0,120),omittedEdges:Math.max(0,scopedEdges.length-120),visibleCount:visible.length,omitted:visible.length-nodes.length,focused:Boolean(focus)};
}
