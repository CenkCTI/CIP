import {z} from "zod";
import {methodCodes,statuses,type AnalysisSession} from "../schema";
import {judgmentSchema,judgmentStatuses,confidenceLevels,type Judgment,type JudgmentBasis} from "../judgments";
import {projectSession} from "./projection";
import {intrusionCandidates} from "./intrusion-output";
import {stableJson,projectJudgment} from "./judgment-projection";
import {snapshotSchema,families,qualityFamilies,total} from "./qic-projection";
import {criticalities,assumptionStatuses} from "../brainstorm";
import {symbols,type Consistency} from "./ach-projection";
import {buildOutput,selectOutputRows,appearances,type Candidate,type OutputSource,type OutputRow,type OutputField,type OutputSettings} from "./output-model";
const uuid=z.uuid(),revision=z.number().int().min(1).max(10000),token=z.string().regex(/^[0-9a-f]{64}$/),stamp=z.string().min(1).max(100);
const session=z.object({id:uuid,project_id:uuid,method:z.enum(methodCodes),title:z.string().min(1).max(160),question:z.string().max(2000),question_id:uuid.nullable(),objective:z.string().max(2000),scope:z.string().max(3000),limitations:z.string().max(3000),status:z.enum(statuses),review_on:z.string().nullable(),revision,updated_at:stamp});
const entry=z.object({id:uuid,project_id:uuid,session_id:uuid,kind:z.string(),archived:z.boolean(),revision,data:z.record(z.string(),z.unknown()),updated_at:stamp});
const judgment=z.object({id:uuid,project_id:uuid,judgment_id:uuid,revision,title:z.string().max(160),confidence:z.enum(confidenceLevels).nullable(),status:z.enum(judgmentStatuses),question_id:uuid.nullable(),data:judgmentSchema,saved_at:stamp,reviewed_at:stamp.nullable()});
const basis=z.object({id:uuid,project_id:uuid,judgment_id:uuid,version_id:uuid,role:z.string(),record_id:uuid,binding:z.object({id:uuid,label:z.string(),type:z.string()}).passthrough()});
const common={schemaVersion:z.literal(1),revision,savedAt:stamp,token};
export const historyBundleSchema=z.discriminatedUnion("kind",[z.object({...common,kind:z.literal("SESSION"),session,entries:z.array(entry).max(600)}),z.object({...common,kind:z.literal("JUDGMENT"),judgment,basis:z.array(basis).max(180)})]).superRefine((b,ctx)=>{
 const invalid=b.kind==="SESSION"?b.session.revision!==b.revision||new Set(b.entries.map(e=>e.id)).size!==b.entries.length||b.entries.some(e=>e.project_id!==b.session.project_id||e.session_id!==b.session.id||e.revision>b.revision):b.judgment.revision!==b.revision||new Set(b.basis.map(e=>e.id)).size!==b.basis.length||b.basis.some(e=>e.project_id!==b.judgment.project_id||e.judgment_id!==b.judgment.judgment_id||e.version_id!==b.judgment.id);
 if(invalid)ctx.addIssue({code:"custom",message:"Historical identity mismatch"});
});
export type HistoryBundle=z.infer<typeof historyBundleSchema>;
const str=(v:unknown)=>typeof v==="string"?v:typeof v==="number"||typeof v==="boolean"?String(v):"Not captured";
const fields=(v:Record<string,unknown>):OutputField[]=>Object.entries(v).map(([label,value])=>({label,value:str(value)}));
const field=(label:string,value:unknown)=>({label,value:str(value)});
const object=(v:unknown):Record<string,unknown>|null=>v&&typeof v==="object"&&!Array.isArray(v)?v as Record<string,unknown>:null;
const pin=(v:unknown):OutputField[]=>{
 const m=object(v);if(!m)return [field("Pinned material","Unavailable at this revision")];
 const out=fields({"Pinned label":m.label,"Pinned type":m.type,"Pinned version":m.version,"Pinned availability":m.availability,"Pinned status":m.status});
 for(const k of ["source","annotation","assertion","attack"]){const q=object(m[k]);if(q)out.push(...fields({[k+" grade"]:q.grade,[k+" review"]:q.reviewId??q.assessmentReviewId,[k+" stale"]:q.stale,[k+" assessment revision"]:q.assessmentRevision}));}
 return out;
};
const row=(key:string,title:string,group:string,fs:OutputField[],deps:OutputField[]=[],extra:Partial<OutputRow>={}):OutputRow=>({key,title,group,review:"UNKNOWN",fields:fs,dependencies:deps,...extra});
const candidate=(id:string,title:string,layout:Candidate["layout"],rows:OutputRow[],legend:string[],limitations:string[]=[]):Candidate=>({id,title,layout,rows,legend,limitations,filters:[]});
const historicLegend=["Exact saved revision records; archived records explicitly labeled. Current dependency and review status were not reconstructed."];
export function historicalSource(input:HistoryBundle):OutputSource|null{try{return historicalSourceUnsafe(input);}catch{return null;}}
function historicalSourceUnsafe(input:HistoryBundle):OutputSource|null{
 const parsed=historyBundleSchema.safeParse(input);if(!parsed.success)return null;const b=parsed.data;
 if(b.kind==="JUDGMENT"){
  const j={...b.judgment,saved_by:""} as Judgment;
  const projected=projectJudgment(j,j,b.basis as JudgmentBasis[],[],0,null);if(projected.status!=="ready")return null;
  const basisRows=projected.basis.map(x=>row(x.key,x.pinned.label,x.role,fields({Role:x.role,Type:x.pinned.type,"Pinned revision":x.pinned.revision,"Pinned version":x.pinned.version,"Pinned timestamp":x.pinned.updatedAt}),x.pinned.material?pin(x.pinned.material):[],{relation:{from:j.title,role:x.role,to:x.pinned.label}}));
  const summary=row("judgment",j.title,j.status,fields({Statement:j.data.statement,Confidence:j.confidence,"Confidence rationale":j.data.confidenceRationale,Alternatives:j.data.alternatives,Limitations:j.data.limitations,Implications:j.data.implications,"Change conditions":j.data.changeConditions,"Change rationale":j.data.changeRationale}),basisRows.map(r=>field(r.group,r.title)));
  return {method:"JUDGMENT",title:j.title,question:j.data.question,scope:"Exact saved judgment revision "+j.revision,revision:j.revision,updatedAt:b.savedAt,limitations:[j.data.limitations,"Only saved direct basis bindings are reconstructed. Nested historical session state and uncaptured dependencies are unavailable."],warnings:["Historical saved judgment, not a live dependency assessment."],candidates:[candidate("judgment-summary","Historical Key Judgment Summary","CARDS",[summary],historicLegend),candidate("judgment-basis","Historical Argument Map","RELATIONSHIPS",basisRows,historicLegend)]};
 }
 const s=b.session as AnalysisSession,active=b.entries.filter(e=>!e.archived),p=projectSession(s,active,null,new Set(),true);
 if(p.status==="unavailable")return null;
 const byId=new Map(b.entries.map(e=>[e.id,e]));
 const activeProjection=new Map(p.groups.data.records.map(r=>[r.id,r]));
 const depRefs=(ids:unknown)=>Array.isArray(ids)?ids.flatMap(id=>{const x=byId.get(String(id));return x?[field("Linked "+x.kind,x.data.statement??x.data.title??object(x.data.basis)?.label??x.kind),field("Linked saved revision",x.revision),field("Linked archived",x.archived),...(x.data.basis?pin(x.data.basis):[])]:[field("Linked dependency","Unavailable at this revision")];}):[];
 const baseRows=b.entries.map(e=>{
  // The generic shared projection validates allowed kinds and known display fields. Archived records
  // are rendered individually without inventing links to active records.
  const projected=e.archived?projectSession(s,[{...e,archived:false}],null,new Set(),true):p;
  if(projected.status==="unavailable")throw Error("Historical record projection unavailable");
  const x=e.archived?projected.groups.data.records[0]:activeProjection.get(e.id);if(!x)throw Error("Historical record missing");
  const extra=fields({"Saved lifecycle":e.archived?"ARCHIVED":"ACTIVE","Saved entry revision":e.revision,"Saved at":e.updated_at,State:x.state});
  const deps=[...["hypothesisVersion","assumptionRevision","sessionRevision","targetRevision","originRevision","scopeRevision","signpostRevision","evidenceRevision","materialToken","monitoringToken"].filter(k=>e.data[k]!==undefined).map(k=>field("Pinned "+k,e.data[k])),...(e.data.basis?pin(e.data.basis):[]),...depRefs(e.data.material),...depRefs(e.data.supporting),...depRefs(e.data.contradicting),...depRefs(e.data.monitoring)];
  // Diamond assessments carry their own compact, immutable material-version pins.
  // Do not substitute newer material data for a saved assessment's basis.
  if(e.kind.startsWith("DM_")||e.kind.startsWith("CKC_")||e.kind.startsWith("POP_")||e.kind==="INTRUSION_LINK") {
    deps.length=0;
    for(const v of Array.isArray(e.data.pins)?e.data.pins:[]){const d=object(v);if(d)deps.push(...fields({"Pinned label":d.label,"Pinned type":d.type,"Pinned entry revision":d.revision,"Pinned version":d.version,"Pinned source grade":d.sourceGrade,"Pinned source review":d.sourceReview,"Pinned annotation grade":d.annotationGrade,"Pinned annotation review":d.annotationReview,"Pinned assertion grade":d.assertionGrade,"Pinned assertion review":d.assertionReview}));}
    for(const v of Array.isArray(e.data.recordPins)?e.data.recordPins:[]){const d=object(v);if(d)deps.push(...fields({"Pinned record title":d.title,"Pinned record kind":d.kind,"Pinned record revision":d.revision}));}
    for(const v of Array.isArray(e.data.witnessPins)?e.data.witnessPins:[]){const d=object(v);if(d)deps.push(...fields({"Pinned witness title":d.title,"Pinned witness kind":d.kind,"Pinned witness revision":d.revision}));}
    for(const v of Array.isArray(e.data.timelinePins)?e.data.timelinePins:[]){const d=object(v);if(d)deps.push(...fields({"Pinned timeline from":d.from,"Pinned timeline through":d.through,"Pinned timeline precision":d.precision,"Pinned timeline label":d.label}));}
    const h=object(e.data.hypothesis);if(h)deps.push(...fields({"Pinned hypothesis":h.title,"Pinned hypothesis revision":h.revision}));
  }
  return row(e.id,x.title,e.kind,extra.concat(x.details.filter(d=>!d.label.startsWith("Current")&&!["originId","targetSession","recordId"].includes(d.label))),deps);
 });
 const find=(kind:string)=>active.filter(e=>e.kind===kind);
 const lookup=new Map(baseRows.map(r=>[r.key,r]));
 const candidates:Candidate[]=intrusionCandidates(s.method,active,()=>"UNKNOWN",true);
 if(s.method==="SB")candidates.push(candidate("sb","Historical Affinity Board","CARDS",find("IDEA").sort((a,b)=>String(a.data.group).localeCompare(String(b.data.group))||Number(a.data.order)-Number(b.data.order)).map(e=>({...lookup.get(e.id)!,group:String(e.data.group||"Ungrouped")})),["Saved affinity groups only; no inferred similarities.",...historicLegend]));
 if(s.method==="KAC")candidates.push(candidate("kac","Historical Assumption Status Matrix","MATRIX",criticalities.map(c=>row(c,c,"Criticality",[field("Saved active assumption population",find("ASSUMPTION").length)],[],{matrix:assumptionStatuses.map(a=>({label:a,state:String(find("ASSUMPTION").filter(e=>e.data.criticality===c&&e.data.status===a).length)}))})),["Descriptive saved active counts, not a score.",...historicLegend]));
 if(s.method==="QIC"){
  const rows=find("QIC_DIMENSION").flatMap(e=>{const snap=snapshotSchema.safeParse(e.data.snapshot);return snap.success?families.flatMap(f=>qualityFamilies[f].grades.map(g=>row(e.id+"|"+f+"|"+g,g,String(e.data.dimension)+" · "+qualityFamilies[f].title,fields({"Saved dimension revision":e.revision,Count:snap.data.counts[f]?.[g]??0,Denominator:total(snap.data,f),"Stale overlay":snap.data.stale[f]??0}),[field("Saved scope revision",e.data.scopeRevision),field("Saved population token",snap.data.token)],{count:snap.data.counts[f]?.[g]??0}))):[row(e.id,String(e.data.dimension),"Snapshot unavailable",[field("Saved dimension revision",e.revision),field("Historical population","Unavailable")])];});
  candidates.push(candidate("qic","Historical Saved Quality Populations","BARS",rows,["Each saved dimension carries its own captured population; never combine denominators or substitute live quality counts.",...historicLegend]));
 }
 if(s.method==="ACH"){
  const members=find("ACH_HYPOTHESIS").sort((a,b)=>Number(a.data.order)-Number(b.data.order)),cells=find("ACH_CELL"),evidence=find("ACH_EVIDENCE").sort((a,b)=>Number(a.data.order)-Number(b.data.order));
  if(members.length>8||evidence.length>40)return null;
  const cellByPair=new Map(cells.map(c=>[String(c.data.evidenceId)+"|"+String(c.data.memberId),c]));
  if(cellByPair.size!==cells.length)return null;
  candidates.push(candidate("ach","Historical ACH Evidence Matrix","MATRIX",evidence.map(e=>({...lookup.get(e.id)!,matrix:members.map((m,i)=>{const c=cellByPair.get(e.id+"|"+m.id);return {label:"H"+(i+1)+" "+str(m.data.title),state:c?(symbols[c.data.state as Consistency]??"Unavailable")+" · saved r"+c.revision:"? · Missing"};}),fields:[...lookup.get(e.id)!.fields,...members.map((m,i)=>{const c=cellByPair.get(e.id+"|"+m.id);return field("H"+(i+1)+" assessment",c?str(c.data.state)+" · "+str(c.data.rationale):"Missing cell");})],dependencies:[...lookup.get(e.id)!.dependencies,...members.flatMap((m,i)=>{const c=cellByPair.get(e.id+"|"+m.id);return [field("H"+(i+1)+" member version",m.data.hypothesisVersion),field("H"+(i+1)+" assessment version",c?.data.hypothesisVersion),field("H"+(i+1)+" assessment evidence revision",c?.data.evidenceRevision)];})]})),["C consistent; I inconsistent; N neutral; ? not assessed or missing as labeled. No historical live review check or inferred winner.",...historicLegend]));
 }
 if(s.method==="ISC")candidates.push(candidate("isc","Historical Observation Timeline","TIMELINE",find("OBSERVATION").map(e=>{const from=z.iso.date().safeParse(e.data.from??e.data.observedOn),through=z.iso.date().safeParse(e.data.through??e.data.observedOn),signpost=byId.get(String(e.data.signpostId));return {...lookup.get(e.id)!,group:signpost?str(signpost.data.title):"Signpost unavailable",...(from.success&&through.success&&from.data<=through.data?{interval:{from:from.data,through:through.data,eventOnly:!e.data.from}}:{})};}),["Recorded windows/events only; no inferred continuity. Observation-time definition version is retained where captured, not replaced with latest definition.",...historicLegend]));
 candidates.push(candidate("records","Historical Saved Records","CARDS",baseRows,historicLegend),candidate("relationships","Historical Explicit Relationships","RELATIONSHIPS",p.relationships.data.edges.slice(0,2000).map((e,i)=>row("edge-"+i,e.role,e.role,fields({"From revision":byId.get(e.from)?.revision,"To revision":byId.get(e.to)?.revision}),[],{relation:{from:lookup.get(e.from)!.title,role:e.role,to:lookup.get(e.to)!.title}})),["Only explicit links among active saved records.",...historicLegend],[...(p.relationships.data.omittedLinks||p.relationships.data.unresolvedLinks?["Some stored references are unresolved or bounded."]:[]),...(p.relationships.data.edges.length>2000?["Relationship output bounded to 2000 links; remaining links omitted."]:[])]));
 return {method:s.method,title:s.title,question:s.question,scope:s.scope,revision:s.revision,updatedAt:b.savedAt,limitations:[s.limitations,"Reconstructed from complete journal prefix; external historical dependency state is unavailable unless pinned in saved record. No current canonical data used for content."],warnings:["Historical source revision; review state at that date was not captured."],candidates:candidates.filter(c=>c.rows.length>0)};
}
export function historyDiff(before:HistoryBundle,after:HistoryBundle){
 if(before.kind!==after.kind||before.kind==="SESSION"&&after.kind==="SESSION"&&(before.session.id!==after.session.id||before.session.project_id!==after.session.project_id)||before.kind==="JUDGMENT"&&after.kind==="JUDGMENT"&&(before.judgment.judgment_id!==after.judgment.judgment_id||before.judgment.project_id!==after.judgment.project_id))throw Error("Different source");
 const rows=(b:HistoryBundle)=>b.kind==="SESSION"?b.entries.map(e=>({id:e.id,title:String(e.data.statement??e.data.title??object(e.data.basis)?.label??e.kind),value:e,archived:e.archived})):b.basis.map(e=>({id:e.role+"|"+e.record_id,title:e.binding.label,value:{role:e.role,binding:e.binding},archived:false}));
 const a=new Map(rows(before).map(r=>[r.id,r])),b=new Map(rows(after).map(r=>[r.id,r]));
 const changes=[...new Set([...a.keys(),...b.keys()])].map(id=>{const x=a.get(id),y=b.get(id);return {id,title:(y??x)!.title,change:!x?"ADDED":!y?"REMOVED":!x.archived&&y.archived?"ARCHIVED":stableJson(x.value)!==stableJson(y.value)?"CHANGED":"UNCHANGED"};});
 const meta=(b:HistoryBundle)=>b.kind==="SESSION"?{title:b.session.title,question:b.session.question,scope:b.session.scope,status:b.session.status,limitations:b.session.limitations,objective:b.session.objective,reviewOn:b.session.review_on,questionId:b.session.question_id}:{...b.judgment.data};
 const x=meta(before),y=meta(after);return {records:changes,metadata:[...new Set([...Object.keys(x),...Object.keys(y)])].filter(k=>stableJson((x as Record<string,unknown>)[k])!==stableJson((y as Record<string,unknown>)[k]))};
}
export const freezeConfigSchema=z.strictObject({candidate:z.string().min(1).max(80),title:z.string().max(160),appearance:z.enum(appearances),caption:z.string().max(1500),query:z.string().max(100),group:z.string().max(300),excluded:z.array(z.string().max(180)).max(600),exclusionRationale:z.string().max(1000),section:z.number().int().min(1).max(2000),sectionSize:z.union([z.literal(1),z.literal(2),z.literal(4)])});
export type FreezeConfig=z.infer<typeof freezeConfigSchema>;
export const defaultFreezeConfig=(source:OutputSource):FreezeConfig=>({candidate:source.candidates[0]?.id??"records",title:"",appearance:"LIGHT",caption:"",query:"",group:"",excluded:[],exclusionRationale:"",section:1,sectionSize:1});
export function resolveFrozenSelection(bundle:HistoryBundle,config:FreezeConfig){
 const source=historicalSource(bundle);if(!source)throw Error("Historical source unavailable");
 const c=source.candidates.find(c=>c.id===config.candidate);const keys=new Set(c?.rows.map(r=>r.key)??[]);if(!c||keys.size!==c.rows.length||new Set(config.excluded).size!==config.excluded.length||config.excluded.some(k=>!keys.has(k)))throw Error("Invalid output selection");
 const settings:OutputSettings={...config,reviewOnly:false,excluded:new Set(config.excluded)};
 const selected=selectOutputRows(c,settings);
 const byRef=new Map(c.rows.map((r,i)=>["R"+String(i+1).padStart(4,"0"),r.key]));
 return {source,c,settings,selection:{candidate:c.id,included:selected.included.map(x=>({ref:x.ref,key:x.row.key})),excluded:selected.excluded.map(x=>({...x,key:byRef.get(x.ref)!})),section:{number:selected.page,total:selected.sections},sourceToken:bundle.token}};
}
export function freezePacket(bundle:HistoryBundle,config:FreezeConfig,createdAt:string,id:string){
 const {source,c,settings}=resolveFrozenSelection(bundle,config);
 return buildOutput(source,c,settings,createdAt,id,"FROZEN");
}
