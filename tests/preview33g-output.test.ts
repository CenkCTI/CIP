import {describe,it,expect} from "vitest";
import {intrusionHistoryFixtures} from "@/lib/analysis/structured/visual/intrusion-history-demo";
import {historicalSource,defaultFreezeConfig,freezePacket,historyBundleSchema} from "@/lib/analysis/structured/visual/history-model";
import {analyticalOutputSchema} from "@/lib/analysis/structured/visual/output-model";
import {renderSvg,renderJson,renderHtml} from "@/lib/analysis/structured/visual/output-render";
import {historyDemoPair,demoFrozenId} from "@/lib/analysis/structured/visual/history-demo";
import {integrationFixture} from "@/lib/analysis/structured/visual/intrusion-integration-demo";
import {integrationOutputs} from "@/lib/analysis/structured/visual/intrusion-output";
const stamp="2026-12-10T00:00:00.000Z",oid=demoFrozenId(10);
describe("PREVIEW-3.3G historical and renderer contracts",()=>{
 it("renders three model-specific diagrams with strict versioned slots",()=>{
  for(const [i,b] of intrusionHistoryFixtures().entries()){
   const s=historicalSource(b)!;expect(s).not.toBeNull();
   const packet=freezePacket(b,defaultFreezeConfig(s),stamp,oid);
   expect(packet.layout).toBe(["DIAMOND","CHAIN","PYRAMID"][i]);expect(packet.rendererVersion).toBe(2);
   expect(renderSvg(packet).svg).toContain("Renderer version: 2");
   expect(renderHtml(packet)).toContain("Renderer version");
   expect(analyticalOutputSchema.safeParse({...packet,rendererVersion:undefined}).success).toBe(false);
   expect(analyticalOutputSchema.safeParse({...packet,rendererVersion:99}).success).toBe(false);
   expect(analyticalOutputSchema.safeParse({...packet,rows:packet.rows.map(r=>({...r,matrix:r.matrix?.slice(1)}))}).success).toBe(false);
  }
 });
 it("keeps historical saved states and frozen content unchanged after later revisions",()=>{
  for(const b of intrusionHistoryFixtures()){
   if(b.kind!=="SESSION")throw Error("fixture");
   const s=historicalSource(b)!,c=defaultFreezeConfig(s),packet=freezePacket(b,c,stamp,oid),json=renderJson(packet),svg=renderSvg(packet).svg;
   const next=historyBundleSchema.parse({...b,revision:b.revision+1,session:{...b.session,revision:b.revision+1,title:"Later revised session"}});
   expect(historicalSource(next)?.title).toBe("Later revised session");
   expect(renderJson(freezePacket(b,c,stamp,oid))).toBe(json);
   expect(renderSvg(packet).svg).toBe(svg);
  }
 });
 it("retains legacy renderer 1 contract and refuses v2 on a generic layout",()=>{
  const [b]=historyDemoPair("SB"),packet=freezePacket(b,defaultFreezeConfig(historicalSource(b)!),stamp,oid);
  expect(packet.rendererVersion).toBeUndefined();expect(renderJson(packet)).not.toContain("rendererVersion");expect(renderSvg(packet).svg).not.toContain("Renderer version:");
  expect(analyticalOutputSchema.safeParse({...packet,rendererVersion:2}).success).toBe(false);
 });
 it("distinguishes saved assignments from live external coverage",()=>{
  const [,b]=intrusionHistoryFixtures(),s=historicalSource(b)!;
  const c=s.candidates.find(c=>c.id==="cross-assignments")!;
  expect(c.rows.flatMap(r=>r.matrix??[]).some(m=>m.state.includes("coverage not captured"))).toBe(true);
  expect(c.rows.flatMap(r=>r.matrix??[]).every(m=>!m.state.includes("VERIFIED"))).toBe(true);
  const f=integrationFixture(),live=integrationOutputs(f.chain.session,f.data)!;
  expect(live.candidates[0].rows.flatMap(r=>r.matrix??[]).some(m=>m.state.includes("VERIFIED 1"))).toBe(true);
  expect(live.limitations.join(" ")).toContain("not an immutable multi-session capture");
 });
 it("redacts exact internal canonical references from portable analytical reports",()=>{
  const b=intrusionHistoryFixtures()[0],s=historicalSource(b)!,p=freezePacket(b,defaultFreezeConfig(s),stamp,oid);
  expect(renderJson(p)).not.toContain(integrationFixture().basis.id);
 });
});
