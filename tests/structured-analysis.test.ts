import { beforeEach, describe, expect, it, vi } from "vitest";
import { saveSchema, methodCodes, methods } from "@/lib/analysis/structured/schema";
import { POST } from "@/app/api/projects/[id]/analysis/sessions/route";

const { requireOwnedProject } = vi.hoisted(() => ({ requireOwnedProject: vi.fn() }));
vi.mock("@/lib/projects/ownership", () => ({ requireOwnedProject }));
const project = "20000000-0000-4000-8000-000000000001";
const requestId = "20000000-0000-4000-8000-000000000002";
const params = { params: Promise.resolve({ id: project }) };
const creation = {
  sessionId:null, expected:null, requestId,
  change: { op:"CREATE", data:{method:"SB",title:"Investigate alternatives",question:"Which explanation is consistent?",
    questionId:null,objective:"",scope:"",limitations:"",status:"DRAFT",reviewOn:null}},
};
function request(input: unknown, origin = "https://citem.test") {
  return new Request("https://citem.test/sessions",{ method:"POST", body:JSON.stringify(input),
    headers:{"Content-Type":"application/json","Origin":origin,"Host":"citem.test","X-Forwarded-Proto":"https"} });
}

describe("Structured Analysis Core", () => {
  beforeEach(() => requireOwnedProject.mockReset());

  it("defines eight independently creatable methods and rejects unknown fields", () => {
    expect(Object.keys(methods)).toEqual(methodCodes);
    expect(saveSchema.safeParse(creation).success).toBe(true);
    expect(saveSchema.safeParse({...creation, ownerId:requestId}).success).toBe(false);
    expect(saveSchema.safeParse({...creation, expected:1}).success).toBe(false);
  });

  it("uses project ownership, returns a private receipt and bounds errors", async () => {
    const rpc = vi.fn().mockReturnValue({single:async()=>({data:{session_id:requestId,revision:1},error:null})});
    requireOwnedProject.mockResolvedValue({projectId:project,supabase:{rpc}});
    const response = await POST(request(creation),params);
    expect(response.status).toBe(200);
    expect(response.headers.get("Cache-Control")).toBe("private, no-store");
    expect(rpc).toHaveBeenCalledWith("structured_save_v1",expect.objectContaining({p_project:project,p_request:requestId}));
    expect((await POST(request(creation,"https://outside.test"),params)).status).toBe(403);
    expect((await POST(request("x".repeat(24001)),params)).status).toBe(413);
    requireOwnedProject.mockRejectedValueOnce(new Error("not owned"));
    expect((await POST(request(creation),params)).status).toBe(404);
  });

  it.each([["40001",409],["PGRST202",503],["42501",404]])("maps %s without internal details",async (code,status)=>{
    requireOwnedProject.mockResolvedValue({projectId:project,supabase:{rpc:()=>({single:async()=>({
      data:null,error:{code,message:"internal table details"},
    })})}});
    const response=await POST(request(creation),params);
    expect(response.status).toBe(status);
    expect(await response.text()).not.toContain("internal table details");
  });
});

describe("Brainstorming and assumptions", () => {
  it("requires human rationale for evaluated ideas and keeps conversion input typed", async () => {
    const { brainstormSchemas } = await import("@/lib/analysis/structured/brainstorm");
    const idea = {statement:"Legitimate VPN activity",category:"ALTERNATIVE_EXPLANATION",group:"",
      rationale:"",status:"RETAINED",evaluation:"",order:10,material:[],related:[]};
    expect(brainstormSchemas.IDEA.safeParse(idea).success).toBe(false);
    expect(brainstormSchemas.IDEA.safeParse({...idea,evaluation:"Matches the recorded VPN window."}).success).toBe(true);
    expect(brainstormSchemas.CONVERSION.safeParse({originId:requestId,targetType:"HYPOTHESIS",statement:"Potential hypothesis",
      title:"Hypothesis title",test:"Refutation condition",rationale:"Analyst reviewed the information.",
      targetSession:null,targetExpected:null,hypothesisId:project}).success).toBe(false);
  });

  it("rejects duplicated or unbounded references and unrecognized assessment states", async () => {
    const { brainstormSchemas } = await import("@/lib/analysis/structured/brainstorm");
    const input={statement:"VPN coverage was available",rationale:"The selected records are incomplete.",
      necessity:"ESSENTIAL",criticality:"CRITICAL",status:"CHALLENGED",supporting:[requestId],
      contradicting:[],invalidating:"Incomplete logs",impact:"Coverage unknown",plan:"Check VPN logs",
      reviewOn:null,hypothesisId:null,relatedSessionId:null};
    expect(brainstormSchemas.ASSUMPTION.safeParse(input).success).toBe(true);
    expect(brainstormSchemas.ASSUMPTION.safeParse({...input,status:"PROVEN"}).success).toBe(false);
    expect(brainstormSchemas.ASSUMPTION.safeParse({...input,supporting:[requestId,requestId]}).success).toBe(false);
  });
});

