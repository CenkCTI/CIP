import {describe,it,expect} from "vitest";
import {matrixColumns,selectedReferences,referenceTable,matrixSelectionSchema,type MatrixCatalog} from "@/lib/attack/matrix-picker";
import {parseJsonDoc} from "@/lib/reports/schema";
const t=(attackId:string,name:string,tacticIds:string[],parentAttackId:string|null=null,revoked=false)=>({attackId,name,tacticIds,parentAttackId,revoked,deprecated:false,platforms:["Windows"],officialUrl:"https://attack.mitre.org/techniques/"+attackId+"/"});
const catalog:MatrixCatalog={version:"20.1",existingIds:["T1059"],tactics:[{attackId:"TA0002",name:"Execution",position:0},{attackId:"TA0003",name:"Persistence",position:1}],techniques:[t("T1059","Command and Scripting Interpreter",["TA0002","TA0003"]),t("T1059.001","PowerShell",["TA0002"],"T1059"),t("T9999","Historical",["TA0002"],null,true)]};
describe("Full ATT&CK picker",()=>{
 it("shows all tactic columns and parent/sub-technique grouping, expands searches",()=>{
  const cols=matrixColumns(catalog,"","",false,new Set(),false);
  expect(cols).toHaveLength(2);expect(cols[0].groups[0].children[0].attackId).toBe("T1059.001");expect(cols[0].groups[0].showChildren).toBe(false);
  const found=matrixColumns(catalog,"PowerShell","",false,new Set(),false);
  expect(found[0].groups[0].parent.attackId).toBe("T1059.001");
  expect(cols[0].groups.some(g=>g.parent.attackId==="T9999")).toBe(false);
 });
 it("deduplicates across tactics and preserves catalog metadata",()=>{
  const refs=selectedReferences(catalog,["T1059","T1059","T1059.001"]);
  expect(refs).toHaveLength(2);expect(refs[0].tactics).toEqual(["Execution","Persistence"]);expect(refs[1].kind).toBe("Sub-technique");
  expect(()=>selectedReferences(catalog,["T9999"])).toThrow();expect(()=>selectedReferences(catalog,["T1234"])).toThrow();
  expect(matrixSelectionSchema.safeParse({ids:["T1059"],name:"forged"}).success).toBe(false);
 });
 it("inserts a schema-valid structured table with official names and tactics",()=>{
  const refs=selectedReferences(catalog,["T1059.001"]);const blocks=referenceTable(refs);
  const result=parseJsonDoc({type:"doc",attrs:{version:1},content:blocks});
  expect(result.success).toBe(true);expect(JSON.stringify(blocks)).toContain("PowerShell (Sub-technique)");expect(JSON.stringify(blocks)).toContain("not an assessment");
 });
});

import {fusionReferenceTable} from "@/lib/fusion/document-references";
describe("Fusion document references",()=>{
 it("copies explicit selected record snapshots and excludes summaries by default",()=>{
  const record={id:"test-uuid",type:"RESEARCH_NOTE",title:"Selected note",summary:"Sensitive summary"};
  const blocks=fusionReferenceTable([record,record],false);
  expect(parseJsonDoc({type:"doc",attrs:{version:1},content:blocks}).success).toBe(true);
  expect(JSON.stringify(blocks)).toContain("Selected note");
  expect(JSON.stringify(blocks)).not.toContain("Sensitive summary");
  expect(JSON.stringify(fusionReferenceTable([record],true))).toContain("Sensitive summary");
 });
});
