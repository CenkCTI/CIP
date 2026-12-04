import {describe,it,expect} from "vitest";
import {gradeCount,qualityMetrics,qualitySelection,projectQic,reconcileDrill,sameScope,snapshotSchema} from "@/lib/analysis/structured/visual/qic-projection";
import {qicDemoFixture,qicDemoDrill,qicDemoReadAt} from "@/lib/analysis/structured/visual/qic-demo";
import {projectSession} from "@/lib/analysis/structured/visual/projection";
const project=(narrow=false,selection=qualitySelection(null,null,null,null,null))=>{const f=qicDemoFixture(narrow);return projectQic(f.session,f.entries,projectSession(f.session,f.entries,f.current),f.snapshot,qicDemoReadAt,selection,qicDemoDrill(f,selection));};
describe("canonical QIC view projection",()=>{
 it("keeps F and 6 distinct from not evaluated and stale overlapping",()=>{
  const {snapshot}=qicDemoFixture();
  expect(snapshotSchema.safeParse(snapshot).success).toBe(true);
  expect(qualityMetrics(snapshot,"source")).toEqual({population:5,assessed:3,unassessed:1,unavailable:1,stale:2});
  expect(gradeCount(snapshot,"source","F")).toBe(1);
  expect(gradeCount(snapshot,"annotation","6")).toBe(1);
  expect(gradeCount(snapshot,"annotation","1")).toBe(0);
  expect(qualityMetrics(snapshot,"annotation").population).toBe(26);
 });
 it("reconciles all contributing rows across page boundaries",()=>{
  const f=qicDemoFixture();
  const first=qualitySelection("annotation",null,"1","dashboard",f.snapshot.token),second=qualitySelection("annotation",null,"2","dashboard",f.snapshot.token);
  const a=reconcileDrill(qicDemoDrill(f,first),f.snapshot,7,first),b=reconcileDrill(qicDemoDrill(f,second),f.snapshot,7,second);
  expect(a.status).toBe("ready");expect(b.status).toBe("ready");
  if(a.status==="ready"&&b.status==="ready"){expect(a.total).toBe(26);expect(a.rows).toHaveLength(20);expect(b.rows).toHaveLength(6);expect(new Set([...a.rows,...b.rows].map(r=>r.id)).size).toBe(26);}
 });
 it("rejects mismatched counts, tokens, duplicates and wrong filters",()=>{
  const f=qicDemoFixture(),s=qualitySelection("annotation","6","1","dashboard",f.snapshot.token),d=qicDemoDrill(f,s)!;
  expect(reconcileDrill({...d,total:9},f.snapshot,7,s).status).toBe("changed");
  expect(reconcileDrill({...d,token:"f".repeat(64)},f.snapshot,7,s).status).toBe("changed");
  expect(reconcileDrill({...d,rows:[{...d.rows[0],grade:"3"}]},f.snapshot,7,s).status).toBe("changed");
  expect(reconcileDrill(null,f.snapshot,7,s).status).toBe("unavailable");
 });
 it("preserves seven analyst states, exact historical scope and immutable snapshot",()=>{
  const a=project(),b=project(true);
  expect(a.status).toBe("ready");expect(b.status).toBe("ready");
  if(a.status!=="ready"||b.status!=="ready")return;
  expect(a.dimensions).toHaveLength(7);
  expect(a.dimensions.every(d=>d.review==="REQUIRED")).toBe(true);
  expect(sameScope(a.scope,a.dimensions[0].scope)).toBe(true);
  expect(sameScope(b.scope,b.dimensions[0].scope)).toBe(false);
  expect(a.dimensions[0].snapshot).toEqual(b.dimensions[0].snapshot);
  expect(a.snapshot?.token).not.toBe(a.dimensions[0].snapshot?.token);
 });
 it("exposes missing current quality as unavailable, not zero",()=>{
  const f=qicDemoFixture();
  const d=projectQic(f.session,f.entries,projectSession(f.session,f.entries,f.current),null,qicDemoReadAt,qualitySelection(null,null,null,null,null));
  if(d.status!=="ready")throw Error("expected valid session");
  expect(d.snapshot).toBeNull();expect(d.dimensions.every(d=>d.review==="UNKNOWN")).toBe(true);
 });
 it("rejects a previous scope revision even if the input token is unchanged",()=>{
  const f=qicDemoFixture(),selection=qualitySelection("source",null,"1","dashboard",f.snapshot.token,"6");
  const p=projectQic(f.session,f.entries,projectSession(f.session,f.entries,f.current),f.snapshot,qicDemoReadAt,selection,qicDemoDrill(f,selection));
  if(p.status!=="ready")throw Error("expected valid session");
  expect(p.drill.status).toBe("changed");
 });
 it("validates the filter family, grade, date and bounded page",()=>{
  expect(qualitySelection("lineage","STALE","999","lineage","invalid")).toEqual({view:"lineage",family:"lineage",grade:null,page:500,token:null});
  expect(qualitySelection("foreign","A","-1","bad",null).family).toBeNull();
 });
});
