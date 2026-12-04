import {describe,it,expect} from "vitest";
import {buildNavigatorLayer} from "@/lib/attack/navigator";
describe("Navigator layer 4.5",()=>{
 it("exports unique active IDs with categorical colors and no private fields",()=>{
 const record={attackId:"T1059",assessment:"ASSESSED_OBSERVED",reviewRequired:true,mapped:true,raw_value:"PRIVATE",url:"https://private.test",rationale:"SECRET"};
 const layer=buildNavigatorLayer("Investigation",[record,record,{attackId:"T9999",assessment:null,reviewRequired:false,mapped:false}],new Set(["T1059"]),"20.1");
 expect(layer.versions).toEqual({attack:"20.1",navigator:"5.3.2",layer:"4.5"});
 expect(layer.techniques).toHaveLength(1);
 expect(layer.techniques[0].metadata[0].value).toBe("REVIEW_REQUIRED");
 expect(JSON.stringify(layer)).not.toMatch(/PRIVATE|private.test|SECRET|"score"|T9999/);
 });
 it("separates mapped from reference only",()=>{
 const layer=buildNavigatorLayer("Test",[{attackId:"T1078",assessment:null,reviewRequired:false,mapped:true},{attackId:"T1059.001",assessment:null,reviewRequired:false,mapped:false}],new Set(["T1078","T1059.001"]),"20.1");
 expect(layer.techniques.map(t=>t.metadata[0].value)).toEqual(["REFERENCE_ONLY","MAPPED"]);
 });
});
