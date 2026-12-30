import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import Page from "@/app/techint/global/page";
const m=vi.hoisted(()=>({auth:vi.fn(),registry:vi.fn(),status:vi.fn(),other:vi.fn(),overview:vi.fn(),comparisons:vi.fn(),changes:vi.fn(),summary:vi.fn(),recent:vi.fn(),records:vi.fn(),geography:vi.fn(),convergence:vi.fn(),newEntities:vi.fn(),composition:vi.fn(),topMovers:vi.fn(),routing:vi.fn(),routingStatus:vi.fn()}));
vi.mock("@/lib/auth",()=>({requireUser:m.auth}));
vi.mock("@/lib/baykush-node/queries",()=>({getNodeVulnerabilityMeasurements:m.other,getNodeThreatMeasurements:m.other,getNodeSources:m.registry,getNodeSourceStatus:m.status,getNodeMeasurements:m.other,getNodeRoutingMeasurements:m.routing,getNodeChanges:m.changes,getNodeComparisons:m.comparisons,getNodeRoutingStatus:m.routingStatus,getNodeDiscoverySummary:m.summary,getNodeOverviewMeasurements:m.overview,getNodeRecentRecords:m.recent,getNodeRecords:m.records,getNodeGeographyMap:m.geography,getNodeConvergence:m.convergence,getNodeNewEntities:m.newEntities,getNodeComposition:m.composition,getNodeTopMovers:m.topMovers}));
vi.mock("./global-controls",()=>({GlobalControls:()=>null}));
vi.mock("./discovery-summary",()=>({DiscoverySummary:()=>null}));
vi.mock("./factual-changes",()=>({FactualChangesPreview:()=>null}));
const generatedAt="2026-12-28T10:00:00Z";
const definition={sourceKey:"KEV",displayName:"KEV",sourceClass:"CATALOG",observationBasis:"REPORTED",collectionMode:"POLL",recoveryStrategy:"BACKFILL",semanticVersion:"v1",represents:"Catalog entries",doesNotRepresent:"All attacks"};
describe("Global source route acceptance",()=>{
  beforeEach(()=>{vi.resetAllMocks();m.auth.mockResolvedValue({});for(const fn of Object.values(m).filter(fn=>fn!==m.auth))fn.mockRejectedValue(new Error("unavailable"));});
  afterEach(cleanup);
  it("authenticates before any Node reads",async()=>{
    m.auth.mockRejectedValueOnce(new Error("unauthorized"));
    await expect(Page({searchParams:Promise.resolve({})})).rejects.toThrow("unauthorized");
    for(const fn of Object.values(m).filter(fn=>fn!==m.auth))expect(fn).not.toHaveBeenCalled();
  });
  it("retains registry when all other reads fail",async()=>{
    m.registry.mockResolvedValueOnce({generatedAt,data:[definition]});
    render(await Page({searchParams:Promise.resolve({range:"7d",view:"sources"})}));
    expect(m.registry).toHaveBeenCalledTimes(1);expect(m.other).not.toHaveBeenCalled();
    expect(m.status).toHaveBeenCalledWith("7d",expect.any(Date));
    expect(screen.getByRole("rowheader",{name:/KEV/})).toBeInTheDocument();
    expect(screen.queryByText("Catalog entries")).not.toBeInTheDocument();
    expect(screen.getByRole("link",{name:"Source catalog"})).toHaveAttribute("href","/techint/global?view=sources&range=7d&section=catalog");
    expect(screen.getByText("Source status unavailable; collection health unknown.")).toBeInTheDocument();
  });
  it("retains semantics in the catalog even if status fails",async()=>{
    m.registry.mockResolvedValueOnce({generatedAt,data:[definition]});
    render(await Page({searchParams:Promise.resolve({view:"sources",section:"catalog"})}));
    expect(screen.getByText("Catalog entries")).toBeInTheDocument();
    expect(screen.getByText("All attacks")).toBeInTheDocument();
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

describe("Global workspace query isolation",()=>{
  beforeEach(()=>{vi.resetAllMocks();m.auth.mockResolvedValue({});for(const fn of Object.values(m).filter(fn=>fn!==m.auth))fn.mockRejectedValue(new Error("unavailable"));});
  afterEach(cleanup);
  const queried=(...keys:(keyof typeof m)[])=>{
    for(const [key,fn] of Object.entries(m))if(key!=="auth"){
      expect(fn).toHaveBeenCalledTimes(keys.includes(key as keyof typeof m)?1:0);
    }
  };
  it("defaults invalid views to overview using only overview queries",async()=>{
    render(await Page({searchParams:Promise.resolve({view:"bad",range:"7d"})}));
    queried("overview","comparisons","changes","status","summary","recent");
    expect(screen.getByRole("heading",{name:"Global Overview"})).toBeInTheDocument();
    const anchor=m.overview.mock.calls[0][1];
    expect(m.summary).toHaveBeenCalledWith("7d",anchor);
    expect(m.recent).toHaveBeenCalledWith("7d",anchor);
  });
  it("queries only selected record source",async()=>{
    render(await Page({searchParams:Promise.resolve({view:"threats",source:"THREATFOX",range:"7d",q:"example.org"})}));
    queried("records");
    const params=new URLSearchParams(m.records.mock.calls[0][0]);
    expect(params.get("sourceKey")).toBe("THREATFOX");
    expect(params.get("limit")).toBe("50");
    expect(screen.getByRole("status")).toHaveTextContent("Source records unavailable.");
  });
  it("queries only selected geography class",async()=>{
    render(await Page({searchParams:Promise.resolve({view:"infrastructure",section:"geography",geoClass:"REPORTED_TARGET"})}));
    queried("geography");
    expect(m.geography).toHaveBeenCalledWith("24h","REPORTED_TARGET",expect.any(Date));
  });
  it("queries only selected discovery findings",async()=>{
    render(await Page({searchParams:Promise.resolve({view:"discovery",section:"composition"})}));
    queried("composition");
    expect(m.composition).toHaveBeenCalledWith("24h",expect.any(Date));
  });
  it("opens profile entry without Node reads",async()=>{
    render(await Page({searchParams:Promise.resolve({view:"profiles"})}));
    queried();
    expect(screen.getByRole("button",{name:"Open profile"})).toBeInTheDocument();
  });
});
