// PREVIEW-3.3G future CTM importer contract. Not an import/export endpoint.
// Immutable historical values and frozen payloads are never rewritten to remap IDs.
import {z} from "zod";
import {methodAllowsEntry,intrusionMethodCodes} from "../registry";
import {entrySchemas,materialTypes,type AnalysisEntry} from "./schema";
import {diamondStoredEvent,diamondStoredFeature,diamondPinSet} from "./diamond";
import {parseNetwork} from "./diamond-network";
import {parseKillChain} from "./kill-chain";
import {parsePyramid} from "./pyramid";
import {storedIntrusionLink} from "./intrusion-link";
import {historyBundleSchema,type HistoryBundle} from "./visual/history-model";
import {analyticalOutputSchema,type AnalyticalOutput} from "./visual/output-model";
import {stableJson} from "./visual/judgment-projection";
const uuid=z.uuid(),revision=z.number().int().positive();
const model=z.enum(intrusionMethodCodes);
const canonical=z.enum(materialTypes);
const obj=(v:unknown):Record<string,unknown>=>{if(!v||typeof v!=="object"||Array.isArray(v))throw Error("Invalid portable object");return v as Record<string,unknown>;};
const refSchema=z.strictObject({path:z.string().min(1).max(400),namespace:z.string().min(1).max(80),id:uuid,revision:revision.optional()});
export type PortableReference=z.infer<typeof refSchema>;
const portableReference=(path:string,namespace:string,id:unknown,r?:unknown):PortableReference=>refSchema.parse({path,namespace,id,...(r===undefined?{}:{revision:r})});
function checkRecord(method:z.infer<typeof model>,e:AnalysisEntry){
 if(!methodAllowsEntry(method,e.kind))throw Error("Unsupported entry kind "+e.kind);
 if(e.kind==="DM_EVENT"){diamondStoredEvent.parse(e.data);return;}
 if(e.kind==="DM_FEATURE"){diamondStoredFeature.parse(e.data);return;}
 if(e.kind.startsWith("DM_")){if(!parseNetwork(e.kind,e.data))throw Error("Unsupported Diamond payload");return;}
 if(e.kind.startsWith("CKC_")){if(!parseKillChain(e.kind,e.data))throw Error("Unsupported Kill Chain payload");return;}
 if(e.kind.startsWith("POP_")){if(!parsePyramid(e.kind,e.data))throw Error("Unsupported Pyramid payload");return;}
 if(e.kind==="INTRUSION_LINK"){storedIntrusionLink.parse(e.data);return;}
 const d=e.data;
 if(e.kind==="MATERIAL"){const {basis,...input}=d;entrySchemas.MATERIAL.parse(input);if(obj(basis).id!==d.recordId||obj(basis).type!==d.type)throw Error("Mismatched material identity");return;}
 if(e.kind==="FEEDBACK"){const {basis,...input}=d;entrySchemas.FEEDBACK.parse({...input,description:""});if(obj(basis).id!==d.recordId||obj(basis).type!==d.type)throw Error("Mismatched feedback identity");return;}
 if(e.kind==="RELATION"){const {targetRevision,...input}=d;entrySchemas.RELATION.parse(input);revision.parse(targetRevision);return;}
 if(e.kind==="FINDING"){entrySchemas.FINDING.parse(d);return;}
 throw Error("Unsupported shared record");
}
export function historyReferences(input:HistoryBundle):PortableReference[]{
 const b=historyBundleSchema.parse(input);if(b.kind!=="SESSION")throw Error("Expected intrusion session");
 const m=model.parse(b.session.method),refs:PortableReference[]=[];
 const add=(path:string,ns:string,id:unknown,r?:unknown)=>{if(id===null||id===undefined)return;refs.push(portableReference(path,ns,id,r));};
 const arr=(path:string,ns:string,v:unknown)=>{if(Array.isArray(v))v.forEach((id,i)=>add(path+"/"+i,ns,id));};
 const material=(path:string,v:unknown)=>{
  const d=obj(v);add(path+"/id",canonical.parse(d.type),d.id);
  for(const [key,ns,review] of [["source","SOURCE","SOURCE_REVIEW"],["annotation","ANNOTATION","ANNOTATION_REVIEW"],["assertion","SOURCE_CLAIM_ASSERTION","ASSERTION_REVIEW"]]){
   if(d[key]){const q=obj(d[key]);add(path+"/"+key+"/id",ns,q.id);add(path+"/"+key+"/reviewId",review,q.reviewId);if(key==="assertion")add(path+"/"+key+"/claimId","SOURCE_CLAIM",q.claimId);}
  }
  if(Array.isArray(d.lineage))d.lineage.forEach((v,i)=>{if(!Array.isArray(v)||v.length!==2)throw Error("Invalid lineage");add(path+"/lineage/"+i+"/0","ASSERTION_LINEAGE",v[0]);});
  if(d.attack){const a=obj(d.attack);add(path+"/attack/techniqueId","MITRE",a.techniqueId);add(path+"/attack/assessmentId","BEHAVIOR_ASSESSMENT",a.assessmentId);add(path+"/attack/assessmentReviewId","BEHAVIOR_REVIEW",a.assessmentReviewId);arr(path+"/attack/supporting","ANNOTATION",a.supporting);arr(path+"/attack/contradicting","ANNOTATION",a.contradicting);if(Array.isArray(a.mappings))a.mappings.forEach((v,i)=>add(path+"/attack/mappings/"+i+"/annotationId","ANNOTATION",obj(v).annotationId));}
 };
 add("/session/project_id","PROJECT",b.session.project_id);add("/session/id","SESSION",b.session.id,b.revision);add("/session/question_id","QUESTION",b.session.question_id);
 for(const [i,e] of b.entries.entries()){
  checkRecord(m,e);const p="/entries/"+i,d=e.data,k=p+"/data";
  add(p+"/id","ENTRY",e.id,e.revision);add(p+"/project_id","PROJECT",e.project_id);add(p+"/session_id","SESSION",e.session_id);
  for(const key of ["supporting","contradicting","gaps","context","telemetryEvidence","testEvidence","objects"])arr(k+"/"+key,"ENTRY",d[key]);
  for(const key of ["eventId","canonicalId","fromEventId","toEventId","anchorId","threadId","containerId","phaseId","targetId","detectionId","originId"])add(k+"/"+key,"ENTRY",d[key]);
  add(k+"/sessionId","SESSION",d.sessionId,d.targetRevision);add(k+"/targetSessionId","SESSION",d.targetSessionId);add(k+"/hypothesisId","HYPOTHESIS",d.hypothesisId);add(k+"/gapId","INFORMATION_GAP",d.gapId);
  if(e.kind==="MATERIAL"||e.kind==="FEEDBACK"){add(k+"/recordId",canonical.parse(d.type),d.recordId);material(k+"/basis",d.basis);}
  if(d.pins!==undefined)for(const [j,pin] of diamondPinSet.parse(d.pins).entries()){
   const q=k+"/pins/"+j;add(q+"/id","ENTRY",pin.id,pin.revision);add(q+"/recordId",canonical.parse(pin.type),pin.recordId);
   for(const [key,ns,v] of [["sourceReview","SOURCE_REVIEW",pin.sourceReview],["annotationReview","ANNOTATION_REVIEW",pin.annotationReview],["assertionReview","ASSERTION_REVIEW",pin.assertionReview],["behaviorReview","BEHAVIOR_REVIEW",pin.behaviorReview]] as const)add(q+"/"+key,ns,v);
  }
  for(const name of ["recordPins","witnessPins","timelinePins"]){const list=d[name];if(!Array.isArray(list))continue;list.forEach((item,j)=>{const q=k+"/"+name+"/"+j,v=obj(item);add(q+"/id","ENTRY",v.id,v.revision);add(q+"/sessionId","SESSION",v.sessionId);add(q+"/eventId","ENTRY",v.eventId);if(name==="timelinePins")add(q+"/recordId","TIMELINE_EVENT",v.recordId);});}
  if(d.hypothesis){const h=obj(d.hypothesis);add(k+"/hypothesis/id","HYPOTHESIS",h.id,h.revision);add(k+"/hypothesis/version","HYPOTHESIS_VERSION",h.version);}
 }
 if(new Set(refs.map(r=>r.path)).size!==refs.length)throw Error("Duplicate reference path");
 return refs.sort((a,b)=>a.path.localeCompare(b.path));
}
export type IntrusionPortableSnapshot={contract:"citem.ctm.intrusion-reference.v1";modelVersion:1;history:HistoryBundle;references:PortableReference[]};
export function portableSnapshot(history:HistoryBundle):IntrusionPortableSnapshot{
 return {contract:"citem.ctm.intrusion-reference.v1",modelVersion:1,history:historyBundleSchema.parse(history),references:historyReferences(history)};
}
export function validatePortableSnapshot(raw:unknown):IntrusionPortableSnapshot{
 const d=z.strictObject({contract:z.literal("citem.ctm.intrusion-reference.v1"),modelVersion:z.literal(1),history:historyBundleSchema,references:z.array(refSchema).max(50000)}).parse(raw);
 if(stableJson(d.references)!==stableJson(historyReferences(d.history)))throw Error("Incomplete or inconsistent CTM references");
 return d;
}
export type IdMapping={namespace:string;sourceId:string;destinationId:string};
export function resolveReferenceMapping(snapshot:IntrusionPortableSnapshot,mappings:readonly IdMapping[]){
 const validated=validatePortableSnapshot(snapshot),source=new Map<string,string>(),destination=new Set<string>();
 for(const m of mappings){const s=z.strictObject({namespace:z.string().min(1).max(80),sourceId:uuid,destinationId:uuid}).parse(m),key=s.namespace+":"+s.sourceId,dest=s.namespace+":"+s.destinationId;if(source.has(key)||destination.has(dest))throw Error("Ambiguous CTM identity mapping");source.set(key,s.destinationId);destination.add(dest);}
 return validated.references.map(r=>{const target=source.get(r.namespace+":"+r.id);if(!target)throw Error("Unresolved CTM reference: "+r.namespace+" "+r.path);return {...r,destinationId:target};});
}
// Frozen payload is an immutable artifact; map only the authoritative outer source reference.
export function portableFrozenReference(raw:unknown){
 const d=z.strictObject({projectId:uuid,sessionId:uuid,sourceRevision:revision,sourceToken:z.string().regex(/^[a-f0-9]{64}$/),fingerprint:z.string().regex(/^[a-f0-9]{64}$/),rendererVersion:z.union([z.literal(1),z.literal(2)]),payload:analyticalOutputSchema}).parse(raw);
 if(d.payload.captureMode!=="FROZEN"||!model.safeParse(d.payload.source.method).success||d.payload.source.revision!==d.sourceRevision||(d.payload.rendererVersion??1)!==d.rendererVersion)throw Error("Unsupported frozen artifact");
 return {...d,payload:d.payload as AnalyticalOutput,references:[portableReference("/projectId","PROJECT",d.projectId),portableReference("/sessionId","SESSION",d.sessionId,d.sourceRevision),portableReference("/payload/outputId","FROZEN_OUTPUT",d.payload.outputId)]};
}