describe("Quality of Information Check", () => {
  it("uses dimension-specific assessment states and requires corroboration material", async () => {
    const { qicSchemas } = await import("@/lib/analysis/structured/qic");
    const input={dimension:"TEMPORAL_RELEVANCE",state:"OUTDATED",rationale:"The selected records are from an earlier period.",
      limitations:"",reviewOn:null,material:[]};
    expect(qicSchemas.QIC_DIMENSION.safeParse(input).success).toBe(true);
    expect(qicSchemas.QIC_DIMENSION.safeParse({...input,state:"SUFFICIENT"}).success).toBe(false);
    expect(qicSchemas.QIC_DIMENSION.safeParse({...input,dimension:"INDEPENDENT_CORROBORATION",state:"ESTABLISHED"}).success).toBe(false);
    expect(qicSchemas.QIC_SCOPE.safeParse({scope:"INVESTIGATION",definition:"Review the whole investigation.",material:[]}).success).toBe(true);
  });
});

describe("Analysis of Competing Hypotheses", () => {
  it("keeps diagnosticity, neutral consistency and not assessed distinct",async()=>{
    const { achSchemas }=await import("@/lib/analysis/structured/ach");
    const cell={evidenceId:project,memberId:requestId,state:"NEUTRAL",rationale:"This observation does not favor either explanation."};
    expect(achSchemas.ACH_CELL.safeParse(cell).success).toBe(true);
    expect(achSchemas.ACH_CELL.safeParse({...cell,state:"NOT_ASSESSED"}).success).toBe(true);
    expect(achSchemas.ACH_CELL.safeParse({...cell,rationale:"",state:"CONSISTENT"}).success).toBe(false);
    expect(achSchemas.ACH_CELL.safeParse({...cell,state:"HIGH"}).success).toBe(false);
    expect(achSchemas.ACH_EVIDENCE.safeParse({statement:"A recorded observation",rationale:"This observation supports a comparison.",
      diagnosticity:"HIGH",diagnosticRationale:"",material:[project],order:1}).success).toBe(false);
  });
});

describe("Indicators and Signposts", () => {
  it("preserves Unknown and requires coverage and a range for Not observed",async()=>{
    const {signpostSchemas}=await import("@/lib/analysis/structured/signposts");
    const observed={signpostId:project,observedOn:"2026-12-02",from:null,through:null,observed:"The logs are unavailable",
      coverage:"UNKNOWN",coverageNotes:"The provider did not cover this period.",state:"UNKNOWN",triggerState:"UNKNOWN",
      rationale:"We cannot infer what happened during this window.",implications:"",material:[]};
    expect(signpostSchemas.OBSERVATION.safeParse(observed).success).toBe(true);
    expect(signpostSchemas.OBSERVATION.safeParse({...observed,state:"NOT_OBSERVED"}).success).toBe(false);
    expect(signpostSchemas.OBSERVATION.safeParse({...observed,state:"NOT_OBSERVED",coverage:"ADEQUATE",from:"2026-12-01",through:"2026-12-02"}).success).toBe(true);
    expect(signpostSchemas.OBSERVATION.safeParse({...observed,from:"2026-12-02",through:"2026-12-01"}).success).toBe(false);
  });
});

describe("Analytical Judgments", () => {
  it("supports an unassessed draft and requires analyst confidence for reviewed conclusions",async()=>{
    const { judgmentSchema }=await import("@/lib/analysis/structured/judgments");
    const draft={title:"Authorization remains an open question",statement:"",question:"Was this activity authorized?",
      questionId:null,status:"DRAFT",confidence:null,confidenceRationale:"",limitations:"",alternatives:"",implications:"",
      changeConditions:"",changeRationale:"Create a draft from the analysis.",replacementId:null,sessions:[requestId],
      hypotheses:[],gaps:[],supporting:[],contradicting:[],limiting:[]};
    expect(judgmentSchema.safeParse(draft).success).toBe(true);
    expect(judgmentSchema.safeParse({...draft,status:"REVIEWED"}).success).toBe(false);
    expect(judgmentSchema.safeParse({...draft,status:"SUPERSEDED"}).success).toBe(false);
    expect(judgmentSchema.safeParse({...draft,status:"REVIEWED",confidence:"LOW",confidenceRationale:"Few independent sources are available.",
      statement:"The evidence is insufficient to identify the cause.",limitations:"Endpoint logs are missing.",alternatives:"A benign test remains plausible.",
      changeConditions:"Verified authorization could resolve the gap.",gaps:[project]}).success).toBe(true);
  });
});
