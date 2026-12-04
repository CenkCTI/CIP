import {z} from "zod";
import {brainstormSchemas,ideaCategories,ideaStatuses,conversionTargets} from "../brainstorm";
import type {AnalysisEntry,AnalysisSession} from "../schema";
export type IdeaData=z.infer<typeof brainstormSchemas.IDEA>;
export type Idea={id:string;revision:number;data:IdeaData};
export type Destination=NonNullable<(typeof conversionTargets)[keyof typeof conversionTargets]>;
const destinations=["HYPOTHESIS","KAC","INFORMATION_GAP","COLLECTION_REQUIREMENT","ISC","JUDGMENT"] as const;
const conversionRecord=z.object({originId:z.uuid(),originRevision:z.number().int().positive(),targetType:z.enum(destinations),targetSession:z.uuid().nullable(),recordId:z.uuid(),reason:z.string().max(2000),scope:z.string().max(3000)});
export type ConversionRecord=z.infer<typeof conversionRecord>&{id:string;revision:number};
export type DestinationState={title:string;status:string;available:boolean};
export type BrainstormData={status:"ready";session:{id:string;projectId:string;revision:number;title:string;question:string;scope:string;limitations:string;archived:boolean};ideas:Idea[];conversions:(ConversionRecord&{destination:DestinationState;href:string|null;originalStatement:string|null})[];materials:{id:string;label:string;review:string}[]}|{status:"unavailable";message:string};
export const compareIdeaText=(a:string,b:string)=>a<b?-1:a>b?1:0;
const cmp=compareIdeaText;
export const sortIdeas=(ideas:readonly Idea[])=>[...ideas].sort((a,b)=>cmp(a.data.group,b.data.group)||a.data.order-b.data.order||cmp(a.id,b.id));
export function readConversions(entries:readonly AnalysisEntry[]):ConversionRecord[]{
 return entries.filter(e=>e.kind==="CONVERSION"&&!e.archived).flatMap(e=>{
  const parsed=conversionRecord.safeParse(e.data);
  return parsed.success?[{...parsed.data,id:e.id,revision:e.revision}]:[];
 });
}
export function destinationHref(project:string,c:ConversionRecord){
 const root="/projects/"+project;
 switch(c.targetType){
  case "HYPOTHESIS":return root+"/analysis/hypotheses/"+c.recordId;
  case "JUDGMENT":return root+"/judgments/"+c.recordId;
  case "INFORMATION_GAP":return root+"/collection?gap="+c.recordId+"#"+c.recordId;
  case "COLLECTION_REQUIREMENT":return root+"/collection?requirement="+c.recordId+"#"+c.recordId;
  case "KAC":case "ISC":return c.targetSession?root+"/analysis/"+c.targetSession+"?workspace=records&record="+c.recordId+"#"+c.recordId:null;
 }
}
export const destinationKey=(c:ConversionRecord)=>c.targetType+":"+c.recordId;
export function projectBrainstorm(session:AnalysisSession,entries:readonly AnalysisEntry[],targets:ReadonlyMap<string,DestinationState>,materials:Extract<BrainstormData,{status:"ready"}>["materials"],origins:ReadonlyMap<string,string>=new Map()):BrainstormData{
 const unavailable:BrainstormData={status:"unavailable",message:"Brainstorming data unavailable. Open canonical records to reconcile."};
 if(session.method!=="SB"||entries.length>600||entries.some(e=>e.session_id!==session.id))return unavailable;
 const active=entries.filter(e=>!e.archived);
 if(new Set(active.map(e=>e.id)).size!==active.length)return unavailable;
 const ideas:Idea[]=[];
 for(const e of active.filter(e=>e.kind==="IDEA")){
  const result=brainstormSchemas.IDEA.safeParse(e.data);
  if(!result.success)return unavailable;
  ideas.push({id:e.id,revision:e.revision,data:result.data});
 }
 const conversions=readConversions(active);
 if(ideas.length>300||conversions.length!==active.filter(e=>e.kind==="CONVERSION").length)return unavailable;
 return {status:"ready",session:{id:session.id,projectId:session.project_id,revision:session.revision,title:session.title,question:session.question,scope:session.scope,limitations:session.limitations,archived:session.status==="ARCHIVED"},
 ideas:sortIdeas(ideas),conversions:conversions.sort((a,b)=>cmp(a.id,b.id)).map(c=>{
  const destination=targets.get(destinationKey(c))??{title:c.targetType,status:"Unavailable",available:false};
  const current=ideas.find(i=>i.id===c.originId&&i.revision===c.originRevision);
  return {...c,destination,href:destination.available&&destination.status!=="ARCHIVED"?destinationHref(session.project_id,c):null,originalStatement:origins.get(c.originId+":"+c.originRevision)??current?.data.statement??null};
 }),materials:[...materials].sort((a,b)=>cmp(a.id,b.id))};
}
export function groupIdeas(ideas:readonly Idea[]){
 const map=new Map<string,Idea[]>();
 for(const idea of sortIdeas(ideas)){const group=map.get(idea.data.group)??[];group.push(idea);map.set(idea.data.group,group);}
 return [...map.entries()].map(([group,ideas])=>({group,ideas}));
}
export const decisionCounts=(ideas:readonly Idea[])=>Object.fromEntries(ideaStatuses.map(state=>[state,ideas.filter(i=>i.data.status===state).length])) as Record<typeof ideaStatuses[number],number>;
export const categoryCounts=(ideas:readonly Idea[])=>Object.fromEntries(ideaCategories.map(category=>[category,ideas.filter(i=>i.data.category===category).length])) as Record<typeof ideaCategories[number],number>;
export function filterIdeas(ideas:readonly Idea[],query:string,category:string,status:string){
 const q=query.trim().toLowerCase();
 return ideas.filter(i=>(!category||i.data.category===category)&&(!status||i.data.status===status)&&(!q||[i.data.statement,i.data.group,i.data.rationale,i.data.evaluation].some(v=>v.toLowerCase().includes(q))));
}
export function newIdea(statement:string,group:string,category:IdeaData["category"],ideas:readonly Idea[]):IdeaData{
 const order=Math.min(10000,Math.max(-1,...ideas.filter(i=>i.data.group===group.trim()).map(i=>i.data.order))+1);
 return {statement,group,category,order,status:"UNREVIEWED",rationale:"",evaluation:"",material:[],related:[]};
}
// Preserve every canonical field, including references. Server still validates the entire change.
export function ideaChange(idea:Idea|undefined,data:IdeaData){
 return {op:"ENTRY" as const,kind:"IDEA" as const,...(idea?{entryId:idea.id}:{}),data:brainstormSchemas.IDEA.parse(data)};
}
export type MapNode={id:string;kind:"question"|"group"|"idea"|"conversion";label:string;recordId?:string;group?:string};
export type MapLink={from:string;to:string;role:"CONTAINS"|"RELATED_IDEA"|"CONVERTED_TO"};
export function affinityMap(data:Extract<BrainstormData,{status:"ready"}>,ideas:readonly Idea[],focus:string|null,offset:number){
 const groups=groupIdeas(ideas);
 const groupPage=focus===null?groups.slice(offset,offset+24):groups.filter(g=>g.group===focus);
 const visible=focus===null?[]:(groupPage[0]?.ideas??[]).slice(offset,offset+24);
 const nodes:MapNode[]=[{id:"question",kind:"question",label:data.session.question}];
 const edges:MapLink[]=[];
 for(const g of groupPage){
  const id="group:"+g.group;
  nodes.push({id,kind:"group",group:g.group,label:(g.group||"Ungrouped")+" · "+g.ideas.length});
  edges.push({from:"question",to:id,role:"CONTAINS"});
 }
 const shown=new Set(visible.map(i=>i.id));
 for(const i of visible){
  nodes.push({id:i.id,kind:"idea",label:i.data.statement,recordId:i.id});
  edges.push({from:"group:"+i.data.group,to:i.id,role:"CONTAINS"});
  for(const related of i.data.related)if(shown.has(related)&&related!==i.id)edges.push({from:i.id,to:related,role:"RELATED_IDEA"});
 }
 const conversions=data.conversions.filter(c=>shown.has(c.originId)).slice(0,12);
 for(const c of conversions){
  nodes.push({id:"conversion:"+c.id,kind:"conversion",label:c.targetType+" · "+c.destination.title,recordId:c.id});
  edges.push({from:c.originId,to:"conversion:"+c.id,role:"CONVERTED_TO"});
 }
 const relatedTotal=visible.reduce((sum,i)=>sum+i.data.related.filter(id=>id!==i.id).length,0);
 const relatedShown=edges.filter(e=>e.role==="RELATED_IDEA").length;
 const links=edges.filter(e=>e.role!=="RELATED_IDEA").concat(edges.filter(e=>e.role==="RELATED_IDEA").slice(0,96));
 return {nodes,edges:links,omittedRelated:relatedTotal-Math.min(96,relatedShown),omittedConversions:data.conversions.filter(c=>shown.has(c.originId)).length-conversions.length,total:focus===null?groups.length:(groupPage[0]?.ideas.length??0)};
}
