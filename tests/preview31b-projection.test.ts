import {describe,it,expect} from "vitest";
import {affinityMap,decisionCounts,filterIdeas,groupIdeas,ideaChange,newIdea,projectBrainstorm,destinationKey,type BrainstormData,type IdeaData} from "@/lib/analysis/structured/visual/brainstorm-projection";
import type {AnalysisEntry,AnalysisSession} from "@/lib/analysis/structured/schema";
const id=(n:number)=>"00000000-0000-4000-8000-"+String(n).padStart(12,"0");
const session:AnalysisSession={id:id(1),project_id:id(2),method:"SB",title:"Synthetic authentication",question:"What explains the authentication?",question_id:null,scope:"Synthetic",objective:"",limitations:"No attribution",status:"IN_PROGRESS",review_on:null,revision:5,updated_at:"2026-12-04T00:00:00Z"};
const e=(n:number,kind:string,data:Record<string,unknown>):AnalysisEntry=>({id:id(n),session_id:session.id,kind,revision:2,data,archived:false,updated_at:session.updated_at});
const idea=(n:number,group:string,patch:Partial<IdeaData>={})=>e(n,"IDEA",{...newIdea("Idea "+n,group,"OTHER",[]),...patch});
const conversion=e(5,"CONVERSION",{originId:id(3),originRevision:1,targetType:"HYPOTHESIS",targetSession:null,recordId:id(80),reason:"Alternative warrants testing",scope:"Synthetic"});
function ready(entries:AnalysisEntry[]):Extract<BrainstormData,{status:"ready"}>{
 const p=projectBrainstorm(session,entries,new Map([["HYPOTHESIS:"+id(80),{title:"Hypothesis",status:"OPEN",available:true}]]),[]);
 if(p.status!=="ready")throw Error("not ready");return p;
}
describe("brainstorm canonical projections",()=>{
 it("groups exact saved ideas, preserves states and deterministic order",()=>{
  const a=idea(3,"B",{order:2,status:"RETAINED",evaluation:"Sufficient relevance"});
  const b=idea(4,"",{order:1});
  expect(ready([a,b])).toEqual(ready([b,a]));
  expect(groupIdeas(ready([a,b]).ideas).map(g=>[g.group,g.ideas.length])).toEqual([["",1],["B",1]]);
  expect(decisionCounts(ready([a,b]).ideas)).toEqual({UNREVIEWED:1,RETAINED:1,DEFERRED:0,DISCARDED:0});
  expect(filterIdeas(ready([a,b]).ideas,"idea","OTHER","RETAINED")).toHaveLength(1);
 });
 it("requires rationale and preserves canonical references on edits",()=>{
  const i=ready([idea(3,"",{material:[id(9)],related:[id(4)]})]).ideas[0];
  expect(()=>ideaChange(i,{...i.data,status:"DISCARDED",evaluation:"short"})).toThrow();
  expect(ideaChange(i,{...i.data,group:"New group",order:3,status:"DEFERRED",evaluation:"Need additional evidence"})).toEqual({op:"ENTRY",kind:"IDEA",entryId:i.id,data:{...i.data,group:"New group",order:3,status:"DEFERRED",evaluation:"Need additional evidence"}});
  expect(newIdea("New idea","","OTHER",[]).status).toBe("UNREVIEWED");
 });
 it("keeps containment, explicit relations and real conversions distinct",()=>{
  const p=ready([idea(3,"A",{related:[id(4),id(99)]}),idea(4,"A"),conversion]);
  const collapsed=affinityMap(p,p.ideas,null,0);
  expect(collapsed.nodes.map(n=>n.kind)).toEqual(["question","group"]);
  const map=affinityMap(p,p.ideas,"A",0);
  expect(map.edges).toContainEqual({from:id(3),to:id(4),role:"RELATED_IDEA"});
  expect(map.edges).toContainEqual({from:id(3),to:"conversion:"+id(5),role:"CONVERTED_TO"});
  expect(map.omittedRelated).toBe(1);
  expect(p.conversions[0]).toMatchObject({originRevision:1,destination:{status:"OPEN"},href:"/projects/"+id(2)+"/analysis/hypotheses/"+id(80)});
  expect(destinationKey(p.conversions[0])).toBe("HYPOTHESIS:"+id(80));
 });
 it("uses the immutable original statement instead of current edited text",()=>{
  const origin=idea(3,"A",{statement:"Edited current explanation"});
  const p=projectBrainstorm(session,[origin,conversion],new Map(),[],new Map([[id(3)+":1","Original explanation at conversion"]]));
  if(p.status!=="ready")throw Error("not ready");
  expect(p.conversions[0].originalStatement).toBe("Original explanation at conversion");
  expect(ready([origin,conversion]).conversions[0].originalStatement).toBeNull();
 });
 it("does not invent missing destinations or accept cross-session records",()=>{
  const p=projectBrainstorm(session,[conversion],new Map(),[]);
  expect(p.status).toBe("ready");
  if(p.status==="ready")expect(p.conversions[0]).toMatchObject({href:null,destination:{available:false}});
  expect(projectBrainstorm(session,[{...idea(3,"A"),session_id:id(90)}],new Map(),[]).status).toBe("unavailable");
  expect(projectBrainstorm(session,[idea(3,"A"),idea(3,"A")],new Map(),[]).status).toBe("unavailable");
 });
 it("links each canonical conversion family and disables archived destinations",()=>{
  const families=["HYPOTHESIS","KAC","INFORMATION_GAP","COLLECTION_REQUIREMENT","ISC","JUDGMENT"] as const;
  const conversions=families.map((type,i)=>e(i+10,"CONVERSION",{...conversion.data,targetType:type,recordId:id(90+i),targetSession:type==="KAC"||type==="ISC"?id(60):null}));
  const targets=new Map(families.map((type,i)=>[type+":"+id(90+i),{title:type,status:type==="JUDGMENT"?"ARCHIVED":"OPEN",available:true}]));
  const p=projectBrainstorm(session,conversions,targets,[]);
  if(p.status!=="ready")throw Error("not ready");
  const links=Object.fromEntries(p.conversions.map(c=>[c.targetType,c.href]));
  expect(links).toEqual({HYPOTHESIS:"/projects/"+id(2)+"/analysis/hypotheses/"+id(90),KAC:"/projects/"+id(2)+"/analysis/"+id(60)+"?workspace=records&record="+id(91)+"#"+id(91),INFORMATION_GAP:"/projects/"+id(2)+"/collection?gap="+id(92)+"#"+id(92),COLLECTION_REQUIREMENT:"/projects/"+id(2)+"/collection?requirement="+id(93)+"#"+id(93),ISC:"/projects/"+id(2)+"/analysis/"+id(60)+"?workspace=records&record="+id(94)+"#"+id(94),JUDGMENT:null});
 });
 it("bounds maps for 300 ideas and keeps full counts",()=>{
  const p=ready(Array.from({length:300},(_,i)=>idea(i+10,"Same")));
  expect(p.ideas).toHaveLength(300);
  expect(affinityMap(p,p.ideas,"Same",0).nodes).toHaveLength(26);
  expect(affinityMap(p,p.ideas,"Same",288).nodes).toHaveLength(14);
 });
});
