import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { provenanceSchema } from "@/lib/baykush-node/schemas";

const { requireUser, getNodeProvenance } = vi.hoisted(() => ({
  requireUser: vi.fn(),
  getNodeProvenance: vi.fn(),
}));

vi.mock("@/lib/auth", () => ({ requireUser }));
vi.mock("@/lib/baykush-node/queries", () => ({ getNodeProvenance }));

const provenance = {
  measurement: {
    key: "vulnerability.nvd.publications",
    contractVersion: "v1",
    calculationVersion: "v1",
    unit: "RECORDS",
    timeAxis: "SOURCE_PUBLISHED_TIME",
    populationProfile: null,
    represents: "Distinct retained NVD CVE publications.",
    doesNotRepresent: "Observed exploitation, attacks, or victims.",
    futureMeasurementField: "preserved by passthrough",
  },
  revision: {
    id: "11111111-1111-4111-8111-111111111111",
    revisionNumber: 2,
  },
  inputs: [{ fact_key: "bounded-input" }],
  futureTopLevelField: true,
};

describe("Node measurement provenance page", () => {
  it("renders an explicit unknown state when current Node provenance fails", async () => {
    requireUser.mockResolvedValueOnce({ user: { id: "local-test-user" } });
    getNodeProvenance.mockRejectedValueOnce(new Error("unavailable"));
    const Page = (await import("@/app/techint/global/provenance/[revisionId]/page")).default;
    render(await Page({params:Promise.resolve({revisionId:provenance.revision.id}),searchParams:Promise.resolve({})}));
    expect(screen.getByRole("status")).toHaveTextContent("DEGRADED · provenance UNKNOWN");
    expect(screen.getByRole("status")).not.toHaveTextContent("0");
  });

  it("validates forward-compatible Node semantics and renders Node-returned contract truth", async () => {
    const parsed = provenanceSchema.parse(provenance);
    expect(parsed.measurement.futureMeasurementField).toBe("preserved by passthrough");
    expect(parsed.futureTopLevelField).toBe(true);
    requireUser.mockResolvedValueOnce({ user: { id: "local-test-user" } });
    getNodeProvenance.mockResolvedValueOnce({
      apiVersion: "v1",
      generatedAt: "2026-08-13T18:00:00.000Z",
      data: parsed,
    });
    const Page = (await import("@/app/techint/global/provenance/[revisionId]/page")).default;
    const element = await Page({
      params: Promise.resolve({ revisionId: provenance.revision.id }),
      searchParams: Promise.resolve({}),
    });
    render(element);

    expect(screen.getByText("Contract/calculation: v1 / v1")).toBeInTheDocument();
    expect(screen.getByText(`Represents: ${provenance.measurement.represents}`)).toBeInTheDocument();
    expect(screen.getByText(`Does not represent: ${provenance.measurement.doesNotRepresent}`)).toBeInTheDocument();
    expect(getNodeProvenance).toHaveBeenCalledWith(provenance.revision.id);
  });
  it("uses Node truth rather than mismatched navigation metadata and exposes only known reference fields", async () => {
    requireUser.mockResolvedValueOnce({user:{id:"local-test-user"}});
    getNodeProvenance.mockResolvedValueOnce({
      apiVersion:"v1",generatedAt:"2026-08-13T18:00:00.000Z",
      data:{...provenance,revision:{...provenance.revision,calculatedAt:"2026-08-13T17:00:00Z",inputFingerprint:"input-fp",coverageInputFingerprint:"coverage-fp"},inputs:[{id:"fact-1",fact_key:"key-1",revision_number:1,event_time:null,event_date:"2026-08-12",created_at:"2026-08-13T16:00:00Z",input_role:"SOURCE",canonical_record_id:"canonical-1",raw_payload:"DO_NOT_RENDER"}]},
      meta:{knowledgeBoundary:"2026-08-13T17:00:00Z"},
    });
    const Page=(await import("@/app/techint/global/provenance/[revisionId]/page")).default;
    render(await Page({params:Promise.resolve({revisionId:provenance.revision.id}),searchParams:Promise.resolve({measurementKey:"wrong.measurement",value:"999"})}));
    expect(screen.getByText("Measurement: "+provenance.measurement.key)).toBeInTheDocument();
    expect(screen.getByRole("status")).toHaveTextContent("navigation context omitted");
    expect(screen.queryByText("Value: 999")).not.toBeInTheDocument();
    expect(screen.getByText("Knowledge boundary: 2026-08-13 17:00:00 UTC")).toBeInTheDocument();
    expect(screen.getByText("canonical-1")).toBeInTheDocument();
    expect(screen.getByText("Event: 2026-08-12 · date only")).toBeInTheDocument();
    expect(screen.getByText("Fact recorded: 2026-08-13 16:00:00 UTC")).toBeInTheDocument();
    expect(screen.queryByText(/DO_NOT_RENDER/)).not.toBeInTheDocument();
  });

  it("rejects a response for a different bucket revision",async()=>{
    requireUser.mockResolvedValueOnce({user:{id:"local-test-user"}});
    getNodeProvenance.mockResolvedValueOnce({apiVersion:"v1",generatedAt:"2026-08-13T18:00:00.000Z",data:{...provenance,revision:{...provenance.revision,id:"22222222-2222-4222-8222-222222222222"}}});
    const Page=(await import("@/app/techint/global/provenance/[revisionId]/page")).default;
    render(await Page({params:Promise.resolve({revisionId:provenance.revision.id}),searchParams:Promise.resolve({})}));
    expect(screen.getByRole("status")).toHaveTextContent("provenance UNKNOWN");
    expect(screen.queryByText("Measurement: "+provenance.measurement.key)).not.toBeInTheDocument();
  });

  it("does not request revision provenance before authentication",async()=>{
    getNodeProvenance.mockClear();
    requireUser.mockRejectedValueOnce(new Error("not authenticated"));
    const Page=(await import("@/app/techint/global/provenance/[revisionId]/page")).default;
    await expect(Page({params:Promise.resolve({revisionId:provenance.revision.id}),searchParams:Promise.resolve({})})).rejects.toThrow("not authenticated");
    expect(getNodeProvenance).not.toHaveBeenCalled();
  });

  it("retains a zero referring value without certifying it as Node revision data",async()=>{
    requireUser.mockResolvedValueOnce({user:{id:"local-test-user"}});
    getNodeProvenance.mockResolvedValueOnce({apiVersion:"v1",generatedAt:"2026-08-13T18:00:00.000Z",data:{...provenance,inputs:[]}});
    const Page=(await import("@/app/techint/global/provenance/[revisionId]/page")).default;
    render(await Page({params:Promise.resolve({revisionId:provenance.revision.id}),searchParams:Promise.resolve({measurementKey:provenance.measurement.key,value:"0",coverage:"COMPLETE",availability:"AVAILABLE"})}));
    expect(screen.getByText("Value: 0")).toBeInTheDocument();
    expect(screen.getByText(/not verified by this provenance response/)).toBeInTheDocument();
    expect(screen.getByText("No input references returned for this revision.")).toBeInTheDocument();
  });

  it("discloses the 100-row response bound without treating input rows as unique facts",async()=>{
    requireUser.mockResolvedValueOnce({user:{id:"local-test-user"}});
    getNodeProvenance.mockResolvedValueOnce({apiVersion:"v1",generatedAt:"2026-08-13T18:00:00.000Z",data:{...provenance,inputs:Array.from({length:100},()=>({id:"same-fact",input_role:"SOURCE"}))}});
    const Page=(await import("@/app/techint/global/provenance/[revisionId]/page")).default;
    render(await Page({params:Promise.resolve({revisionId:provenance.revision.id}),searchParams:Promise.resolve({})}));
    expect(screen.getByText(/100 returned input rows.*not a unique-fact total.*response reached its limit/)).toBeInTheDocument();
    expect(screen.getAllByText("same-fact")).toHaveLength(100);
  });

});
