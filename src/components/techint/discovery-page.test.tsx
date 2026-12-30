import { cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import DiscoveryPage from "@/app/techint/discovery/page";
import EntityPage from "@/app/techint/discovery/entity/[entityType]/[...entityKey]/page";

const mocks=vi.hoisted(()=>({
  requireUser:vi.fn(),
  getNodeConvergence:vi.fn(),getNodeNewEntities:vi.fn(),getNodeComposition:vi.fn(),
  getNodeTopMovers:vi.fn(),getNodeGeographyMap:vi.fn(),
  getNodeRelatedRecords:vi.fn(),getNodeEntityLineage:vi.fn(),
  getNodeEntityGeography:vi.fn(),getNodeInfrastructureContext:vi.fn(),
}));

vi.mock("@/lib/auth",()=>({requireUser:mocks.requireUser}));
vi.mock("@/lib/baykush-node/queries",()=>({
  getNodeConvergence:mocks.getNodeConvergence,getNodeNewEntities:mocks.getNodeNewEntities,
  getNodeComposition:mocks.getNodeComposition,getNodeTopMovers:mocks.getNodeTopMovers,
  getNodeGeographyMap:mocks.getNodeGeographyMap,getNodeRelatedRecords:mocks.getNodeRelatedRecords,
  getNodeEntityLineage:mocks.getNodeEntityLineage,getNodeEntityGeography:mocks.getNodeEntityGeography,
  getNodeInfrastructureContext:mocks.getNodeInfrastructureContext,
}));

beforeEach(()=>{
  vi.resetAllMocks();
  mocks.requireUser.mockResolvedValue({id:"test-user"});
  for(const query of [mocks.getNodeConvergence,mocks.getNodeNewEntities,mocks.getNodeComposition,mocks.getNodeTopMovers,mocks.getNodeEntityGeography,mocks.getNodeInfrastructureContext]){
    query.mockResolvedValue({data:[]});
  }
  mocks.getNodeGeographyMap.mockResolvedValue({data:{geoClass:"OBSERVED_INFRASTRUCTURE_LOCATION",countries:[]}});
  mocks.getNodeRelatedRecords.mockResolvedValue({data:{relationshipBasis:"EXACT_CANONICAL_ENTITY_OVERLAP",records:[],nextCursor:null}});
  mocks.getNodeEntityLineage.mockResolvedValue({data:{nodes:[],edges:[],truncated:false}});
});
afterEach(cleanup);

describe("Discovery page integration (mocked Node transport)",()=>{
  it("authenticates before requesting discovery or entity data",async()=>{
    mocks.requireUser.mockRejectedValue(new Error("not authenticated"));
    await expect(DiscoveryPage({searchParams:Promise.resolve({})})).rejects.toThrow("not authenticated");
    await expect(EntityPage({params:Promise.resolve({entityType:"IP",entityKey:["192.0.2.1"]}),searchParams:Promise.resolve({})})).rejects.toThrow("not authenticated");
    for(const query of [mocks.getNodeConvergence,mocks.getNodeNewEntities,mocks.getNodeComposition,mocks.getNodeTopMovers,mocks.getNodeGeographyMap,mocks.getNodeRelatedRecords,mocks.getNodeEntityLineage,mocks.getNodeEntityGeography,mocks.getNodeInfrastructureContext]){
      expect(query).not.toHaveBeenCalled();
    }
  });

  it("defaults an invalid range and isolates a failed data surface",async()=>{
    mocks.getNodeConvergence.mockRejectedValue(new Error("unavailable"));
    render(await DiscoveryPage({searchParams:Promise.resolve({range:"invalid"})}));
    for(const query of [mocks.getNodeConvergence,mocks.getNodeNewEntities,mocks.getNodeComposition,mocks.getNodeTopMovers]){
      expect(query).toHaveBeenCalledWith("24h");
    }
    expect(mocks.getNodeGeographyMap).toHaveBeenCalledWith("24h","OBSERVED_INFRASTRUCTURE_LOCATION");
    const nav=screen.getByRole("navigation",{name:"Discovery review sections"});
    expect(within(nav).getByRole("link",{name:"Convergence Unknown"})).toBeInTheDocument();
    expect(within(nav).getByRole("link",{name:"Composition 0"})).toBeInTheDocument();
    expect(screen.getAllByRole("status")).toHaveLength(1);
  });

  it("passes the exact catch-all subject to all entity queries without IP routing",async()=>{
    const key="https://Example.test/A?X=Y";
    render(await EntityPage({params:Promise.resolve({entityType:"URL",entityKey:["https:","","Example.test","A?X=Y"]}),searchParams:Promise.resolve({range:"30d"})}));
    for(const query of [mocks.getNodeRelatedRecords,mocks.getNodeEntityLineage,mocks.getNodeEntityGeography]){
      expect(query).toHaveBeenCalledWith("URL",key);
    }
    expect(mocks.getNodeInfrastructureContext).not.toHaveBeenCalled();
    expect(screen.getByRole("heading",{name:key})).toBeInTheDocument();
    expect(screen.getByRole("link",{name:"Back to discovery · 30D"})).toHaveAttribute("href","/techint/discovery?range=30d");
  });

  it("requests IP routing independently and preserves other evidence on failure",async()=>{
    mocks.getNodeInfrastructureContext.mockRejectedValue(new Error("unavailable"));
    render(await EntityPage({params:Promise.resolve({entityType:"IP",entityKey:["192.0.2.1"]}),searchParams:Promise.resolve({range:"7d"})}));
    expect(mocks.getNodeInfrastructureContext).toHaveBeenCalledWith("IP","192.0.2.1");
    expect(screen.getByRole("heading",{name:"RIPE routing context · last hour"})).toBeInTheDocument();
    expect(screen.getByRole("status")).toHaveTextContent("Routing context unavailable");
    expect(screen.getByText("No exact canonical related records returned.")).toBeInTheDocument();
    expect(screen.getByText("No relationships returned.")).toBeInTheDocument();
  });
});

describe("Geographic assertion class selection",()=>{
  it("requests only the selected class and preserves it when changing range",async()=>{
    mocks.getNodeGeographyMap.mockResolvedValue({data:{geoClass:"REPORTED_TARGET",countries:[]}});
    render(await DiscoveryPage({searchParams:Promise.resolve({range:"7d",geoClass:"REPORTED_TARGET"})}));
    expect(mocks.getNodeGeographyMap).toHaveBeenCalledTimes(1);
    expect(mocks.getNodeGeographyMap).toHaveBeenCalledWith("7d","REPORTED_TARGET");
    expect(screen.getByRole("heading",{name:"Reported targets"})).toBeInTheDocument();
    expect(screen.getByRole("link",{name:"Reported targets"})).toHaveAttribute("aria-current","page");
    expect(screen.getByRole("link",{name:"30D"})).toHaveAttribute("href","/techint/discovery?range=30d&geoClass=REPORTED_TARGET");
    expect(screen.getByText("No country-level geographic assertions published for this range.")).toBeInTheDocument();
  });

  it("does not display a mismatched class response as the selected class",async()=>{
    mocks.getNodeGeographyMap.mockResolvedValue({data:{geoClass:"OBSERVED_INFRASTRUCTURE_LOCATION",countries:[{countryCode:"PL",countryName:"Poland",observedEntityCount:42,sourceSystemCount:2,upstreamOriginCount:1}]}});
    render(await DiscoveryPage({searchParams:Promise.resolve({geoClass:"REPORTED_ACTIVITY"})}));
    expect(screen.queryByText("Poland")).not.toBeInTheDocument();
    expect(screen.getByRole("status")).toHaveTextContent("Geography unavailable for the selected assertion class");
    expect(screen.getByRole("link",{name:"Countries Unknown"})).toBeInTheDocument();
  });

  it("defaults an invalid geographic class to observed infrastructure",async()=>{
    render(await DiscoveryPage({searchParams:Promise.resolve({geoClass:"invalid"})}));
    expect(mocks.getNodeGeographyMap).toHaveBeenCalledWith("24h","OBSERVED_INFRASTRUCTURE_LOCATION");
    expect(screen.getByRole("heading",{name:"Observed infrastructure"})).toBeInTheDocument();
  });
});

describe("Geography acceptance with mocked Node transport",()=>{
  it("renders nonempty selected-class distribution without combining classes",async()=>{
    mocks.getNodeGeographyMap.mockResolvedValue({data:{geoClass:"REPORTED_ACTIVITY",countries:[{countryCode:"PL",countryName:"Poland",observedEntityCount:8,sourceSystemCount:2,upstreamOriginCount:1},{countryCode:"DE",countryName:"Germany",observedEntityCount:0,sourceSystemCount:1,upstreamOriginCount:1}]}});
    render(await DiscoveryPage({searchParams:Promise.resolve({range:"30d",geoClass:"REPORTED_ACTIVITY"})}));
    const table=screen.getByRole("table",{name:"Country distribution of returned geographic assertions"});
    expect(within(table).getByRole("rowheader",{name:/Poland/})).toBeInTheDocument();
    expect(within(table).getByText("8")).toBeInTheDocument();
    expect(within(table).getByText("0")).toBeInTheDocument();
    expect(mocks.getNodeGeographyMap).toHaveBeenCalledTimes(1);
    expect(screen.getByRole("link",{name:"Countries 2"})).toBeInTheDocument();
  });

  it("keeps country totals unknown when geography is unavailable while other surfaces remain usable",async()=>{
    mocks.getNodeGeographyMap.mockRejectedValue(new Error("unavailable"));
    render(await DiscoveryPage({searchParams:Promise.resolve({geoClass:"REPORTED_TARGET"})}));
    expect(screen.getByRole("status")).toHaveTextContent("Geography unavailable");
    expect(screen.queryByRole("table",{name:"Country distribution of returned geographic assertions"})).not.toBeInTheDocument();
    expect(screen.getByRole("link",{name:"Countries Unknown"})).toBeInTheDocument();
    expect(screen.getByRole("link",{name:"Convergence 0"})).toBeInTheDocument();
  });

  it("preserves separate temporal classes on the exact entity page",async()=>{
    const historical={id:"geo-a",geoClass:"REPORTED_TARGET",countryCode:"PL",countryName:"Poland",continentCode:"EU",continentName:"Europe",locationPrecision:"COUNTRY",basisType:"REPORT",basisSourceKey:"source-a",upstreamOriginKey:"origin-a",observedTime:null,observedDate:"2026-12-01",timePrecision:"DATE",temporalPolicy:"HISTORICAL",qualityClass:"REPORTED",providerContext:{},policyRevisionId:"policy-1",createdAt:"2026-12-02T03:04:05Z"};
    mocks.getNodeEntityGeography.mockResolvedValue({data:[historical,{...historical,id:"geo-b",geoClass:"OBSERVED_INFRASTRUCTURE_LOCATION",temporalPolicy:"CURRENT_SNAPSHOT_ONLY",observedDate:null,timePrecision:"INSTANT",observedTime:"2026-12-03T10:00:00Z",createdAt:"2026-12-03T11:00:00Z"}]});
    render(await EntityPage({params:Promise.resolve({entityType:"DOMAIN",entityKey:["example.invalid"]}),searchParams:Promise.resolve({range:"24h"})}));
    expect(mocks.getNodeEntityGeography).toHaveBeenCalledWith("DOMAIN","example.invalid");
    expect(within(screen.getByRole("region",{name:"Historical assertions"})).getByText("Assertion ID: geo-a")).toBeInTheDocument();
    expect(within(screen.getByRole("region",{name:"Current snapshots only"})).getByText("Assertion ID: geo-b")).toBeInTheDocument();
    expect(mocks.getNodeInfrastructureContext).not.toHaveBeenCalled();
  });
});
