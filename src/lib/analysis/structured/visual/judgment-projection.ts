import {z} from "zod";
import {judgmentSchema,type Judgment,type Binding,type JudgmentBasis} from "../judgments";
import {methodCodes,type AnalysisSession,type AnalysisEntry} from "../schema";
import {projectSession} from "./projection";
export const judgmentRoles=["SUPPORTING","CONTRADICTING","LIMITATION","SESSION","HYPOTHESIS","GAP"] as const;
export type JudgmentRole=typeof judgmentRoles[number];
const roleSchema=z.enum(judgmentRoles),id=z.uuid();
const fields={SUPPORTING:"supporting",CONTRADICTING:"contradicting",LIMITATION:"limiting",SESSION:"sessions",HYPOTHESIS:"hypotheses",GAP:"gaps"} as const;
type BindingRecord=Binding&{method?:string;status?:string;material?:Record<string,unknown>|null;[key:string]:unknown};
const allowed=["MATERIAL","FINDING","ASSUMPTION","QIC_DIMENSION","ACH_EVIDENCE","SIGNPOST","OBSERVATION","DM_EVENT","DM_FEATURE","DM_RELATION","DM_THREAD","DM_GROUP","DM_MEMBERSHIP","CKC_PHASE_ASSESSMENT","CKC_ACTIVITY","CKC_CONTROL","POP_DETECTION","POP_COVERAGE_REVIEW","POP_PRIORITY","INTRUSION_LINK"];
const object=(v:unknown):Record<string,unknown>|null=>v&&typeof v==="object"&&!Array.isArray(v)?v as Record<string,unknown>:null;
function binding(v:unknown,role:JudgmentRole,target:string):BindingRecord|null{
 const b=object(v);if(!b||b.id!==target||typeof b.label!=="string"||!b.label.trim()||typeof b.type!=="string")return null;
 if(role==="SESSION"&&(b.type!=="SESSION"||b.sessionId!==target||!methodCodes.includes(b.method as typeof methodCodes[number])))return null;
 if(role==="HYPOTHESIS"&&b.type!=="HYPOTHESIS"||role==="GAP"&&b.type!=="INFORMATION_GAP")return null;
 if(["SUPPORTING","CONTRADICTING","LIMITATION"].includes(role)&&(!allowed.includes(b.type)||!id.safeParse(b.sessionId).success))return null;
 return b as BindingRecord;
}
// PostgreSQL jsonb equality is independent of object key ordering. Arrays remain ordered.
export function stableJson(v:unknown):string{
 if(Array.isArray(v))return "["+v.map(stableJson).join(",")+"]";
 const b=object(v);if(b)return "{"+Object.keys(b).sort().map(k=>JSON.stringify(k)+":"+stableJson(b[k])).join(",")+"}";
 return JSON.stringify(v)??"null";
}
export type DirectBasis={key:string;id:string;role:JudgmentRole;recordId:string;pinned:BindingRecord;current:BindingRecord|null;review:"REQUIRED"|"UNKNOWN"|"NO_CHANGE_RECORDED";changes:string[];method:string|null};
export type SessionContext={session:AnalysisSession;entries:AnalysisEntry[];total:number;unavailable:boolean};
export type ContextNode={id:string;recordId:string;sessionId:string;title:string;kind:string;revision:number};
export type ContextEdge={from:string;to:string;role:string;kind:"SESSION_MEMBERSHIP"|"SECONDARY_DEPENDENCY"};
export type JudgmentContext={sessionId:string;revision:number;title:string;method:string;nodes:ContextNode[];edges:ContextEdge[];total:number;omitted:number;unavailable:boolean};
export type RevisionSnapshot={judgment:Judgment;basis:DirectBasis[]};
export type JudgmentReady={status:"ready";shown:Judgment;latest:Judgment;basis:DirectBasis[];comparison:RevisionSnapshot|null;timeline:Judgment[];timelineTotal:number;context:JudgmentContext|null;warnings:string[];review:"REQUIRED"|"UNKNOWN"|"NO_CHANGE_RECORDED"|"HISTORICAL"};
export type JudgmentVisualData=JudgmentReady|{status:"unavailable";message:string};
export type BasisDiff={key:string;role:JudgmentRole;recordId:string;change:"ADDED"|"REMOVED"|"CHANGED"|"UNCHANGED";before:DirectBasis|null;after:DirectBasis|null};
const same=(a:unknown,b:unknown)=>stableJson(a)===stableJson(b);
export function changedFields(a:BindingRecord,b:BindingRecord|null){
 if(!b)return ["Dependency unavailable"];
 const out:string[]=[];
 if(a.type==="SESSION"){
  if(a.revision!==b.revision)out.push("Analytical session revision changed");
  if(a.version!==b.version)out.push("Recorded session input signature changed (specific historical inputs not reconstructed)");
 }
 if(a.type==="HYPOTHESIS"&&(a.version!==b.version||a.revision!==b.revision))out.push("Hypothesis revision changed");
 if(a.type==="ASSUMPTION"&&a.revision!==b.revision)out.push("Assumption revision changed");
 if(a.type==="QIC_DIMENSION"&&a.revision!==b.revision)out.push("Information quality assessment revision changed");
 if(a.type!=="SESSION"&&a.type!=="HYPOTHESIS"&&a.type!=="ASSUMPTION"&&a.type!=="QIC_DIMENSION"&&a.revision!==b.revision)out.push("Analytical record revision changed");
 if(a.observationRevision!==b.observationRevision)out.push("Recorded observation revision changed");
 const m=(x:BindingRecord)=>object(x.material)??(x.type==="INFORMATION_GAP"?x:null);
 const x=m(a),y=m(b);
 if(x||y){
  if(x?.version!==y?.version||x?.status!==y?.status||x?.availability!==y?.availability)out.push("Material version/status/availability changed");
  for(const [key,label] of [["source","Source reliability or provenance"],["annotation","Annotation credibility"],["assertion","Assertion credibility"],["lineage","Reporting lineage"]] as const)if(!same(x?.[key],y?.[key]))out.push(label+" changed");
  if(!same(x?.attack,y?.attack))out.push(x?.type==="BEHAVIOR_ASSESSMENT"||y?.type==="BEHAVIOR_ASSESSMENT"?"Behavioral assessment context/revision changed":"ATT&CK mapping context changed");
 }
 if(a.type!=="SESSION"&&a.type!=="HYPOTHESIS"&&a.type!=="MATERIAL"&&a.version!==b.version)out.push("Recorded containing-session input signature changed");
 if(!out.length&&!same(a,b))out.push("Saved binding differs from current provenance");
 return out;
}
type ScopedBasis=JudgmentBasis&{project_id?:string;judgment_id?:string;version_id?:string};
function rowsFor(j:Judgment,rows:readonly ScopedBasis[],compareLive:boolean,methods:ReadonlyMap<string,string>):DirectBasis[]|null{
 if(rows.length>180||!judgmentSchema.safeParse(j.data).success)return null;
 const expected=new Set(judgmentRoles.flatMap(role=>j.data[fields[role]].map(target=>role+"|"+target))),seen=new Set<string>(),out:DirectBasis[]=[];
 for(const r of rows){
  const role=roleSchema.safeParse(r.role);if(!role.success||!id.safeParse(r.record_id).success||!id.safeParse(r.id).success)return null;
  if(r.project_id!==undefined&&r.project_id!==j.project_id||r.judgment_id!==undefined&&r.judgment_id!==j.judgment_id||r.version_id!==undefined&&r.version_id!==j.id)return null;
  const key=role.data+"|"+r.record_id,pinned=binding(r.binding,role.data,r.record_id);
  if(!expected.has(key)||seen.has(key)||!pinned)return null;
  seen.add(key);
  const current=compareLive&&r.current_binding!==undefined?binding(r.current_binding,role.data,r.record_id):null;
  const known=compareLive&&(r.current_binding===null||current!==null);
  const review=known?(same(pinned,current)?"NO_CHANGE_RECORDED":"REQUIRED"):"UNKNOWN";
  const method=role.data==="SESSION"?pinned.method??null:pinned.sessionId?methods.get(pinned.sessionId)??null:null;
  out.push({key,id:r.id,role:role.data,recordId:r.record_id,pinned,current,review,changes:review==="REQUIRED"?changedFields(pinned,current):[],method});
 }
 if(seen.size!==expected.size)return null;
 return out.sort((a,b)=>judgmentRoles.indexOf(a.role)-judgmentRoles.indexOf(b.role)||a.pinned.label.localeCompare(b.pinned.label)||a.key.localeCompare(b.key));
}
function makeContext(ctx:SessionContext,basis:DirectBasis[],project:string):JudgmentContext|null{
 const s=ctx.session,root=basis.find(b=>b.role==="SESSION"&&b.recordId===s.id);
 if(!root||s.project_id!==project||ctx.entries.some(e=>e.session_id!==s.id))return null;
 if(ctx.unavailable)return {sessionId:s.id,revision:s.revision,title:s.title,method:s.method,nodes:[],edges:[],total:ctx.total,omitted:ctx.total,unavailable:true};
 const p=projectSession(s,ctx.entries,null);
 if(p.status==="unavailable")return {sessionId:s.id,revision:s.revision,title:s.title,method:s.method,nodes:[],edges:[],total:ctx.total,omitted:ctx.total,unavailable:true};
 const rows=p.groups.data.records.filter(r=>["MATERIAL","FINDING","ASSUMPTION","QIC_DIMENSION","ACH_EVIDENCE","SIGNPOST","OBSERVATION","IDEA","ACH_HYPOTHESIS","ACH_ASSUMPTION"].includes(r.kind));
 const visible=rows.slice(0,20),ids=new Set(visible.map(r=>r.id)),key=(r:string)=>"context|"+s.id+"|"+r;
 const nodes=visible.map(r=>({id:key(r.id),recordId:r.id,sessionId:s.id,title:r.title,kind:r.kind,revision:r.revision}));
 const edges:ContextEdge[]=nodes.map(n=>({from:root.key,to:n.id,role:"SESSION MEMBERSHIP",kind:"SESSION_MEMBERSHIP"}));
 for(const e of p.relationships.data.edges.filter(e=>ids.has(e.from)&&ids.has(e.to)).slice(0,40))edges.push({from:key(e.from),to:key(e.to),role:e.role,kind:"SECONDARY_DEPENDENCY"});
 return {sessionId:s.id,revision:s.revision,title:s.title,method:s.method,nodes,edges,total:ctx.total,omitted:Math.max(0,ctx.total-visible.length),unavailable:ctx.unavailable};
}
export function projectJudgment(shown:Judgment,latest:Judgment,rows:readonly ScopedBasis[]|null,timeline:Judgment[],total:number,comparison:{judgment:Judgment;rows:ScopedBasis[]}|null,methods:ReadonlyMap<string,string>=new Map(),context:SessionContext|null=null):JudgmentVisualData{
 const invalid:JudgmentVisualData={status:"unavailable",message:"Exact saved judgment basis unavailable or inconsistent. No argument edges inferred."};
 const valid=(j:Judgment)=>j.project_id===shown.project_id&&j.judgment_id===shown.judgment_id&&judgmentSchema.safeParse(j.data).success&&j.status===j.data.status&&j.confidence===j.data.confidence&&j.title===j.data.title&&id.safeParse(j.id).success;
 if(!valid(shown)||!valid(latest)||!rows||timeline.length>15||timeline.some(j=>!valid(j))||new Set(timeline.map(j=>j.id)).size!==timeline.length)return invalid;
 const basis=rowsFor(shown,rows,true,methods);if(!basis)return invalid;
 const warnings:string[]=[];
 let other:RevisionSnapshot|null=null;
 if(comparison){const b=valid(comparison.judgment)?rowsFor(comparison.judgment,comparison.rows,false,methods):null;if(b)other={judgment:comparison.judgment,basis:b};else warnings.push("Requested comparison revision or exact saved basis unavailable.");}
 const historic=shown.id!==latest.id;
 const review=historic?"HISTORICAL":latest.review_required===true?"REQUIRED":latest.review_required===false&&!basis.some(b=>b.review!=="NO_CHANGE_RECORDED")?"NO_CHANGE_RECORDED":"UNKNOWN";
 if(!historic&&latest.review_required===false&&basis.some(b=>b.review==="REQUIRED"))warnings.push("Dependency snapshot changed during reading; reload before review.");
 if(basis.some(b=>b.review==="UNKNOWN"))warnings.push("Some current bindings unavailable or invalid; review state is unknown.");
 const c=context?makeContext(context,basis,shown.project_id):null;
 if(context&&!c)warnings.push("Linked session context unavailable or outside direct SESSION basis.");
 return {status:"ready",shown,latest,basis,timeline:[...timeline].sort((a,b)=>a.revision-b.revision),timelineTotal:total,comparison:other,context:c,warnings,review};
}
export function diffBasis(before:DirectBasis[],after:DirectBasis[]):BasisDiff[]{
 const a=new Map(before.map(b=>[b.key,b])),b=new Map(after.map(b=>[b.key,b]));
 return [...new Set([...a.keys(),...b.keys()])].sort().map(key=>{const x=a.get(key)??null,y=b.get(key)??null;return {key,role:(x??y)!.role,recordId:(x??y)!.recordId,change:!x?"ADDED":!y?"REMOVED":same(x.pinned,y.pinned)?"UNCHANGED":"CHANGED",before:x,after:y};});
}
export type ArgumentNode={id:string;title:string;kind:"JUDGMENT"|"DIRECT_BASIS"|"SESSION_MEMBER";role:string;review:string};
export type ArgumentEdge={from:string;to:string;role:string;kind:"DIRECT_BASIS"|"SESSION_MEMBERSHIP"|"SECONDARY_DEPENDENCY"};
export function argumentGraph(data:JudgmentReady,visible:DirectBasis[],includeContext:boolean){
 const center="judgment|"+data.shown.id,chosen=visible.slice(0,24),keys=new Set(chosen.map(b=>b.key));
 const nodes:ArgumentNode[]=[{id:center,title:data.shown.title,kind:"JUDGMENT",role:"JUDGMENT",review:data.review},...chosen.map(b=>({id:b.key,title:b.pinned.label,kind:"DIRECT_BASIS" as const,role:b.role,review:b.review}))];
 const edges:ArgumentEdge[]=chosen.map(b=>({from:center,to:b.key,role:b.role,kind:"DIRECT_BASIS"}));
 const ctx=data.context;
 if(includeContext&&ctx&&keys.has("SESSION|"+ctx.sessionId)){
  nodes.push(...ctx.nodes.slice(0,20).map(n=>({id:n.id,title:n.title,kind:"SESSION_MEMBER" as const,role:n.kind,review:"CURRENT CONTEXT"})));
  const ids=new Set(nodes.map(n=>n.id));
  edges.push(...ctx.edges.filter(e=>ids.has(e.from)&&ids.has(e.to)).slice(0,60));
 }
 return {nodes,edges,omitted:Math.max(0,visible.length-chosen.length)};
}
