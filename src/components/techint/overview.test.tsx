import { render, screen, cleanup } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import type { NodeComparison } from "@/lib/baykush-node/schemas";
import { coverageFixture } from "./node-series-fixture";
import { OverviewObservations } from "./overview-observations";
import { OverviewChanges } from "./overview-changes";
import { OverviewReliability } from "./overview-reliability";
afterEach(cleanup);
const comparison: NodeComparison = {
  measurementKey: coverageFixture.measurement.measurementKey,
  current: { from: "2026-08-13T00:00:00Z", to: "2026-08-14T00:00:00Z", value: 12 },
  previous: { from: "2026-08-12T00:00:00Z", to: "2026-08-13T00:00:00Z", value: 0 },
  absoluteDelta: 12, percentChange: null, comparisonStatus: "AVAILABLE", reason: null,
};
describe("Intelligence overview",()=>{
  it("preserves true zero",()=>{
    render(<OverviewObservations series={[{...coverageFixture,points:coverageFixture.points.slice(0,1)}]} labels={{}}/>);
    expect(screen.getByText("0")).toBeInTheDocument();
  });
  it("does not replace missing latest bucket with older data",()=>{
    render(<OverviewObservations series={[{...coverageFixture,points:coverageFixture.points.slice(0,2)}]} labels={{}}/>);
    expect(screen.getByText("Unavailable")).toBeInTheDocument();
    expect(screen.getByText("CVES · NO_COVERAGE")).toBeInTheDocument();
  });
  it("preserves zero baseline limitation",()=>{
    render(<OverviewChanges comparisons={[comparison]} series={[coverageFixture]} labels={{}}/>);
    expect(screen.getByText("Percentage change: Unavailable")).toBeInTheDocument();
    expect(screen.getByText("12 CVES")).toBeInTheDocument();
  });
  it("suppresses unavailable comparisons",()=>{
    render(<OverviewChanges comparisons={[{...comparison,comparisonStatus:"INSUFFICIENT_COVERAGE"}]} series={[coverageFixture]} labels={{}}/>);
    expect(screen.queryByText("12 CVES")).not.toBeInTheDocument();
    expect(screen.getByText("1 returned comparisons unavailable.")).toBeInTheDocument();
  });
  it("reports missing lanes and unknown source health",()=>{
    render(<OverviewReliability sources={[]} series={[]} coreUnavailable sourcesUnavailable/>);
    expect(screen.getByText("Source health unknown.")).toBeInTheDocument();
    expect(screen.getAllByText("Unavailable")).toHaveLength(5);
    expect(screen.getByText(/Some measurement lanes are unavailable/)).toBeInTheDocument();
  });
});

import { GlobalOverviewDashboard,overviewKeys } from "./global-overview-dashboard";
describe("Compact dashboard",()=>{
  it("keeps four independent metrics and true zero",()=>{
    render(<GlobalOverviewDashboard range="24h" series={[]} comparisons={[{...comparison,measurementKey:overviewKeys[0],current:{...comparison.current,value:0},absoluteDelta:0}]} newEntities={0}/>);
    expect(screen.getAllByRole("article")).toHaveLength(4);
    expect(screen.getAllByText("0")).toHaveLength(2);
    expect(screen.getByText("Source health unknown.")).toBeInTheDocument();
    expect(screen.getByRole("link",{name:"Inspect NVD →"})).toHaveAttribute("href","/techint/global?view=vulnerabilities&range=24h");
  });
  it("suppresses insufficient coverage and missing comparisons",()=>{
    render(<GlobalOverviewDashboard range="7d" series={[]} comparisons={[{...comparison,measurementKey:overviewKeys[0],comparisonStatus:"INSUFFICIENT_COVERAGE"}]} comparisonsUnavailable/>);
    expect(screen.queryByText("12")).not.toBeInTheDocument();
    expect(screen.getAllByText("Period value unavailable")).toHaveLength(4);
    expect(screen.getByText(/Missing values are not zero/)).toBeInTheDocument();
  });
});

