import {describe,it,expect} from "vitest";
import {methodCodes,methods,methodCategories,methodAllowsEntry,sharedEntryKinds,intrusionMethodCodes} from "@/lib/analysis/registry";
import {saveSchema,type AnalysisSession} from "@/lib/analysis/structured/schema";
import {projectSession} from "@/lib/analysis/structured/visual/projection";
import {sessionOutputs} from "@/lib/analysis/structured/visual/output-adapters";
import {sessionFields} from "@/components/analysis/structured/fields";
const id="20000000-0000-4000-8000-000000000001";
const p="20000000-0000-4000-8000-000000000002";
const metadata={title:"Synthetic framework session",question:"What does the evidence establish?",questionId:null,objective:"",scope:"",limitations:"",status:"DRAFT",reviewOn:null};
describe("PREVIEW-3.3A shared framework",()=>{
 it("exposes exactly eight unique methods, distinct categories and actual capabilities",()=>{
  expect(Object.keys(methods)).toEqual(methodCodes);
  expect(methodCategories.flatMap(c=>Array.from(c.methods))).toEqual(methodCodes);
  for(const m of intrusionMethodCodes.filter(m=>m==="POP")){
   expect(methods[m].foundationOnly).toBe(false);
   expect(sharedEntryKinds.every(k=>methods[m].supportedEntryKinds.includes(k))).toBe(true);
   expect(methodAllowsEntry(m,"POP_DETECTION")).toBe(true);
   expect(methodAllowsEntry(m,"DM_EVENT")).toBe(false);
   expect(methodAllowsEntry(m,"IDEA")).toBe(false);
  }
  expect(methodAllowsEntry("DM","DM_EVENT")).toBe(true);
  expect(methodAllowsEntry("DM","DM_FEATURE")).toBe(true);
  expect(methodAllowsEntry("CKC","CKC_PHASE_ASSESSMENT")).toBe(true);
  expect(methodAllowsEntry("CKC","CKC_ACTIVITY")).toBe(true);
  expect(methodAllowsEntry("CKC","CKC_CONTROL")).toBe(true);
  expect(methodAllowsEntry("SB","IDEA")).toBe(true);
  expect(methodAllowsEntry("KAC","ASSUMPTION")).toBe(true);
 });
 it.each(methodCodes)("creates and projects %s using the common contract",method=>{
  expect(saveSchema.safeParse({sessionId:null,expected:null,requestId:id,change:{op:"CREATE",data:{...metadata,method}}}).success).toBe(true);
  const session:AnalysisSession={id,project_id:p,method,title:metadata.title,question:metadata.question,question_id:null,objective:"",scope:"",limitations:"",status:"DRAFT",review_on:null,revision:1,updated_at:"2026-12-09T00:00:00Z"};
  const projection=projectSession(session,[],new Map());
  expect(projection.status).toBe("empty");
  expect(sessionOutputs(projection,{} )?.method).toBe(method);
  expect(sessionFields([],session)[0].options?.map(x=>x.value)).toEqual([method]);
 });
 it("fails closed if a foundation session is given an incompatible saved record",()=>{
  const session:AnalysisSession={id,project_id:p,method:"DM",title:metadata.title,question:metadata.question,question_id:null,objective:"",scope:"",limitations:"",status:"DRAFT",review_on:null,revision:1,updated_at:"2026-12-09T00:00:00Z"};
  expect(projectSession(session,[{id:p,session_id:id,kind:"IDEA",data:{},archived:false,revision:1,updated_at:session.updated_at}],new Map()).status).toBe("unavailable");
 });
 it("rejects unknown method codes and premature model entry kinds",()=>{
  expect(saveSchema.safeParse({sessionId:null,expected:null,requestId:id,change:{op:"CREATE",data:{...metadata,method:"UNKNOWN"}}}).success).toBe(false);
  for(const kind of ["DM_EVENT","CKC_PHASE_ASSESSMENT","POP_DETECTION"])
   expect(saveSchema.safeParse({sessionId:id,expected:1,requestId:p,change:{op:"ENTRY",kind,data:{}}}).success).toBe(false);
 });
});
