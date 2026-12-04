import {describe,it,expect} from "vitest";
import {initialAchDemo,projectAchDemo,editAchDemo} from "@/lib/analysis/structured/visual/ach-demo";
import {comparisonProfile,filterAch,defaultAchFilters,sensitivity,cellMap,pairKey,projectAch,canEditCell} from "@/lib/analysis/structured/visual/ach-projection";
import {demoId} from "@/lib/analysis/structured/visual/preview-demo";
function ready(state=initialAchDemo()){const data=projectAchDemo(state);if(data.status!=="ready")throw Error("invalid fixture");return data;}
describe("ACH canonical visual projection",()=>{
 it("counts all intersections, distinguishes missing and explicitly not assessed",()=>{
  const data=ready(),profiles=comparisonProfile(data,data.evidence);
  expect(profiles).toHaveLength(3);
  expect(profiles[0].counts).toEqual({CONSISTENT:2,INCONSISTENT:2,NEUTRAL:1,NOT_ASSESSED:1});
  expect(profiles[0].highInconsistent).toBe(1);
  expect(profiles[0].missing).toBe(1);
  expect(profiles[1].savedNotAssessed).toBe(1);
  expect(profiles[2].missing).toBe(1);
  for(const p of profiles)expect(Object.values(p.counts).reduce((a,b)=>a+b,0)).toBe(6);
 });
 it("filters diagnosticity, cell state, stale and session-level assumptions",()=>{
  const d=ready();
  expect(filterAch(d,{...defaultAchFilters,diagnosticity:"HIGH",state:"INCONSISTENT"}).map(r=>r.id)).toEqual([demoId(1402)]);
  expect(filterAch(d,{...defaultAchFilters,member:demoId(1300),review:"REQUIRED"}).map(r=>r.id)).toEqual([demoId(1403),demoId(1405)]);
  expect(filterAch(d,{...defaultAchFilters,assumptions:"review"})).toHaveLength(6);
  expect(filterAch(d,{...defaultAchFilters,material:demoId(13)})).toHaveLength(2);
 });
 it("separates stale high diagnosticity inconsistencies and matches explicit finding material",()=>{
  const d=ready(),row=d.evidence[2],m=d.members[0];
  const changed={...d,cells:d.cells.map(c=>c.evidenceId===row.id&&c.memberId===m.id?{...c,review:"REQUIRED" as const}:c)};
  const profile=comparisonProfile(changed,changed.evidence)[0];
  expect(profile.highInconsistent).toBe(1);expect(profile.highInconsistentStale).toBe(1);
  const finding={id:demoId(9876),kind:"FINDING" as const,label:"Recorded finding",revision:1,pinned:null,current:null,missing:false,supporting:[demoId(13)],contradicting:[]};
  const linked={...d,materials:[...d.materials,finding],evidence:d.evidence.map(r=>r.id===d.evidence[0].id?{...r,material:[finding.id]}:r)};
  expect(filterAch(linked,{...defaultAchFilters,material:demoId(13)}).map(r=>r.id)).toContain(d.evidence[0].id);
 });
 it("excludes reversibly without changing evidence, membership, cells or old counts",()=>{
  const d=ready(),before=JSON.stringify(d),s=sensitivity(d,new Set([demoId(1402),demoId(9999)]));
  expect(s.removed).toHaveLength(1);expect(s.included).toHaveLength(5);
  expect(s.deltas[0]).toMatchObject({inconsistent:-1,highInconsistent:-1});
  expect(sensitivity(d,new Set()).filtered).toEqual(s.full);
  expect(JSON.stringify(d)).toBe(before);
 });
 it("uses pinned hypothesis propositions and detects changed versions without rewriting cells",()=>{
  const f=initialAchDemo(),old=f.hypotheses[0],newVersion={...old,id:demoId(7777),revision:2,proposition:"Revised hypothesis proposition changes the alternative."};
  const data=ready({...f,hypotheses:[newVersion,...f.hypotheses.slice(1)]});
  expect(data.members[0].review).toBe("REQUIRED");
  expect(data.members[0].pinned?.proposition).toBe(old.proposition);
  expect(data.members[0].current?.proposition).toBe(newVersion.proposition);
  expect(data.cells.filter(c=>c.memberId===data.members[0].id).every(c=>c.review==="REQUIRED")).toBe(true);
  expect(canEditCell(data,data.evidence[0],data.members[0])).toBe(false);
  expect(data.cells.find(c=>c.memberId===data.members[0].id)?.assessmentHypothesis?.id).toBe(old.id);
 });
 it("blocks malformed duplicates, cross-session records and unknown review writes",()=>{
  const f=initialAchDemo(),c=f.entries.find(e=>e.kind==="ACH_CELL")!;
  expect(projectAchDemo({...f,entries:[...f.entries,{...c,id:demoId(9999)}]}).status).toBe("unavailable");
  expect(projectAchDemo({...f,entries:[...f.entries,{...c,id:demoId(9999),session_id:demoId(9998)}]}).status).toBe("unavailable");
  const d=projectAch(f.session,f.entries,f.hypotheses,f.versions,null,f.assumptions,null);
  if(d.status!=="ready")throw Error("expected degraded ready");
  expect(canEditCell(d,d.evidence[0],d.members[0])).toBe(false);
 });
 it("projects 8 × 40 = 320 saved cells with correct denominators",()=>{
  const d=ready(initialAchDemo(true));
  expect(d.members).toHaveLength(8);expect(d.evidence).toHaveLength(40);expect(d.cells).toHaveLength(320);
  expect(comparisonProfile(d,d.evidence).every(p=>p.population===40&&Object.values(p.counts).reduce((a,b)=>a+b,0)===40)).toBe(true);
  expect(cellMap(d).get(pairKey(d.evidence[39].id,d.members[7].id))).toBeDefined();
 });
 it("validates local edits and retains revision history without modifying prior state",()=>{
  const s=initialAchDemo(),d=ready(s);
  expect(editAchDemo(s,d.evidence[0].id,d.members[0].id,"NEUTRAL","short")).toBeNull();
  const next=editAchDemo(s,d.evidence[0].id,d.members[0].id,"NEUTRAL","Synthetic analyst changed the assessment after review.");
  expect(next?.session.revision).toBe(s.session.revision+1);expect(next?.journal.length).toBe(s.journal.length+1);
  expect(ready(s).cells[0].state).toBe("CONSISTENT");
  expect(ready(next!).cells.find(c=>c.evidenceId===d.evidence[0].id&&c.memberId===d.members[0].id)?.state).toBe("NEUTRAL");
 });
});
