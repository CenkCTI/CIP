import {z} from "zod";
import {brainstormSchemas,criticalities,assumptionStatuses} from "../brainstorm";
import type {AnalysisEntry,AnalysisSession,Material} from "../schema";
import type {VisualState} from "./projection";
export type AssumptionData=z.infer<typeof brainstormSchemas.ASSUMPTION>;
export type ReviewState="REQUIRED"|"NO_CHANGE_RECORDED"|"UNKNOWN";
export type DependencyKind="ASSUMPTION"|"MATERIAL"|"HYPOTHESIS"|"SESSION"|"ACH_ASSUMPTION"|"JUDGMENT"|"FEEDBACK";
export type DependencyNode={id:string;kind:DependencyKind;title:string;href:string|null;revision?:number;status?:string;review:ReviewState};
export type DependencyRole="SESSION_CONTAINS"|"SUPPORTING"|"CONTRADICTING"|"LINKED_HYPOTHESIS"|"RELATED_SESSION"|"ACH_DEPENDS_ON"|"JUDGMENT_SESSION_BASIS"|"COLLECTION_FEEDBACK";
export type DependencyEdge={from:string;to:string;role:DependencyRole};
export type KacExternal={
 hypotheses:DependencyNode[];sessions:DependencyNode[];ach:{node:DependencyNode;assumptionId:string;sessionId:string;pinnedRevision:number|null}[];
 judgments:{node:DependencyNode;sessionId:string}[];warnings:string[];
};
export type Assumption={id:string;revision:number;data:AssumptionData;hypothesisVersion:string|null;sessionRevision:number|null;review:ReviewState;dateState:"OVERDUE"|"DUE_TODAY"|"UPCOMING"|"NOT_SCHEDULED"};
export type KacReady={status:"ready";session:{id:string;title:string;question:string;scope:string;limitations:string;revision:number};asOf:string;assumptions:Assumption[];nodes:DependencyNode[];edges:DependencyEdge[];warnings:string[];feedback:{id:string;originId:string;type:string;title:string;status:string;reason:string;href:string|null}[]};
export type KacData=KacReady|{status:"unavailable";message:string};
export type KacFilters={query:string;criticality:string;necessity:string;status:string;review:string;date:string;hypothesis:string};
export const defaultKacFilters:KacFilters={query:"",criticality:"",necessity:"",status:"",review:"",date:"",hypothesis:""};
const cmp=(a:string,b:string)=>a<b?-1:a>b?1:0;
const uuid=(x:unknown)=>z.uuid().safeParse(x).success;
const str=(v:unknown,fallback="")=>typeof v==="string"?v.slice(0,4000):fallback;
const key=(kind:DependencyKind,id:string)=>kind+":"+id;
export const kacNodeKey=key;
export function projectKac(session:AnalysisSession,entries:readonly AnalysisEntry[],shared:VisualState,external:KacExternal,current:ReadonlyMap<string,Material|null>|null,asOf:string,warnings:ReadonlySet<string>,warningsUnavailable:boolean):KacData{
 const unavailable:KacData={status:"unavailable",message:"Assumption data unavailable. Reconcile canonical records before interpreting the matrix."};
 if(session.method!=="KAC"||entries.length>600||entries.some(e=>e.session_id!==session.id)||!z.iso.date().safeParse(asOf).success)return unavailable;
 const active=entries.filter(e=>!e.archived);
 if(new Set(active.map(e=>e.id)).size!==active.length)return unavailable;
 const assumptions:Assumption[]=[];
 for(const e of active.filter(e=>e.kind==="ASSUMPTION")){
  const {hypothesisVersion,sessionRevision,...raw}=e.data;
  const parsed=brainstormSchemas.ASSUMPTION.safeParse(raw);
  if(!parsed.success)return unavailable;
  const reviewOn=parsed.data.reviewOn;
  assumptions.push({id:e.id,revision:e.revision,data:parsed.data,hypothesisVersion:typeof hypothesisVersion==="string"?hypothesisVersion:null,sessionRevision:typeof sessionRevision==="number"?sessionRevision:null,
   review:warnings.has(e.id)?"REQUIRED":warningsUnavailable?"UNKNOWN":"NO_CHANGE_RECORDED",
   dateState:!reviewOn?"NOT_SCHEDULED":reviewOn<asOf?"OVERDUE":reviewOn===asOf?"DUE_TODAY":"UPCOMING"});
 }
 if(assumptions.length>200)return unavailable;
 assumptions.sort((a,b)=>criticalities.indexOf(b.data.criticality)-criticalities.indexOf(a.data.criticality)||cmp(a.id,b.id));
 const root="/projects/"+session.project_id;
 const nodes=new Map<string,DependencyNode>(),edges=new Map<string,DependencyEdge>();
 const add=(node:DependencyNode)=>{if(!nodes.has(node.id))nodes.set(node.id,node);return node.id;};
 const edge=(from:string,to:string,role:DependencyRole)=>{if(from!==to&&nodes.has(from)&&nodes.has(to))edges.set(from+"|"+role+"|"+to,{from,to,role});};
 const sessionKey=add({id:key("SESSION",session.id),kind:"SESSION",title:session.title,href:root+"/analysis/"+session.id,revision:session.revision,status:session.status,review:session.review_required===true?"REQUIRED":session.review_required===false?"NO_CHANGE_RECORDED":"UNKNOWN"});
 const extNodes=new Map([...external.hypotheses,...external.sessions].map(n=>[n.id,n]));
 const resolve=(kind:DependencyKind,id:string)=>add(extNodes.get(key(kind,id))??{id:key(kind,id),kind,title:"Referenced "+kind.toLowerCase()+" unavailable",href:null,review:"UNKNOWN"});
 const assumptionIds=new Set(assumptions.map(a=>a.id));
 const sharedRecords=new Map((shared.status==="unavailable"?[]:shared.groups.data.records).filter(r=>r.kind==="MATERIAL").map(r=>[r.id,r]));
 const materialIds=new Set(active.filter(e=>e.kind==="MATERIAL").map(e=>e.id));
 for(const a of assumptions){
  const aid=add({id:key("ASSUMPTION",a.id),kind:"ASSUMPTION",title:a.data.statement,href:root+"/analysis/"+session.id+"?workspace=records&record="+a.id+"#"+a.id,revision:a.revision,status:a.data.status,review:a.review});
  edge(sessionKey,aid,"SESSION_CONTAINS");
  for(const [role,refs] of [["SUPPORTING",a.data.supporting],["CONTRADICTING",a.data.contradicting]] as const)for(const id of refs){
   const record=sharedRecords.get(id);
   const material=add({id:key("MATERIAL",id),kind:"MATERIAL",title:record?.title??"Referenced material unavailable",href:materialIds.has(id)?root+"/analysis/"+session.id+"?workspace=records&inspect="+id:null,revision:record?.revision,review:record?.review==="REQUIRED"?"REQUIRED":record?.review==="NO_CHANGE_RECORDED"?"NO_CHANGE_RECORDED":"UNKNOWN"});
   edge(aid,material,role);
  }
  if(a.data.hypothesisId)edge(aid,resolve("HYPOTHESIS",a.data.hypothesisId),"LINKED_HYPOTHESIS");
  if(a.data.relatedSessionId)edge(aid,resolve("SESSION",a.data.relatedSessionId),"RELATED_SESSION");
 }
 const linkedSessionKeys=new Set<string>([sessionKey]);
 for(const a of assumptions)if(a.data.relatedSessionId)linkedSessionKeys.add(key("SESSION",a.data.relatedSessionId));
 for(const x of external.ach){
  if(!assumptionIds.has(x.assumptionId)||x.node.kind!=="ACH_ASSUMPTION")continue;
  const ach=add(x.node),parent=resolve("SESSION",x.sessionId);
  linkedSessionKeys.add(parent);
  edge(parent,ach,"SESSION_CONTAINS");
  edge(ach,key("ASSUMPTION",x.assumptionId),"ACH_DEPENDS_ON");
 }
 for(const x of external.judgments){
  const target=key("SESSION",x.sessionId);
  if(!linkedSessionKeys.has(target)||!nodes.has(target)||x.node.kind!=="JUDGMENT")continue;
  edge(add(x.node),target,"JUDGMENT_SESSION_BASIS");
 }
 const feedback:KacReady["feedback"]=[];
 for(const e of active.filter(e=>e.kind==="FEEDBACK")){
  const d=e.data;
  if(typeof d.originId!=="string"||!assumptionIds.has(d.originId)||!uuid(d.recordId)||!["INFORMATION_GAP","COLLECTION_REQUIREMENT"].includes(String(d.type)))continue;
  const live=current?.get(e.id),basis=d.basis as Material|undefined;
  const type=String(d.type),target=String(d.recordId);
  const title=str(live?.label,str(basis?.label,"Recorded collection feedback"));
  const href=live?.availability==="AVAILABLE"?root+"/collection?"+(type==="INFORMATION_GAP"?"gap":"requirement")+"="+target+"#"+target:null;
  const status=live?.availability==="AVAILABLE"?str(live.status,"Status unavailable"):"Current target unavailable";
  feedback.push({id:e.id,originId:d.originId,type,title,status,reason:str(d.reason),href});
  edge(key("ASSUMPTION",d.originId),add({id:key("FEEDBACK",e.id),kind:"FEEDBACK",title,href,status,revision:e.revision,review:"UNKNOWN"}),"COLLECTION_FEEDBACK");
 }
 return {status:"ready",session:{id:session.id,title:session.title,question:session.question,scope:session.scope,limitations:session.limitations,revision:session.revision},asOf,assumptions,nodes:[...nodes.values()].sort((a,b)=>cmp(a.id,b.id)),edges:[...edges.values()].sort((a,b)=>cmp(a.from+"|"+a.role+"|"+a.to,b.from+"|"+b.role+"|"+b.to)),warnings:[...external.warnings,...(warningsUnavailable?["Canonical assumption review status unavailable."]:[]),...(shared.status==="unavailable"?["Shared material projection unavailable."]:[])],feedback:feedback.sort((a,b)=>cmp(a.id,b.id))};
}
export function filterAssumptions(assumptions:readonly Assumption[],f:KacFilters){
 const q=f.query.trim().toLowerCase();
 return assumptions.filter(a=>(!f.criticality||a.data.criticality===f.criticality)&&(!f.necessity||a.data.necessity===f.necessity)&&(!f.status||a.data.status===f.status)&&(!f.review||a.review===f.review)&&(!f.date||a.dateState===f.date)&&(!f.hypothesis||a.data.hypothesisId===f.hypothesis)&&(!q||[a.data.statement,a.data.rationale,a.data.plan,a.data.impact].some(s=>s.toLowerCase().includes(q))));
}
export function matrixCounts(assumptions:readonly Assumption[]){
 return criticalities.map(criticality=>({criticality,cells:assumptionStatuses.map(status=>({status,count:assumptions.filter(a=>a.data.criticality===criticality&&a.data.status===status).length}))}));
}
export const needsValidation=(a:Assumption)=>a.data.criticality==="CRITICAL"&&a.data.status==="UNTESTED"||a.data.status==="CHALLENGED"||a.data.status==="INVALIDATED"||a.review==="REQUIRED"||a.dateState==="OVERDUE"||a.dateState==="DUE_TODAY"||a.dateState==="UPCOMING";
export function dependencyNeighborhood(data:KacReady,selected:string|null,visibleIds:ReadonlySet<string>){
 const byId=new Map(data.nodes.map(n=>[n.id,n]));
 const selectedKey=selected?key("ASSUMPTION",selected):null;
 const center=key("SESSION",data.session.id);
 const chosen=new Set<string>([center]);
 const visible=data.assumptions.filter(a=>visibleIds.has(a.id));
 if(selectedKey&&visible.some(a=>key("ASSUMPTION",a.id)===selectedKey)){
  chosen.add(selectedKey);
  // Only direct links plus the explicit containing session of an ACH reference and
  // explicit judgment session basis. No arbitrary recursive reachability.
  for(const e of data.edges)if(e.from===selectedKey||e.to===selectedKey){chosen.add(e.from);chosen.add(e.to);}
  for(const e of data.edges)if(e.role==="SESSION_CONTAINS"&&byId.get(e.to)?.kind==="ACH_ASSUMPTION"&&chosen.has(e.to))chosen.add(e.from);
  for(const e of data.edges)if(e.role==="JUDGMENT_SESSION_BASIS"&&chosen.has(e.to))chosen.add(e.from);
 }else{
  for(const a of visible.slice(0,24))chosen.add(key("ASSUMPTION",a.id));
  for(const e of data.edges)if(e.role==="JUDGMENT_SESSION_BASIS"&&e.to===center)chosen.add(e.from);
 }
 const ids=[...chosen].filter(id=>byId.has(id));
 const shown=new Set(ids.slice(0,48));
 const nodes=ids.slice(0,48).map(id=>byId.get(id)!);
 const relevant=data.edges.filter(e=>chosen.has(e.from)&&chosen.has(e.to));
 const edges=relevant.filter(e=>shown.has(e.from)&&shown.has(e.to)).slice(0,120);
 return {nodes,edges,omittedNodes:ids.length-nodes.length+(selectedKey&&chosen.has(selectedKey)?0:Math.max(0,visible.length-24)),omittedEdges:relevant.length-edges.length};
}
export function directAssumptionLinks(data:KacReady,id:string){
 const k=key("ASSUMPTION",id),byId=new Map(data.nodes.map(n=>[n.id,n]));
 return data.edges.filter(e=>e.from===k||e.to===k).map(e=>({role:e.role,node:byId.get(e.from===k?e.to:e.from)!})).filter(x=>x.node);
}
