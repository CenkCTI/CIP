import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import Page from "@/app/techint/global/page";
const m=vi.hoisted(()=>({auth:vi.fn(),registry:vi.fn(),status:vi.fn(),other:vi.fn()}));
vi.mock("@/lib/auth",()=>({requireUser:m.auth}));
vi.mock("@/lib/baykush-node/queries",()=>({getNodeSources:m.registry,getNodeSourceStatus:m.status,getNodeMeasurements:m.other,getNodeRoutingMeasurements:m.other,getNodeChanges:m.other,getNodeComparisons:m.other,getNodeRoutingStatus:m.other,getNodeDiscoverySummary:m.other}));
vi.mock("./global-controls",()=>({GlobalControls:()=>null}));
vi.mock("./discovery-summary",()=>({DiscoverySummary:()=>null}));
vi.mock("./factual-changes",()=>({FactualChangesPreview:()=>null}));
vi.mock("./node-global-view",async()=>{const {SourceCatalog}=await import("./source-catalog");return {NodeGlobalView:(p:Parameters<typeof import("./node-global-view").NodeGlobalView>[0])=><SourceCatalog definitions={p.sourceDefinitions} statuses={p.sources} registryUnavailable={p.sourceRegistryUnavailable} statusUnavailable={p.sourcesUnavailable} statusGeneratedAt={p.sourceStatusGeneratedAt}/>};});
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
    render(await Page({searchParams:Promise.resolve({range:"7d"})}));
    expect(m.registry).toHaveBeenCalledTimes(1);
    expect(m.status).toHaveBeenCalledWith("7d");
    expect(screen.getByText("Catalog entries")).toBeInTheDocument();
    expect(screen.getByText("Source status unavailable; collection health unknown.")).toBeInTheDocument();
  });
  it("retains status when registry fails",async()=>{
    m.status.mockResolvedValueOnce({generatedAt,data:[{sourceKey:"KEV",displayName:"KEV",operationalHealth:"DEGRADED",lastSuccessfulCollectionAt:null}]});
    render(await Page({searchParams:Promise.resolve({range:"invalid"})}));
    expect(m.status).toHaveBeenCalledWith("24h");
    expect(screen.getByText("Source registry unavailable; definitions unknown.")).toBeInTheDocument();
    expect(screen.getByText("Status snapshot: 2026-12-28 10:00:00 UTC")).toBeInTheDocument();
  });
  it("shows global unavailable when all reads fail",async()=>{
    render(await Page({searchParams:Promise.resolve({})}));
    expect(screen.getByRole("heading",{name:"Global View unavailable"})).toBeInTheDocument();
  });
});
