import {describe,it,expect} from "vitest";
import {integrationFixture,id} from "@/lib/analysis/structured/visual/intrusion-integration-demo";
import {integration} from "@/lib/analysis/structured/visual/intrusion-integration";
import {storedIntrusionLink,intrusionLinkSchema} from "@/lib/analysis/structured/intrusion-link";
import {id as popId} from "@/lib/analysis/structured/visual/pyramid-demo";
import {id as ckId} from "@/lib/analysis/structured/visual/kill-chain-demo";
import {projectSession} from "@/lib/analysis/structured/visual/projection";
import {historyBundleSchema,historicalSource} from "@/lib/analysis/structured/visual/history-model";
describe("PREVIEW-3.3F canonical integration",()=>{
 it("groups exact canonical EVIDENCE references without inferring phase assignments",()=>{
  const f=integrationFixture();if(f.data.status!=="ready")throw Error("unavailable");
  const u=f.data.usage.find(x=>x.recordId===f.basis.id)!;
  expect(new Set(u.uses.map(x=>x.method))).toEqual(new Set(["DM","CKC","POP"]));
  expect(f.data.cells).toHaveLength(42);
  expect(f.data.cells.find(c=>c.phase==="EXPLOITATION"&&c.tier==="HASH")?.links[0].coverage).toBe("VERIFIED");
  expect(f.data.cells.find(c=>c.phase==="EXPLOITATION"&&c.tier==="TTP")?.links[0].coverage).toBe("GAP");
  const chain={...f.chain,entries:f.chain.entries.filter(e=>e.kind!=="INTRUSION_LINK")};
  const d=integration(f.chain.session.project_id,chain,f.diamond,f.pyramid);if(d.status!=="ready")throw Error("unavailable");
  expect(d.usage.length).toBeGreaterThan(0);expect(d.cells.every(c=>c.links.length===0)).toBe(true);
 });
 it("withdraws verified state when the endpoint, material or coverage basis changes",()=>{
  const f=integrationFixture(),project=f.chain.session.project_id;
  const variants=[
   {...f.pyramid,entries:f.pyramid.entries.map(e=>e.id===popId(8)?{...e,revision:20}:e)},
   {...f.pyramid,entries:f.pyramid.entries.map(e=>e.id===popId(6)?{...e,revision:20}:e)},
   {...f.pyramid,current:null},
  ];
  for(const p of variants){const d=integration(project,f.chain,f.diamond,p);if(d.status!=="ready")throw Error("unavailable");expect(d.cells.find(c=>c.phase==="EXPLOITATION"&&c.tier==="HASH")?.links[0].coverage).toBe("REVIEW_REQUIRED");}
  const chain={...f.chain,entries:f.chain.entries.filter(e=>e.id!==ckId(9))};
  const d=integration(project,chain,f.diamond,f.pyramid);if(d.status!=="ready")throw Error("unavailable");
  expect(d.links.every(l=>l.state==="UNAVAILABLE")).toBe(true);
 });
 it("rejects foreign population and malformed link pins",()=>{
  const f=integrationFixture(),e=f.chain.entries.find(e=>e.id===id(17))!;
  expect(storedIntrusionLink.safeParse(e.data).success).toBe(true);
  expect(intrusionLinkSchema.safeParse(e.data).success).toBe(false);
  expect(storedIntrusionLink.safeParse({...e.data,expectedTargetRevision:99}).success).toBe(false);
  expect(integration(f.chain.session.project_id,f.chain,{...f.diamond,session:{...f.diamond.session,project_id:id(90)}},f.pyramid).status).toBe("unavailable");
  expect(projectSession({...f.chain.session,method:"DM"},f.chain.entries,f.chain.current).status).toBe("unavailable");
 });
 it("retains saved endpoint pins in historical reconstruction",()=>{
  const f=integrationFixture(),s=f.chain.session;
  const b=historyBundleSchema.parse({kind:"SESSION",schemaVersion:1,revision:s.revision,savedAt:s.updated_at,token:"a".repeat(64),session:s,entries:f.chain.entries.map(e=>({...e,project_id:s.project_id}))});
  expect(historicalSource(b)?.candidates.find(c=>c.id==="records")?.rows.find(r=>r.key===id(17))?.dependencies).toContainEqual({label:"Pinned record revision",value:"8"});
 });
});
