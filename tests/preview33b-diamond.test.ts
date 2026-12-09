import {describe,it,expect} from "vitest";
import {diamondSchemas,diamondStoredFeature} from "@/lib/analysis/structured/diamond";
import {projectDiamond,compareDiamond} from "@/lib/analysis/structured/visual/diamond-projection";
import {projectSession} from "@/lib/analysis/structured/visual/projection";
import {saveSchema} from "@/lib/analysis/structured/schema";
import {id,session,event,feature,pin,fixture} from "@/lib/analysis/structured/visual/diamond-demo";
import {historicalSource,historyBundleSchema} from "@/lib/analysis/structured/visual/history-model";
describe("PREVIEW-3.3B Diamond",()=>{
 it("allows unknown attacker, unknown time and no components",()=>{expect(diamondSchemas.DM_EVENT.safeParse(event).success).toBe(true);expect(saveSchema.safeParse({sessionId:session.id,expected:1,requestId:id(2),change:{op:"ENTRY",kind:"DM_EVENT",data:event}}).success).toBe(true);});
 it("rejects invented confidence, reversed time, duplicate references and wrong canonical corner",()=>{
  expect(diamondSchemas.DM_EVENT.safeParse({...event,from:"2026-12-10",through:"2026-12-09"}).success).toBe(false);
  expect(diamondSchemas.DM_FEATURE.safeParse({...feature,supporting:[]}).success).toBe(false);
  expect(diamondSchemas.DM_FEATURE.safeParse({...feature,assessment:"UNKNOWN"}).success).toBe(false);
  expect(diamondSchemas.DM_FEATURE.safeParse({...feature,contradicting:[id(6)]}).success).toBe(false);
  expect(diamondSchemas.DM_FEATURE.safeParse({...feature,corner:"VICTIM"}).success).toBe(false);
  expect(diamondStoredFeature.safeParse({...feature,pins:[{...pin,type:"ACTOR"}],hypothesis:null}).success).toBe(false);
 });
 it("projects exact identity without inferring adversary and keeps missing corners unknown",()=>{
  const {data}=fixture();if(data.status!=="ready")throw Error("fixture unavailable");
  expect(data.events).toHaveLength(2);const comparison=compareDiamond(data.events[0],data.events[1]);
  expect(comparison.find(x=>x.corner==="INFRASTRUCTURE")?.shared).toHaveLength(1);
  expect(comparison.find(x=>x.corner==="ADVERSARY")?.shared).toHaveLength(0);
  expect(data.events.every(e=>e.features.length===1)).toBe(true);
 });
 it("reconstructs a historical component from its own material pin, not the current material revision",()=>{
  const {entries}=fixture();
  const updated=entries.map(e=>({...e,project_id:session.project_id,...(e.kind==="MATERIAL"?{revision:7,data:{...e.data,basis:{...(e.data.basis as Record<string,unknown>),label:"Changed current material"}}}:{})}));
  const bundle=historyBundleSchema.parse({kind:"SESSION",schemaVersion:1,revision:session.revision,savedAt:session.updated_at,token:"a".repeat(64),session,entries:updated});
  const output=historicalSource(bundle);
  const component=output?.candidates.find(c=>c.id==="records")?.rows.find(r=>r.key===id(5));
  expect(component?.dependencies).toContainEqual({label:"Pinned entry revision",value:"2"});
  expect(component?.dependencies).toContainEqual({label:"Pinned label",value:"relay.example.invalid"});
  expect(component?.dependencies.some(d=>d.value==="Changed current material")).toBe(false);
 });
 it("flags changed pinned material revisions without rewriting feature and rejects foreign parent",()=>{
  const {entries}=fixture();const updated=entries.map(e=>e.kind==="MATERIAL"?{...e,revision:7}:e);
  const projected=projectSession(session,updated,new Map());const data=projectDiamond(session,updated,projected,new Map());
  if(data.status!=="ready")throw Error("fixture unavailable");expect(data.events[0].features[0].review).toBe("REQUIRED");expect(data.events[0].features[0].data.pins[0].revision).toBe(2);
  const bad=entries.map(e=>e.kind==="DM_FEATURE"?{...e,data:{...e.data,eventId:id(99)}}:e);
  expect(projectDiamond(session,bad,projectSession(session,bad,new Map()),null).status).toBe("unavailable");
 });
});
