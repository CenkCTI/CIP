import { describe,expect,it } from "vitest";
import { readFileSync } from "node:fs";
import { entrySchemas,materialTypes } from "@/lib/analysis/structured/schema";

describe("PREVIEW-4E Structured Analysis integration",()=>{
 it("supports an explicit assessment material without changing MITRE identity",()=>{
  expect(materialTypes).toContain("MITRE");expect(materialTypes).toContain("BEHAVIOR_ASSESSMENT");
  expect(entrySchemas.MATERIAL.safeParse({type:"BEHAVIOR_ASSESSMENT",recordId:"e2000000-0000-4000-8000-000000000001",role:"SUPPORTING",reason:"Explicit analytical dependency."}).success).toBe(true);
 });
 it("keeps taxonomy mapping and assessment revision dependencies distinct",()=>{
  const sql=readFileSync("supabase/migrations/202612020097_preview4e_structured_attack_integration.sql","utf8");
  expect(sql).toContain("p_type='BEHAVIOR_ASSESSMENT'");
  expect(sql).toContain("assessmentReviewId");
  expect(sql).toContain("p_type<>'MITRE'");
  expect(sql).toContain("structured_material_base_v1");
 });
 it("exposes mapping context without calling it an observation",()=>{
  const ui=readFileSync("src/components/analysis/structured/session-tools.tsx","utf8");
  expect(ui).toContain("Mapping is not an observed assessment");
  expect(ui).toContain("Pinned assessment");
  expect(ui).toContain("not taxonomy, source quality, confidence, independent confirmation or attribution");
 });
});
