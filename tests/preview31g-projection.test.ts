import {describe,it,expect} from "vitest";
import {judgmentDemoVersions,projectJudgmentDemo} from "@/lib/analysis/structured/visual/judgment-demo";
import {argumentGraph,diffBasis,stableJson,projectJudgment,type JudgmentReady} from "@/lib/analysis/structured/visual/judgment-projection";
import {demoId} from "@/lib/analysis/structured/visual/preview-demo";
const ready=(...args:Parameters<typeof projectJudgmentDemo>)=>{const d=projectJudgmentDemo(...args);if(d.status!=="ready")throw Error("Fixture unavailable");return d;};
describe("3.1G exact judgment graph",()=>{
 it("preserves each saved role and record, with no inferred direct edge",()=>{
  const d=ready(),graph=argumentGraph(d,d.basis,false);
  expect(d.basis).toHaveLength(9);expect(graph.edges).toHaveLength(d.basis.length);
  expect(graph.edges.every(e=>e.from==="judgment|"+d.shown.id&&e.kind==="DIRECT_BASIS")).toBe(true);
  expect(graph.edges.map(e=>e.role).sort()).toEqual(d.basis.map(b=>b.role).sort());
 });
 it("separates current membership and explicit secondary edges",()=>{
  const d=ready(undefined,undefined,demoId(1)),graph=argumentGraph(d,d.basis,true);
  expect(graph.edges.filter(e=>e.kind==="DIRECT_BASIS")).toHaveLength(9);
  expect(graph.edges.some(e=>e.kind==="SESSION_MEMBERSHIP")).toBe(true);
  expect(graph.edges.some(e=>e.kind==="SECONDARY_DEPENDENCY")).toBe(true);
  expect(graph.edges.filter(e=>e.kind!=="DIRECT_BASIS").every(e=>!e.from.startsWith("judgment|"))).toBe(true);
 });
 it("preserves historical confidence and statement when dependencies change",()=>{
  const base=ready(),changed=ready(undefined,undefined,"",true);
  expect(changed.review).toBe("REQUIRED");expect(changed.shown.data).toEqual(base.shown.data);
  expect(changed.basis.map(b=>b.pinned)).toEqual(base.basis.map(b=>b.pinned));
  const labels=changed.basis.flatMap(b=>b.changes).join(" ");
  expect(labels).toContain("Assumption revision changed");expect(labels).toContain("Hypothesis revision changed");expect(labels).toContain("Analytical session revision changed");expect(labels).toContain("Source reliability or provenance changed");expect(labels).toContain("Behavioral assessment context/revision changed");
  expect(ready(judgmentDemoVersions[0].id,undefined,"",true).review).toBe("HISTORICAL");
 });
 it("compares immutable basis by role/record, including added, removed and changed",()=>{
  const d=ready(),diff=diffBasis(d.comparison!.basis,d.basis);
  expect(diff.filter(x=>x.change==="ADDED")).toHaveLength(1);
  expect(diff.filter(x=>x.change==="UNCHANGED")).toHaveLength(8);
  expect(diffBasis(d.basis,d.comparison!.basis).filter(x=>x.change==="REMOVED")).toHaveLength(1);
  const a=d.basis[0],altered={...a,pinned:{...a.pinned,revision:99}};
  expect(diffBasis([a],[altered])[0].change).toBe("CHANGED");
  expect(stableJson({a:1,b:[2,3]})).toBe(stableJson({b:[2,3],a:1}));
 });
 it("rejects incomplete or foreign saved basis and fails closed on unknown live state",()=>{
  const d=ready(),rows=d.basis.map(b=>({id:b.id,role:b.role,record_id:b.recordId,binding:b.pinned,current_binding:b.current}));
  expect(projectJudgment(d.shown,d.latest,rows.slice(1),d.timeline,3,null).status).toBe("unavailable");
  expect(projectJudgment(d.shown,d.latest,[{...rows[0],project_id:demoId(999)},...rows.slice(1)],d.timeline,3,null).status).toBe("unavailable");
  const unknown=projectJudgment(d.shown,d.latest,rows.map(r=>({...r,current_binding:undefined})),d.timeline,3,null) as JudgmentReady;
  expect(unknown.review).toBe("UNKNOWN");expect(unknown.basis.every(b=>b.review==="UNKNOWN")).toBe(true);
 });
});
