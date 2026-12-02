import {describe,it,expect} from "vitest";
import {readFileSync} from "node:fs";
describe("PREVIEW-4F profile integration",()=>{
 const migration=readFileSync("supabase/migrations/202612020098_preview4f_threat_profiles.sql","utf8");
 const panel=readFileSync("src/components/attack/threat-behavior-profile.tsx","utf8");
 const loader=readFileSync("src/lib/attack/threat-profiles.ts","utf8");
 const detail=readFileSync("src/app/projects/[id]/[module]/[entityId]/page.tsx","utf8");
 it("reuses explicit relationships and separate official tactic memberships",()=>{
  for(const name of ["threat_actor_mitre_techniques","campaign_mitre_techniques","malware_mitre_techniques"])expect(migration).toContain(name);
  expect(migration).toContain("count(distinct mitre_technique_id)");
  expect(migration).not.toContain("create table");
 });
 it("scopes shared annotation context to exact canonical IDs",()=>{
  expect(migration).toContain("e.source_annotation_id=m.source_annotation_id");
  expect(migration).toContain("e.threat_actor_id=p.profile_id");
  expect(migration).toContain("security_invoker=true");
  expect(loader).toContain('eq("assessment_scope","INVESTIGATION")');
 });
 it("integrates existing detail pages without inference",()=>{
  expect(detail).toContain("<ThreatBehaviorProfile");
  expect(panel).toContain("not an entity-level assessment");
  expect(panel).toContain("Capability and source-reported behavior are not evidence of observed use");
  expect(panel).toContain("Missing associations may reflect incomplete data");
 });
});
