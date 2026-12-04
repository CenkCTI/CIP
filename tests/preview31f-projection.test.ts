import {describe,it,expect} from "vitest";
import {initialIscDemo,projectIscDemo,appendIscDemo} from "@/lib/analysis/structured/visual/isc-demo";
import {filterIsc,defaultIscFilters,overlapIds,iscCounts,timelineDomain,timelinePosition,projectIsc,type ObservationInput} from "@/lib/analysis/structured/visual/isc-projection";
import {demoId,demoCurrent} from "@/lib/analysis/structured/visual/preview-demo";
const ready=(f=initialIscDemo())=>{const d=projectIscDemo(f);if(d.status!=="ready")throw Error("invalid fixture");return d;};
const input:ObservationInput={signpostId:demoId(3101),observedOn:"2026-12-04",from:null,through:null,observed:"Synthetic additional report.",coverage:"UNKNOWN",coverageNotes:"Coverage is not independently verified.",state:"UNKNOWN",triggerState:"UNKNOWN",rationale:"Insufficient context to evaluate the trigger.",implications:"",material:[]};
describe("ISC canonical manual observations",()=>{
 it("sorts event dates independently of last recorded revision, preserves overlapping observations",()=>{
  const d=ready(),s=d.signposts.find(s=>s.id===demoId(3101))!;
  expect(s.observations.map(o=>o.id)).toEqual([demoId(3201),demoId(3204),demoId(3202),demoId(3203)]);
  expect(s.latest?.id).toBe(demoId(3204));expect(overlapIds(s.observations).get(demoId(3201))).toContain(demoId(3202));
  expect(s.observations[0].definition?.revision).toBe(7);expect(s.observations[0].definition?.monitoring).toEqual([demoId(10)]);
  expect(s.observations[0].review).toBe("REQUIRED");
 });
 it("separates no record, unknown and negative; trigger and coverage independent",()=>{
  const d=ready(),counts=iscCounts(d);expect(counts.missing).toBe(1);expect(counts.observations).toBe(6);
  expect(counts.states.find(x=>x.state==="UNKNOWN")?.count).toBe(2);
  expect(counts.states.find(x=>x.state==="NOT_OBSERVED")?.count).toBe(0);
  const negative=filterIsc(d,{...defaultIscFilters,state:"NOT_OBSERVED"});expect(negative.flatMap(s=>s.observations)).toHaveLength(1);
  expect(filterIsc(d,{...defaultIscFilters,trigger:"MET"}).flatMap(s=>s.observations)).toHaveLength(1);
  expect(d.signposts.find(s=>s.id===demoId(3104))?.attention).toContain("No recorded observation");
 });
 it("uses documented window positions without fabricating coverage",()=>{
  const d=ready(),rows=d.signposts.flatMap(s=>s.observations),domain=timelineDomain(rows)!;
  expect(domain.from).toBe("2026-11-25");expect(domain.through).toBe("2026-12-04");
  expect(timelinePosition(rows.find(o=>o.id===demoId(3201))!,domain).width).toBe(60);
  expect(rows.find(o=>o.id===demoId(3203))?.from).toBeNull();
 });
 it("rejects unsupported negative observations, allows adequate documented negatives and preserves old records",()=>{
  const f=initialIscDemo(),before=JSON.stringify(f);
  expect(appendIscDemo(f,{...input,state:"NOT_OBSERVED"})).toBeNull();
  expect(appendIscDemo(f,{...input,triggerState:"NOT_MET",coverage:"ADEQUATE"})).toBeNull();
  expect(appendIscDemo(f,{...input,signpostId:demoId(3104),state:"NOT_OBSERVED",coverage:"ADEQUATE",from:"2026-12-01",through:"2026-12-04"})).toBeNull();
  expect(appendIscDemo(f,{...input,from:"2026-12-01",through:"2026-12-02"})).toBeNull();
  const next=appendIscDemo(f,{...input,state:"NOT_OBSERVED",triggerState:"NOT_MET",coverage:"ADEQUATE",from:"2026-12-01",through:"2026-12-04"});
  expect(next?.entries).toHaveLength(f.entries.length+1);expect(JSON.stringify(f)).toBe(before);
  expect(ready(next!).signposts.find(s=>s.id===input.signpostId)?.latest?.state).toBe("NOT_OBSERVED");
 });
 it("discloses missing definition history and unknown dependency data",()=>{
  const f=initialIscDemo(),d=projectIsc(f.session,f.entries,[],true,null,[],[],null);
  if(d.status!=="ready")throw Error("expected degraded ready");
  expect(d.warnings.length).toBeGreaterThan(1);expect(d.signposts.find(s=>s.id===demoId(3101))?.observations[0].definition).toBeNull();
  expect(projectIsc(f.session,f.entries.filter(e=>e.id!==demoId(3101)),[],false,f.warnings,[],[],demoCurrent).status).toBe("unavailable");
 });
});
