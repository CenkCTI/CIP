import {describe,it,expect} from "vitest";
import {historyDemoMethods,historyDemoPair,demoFrozenId} from "@/lib/analysis/structured/visual/history-demo";
import {historicalSource,historyBundleSchema,historyDiff,defaultFreezeConfig,freezePacket} from "@/lib/analysis/structured/visual/history-model";
import {renderJson,renderSvg,renderHtml} from "@/lib/analysis/structured/visual/output-render";
const stamp="2026-12-04T15:00:00.000Z";
describe("3.1J saved history and frozen outputs",()=>{
 it("projects all six historical methods using saved context alone",()=>{
  for(const method of historyDemoMethods){const [b]=historyDemoPair(method),s=historicalSource(b)!;expect(s.method).toBe(method);expect(s.revision).toBe(b.revision);const config=defaultFreezeConfig(s);const o=freezePacket(b,config,stamp,demoFrozenId(1));expect(o.captureMode).toBe("FROZEN");expect(o.source.revision).toBe(b.revision);expect(renderSvg(o).svg).toContain("Frozen saved-revision section");expect(renderHtml(o)).toContain("Capture mode");}
 });
 it("retains frozen bytes of semantic JSON and source revision after changes",()=>{
  for(const method of historyDemoMethods){const [old,next]=historyDemoPair(method),s=historicalSource(old)!,config=defaultFreezeConfig(s),p=freezePacket(old,config,stamp,demoFrozenId(2)),stored=renderJson(p);const newer=historicalSource(next)!;expect(newer.revision).toBeGreaterThan(s.revision);expect(historyDiff(old,next).records.some(r=>r.change!=="UNCHANGED")||historyDiff(old,next).metadata.length>0).toBe(true);expect(renderJson(p)).toBe(stored);expect(renderJson(freezePacket(old,config,stamp,demoFrozenId(2)))).toBe(stored);}
 });
 it("represents archived records and rejects foreign or inconsistent journal identities",()=>{
  const [a,b]=historyDemoPair("SB");if(a.kind!=="SESSION"||b.kind!=="SESSION")throw Error("fixture");
  expect(historyDiff(a,b).records.some(x=>x.change==="ARCHIVED")).toBe(true);
  expect(historicalSource(b)!.candidates.find(c=>c.id==="records")!.rows.some(r=>r.fields.some(f=>f.label==="Saved lifecycle"&&f.value==="ARCHIVED"))).toBe(true);
  expect(historyBundleSchema.safeParse({...a,entries:[{...a.entries[0],project_id:demoFrozenId(2)},...a.entries.slice(1)]}).success).toBe(false);
  expect(historyBundleSchema.safeParse({...a,revision:a.revision+1}).success).toBe(false);
 });
 it("rejects foreign selected records and retains exact historical judgment basis",()=>{
  const [b]=historyDemoPair("JUDGMENT");const s=historicalSource(b)!;expect(()=>freezePacket(b,{...defaultFreezeConfig(s),excluded:["not-a-record"]},stamp,demoFrozenId(1))).toThrow("Invalid output selection");
  expect(s.candidates.find(c=>c.id==="judgment-basis")!.rows.every(r=>r.relation&&r.fields.some(f=>f.label==="Pinned version"))).toBe(true);
 });
});
