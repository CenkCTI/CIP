import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import Page from "@/app/techint/global/page";
const m=vi.hoisted(()=>({auth:vi.fn(),registry:vi.fn(),status:vi.fn(),other:vi.fn()}));
vi.mock("@/lib/auth",()=>({requireUser:m.auth}));
vi.mock("@/lib/baykush-node/queries",()=>({getNodeVulnerabilityMeasurements:m.other,getNodeThreatMeasurements:m.other,getNodeSources:m.registry,getNodeSourceStatus:m.status,getNodeMeasurements:m.other,getNodeRoutingMeasurements:m.other,getNodeChanges:m.other,getNodeComparisons:m.other,getNodeRoutingStatus:m.other,getNodeDiscoverySummary:m.other}));
vi.mock("./global-controls",()=>({GlobalControls:()=>null}));
vi.mock("./discovery-summary",()=>({DiscoverySummary:()=>null}));
vi.mock("./factual-changes",()=>({FactualChangesPreview:()=>null}));
const generatedAt="2026-12-28T10:00:00Z";
const definition={sourceKey:"KEV",displayName:"KEV",sourceClass:"CATALOG",observationBasis:"REPORTED",collectionMode:"POLL",recoveryStrategy:"BACKFILL",semanticVersion:"v1",represents:"Catalog entries",doesNotRepresent:"All attacks"};
describe("Global source route acceptance",()=>{
  beforeEach(()=>{vi.resetAllMocks();m.auth.mockResolvedValue({});for(const fn of [m.registry,m.status,m.other])fn.mockRejectedValue(new Error("unavailable"));});
  afterEach(cleanup);
  it("authenticates before any Node reads",async()=>{
    m.auth.mockRejectedValueOnce(new Error("unauthorized"));
    await expect(Page({searchParams:Promise.resolve({})})).rejects.toThrow("unauthorized");
    for(const fn of [m.registry,m.status,m.other])expect(fn).not.toHaveBeenCalled();
  });
  it("retains registry when all other reads fail",async()=>{
    m.registry.mockResolvedValueOnce({generatedAt,data:[definition]});
    render(await Page({searchParams:Promise.resolve({range:"7d",view:"sources"})}));
    expect(m.registry).toHaveBeenCalledTimes(1);expect(m.other).not.toHaveBeenCalled();
    expect(m.status).toHaveBeenCalledWith("7d",expect.any(Date));
    expect(screen.getByText("Catalog entries")).toBeInTheDocument();
    expect(screen.getByText("Source status unavailable; collection health unknown.")).toBeInTheDocument();
  });
  it("retains status when registry fails",async()=>{
    m.status.mockResolvedValueOnce({generatedAt,data:[{sourceKey:"KEV",displayName:"KEV",operationalHealth:"DEGRADED",lastSuccessfulCollectionAt:null}]});
    render(await Page({searchParams:Promise.resolve({range:"invalid",view:"sources"})}));
    expect(m.status).toHaveBeenCalledWith("24h",expect.any(Date));
    expect(screen.getByText("Source registry unavailable; definitions unknown.")).toBeInTheDocument();
    expect(screen.getByText("Status snapshot: 2026-12-28 10:00:00 UTC")).toBeInTheDocument();
  });
  it("keeps source workspace available when both reads fail",async()=>{
    render(await Page({searchParams:Promise.resolve({view:"sources"})}));
    expect(screen.getByRole("heading",{name:"Data Sources"})).toBeInTheDocument();expect(screen.getByText("Source status unavailable; collection health unknown.")).toBeInTheDocument();
  });
});