import { RecentIntelligence } from "./recent-intelligence";
describe("Recent intelligence",()=>{
  it("labels bounded samples and preserves receipt time ordering",()=>{
    const row={id:"a",sourceKey:"THREATFOX",sourceRecordId:"1",canonicalKey:"example.org",recordKind:"IOC",entities:[],facts:[],referenceUrls:[],receivedAt:"2026-12-28T09:00:00Z"};
    render(<RecentIntelligence range="24h" comparisons={[]} groups={[{sourceKey:"THREATFOX",records:[row,{...row,id:"b",canonicalKey:"example.net",receivedAt:"2026-12-28T10:00:00Z"}],unavailable:false,truncated:true}]}/>);
    expect(screen.getAllByRole("article")[0]).toHaveTextContent("example.net");
    expect(screen.getByText(/not guaranteed globally latest/)).toBeInTheDocument();
    expect(screen.getByText(/1 source pages have more records/)).toBeInTheDocument();
  });
  it("does not display failed source records",()=>{
    render(<RecentIntelligence range="24h" comparisons={[{...comparison,comparisonStatus:"INSUFFICIENT_COVERAGE"}]} groups={[{sourceKey:"THREATFOX",records:[],unavailable:true,truncated:false}]}/>);
    expect(screen.getByText(/THREATFOX · 0 source pages/)).toBeInTheDocument();
    expect(screen.getByText("No nonzero available comparisons returned.")).toBeInTheDocument();
  });
});

import { RecordExplorer,WorkspaceTabs } from "./record-explorer";
describe("Source workspaces",()=>{
  it("isolates source navigation",()=>{
    render(<WorkspaceTabs view="threats" range="7d" source="THREATFOX"/>);
    expect(screen.getByRole("link",{name:"IOC Explorer"})).toHaveAttribute("aria-current","page");
    expect(screen.queryByRole("link",{name:"CVE Explorer"})).not.toBeInTheDocument();
  });
  it("filters only matching returned source records",()=>{
    const row={id:"a",sourceKey:"NVD_CVE",sourceRecordId:"1",canonicalKey:"CVE-example",recordKind:"CVE",entities:[],facts:[],referenceUrls:[]};
    render(<RecordExplorer records={[row,{...row,id:"b",sourceKey:"THREATFOX"}]} source="NVD_CVE" view="vulnerabilities" range="24h" query="cve" unavailable={false} truncated/>);
    expect(screen.getAllByRole("article")).toHaveLength(1);
    expect(screen.getByText(/1 of 1 returned records/)).toBeInTheDocument();
  });
});

import { InfrastructureTabs, InfrastructureGeography } from "./geography-distribution";
describe("Infrastructure workspaces",()=>{
  it("keeps routing and geography separate",()=>{
    render(<InfrastructureTabs range="7d" geography/>);
    expect(screen.getByRole("link",{name:"Geography"})).toHaveAttribute("aria-current","page");
    expect(screen.getByRole("link",{name:"Routing & network"})).toHaveAttribute("href","/techint/global?view=infrastructure&range=7d");
  });
  it("keeps geographic classes separate and marks missing data unknown",()=>{
    render(<InfrastructureGeography range="30d" geoClass="REPORTED_TARGET" unavailable/>);
    expect(screen.getByRole("link",{name:"Reported targets"})).toHaveAttribute("aria-current","page");
    expect(screen.getByRole("link",{name:"Reported activity"})).toHaveAttribute("href","/techint/global?view=infrastructure&range=30d&section=geography&geoClass=REPORTED_ACTIVITY");
    expect(screen.getByRole("status")).toHaveTextContent("Missing data is not zero activity.");
    expect(screen.queryByRole("table")).not.toBeInTheDocument();
  });
});

import { DiscoveryTabs, DiscoveryWorkbench, parseDiscoverySection } from "./discovery-workbench";
describe("Integrated discovery",()=>{
  it("allows only known sections and preserves the observation window",()=>{
    expect(parseDiscoverySection("invalid")).toBe("summary");
    render(<DiscoveryTabs range="7d" section="composition"/>);
    expect(screen.getByRole("link",{name:"Composition"})).toHaveAttribute("aria-current","page");
    expect(screen.getByRole("link",{name:"Top movers"})).toHaveAttribute("href","/techint/global?view=discovery&range=7d&section=top-movers");
  });
  it("renders only the chosen finding panel and distinguishes empty from unknown",()=>{
    render(<DiscoveryWorkbench range="24h" section="new-entities" newEntities={[]}/>);
    expect(screen.getByText("No current new entities published for this range.")).toBeInTheDocument();
    expect(screen.queryByRole("status")).not.toBeInTheDocument();
    expect(screen.queryByText("Multi-source movement")).not.toBeInTheDocument();
    expect(screen.queryByRole("navigation",{name:"Geographic assertion class"})).not.toBeInTheDocument();
  });
  it("marks selected finding failure unknown without showing other panels",()=>{
    render(<DiscoveryWorkbench range="30d" section="top-movers" topMoversUnavailable/>);
    expect(screen.getByRole("status")).toHaveTextContent("Missing Node data is not zero activity.");
    expect(screen.queryByText("Effective first seen")).not.toBeInTheDocument();
  });
});

