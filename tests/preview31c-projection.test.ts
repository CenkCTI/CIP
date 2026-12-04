import {describe,it,expect} from "vitest";
import {projectKac,matrixCounts,filterAssumptions,defaultKacFilters,dependencyNeighborhood,needsValidation,kacNodeKey,type KacReady,type KacExternal,type AssumptionData} from "@/lib/analysis/structured/visual/kac-projection";
import {projectSession} from "@/lib/analysis/structured/visual/projection";
import type {AnalysisSession,AnalysisEntry} from "@/lib/analysis/structured/schema";
const id=(n:number)=>"00000000-0000-4000-8000-"+String(n).padStart(12,"0");
const session:AnalysisSession={id:id(1),project_id:id(2),method:"KAC",title:"Synthetic KAC",question:"What explains the login?",question_id:null,scope:"Synthetic",objective:"",limitations:"No attribution",status:"IN_PROGRESS",review_on:null,revision:8,updated_at:"2026-12-04T00:00:00Z"};
const item=(n:number,patch:Partial<AssumptionData>={}):AnalysisEntry=>({id:id(n),session_id:session.id,kind:"ASSUMPTION",revision:3,archived:false,updated_at:session.updated_at,data:{statement:"Assumption "+n,rationale:"Analyst assessment for synthetic investigation",necessity:"ESSENTIAL",criticality:"CRITICAL",status:"UNTESTED",supporting:[],contradicting:[],invalidating:"",impact:"",plan:"Validate source identity",reviewOn:"2026-12-03",hypothesisId:null,relatedSessionId:null,...patch,hypothesisVersion:null,sessionRevision:null}});
const ext:KacExternal={hypotheses:[],sessions:[],ach:[],judgments:[],warnings:[]};
function ready(entries:AnalysisEntry[],external=ext,warnings=new Set<string>()):KacReady{
 const p=projectKac(session,entries,projectSession(session,entries,new Map()),external,new Map(),"2026-12-04",warnings,false);
 if(p.status!=="ready")throw Error("not ready");return p;
}
describe("KAC canonical projections",()=>{
 it("counts all 16 categorical cells and updates after an invalidation",()=>{
  const a=item(3),b=item(4,{criticality:"LOW",status:"SUPPORTED"});
  const before=ready([a,b]);
  expect(matrixCounts(before.assumptions).flatMap(r=>r.cells)).toHaveLength(16);
  expect(matrixCounts(before.assumptions).find(r=>r.criticality==="CRITICAL")?.cells[0].count).toBe(1);
  const after=ready([{...a,revision:8,data:{...a.data,status:"INVALIDATED"}},b]);
  expect(matrixCounts(after.assumptions).find(r=>r.criticality==="CRITICAL")?.cells.map(c=>c.count)).toEqual([0,0,0,1]);
  expect(before.assumptions.find(a=>a.id===id(3))?.data.status).toBe("UNTESTED");
 });
 it("filters criticality, necessity, assessment, review, overdue and hypothesis independently",()=>{
  const p=ready([item(3,{hypothesisId:id(20)}),item(4,{necessity:"UNKNOWN",reviewOn:null,status:"SUPPORTED"})],ext,new Set([id(3)]));
  const result=filterAssumptions(p.assumptions,{...defaultKacFilters,criticality:"CRITICAL",necessity:"ESSENTIAL",status:"UNTESTED",review:"REQUIRED",date:"OVERDUE",hypothesis:id(20)});
  expect(result.map(a=>a.id)).toEqual([id(3)]);
  expect(needsValidation(result[0])).toBe(true);
  expect(p.assumptions.find(a=>a.id===id(4))?.review).toBe("NO_CHANGE_RECORDED");
 });
 it("preserves explicit roles and session-mediated judgment edges without false direct dependency",()=>{
  const a=item(3,{hypothesisId:id(20),supporting:[id(6)],contradicting:[id(7)]});
  const b=item(4);
  const external:KacExternal={...ext,ach:[{node:{id:kacNodeKey("ACH_ASSUMPTION",id(8)),kind:"ACH_ASSUMPTION",title:"ACH linked assumption",href:null,review:"REQUIRED"},assumptionId:id(3),sessionId:id(9),pinnedRevision:2}],
   judgments:[{node:{id:kacNodeKey("JUDGMENT",id(10)),kind:"JUDGMENT",title:"Judgment",href:null,review:"REQUIRED"},sessionId:id(9)},{node:{id:kacNodeKey("JUDGMENT",id(11)),kind:"JUDGMENT",title:"Unrelated",href:null,review:"REQUIRED"},sessionId:id(99)}]};
  const p=ready([a,b],external,new Set([a.id]));
  expect(p.edges).toContainEqual({from:kacNodeKey("ASSUMPTION",a.id),to:kacNodeKey("MATERIAL",id(6)),role:"SUPPORTING"});
  expect(p.edges).toContainEqual({from:kacNodeKey("ASSUMPTION",a.id),to:kacNodeKey("MATERIAL",id(7)),role:"CONTRADICTING"});
  expect(p.edges).toContainEqual({from:kacNodeKey("ACH_ASSUMPTION",id(8)),to:kacNodeKey("ASSUMPTION",a.id),role:"ACH_DEPENDS_ON"});
  expect(p.edges).toContainEqual({from:kacNodeKey("JUDGMENT",id(10)),to:kacNodeKey("SESSION",id(9)),role:"JUDGMENT_SESSION_BASIS"});
  expect(p.nodes.some(n=>n.id===kacNodeKey("JUDGMENT",id(11)))).toBe(false);
  expect(p.assumptions.find(a=>a.id===b.id)?.review).toBe("NO_CHANGE_RECORDED");
  const graph=dependencyNeighborhood(p,a.id,new Set([a.id,b.id]));
  expect(graph.nodes.some(n=>n.id===kacNodeKey("JUDGMENT",id(10)))).toBe(true);
  expect(graph.nodes.some(n=>n.id===kacNodeKey("ASSUMPTION",b.id))).toBe(false);
  expect(graph.edges.some(e=>e.from.startsWith("JUDGMENT:")&&e.to.startsWith("ASSUMPTION:"))).toBe(false);
 });
 it("preserves feedback origin, current status and unavailable targets without inferring completion",()=>{
  const a=item(3),b=item(4);
  const target=id(90);
  const feedback:AnalysisEntry={...a,id:id(50),kind:"FEEDBACK",data:{originId:a.id,type:"INFORMATION_GAP",recordId:target,reason:"Validate actual source ownership",basis:{label:"Unknown source ownership"}}};
  const unrelated:AnalysisEntry={...feedback,id:id(51),data:{...feedback.data,originId:id(99)}};
  const p=projectKac(session,[a,b,feedback,unrelated],projectSession(session,[a,b],new Map()),ext,null,"2026-12-04",new Set(),true);
  if(p.status!=="ready")throw Error("not ready");
  expect(p.feedback).toEqual([{id:id(50),originId:a.id,type:"INFORMATION_GAP",title:"Unknown source ownership",status:"Current target unavailable",reason:"Validate actual source ownership",href:null}]);
  expect(p.assumptions.every(a=>a.review==="UNKNOWN")).toBe(true);
  expect(p.edges.filter(e=>e.role==="COLLECTION_FEEDBACK")).toEqual([{from:kacNodeKey("ASSUMPTION",a.id),to:kacNodeKey("FEEDBACK",id(50)),role:"COLLECTION_FEEDBACK"}]);
 });
 it("rejects malformed, cross-session and duplicate assumptions; bounds 200 record overview",()=>{
  const a=item(3);
  expect(projectKac(session,[{...a,session_id:id(99)}],{status:"unavailable",message:""},ext,null,"2026-12-04",new Set(),false).status).toBe("unavailable");
  expect(projectKac(session,[a,a],{status:"unavailable",message:""},ext,null,"2026-12-04",new Set(),false).status).toBe("unavailable");
  const p=ready(Array.from({length:200},(_,i)=>item(i+100)));
  expect(p.assumptions).toHaveLength(200);
  expect(dependencyNeighborhood(p,null,new Set(p.assumptions.map(a=>a.id))).nodes).toHaveLength(25);
 });
});
