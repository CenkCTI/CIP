import {describe,it,expect} from "vitest";
import {intrusionHistoryFixtures} from "@/lib/analysis/structured/visual/intrusion-history-demo";
import {portableSnapshot,validatePortableSnapshot,resolveReferenceMapping,portableFrozenReference} from "@/lib/analysis/structured/ctm-intrusion-contract";
import {historicalSource,defaultFreezeConfig,freezePacket} from "@/lib/analysis/structured/visual/history-model";
import {integrationFixture} from "@/lib/analysis/structured/visual/intrusion-integration-demo";
describe("CTM intrusion reference contract",()=>{
 it("maps one canonical identity across three independently versioned snapshots",()=>{
  const canonical=integrationFixture().basis.id;
  for(const b of intrusionHistoryFixtures()){
   const p=portableSnapshot(b),before=JSON.stringify(p);
   expect(validatePortableSnapshot(p)).toEqual(p);
   expect(p.references.some(r=>r.namespace==="EVIDENCE"&&r.id===canonical)).toBe(true);
   const mappings=[...new Map(p.references.map(r=>[r.namespace+":"+r.id,{namespace:r.namespace,sourceId:r.id,destinationId:r.id}])).values()];
   expect(resolveReferenceMapping(p,mappings)).toHaveLength(p.references.length);
   expect(JSON.stringify(p)).toBe(before);
   expect(()=>resolveReferenceMapping(p,mappings.slice(1))).toThrow("Unresolved CTM reference");
   expect(()=>resolveReferenceMapping(p,[...mappings,mappings[0]])).toThrow("Ambiguous CTM identity mapping");
   expect(()=>validatePortableSnapshot({...p,modelVersion:99})).toThrow();
   expect(()=>validatePortableSnapshot({...p,references:p.references.slice(1)})).toThrow("Incomplete or inconsistent");
  }
 });
 it("omits absent optional review references and preserves typed review identities",()=>{
  const b=intrusionHistoryFixtures()[0];if(b.kind!=="SESSION")throw Error("fixture");
  const original=portableSnapshot(b);
  expect(original.references.some(r=>r.path.endsWith("/sourceReview")||r.path.endsWith("/behaviorReview"))).toBe(false);
  const reviewId="36000000-0000-4000-8000-000000009997";
  const updated={...b,entries:b.entries.map(e=>e.kind==="DM_EVENT"?{...e,data:{...e.data,pins:(e.data.pins as Record<string,unknown>[]).map(p=>({...p,sourceReview:reviewId}))}}:e)};
  const manifest=portableSnapshot(updated);
  expect(manifest.references.filter(r=>r.path.endsWith("/sourceReview"))).toEqual([expect.objectContaining({namespace:"SOURCE_REVIEW",id:reviewId})]);
  expect(manifest.references.some(r=>r.path.endsWith("/behaviorReview"))).toBe(false);
 });
 it("rejects unknown kinds and retains cross-session endpoint and canonical references",()=>{
  const b=intrusionHistoryFixtures()[1];if(b.kind!=="SESSION")throw Error("fixture");
  const p=portableSnapshot(b);
  expect(p.references.some(r=>r.path.endsWith("/targetSessionId")&&r.namespace==="SESSION")).toBe(true);
  expect(p.references.some(r=>r.path.includes("/recordPins/1/id")&&r.revision!==undefined)).toBe(true);
  expect(()=>portableSnapshot({...b,entries:[{...b.entries[0],kind:"UNKNOWN_KIND"},...b.entries.slice(1)]})).toThrow("Unsupported entry kind");
 });
 it("keeps frozen artifact payload and renderer identity separate from outer reference mapping",()=>{
  const b=intrusionHistoryFixtures()[0];if(b.kind!=="SESSION")throw Error("fixture");
  const output=freezePacket(b,defaultFreezeConfig(historicalSource(b)!),"2026-12-10T00:00:00.000Z","36000000-0000-4000-8000-000000009998");
  const input={projectId:b.session.project_id,sessionId:b.session.id,sourceRevision:b.revision,sourceToken:b.token,fingerprint:"b".repeat(64),rendererVersion:2,payload:output};
  expect(portableFrozenReference(input).payload).toEqual(output);
  expect(()=>portableFrozenReference({...input,rendererVersion:1})).toThrow("Unsupported frozen artifact");
 });
});
