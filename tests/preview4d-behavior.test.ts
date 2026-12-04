import { describe,expect,it } from "vitest";
import { readFileSync } from "node:fs";
import { behaviorAssessmentInput } from "@/lib/attack/assessments/schema";

const base={techniqueId:"b6000000-0000-4000-8000-000000000002",assessmentId:null,expectedReviewId:null,
 requestId:"d1000000-0000-4000-8000-000000000001",status:"SUSPECTED",context:"Investigation scope",observationStart:null,observationEnd:null,
 rationale:"The available information supports a suspected assessment.",supportingAnnotationIds:[],contradictingAnnotationIds:[],limitations:"",coverageContext:"",alternativeInterpretations:""};
describe("PREVIEW-4D behavioral assessments",()=>{
 it("keeps not assessed as absence and validates bounded absence semantics",()=>{
  expect(behaviorAssessmentInput.safeParse(base).success).toBe(true);
  expect(behaviorAssessmentInput.safeParse({...base,status:"ASSESSED_NOT_OBSERVED"}).success).toBe(false);
  expect(behaviorAssessmentInput.safeParse({...base,status:"ASSESSED_OBSERVED"}).success).toBe(false);
 });
 it("requires distinct evidence roles",()=>{
  const id="b5000000-0000-4000-8000-000000000002";
  expect(behaviorAssessmentInput.safeParse({...base,supportingAnnotationIds:[id],contradictingAnnotationIds:[id]}).success).toBe(false);
 });
 it("defines immutable owner-scoped revisions and current freshness",()=>{
  const sql=readFileSync("supabase/migrations/202612020096_preview4d_behavior_assessments.sql","utf8");
  expect(sql).toContain("technique_behavior_review_history_immutable");
  expect(sql).toContain("security definer set search_path=''");
  expect(sql).toContain("review_required");
  expect(sql).toContain("REQUEST_ID_REUSED");
  expect(sql).toContain("EDIT_CONFLICT");
 });
 it("renders a dynamic matrix without labeling mappings as detections",()=>{
  const ui=readFileSync("src/components/attack/adversary-behavior-workspace.tsx","utf8");
  expect(ui).toContain("data.tactics.map");
  expect(ui).toContain("not automatically detected, observed, corroborated or attributed");
  expect(ui).toContain("Reference only");
 });
});