import { InvestigationProfiles, profileLookupHref } from "./investigation-profiles";
describe("Investigation profile lookup",()=>{
  it("uses the exact canonical type and encodes URL path and query without changing case",()=>{
    expect(profileLookupHref("URL","https://example.org/A?q=X","7d")).toBe("/techint/discovery/entity/URL/https%3A%2F%2Fexample.org%2FA%3Fq%3DX?range=7d");
    expect(profileLookupHref("CVE","CVE-2026-1234","24h")).toBe("/techint/discovery/entity/CVE/CVE-2026-1234?range=24h");
  });
  it("rejects unknown types, empty keys, path segments and oversized inputs",()=>{
    expect(profileLookupHref("unknown","example.org","24h")).toBeNull();
    expect(profileLookupHref("DOMAIN"," ","24h")).toBeNull();
    expect(profileLookupHref("DOMAIN","..","24h")).toBeNull();
    expect(profileLookupHref("DOMAIN","x".repeat(2049),"24h")).toBeNull();
  });
  it("provides accessible exact lookup and discovery links",()=>{
    render(<InvestigationProfiles range="30d" entityType="IP" invalid/>);
    expect(screen.getByRole("combobox",{name:"Entity type"})).toHaveValue("IP");
    expect(screen.getByRole("textbox",{name:"Canonical key"})).toHaveAttribute("aria-invalid","true");
    expect(screen.getByRole("alert")).toBeInTheDocument();
    expect(screen.getByRole("link",{name:"New entities"})).toHaveAttribute("href","/techint/global?view=discovery&range=30d&section=new-entities");
  });
});

import { SourceCatalog, SourceTabs, parseSourceSection } from "./source-catalog";
describe("Data source views",()=>{
  const definition={sourceKey:"KEV",displayName:"KEV registry",sourceClass:"CATALOG",observationBasis:"REPORTED",collectionMode:"POLL",recoveryStrategy:"BACKFILL",semanticVersion:"v1",represents:"Catalog entries",doesNotRepresent:"All attacks"};
  const status={sourceKey:"NVD",displayName:"NVD",operationalHealth:"DEGRADED",freshness:"FRESH",lastAttemptAt:null,lastSuccessfulCollectionAt:null};
  it("defaults to health and retains range in source tabs",()=>{
    expect(parseSourceSection("invalid")).toBe("health");
    render(<SourceTabs range="7d" section="catalog"/>);
    expect(screen.getByRole("link",{name:"Source catalog"})).toHaveAttribute("aria-current","page");
    expect(screen.getByRole("link",{name:"Collection health"})).toHaveAttribute("href","/techint/global?view=sources&range=7d&section=health");
  });
  it("retains registry-only identities with unknown status when status fails",()=>{
    render(<SourceCatalog section="health" definitions={[definition]} statuses={[status]} statusUnavailable/>);
    expect(screen.getByRole("table")).toBeInTheDocument();
    expect(screen.getByRole("rowheader",{name:/KEV registry/})).toBeInTheDocument();
    expect(screen.queryByText("FRESH")).not.toBeInTheDocument();
    expect(screen.getAllByRole("cell",{name:"UNKNOWN"})).toHaveLength(5);
    expect(screen.queryByRole("article")).not.toBeInTheDocument();
  });
  it("keeps status-only identities when registry fails without inventing definitions",()=>{
    render(<SourceCatalog section="catalog" definitions={[definition]} statuses={[status]} registryUnavailable/>);
    expect(screen.getByRole("heading",{name:"NVD"})).toBeInTheDocument();
    expect(screen.getByText("Source definition not returned.")).toBeInTheDocument();
    expect(screen.queryByText("Catalog entries")).not.toBeInTheDocument();
    expect(screen.queryByRole("table")).not.toBeInTheDocument();
  });
});
