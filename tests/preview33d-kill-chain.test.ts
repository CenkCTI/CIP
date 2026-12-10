import {describe,it,expect} from "vitest";
import {killChainFixture,id,phaseInput,controlInput} from "@/lib/analysis/structured/visual/kill-chain-demo";
import {killChainSchemas,storedPhase,storedControl} from "@/lib/analysis/structured/kill-chain";
import {projectKillChain,defensiveMatrix,timelineOverlay,chainComparison} from "@/lib/analysis/structured/visual/kill-chain-projection";
import {projectSession} from "@/lib/analysis/structured/visual/projection";
import {historicalSource,historyBundleSchema} from "@/lib/analysis/structured/visual/history-model";
import {saveSchema} from "@/lib/analysis/structured/schema";
const ready=()=>{const f=killChainFixture();if(f.data.status!=="ready")throw Error("fixture unavailable");return f.data;};
describe("PREVIEW-3.3D independent phase semantics",()=>{
 it("shows all seven phases without implying earlier or later attack stages",()=>{
  const d=ready();expect(d.phases).toHaveLength(7);expect(d.counts).toEqual({UNKNOWN:4,SUSPECTED:0,OBSERVED:1,NOT_OBSERVED:1,NOT_APPLICABLE:1});
  expect(d.phases.find(p=>p.phase==="RECONNAISSANCE")?.saved).not.toBeNull();
  expect(d.phases.find(p=>p.phase==="WEAPONIZATION")?.saved).toBeNull();
  expect(d.phases.find(p=>p.phase==="COMMAND_AND_CONTROL")?.status).toBe("UNKNOWN");
 });
 it("validates a scoped negative assessment and rejects missing coverage, no observation window and no telemetry evidence",()=>{
  const a={...phaseInput,status:"NOT_OBSERVED",confidence:"LOW",coverage:"ADEQUATE",observedFrom:"2026-12-01",observedThrough:"2026-12-02",telemetry:"Scoped gateway monitoring.",telemetryEvidence:[id(4)]};
  expect(killChainSchemas.CKC_PHASE_ASSESSMENT.safeParse(a).success).toBe(true);
  for(const patch of [{coverage:"PARTIAL"},{telemetry:""},{observedFrom:null},{observedThrough:a.observedFrom},{telemetryEvidence:[]},{confidence:null}])expect(killChainSchemas.CKC_PHASE_ASSESSMENT.safeParse({...a,...patch}).success).toBe(false);
  expect(killChainSchemas.CKC_PHASE_ASSESSMENT.safeParse({...phaseInput,status:"OBSERVED",confidence:"LOW"}).success).toBe(false);
  expect(killChainSchemas.CKC_PHASE_ASSESSMENT.safeParse({...phaseInput,status:"NOT_APPLICABLE",rationale:"short"}).success).toBe(false);
  expect(saveSchema.safeParse({sessionId:id(1),expected:1,requestId:id(2),change:{op:"ENTRY",kind:"CKC_PHASE_ASSESSMENT",data:phaseInput}}).success).toBe(true);
 });
 it("never promotes a proposed or failed test into verified coverage",()=>{
  expect(killChainSchemas.CKC_CONTROL.safeParse(controlInput).success).toBe(true);
  expect(killChainSchemas.CKC_CONTROL.safeParse({...controlInput,coverage:"VERIFIED"}).success).toBe(false);
  const a={...controlInput,lifecycle:"TESTED",coverage:"VERIFIED",supporting:[id(3)],telemetry:"Scoped appliance event logs.",testOn:"2026-12-02",testScope:"Scoped test evidence.",testResult:"PASS",testEvidence:[id(5)]};
  expect(killChainSchemas.CKC_CONTROL.safeParse(a).success).toBe(true);
  for(const patch of [{testResult:"FAIL"},{testOn:null},{testEvidence:[]},{supporting:[]},{testScope:""}])expect(killChainSchemas.CKC_CONTROL.safeParse({...a,...patch}).success).toBe(false);
  const cell=defensiveMatrix(ready().phases).find(r=>r.phase==="EXPLOITATION")!;
  expect(cell.cells.find(c=>c.action==="DETECT")?.counts.verified).toBe(1);
  expect(cell.cells.find(c=>c.action==="DISRUPT")?.counts.verified).toBe(0);
 });
 it("preserves approximate canonical dates and unknown independent activity time",()=>{
  const d=ready(),rows=timelineOverlay(d.phases);
  expect(rows).toHaveLength(1);expect(rows[0]).toMatchObject({precision:"APPROXIMATE",label:"Approximately early December"});
  expect(d.phases.find(p=>p.phase==="EXPLOITATION")?.activities[0].data.from).toBeNull();
  const x=d.phases.find(p=>p.phase==="EXPLOITATION")!.saved!;
  expect(storedPhase.safeParse({...x.data,timelinePins:[]}).success).toBe(false);
  expect(storedPhase.safeParse({...x.data,pins:x.data.pins.map(p=>p.id===id(3)?{...p,type:"MITRE"}:p)}).success).toBe(false);
 });
 it("withdraws current verified count on changed dependency and preserves historical test pins",()=>{
  const f=killChainFixture(),entries=f.entries.map(e=>e.id===id(5)?{...e,revision:15}:e);
  const d=projectKillChain(f.session,entries,projectSession(f.session,entries,f.current));
  if(d.status!=="ready")throw Error("unavailable");
  const c=defensiveMatrix(d.phases).find(r=>r.phase==="EXPLOITATION")!.cells.find(c=>c.action==="DETECT")!;
  expect(c.counts.verified).toBe(0);expect(c.counts.review).toBe(1);expect(c.controls[0].data.coverage).toBe("VERIFIED");
  expect(storedControl.safeParse(c.controls[0].data).success).toBe(true);
  const bundle=historyBundleSchema.parse({kind:"SESSION",schemaVersion:1,revision:f.session.revision,savedAt:f.session.updated_at,token:"a".repeat(64),session:f.session,entries:entries.map(e=>({...e,project_id:f.session.project_id}))});
  const rows=historicalSource(bundle)?.candidates.find(c=>c.id==="records")?.rows;
  expect(rows?.find(r=>r.key===id(14))?.dependencies).toContainEqual({label:"Pinned entry revision",value:"5"});
  expect(rows?.find(r=>r.key===id(9))?.dependencies).toContainEqual({label:"Pinned timeline precision",value:"APPROXIMATE"});
 });
 it("rejects duplicate phases, foreign session records and method mismatch",()=>{
  const f=killChainFixture(),extra={...f.entries.find(e=>e.id===id(8))!,id:id(99)};
  const entries=[...f.entries,extra];expect(projectKillChain(f.session,entries,projectSession(f.session,entries,f.current)).status).toBe("unavailable");
  expect(projectSession({...f.session,method:"DM"},f.entries,f.current).status).toBe("unavailable");
  expect(chainComparison(f.session,[{...extra,session_id:id(99)}])).toBeNull();
  expect(f.comparison?.phases.find(p=>p.phase==="EXPLOITATION")?.status).toBe("NOT_APPLICABLE");
 });
});
