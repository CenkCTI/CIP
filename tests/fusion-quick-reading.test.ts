import {describe,it,expect} from "vitest";
import {quickReadingSections} from "@/lib/fusion/quick-reading";
import type {FusionInventoryItem} from "@/lib/fusion/types";
const base:FusionInventoryItem={
 project_id:"p",record_id:"r",record_type:"SOURCE",title:"Record",summary:"Description",preview_text:"Preview",
 created_at:"2026-01-01",updated_at:"2026-01-01",origin_kind:"SOURCE",source_id:null,source_annotation_id:null,
 processing_state:null,metadata:{},annotation_ids:[],source_ids:[],gap_ids:[],requirement_ids:[],country_codes:[],
 assigned_source_ids:[],assigned_gap_ids:[],assigned_requirement_ids:[]
};
describe("Universal Fusion quick reading",()=>{
 it.each(["SOURCE","SOURCE_ASSET","SOURCE_NOTE","ANNOTATION","SOURCE_CLAIM","ATTRIBUTION_CLAIM",
 "RESEARCH_NOTE","EVIDENCE","TIMELINE_EVENT","ACTOR","CAMPAIGN","INDICATOR","MALWARE","CVE","MITRE",
 "COUNTRY_NOTE","INFORMATION_GAP","COLLECTION_REQUIREMENT"])("shows recorded description for %s",record_type=>{
  expect(quickReadingSections({...base,record_type})[0].text).toBe("Description");
 });
 it("separates annotation commentary and original passage",()=>{
  expect(quickReadingSections({...base,record_type:"ANNOTATION",metadata:{comment:"Analyst view",selectedText:"Original"}})).toEqual([
   {label:"Analyst note",text:"Analyst view"},{label:"Original source passage",text:"Original"}
  ]);
 });
 it("shows MITRE tactic and mapping reasoning independently from description",()=>{
  const sections=quickReadingSections({...base,record_type:"MITRE",metadata:{tactic:"Initial Access"}},[
   {label:"Mapping rationale (ANALYST_BEHAVIOR_MAPPING)",text:"Observed link in email"}
  ]);
  expect(sections.map(s=>s.text)).toEqual(["Description","Observed link in email","Tactic: Initial Access"]);
 });
 it("prefers full research content over truncated preview",()=>{
  const full="Long note ".repeat(600);
  expect(quickReadingSections({...base,record_type:"RESEARCH_NOTE"},[{label:"Research note",text:full}])).toEqual([{label:"Research note",text:full}]);
 });
 it("does not fabricate missing descriptions or show arbitrary metadata",()=>{
  expect(quickReadingSections({...base,record_type:"MITRE",summary:"",preview_text:"",metadata:{internal:"private"}})).toEqual([
   {label:"Technique description",text:"No additional description recorded."}
  ]);
 });
});
