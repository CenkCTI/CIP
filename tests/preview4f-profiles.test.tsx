import {describe,it,expect,vi} from "vitest";
import { render,screen } from "@testing-library/react";
import {ThreatBehaviorProfile} from "@/components/attack/threat-behavior-profile";
const {load}=vi.hoisted(()=>({load:vi.fn()}));
vi.mock("@/lib/attack/threat-profiles",()=>({loadThreatBehaviorProfile:load,profilePageSize:25}));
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

const props={projectId:"project",module:"malware" as const,profileId:"malware",page:1,entity:{name:"Synthetic sample",behavior:"Supports a capability"}};
describe("Threat Behavior Profile rendering",()=>{
 it("displays distinct official memberships, scope and exact technique link",async()=>{
  load.mockResolvedValue({
    summary:{unique_techniques:1,tactic_memberships:3,parent_techniques:1,subtechniques:0,unresolved:0},
    tactics:[{tactic:"Execution",technique_count:1},{tactic:"Persistence",technique_count:1},{tactic:"Privilege Escalation",technique_count:1}],
    rows:[{mitre_technique_id:"technique-uuid",attack_id:"T1078",analyst_name:"Preserved analyst name",official_name:"Valid Accounts",
      release_version:"20.1",official_tactics:["Execution","Persistence","Privilege Escalation"],catalog_status:"CATALOG_MATCHED",technique_kind:"TECHNIQUE",
      relationship_table:"malware_mitre_techniques",linked_at:"2026-01-01",officialUrl:"https://attack.mitre.org/techniques/T1078/",parentAttackId:null}],
    mappings:[],mappingCount:0,assessments:[{mitre_technique_id:"technique-uuid",assessment_scope:"INVESTIGATION",assessment_status:"ASSESSED_OBSERVED",
      assessment_context:"Bounded investigation",revision:2,review_required:true,observation_start:null,observation_end:null,limitations:"Not a malware-specific conclusion"}],
    options:[],optionsAvailable:true,comparison:null,compareError:false,
  });
  render(await ThreatBehaviorProfile(props));
  expect(screen.getByText("Unique techniques")).toBeInTheDocument();
  expect(screen.getByText("Tactic memberships")).toBeInTheDocument();
  expect(screen.getByRole("link",{name:"T1078 · Valid Accounts"})).toHaveAttribute("href","/projects/project/mitre/technique-uuid");
  expect(screen.getByText(/Investigation assessment context — not an entity-level assessment/)).toBeInTheDocument();
  expect(screen.getByText(/ASSESSED_OBSERVED · revision 2 · Review Required/)).toBeInTheDocument();
  expect(screen.getByText(/Capability and source-reported behavior are not evidence of observed use/)).toBeInTheDocument();
 });
 it("does not turn a failed profile query into a zero-count profile",async()=>{
  load.mockResolvedValue(null);
  render(await ThreatBehaviorProfile(props));
  expect(screen.getByRole("status")).toHaveTextContent("Profile read model unavailable");
  expect(screen.queryByText("Unique techniques")).not.toBeInTheDocument();
 });
});
