import { describe,it,expect } from "vitest";
import { mappingInput } from "@/lib/attack/mapping-contract";
describe("ATT&CK mapping input",()=>{
  const valid={technique_id:" t1059.001 ",mapping_origin:"AI_SUGGESTED",mapping_context:"MENTION_ONLY",mapping_rationale:"The passage mentions the technique without reporting use.",expected_source_wording:"PowerShell is mentioned."};
  it("normalizes the ID while preserving provenance semantics",()=>{
    expect(mappingInput.parse(valid)).toMatchObject({technique_id:"T1059.001",mapping_origin:"AI_SUGGESTED",mapping_context:"MENTION_ONLY"});
  });
  it("requires explicit context and human rationale",()=>{
    expect(mappingInput.safeParse({...valid,mapping_context:"OBSERVED"}).success).toBe(false);
    expect(mappingInput.safeParse({...valid,mapping_rationale:"short"}).success).toBe(false);
    expect(mappingInput.safeParse({...valid,technique_id:"not-an-id"}).success).toBe(false);
  });
});
