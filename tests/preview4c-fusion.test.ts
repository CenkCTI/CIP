import { describe,expect,it } from "vitest";
import { readFileSync } from "node:fs";
import { parseInventoryFilters } from "@/lib/fusion/inventory";

describe("PREVIEW-4C Fusion behavioral enrichment",()=>{
 it("normalizes an exact ATT&CK filter and rejects broad input",()=>{
  expect(parseInventoryFilters({attack:" t1059.001 "}).attack).toBe("T1059.001");
  expect(parseInventoryFilters({attack:"T1059.001,T1078"}).attack).toBe("");
 });
 it("defines only explicit Fusion ATT&CK populations",()=>{
  const migration=readFileSync("supabase/migrations/202612020095_preview4c_fusion_behavioral_enrichment.sql","utf8");
  expect(migration).toContain("'ANNOTATION'::text");
  expect(migration).toContain("threat_actor_mitre_techniques");
  expect(migration).toContain("campaign_mitre_techniques");
  expect(migration).toContain("malware_mitre_techniques");
  expect(migration).not.toContain("record_type='SOURCE'");
  expect(migration).toContain("security_invoker = true");
 });
 it("keeps mapping context, rationale and source quality separate in the inspector",()=>{
  const component=readFileSync("src/components/fusion/fusion-attack-provenance.tsx","utf8");
  expect(component).toContain("mapping.mappingRationale");
  expect(component).toContain("quality.source_reliability");
  expect(component).toContain("quality.credibility");
  expect(component).toContain("do not establish independence or corroboration");
 });
});
