import {z} from "zod";
import {signpostSchemas,observationStates,coverageStates,triggerStates} from "../signposts";
import type {AnalysisEntry,AnalysisSession,Material} from "../schema";
import type {HypothesisVersion} from "../../hypotheses/schema";
export type ObservationInput=z.infer<typeof signpostSchemas.OBSERVATION>;
type Definition=z.infer<typeof signpostSchemas.SIGNPOST>;
export type WarningRow={id:string;overdue:boolean|null;review_required:boolean|null};
export type DefinitionRevision={id:string;revision:number;savedAt:string;data:Record<string,unknown>};
export type AssumptionRef={id:string;session_id:string;revision:number;data:Record<string,unknown>};
export type IscMaterial={id:string;label:string;pinned:Material|null;current:Material|null};
export type IscDefinition=Definition&{id:string;revision:number;savedAt:string;hypothesisVersion:string|null;assumptionRevision:number|null;monitoringToken:string|null};
export type IscObservation=ObservationInput&{id:string;revision:number;recordedAt:string;definitionRevision:number|null;definition:IscDefinition|null;review:"REQUIRED"|"UNKNOWN"|"NO_CHANGE_RECORDED";archivedSignpost:boolean};
export type IscSignpost=IscDefinition&{overdue:boolean|null;dependencyReview:boolean|null;hypothesis:HypothesisVersion|null;assumption:AssumptionRef|null;history:IscDefinition[];observations:IscObservation[];latest:IscObservation|null;attention:string[];archived:boolean};
export type IscReady={status:"ready";session:AnalysisSession;signposts:IscSignpost[];materials:IscMaterial[];warnings:string[];feedback:{id:string;originId:string;label:string}[];historyIncomplete:boolean};
export type IscData=IscReady|{status:"unavailable";message:string};
export type IscFilters={query:string;state:string;trigger:string;coverage:string;signpost:string;from:string;through:string;attention:boolean};
export const defaultIscFilters:IscFilters={query:"",state:"",trigger:"",coverage:"",signpost:"",from:"",through:"",attention:false};
export const iscViews=["Observation Timeline","Trigger Dashboard","Monitoring Coverage Timeline","Signpost Review Queue","Change and Monitoring Limitations Summary"] as const;
const rev=z.number().int().positive(),uuid=z.uuid(),date=z.iso.date();
const str=(v:unknown)=>typeof v==="string"?v:"";
const pick=(d:Record<string,unknown>,keys:string[])=>Object.fromEntries(keys.map(k=>[k,d[k]]));
const definitionKeys=["title","description","baseline","expected","trigger","monitoring","window","implications","alternatives","reviewOn","hypothesisId","assumptionId"];
const observationKeys=["signpostId","observedOn","from","through","observed","coverage","coverageNotes","state","triggerState","rationale","implications","material"];
function definition(id:string,revision:number,savedAt:string,d:Record<string,unknown>):IscDefinition|null{
 const p=signpostSchemas.SIGNPOST.safeParse(pick(d,definitionKeys));
 if(!p.success||!uuid.safeParse(id).success||!rev.safeParse(revision).success)return null;
 return {...p.data,id,revision,savedAt,hypothesisVersion:uuid.safeParse(d.hypothesisVersion).success?String(d.hypothesisVersion):null,assumptionRevision:rev.safeParse(d.assumptionRevision).success?Number(d.assumptionRevision):null,monitoringToken:typeof d.monitoringToken==="string"?d.monitoringToken:null};
}
export function eventBounds(o:ObservationInput):[string,string]{
 const start=o.from??o.observedOn!,end=o.through??o.observedOn!;
 return [start,end];
}
export function chronological(a:IscObservation,b:IscObservation){const x=eventBounds(a),y=eventBounds(b);return x[0].localeCompare(y[0])||x[1].localeCompare(y[1])||a.revision-b.revision||a.id.localeCompare(b.id);}
export function overlapIds(rows:readonly IscObservation[]){
 const ids=new Map<string,string[]>(),groups=new Map<string,{row:IscObservation;bounds:[string,string]}[]>();
 for(const row of rows){const group=groups.get(row.signpostId)??[];group.push({row,bounds:eventBounds(row)});groups.set(row.signpostId,group);}
 const add=(a:string,b:string)=>{const list=ids.get(a);if(list)list.push(b);else ids.set(a,[b]);};
 for(const group of groups.values()){group.sort((a,b)=>a.bounds[0].localeCompare(b.bounds[0])||a.row.id.localeCompare(b.row.id));for(let i=0;i<group.length;i++)for(let j=i+1;j<group.length&&group[j].bounds[0]<=group[i].bounds[1];j++){add(group[i].row.id,group[j].row.id);add(group[j].row.id,group[i].row.id);}}
 return ids;
}
export function projectIsc(session:AnalysisSession,entries:readonly AnalysisEntry[],history:readonly DefinitionRevision[],historyIncomplete:boolean,warnings:readonly WarningRow[]|null,hypotheses:readonly HypothesisVersion[],assumptions:readonly AssumptionRef[],current:ReadonlyMap<string,Material|null>|null):IscData{
 const invalid:IscData={status:"unavailable",message:"ISC record set unavailable or inconsistent; no observation or coverage inferred."};
 if(session.method!=="ISC"||entries.length>600||entries.some(e=>e.session_id!==session.id)||new Set(entries.map(e=>e.id)).size!==entries.length)return invalid;
 const active=entries.filter(e=>!e.archived),definitions=entries.filter(e=>e.kind==="SIGNPOST");
 if(definitions.filter(e=>!e.archived).length>100)return invalid;
 const warn=new Map((warnings??[]).map(w=>[w.id,w])),hmap=new Map(hypotheses.map(h=>[h.hypothesis_id,h])),amap=new Map(assumptions.map(a=>[a.id,a]));
 const materials:IscMaterial[]=active.filter(e=>e.kind==="MATERIAL").map(e=>{const pinned=e.data.basis&&typeof e.data.basis==="object"?e.data.basis as Material:null;return {id:e.id,label:pinned?.label??"Referenced material",pinned,current:current?.get(e.id)??null};});
 const signposts:IscSignpost[]=[];
 const bySignpost=new Map<string,AnalysisEntry[]>(),historyBySignpost=new Map<string,DefinitionRevision[]>();
 for(const o of active.filter(e=>e.kind==="OBSERVATION")){const id=String(o.data.signpostId),a=bySignpost.get(id)??[];a.push(o);bySignpost.set(id,a);}
 for(const h of history){const a=historyBySignpost.get(h.id)??[];a.push(h);historyBySignpost.set(h.id,a);}
 for(const e of definitions){
  const d=definition(e.id,e.revision,e.updated_at,e.data);if(!d)return invalid;
  const byRevision=new Map<number,IscDefinition>();
  for(const h of (historyBySignpost.get(e.id)??[])){const v=definition(h.id,h.revision,h.savedAt,h.data);if(v)byRevision.set(v.revision,v);}
  byRevision.set(d.revision,d);
  const versions=[...byRevision.values()].sort((a,b)=>b.revision-a.revision);
  const w=warn.get(e.id),hypothesis=d.hypothesisId?hmap.get(d.hypothesisId)??null:null,assumption=d.assumptionId?amap.get(d.assumptionId)??null:null;
  const dependencyReview=e.archived?null:w?.review_required??null;
  const observations:IscObservation[]=[];
  for(const o of (bySignpost.get(e.id)??[])){
   const p=signpostSchemas.OBSERVATION.safeParse(pick(o.data,observationKeys));
   if(!p.success||p.data.observedOn&&p.data.from&&p.data.through&&(p.data.observedOn<p.data.from||p.data.observedOn>p.data.through))return invalid;
   const dr=rev.safeParse(o.data.signpostRevision).success?Number(o.data.signpostRevision):null;
   observations.push({...p.data,id:o.id,revision:o.revision,recordedAt:o.updated_at,definitionRevision:dr,definition:dr?byRevision.get(dr)??null:null,archivedSignpost:e.archived,review:dr!==null&&dr!==d.revision||dependencyReview===true?"REQUIRED":dr===null||!byRevision.has(dr)||dependencyReview===null||e.archived?"UNKNOWN":"NO_CHANGE_RECORDED"});
  }
  observations.sort(chronological);
  // Current means last recorded immutable observation, not latest event date.
  const latest=[...observations].sort((a,b)=>b.revision-a.revision||b.id.localeCompare(a.id))[0]??null;
  const attention:string[]=[];
  if(!e.archived){
   if(w?.overdue===true)attention.push("Review overdue");
   if(w?.overdue==null||dependencyReview===null)attention.push("Review status unavailable");
   if(!latest)attention.push("No recorded observation");
   if(latest&&latest.review==="UNKNOWN")attention.push("Observation review status unavailable");
   if(latest&&latest.coverage!=="ADEQUATE")attention.push("Coverage "+latest.coverage.replaceAll("_"," ").toLowerCase());
   if(dependencyReview===true||latest?.review==="REQUIRED")attention.push("Definition or dependency review required");
   if(latest?.triggerState==="MET"||latest?.triggerState==="PARTIAL")attention.push("Recorded trigger "+latest.triggerState.toLowerCase());
   if(latest?.state==="UNKNOWN")attention.push("Observation unknown");
  }
  signposts.push({...d,overdue:e.archived?null:w?.overdue??null,dependencyReview,hypothesis,assumption,history:versions,observations,latest,attention,archived:e.archived});
 }
 // Archived signpost definitions must be loaded with their observations; never discard orphaned observations.
 if(active.some(o=>o.kind==="OBSERVATION"&&!signposts.some(s=>s.id===o.data.signpostId)))return invalid;
 const msgs:string[]=[];
 if(historyIncomplete||signposts.some(s=>s.observations.some(o=>!o.definition)))msgs.push("Some observation-time definitions are unavailable; current definitions are not historical substitutes.");
 if(warnings===null||signposts.some(s=>!s.archived&&s.dependencyReview===null))msgs.push("Canonical dependency/review status unavailable for some signposts.");
 if(current===null)msgs.push("Current material provenance unavailable.");
 const feedback=active.filter(e=>e.kind==="FEEDBACK"&&typeof e.data.originId==="string").map(e=>({id:e.id,originId:String(e.data.originId),label:(e.data.basis as Material|undefined)?.label??str(e.data.type)}));
 return {status:"ready",session,signposts:signposts.sort((a,b)=>Number(a.archived)-Number(b.archived)||a.title.localeCompare(b.title)||a.id.localeCompare(b.id)),materials,warnings:msgs,feedback,historyIncomplete};
}
export function filterIsc(data:IscReady,f:IscFilters){
 const q=f.query.trim().toLowerCase(),from=date.safeParse(f.from).success?f.from:"",through=date.safeParse(f.through).success?f.through:"";
 return data.signposts.filter(s=>(!f.signpost||s.id===f.signpost)&&(!f.attention||s.attention.length>0)).map(s=>({...s,observations:s.observations.filter(o=>{const [a,b]=eventBounds(o);return (!f.state||o.state===f.state)&&(!f.trigger||o.triggerState===f.trigger)&&(!f.coverage||o.coverage===f.coverage)&&(!from||b>=from)&&(!through||a<=through)&&(!q||[s.title,o.observed,o.rationale,o.coverageNotes].some(v=>v.toLowerCase().includes(q)));})})).filter(s=>s.observations.length||(!f.state&&!f.trigger&&!f.coverage&&!from&&!through&&(!q||s.title.toLowerCase().includes(q))));
}
const day=(d:string)=>Date.parse(d+"T00:00:00Z")/86400000;
export function timelineDomain(rows:readonly IscObservation[]){if(!rows.length)return null;const bounds=rows.map(eventBounds);const start=Math.min(...bounds.map(b=>day(b[0]))),end=Math.max(...bounds.map(b=>day(b[1])));return {start,end,days:Math.max(1,end-start+1),from:new Date(start*86400000).toISOString().slice(0,10),through:new Date(end*86400000).toISOString().slice(0,10)};}
export function timelinePosition(o:IscObservation,domain:NonNullable<ReturnType<typeof timelineDomain>>){const [a,b]=eventBounds(o);return {left:(day(a)-domain.start)/domain.days*100,width:(day(b)-day(a)+1)/domain.days*100,event:o.observedOn?(day(o.observedOn)-domain.start+.5)/domain.days*100:null};}
export function iscCounts(data:IscReady){const active=data.signposts.filter(s=>!s.archived);return {signposts:active.length,observations:data.signposts.reduce((n,s)=>n+s.observations.length,0),missing:active.filter(s=>!s.latest).length,attention:active.filter(s=>s.attention.length).length,states:observationStates.map(state=>({state,count:active.filter(s=>s.latest?.state===state).length})),triggers:triggerStates.map(state=>({state,count:active.filter(s=>s.latest?.triggerState===state).length})),coverage:coverageStates.map(state=>({state,count:active.filter(s=>s.latest?.coverage===state).length}))};}
export function canRecordObservation(data:IscReady,s:IscSignpost,input:ObservationInput){const p=signpostSchemas.OBSERVATION.safeParse(input);if(!p.success||s.archived||data.session.status==="ARCHIVED"||input.signpostId!==s.id)return false;if(input.observedOn&&input.from&&input.through&&(input.observedOn<input.from||input.observedOn>input.through))return false;const available=(id:string)=>data.materials.some(m=>m.id===id&&m.current?.availability==="AVAILABLE");return input.material.every(available)&&(!(input.state==="NOT_OBSERVED"||input.triggerState==="NOT_MET")||s.monitoring.length>0&&s.monitoring.every(available));}
