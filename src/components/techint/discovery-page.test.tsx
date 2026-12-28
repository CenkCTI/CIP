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
    for(const query of [mocks.getNodeConvergence,mocks.getNodeNewEntities,mocks.getNodeComposition,mocks.getNodeTopMovers,mocks.getNodeGeographyMap]){
      expect(query).toHaveBeenCalledWith("24h");
    }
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
