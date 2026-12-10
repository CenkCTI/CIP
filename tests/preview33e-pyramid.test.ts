import {describe,it,expect} from "vitest";
import {pyramidFixture,id,detectionInput,coverageInput,priorityInput} from "@/lib/analysis/structured/visual/pyramid-demo";
import {pyramidSchemas,storedDetection,targetCompatible,tierForTarget} from "@/lib/analysis/structured/pyramid";
import {projectPyramid,coverageByTier,effectiveCoverage,priorityRows} from "@/lib/analysis/structured/visual/pyramid-projection";
import {projectSession} from "@/lib/analysis/structured/visual/projection";
import {historyBundleSchema,historicalSource} from "@/lib/analysis/structured/visual/history-model";
const ready=()=>{const f=pyramidFixture();if(f.data.status!=="ready")throw Error("fixture unavailable");return f.data;};
describe("PREVIEW-3.3E detection semantics",()=>{
 it("derives six layers from actual target, rejects IOC promotion and false subtype",()=>{
  expect(new Set(Object.values(tierForTarget)).size).toBe(6);
  expect(targetCompatible("HASH","INDICATOR","HASH")).toBe(true);
  expect(targetCompatible("TOOL","INDICATOR","HASH")).toBe(false);
  expect(targetCompatible("BEHAVIOR","INDICATOR","HASH")).toBe(false);
  expect(targetCompatible("IP","INDICATOR","DOMAIN")).toBe(false);
  expect(targetCompatible("HOST_ARTIFACT","INDICATOR","REGISTRY")).toBe(true);
  expect(targetCompatible("NETWORK_ARTIFACT","INDICATOR","FILE")).toBe(false);
  expect(targetCompatible("BEHAVIOR","MITRE",null)).toBe(true);
  const d=ready().rows.find(r=>r.data.tier==="HASH")!;
  expect(storedDetection.safeParse({...d.data,tier:"TOOLS"}).success).toBe(false);
  expect(pyramidSchemas.POP_DETECTION.safeParse({...detectionInput,tier:"TOOLS"}).success).toBe(false);
  expect(pyramidSchemas.POP_DETECTION.safeParse({...detectionInput,supporting:[detectionInput.targetId]}).success).toBe(false);
 });
 it("separates proposed, tested, and verified scope",()=>{
  expect(pyramidSchemas.POP_COVERAGE_REVIEW.safeParse(coverageInput).success).toBe(true);
  expect(pyramidSchemas.POP_COVERAGE_REVIEW.safeParse({...coverageInput,coverage:"VERIFIED"}).success).toBe(false);
  const tested={...coverageInput,lifecycle:"TESTED",coverage:"VERIFIED",telemetryStatus:"ADEQUATE",availableTelemetry:"Scoped file hash telemetry.",testOn:"2026-12-02",testScope:"Synthetic scoped test.",testResult:"PASS",testEvidence:[id(6)]};
  expect(pyramidSchemas.POP_COVERAGE_REVIEW.safeParse(tested).success).toBe(true);
  for(const patch of [{testResult:"FAIL"},{testEvidence:[]},{telemetryStatus:"UNKNOWN"},{testOn:null},{missingTelemetry:"Missing endpoints"}])expect(pyramidSchemas.POP_COVERAGE_REVIEW.safeParse({...tested,...patch}).success).toBe(false);
  const counts=coverageByTier(ready().rows);
  expect(counts.find(c=>c.tier==="HASH")).toMatchObject({total:1,tested:1,verified:1});
  expect(counts.find(c=>c.tier==="TTP")).toMatchObject({total:1,tested:0,verified:0,gap:1});
  expect(counts.find(c=>c.tier==="DOMAIN")).toMatchObject({total:0,verified:0});
 });
 it("keeps priority and friction independent from tier",()=>{
  expect(pyramidSchemas.POP_PRIORITY.safeParse(priorityInput).success).toBe(true);
  expect(priorityRows(ready().rows).map(r=>r.data.tier)).toEqual(["HASH","TTP"]);
  expect(ready().rows.find(r=>r.data.tier==="HASH")?.priority?.data.friction).toBe("LOW");
 });
 it("withdraws verification when test evidence or detection changes and preserves pins in history",()=>{
  const f=pyramidFixture();
  for(const changedId of [id(6),id(8)]){
   const entries=f.entries.map(e=>e.id===changedId?{...e,revision:20}:e),d=projectPyramid(f.session,entries,projectSession(f.session,entries,f.current));
   if(d.status!=="ready")throw Error("projection unavailable");
   const hash=d.rows.find(r=>r.data.tier==="HASH")!;
   expect(effectiveCoverage(hash)).toBe("REVIEW_REQUIRED");expect(hash.coverage?.data.coverage).toBe("VERIFIED");
   const historical=historicalSource(historyBundleSchema.parse({kind:"SESSION",schemaVersion:1,revision:f.session.revision,savedAt:f.session.updated_at,token:"a".repeat(64),session:f.session,entries:entries.map(e=>({...e,project_id:f.session.project_id}))}));
   expect(historical?.candidates.find(c=>c.id==="records")?.rows.find(r=>r.key===id(10))?.dependencies).toContainEqual({label:"Pinned record revision",value:"8"});
  }
 });
 it("rejects orphan and duplicate assessments and mismatched methods",()=>{
  const f=pyramidFixture(),missing=f.entries.filter(e=>e.id!==id(8));
  expect(projectPyramid(f.session,missing,projectSession(f.session,missing,f.current)).status).toBe("unavailable");
  const extra={...f.entries.find(e=>e.id===id(10))!,id:id(99)},duplicate=[...f.entries,extra];
  expect(projectPyramid(f.session,duplicate,projectSession(f.session,duplicate,f.current)).status).toBe("unavailable");
  expect(projectSession({...f.session,method:"CKC"},f.entries,f.current).status).toBe("unavailable");
  const template=f.entries.find(e=>e.id===id(8))!,many=Array.from({length:201},(_,i)=>({...template,id:id(1000+i)})),bounded=[...f.entries.filter(e=>e.kind==="MATERIAL"),...many];
  expect(projectPyramid(f.session,bounded,projectSession(f.session,bounded,f.current)).status).toBe("unavailable");
 });
 it("keeps due reviews and unavailable provenance out of current verification",()=>{
  const f=pyramidFixture();
  for(const current of [f.current,null]){
   const d=projectPyramid(f.session,f.entries,projectSession(f.session,f.entries,current,new Set([id(8)])));
   if(d.status!=="ready")throw Error("projection unavailable");
   expect(effectiveCoverage(d.rows.find(r=>r.data.tier==="HASH")!)).toBe("REVIEW_REQUIRED");
  }
 });
});
