import { cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { DiscoveryWorkbench } from "./discovery-workbench";
import { GeographyDistribution } from "./geography-distribution";
import { discoveryEntityHref, EntityReviewHeader } from "./entity-review";
import { EntityRelatedEvidence, EntityLineageEvidence, EntityGeographyEvidence } from "./entity-evidence";

afterEach(cleanup);

describe("Discovery review navigation", () => {
  it("distinguishes returned empty lists from unavailable data", () => {
    render(<DiscoveryWorkbench range="24h" convergence={[]} newEntitiesUnavailable composition={[]} topMovers={[]} geographyUnavailable />);
    const navigation = screen.getByRole("navigation", { name: "Discovery review sections" });
    expect(within(navigation).getByRole("link", { name: "Convergence 0" })).toHaveAttribute("href", "#convergence");
    expect(within(navigation).getByRole("link", { name: "New entities Unknown" })).toHaveAttribute("href", "#new-entities");
    expect(within(navigation).getByRole("link", { name: "Countries Unknown" })).toHaveAttribute("href", "#geography");
    expect(within(navigation).getByText(/not global totals or unique entities/)).toBeInTheDocument();
    expect(screen.getByText("No convergence findings published for this range.")).toBeInTheDocument();
    expect(screen.getAllByRole("status")).toHaveLength(2);
  });

  it("marks absent payloads unknown and exposes the selected range", () => {
    render(<DiscoveryWorkbench range="7d" />);
    const navigation = screen.getByRole("navigation", { name: "Discovery review sections" });
    expect(within(navigation).getAllByText("Unknown")).toHaveLength(5);
    expect(screen.getAllByRole("status")).toHaveLength(5);
    expect(screen.getByRole("link", { name: "7D" })).toHaveAttribute("aria-current", "page");
    expect(screen.getByRole("link", { name: "30D" })).toHaveAttribute("href", "/techint/discovery?range=30d");
  });
});

describe("Exact entity review", () => {
  it("preserves case, path, query and selected discovery range", () => {
    expect(discoveryEntityHref("URL", "https://Example.test/A?X=Y", "30d"))
      .toBe("/techint/discovery/entity/URL/https%3A%2F%2FExample.test%2FA%3FX%3DY?range=30d");
  });
  it.each([
    ["IP", "192.0.2.1", "An IP alone does not establish"],
    ["DOMAIN", "example.test", "do not establish common control"],
    ["HASH", "abc123", "does not establish execution"],
    ["URL", "https://example.test/A", "including its path and query"],
    ["CVE", "CVE-2099-1234", "does not establish exploitation"],
    ["OTHER", "ExactKey", "does not establish malicious activity"],
  ])("provides bounded review guidance for %s", (entityType, entityKey, guidance) => {
    render(<EntityReviewHeader entityType={entityType} entityKey={entityKey} range="7d" />);
    expect(screen.getByRole("heading", { name: entityKey })).toBeInTheDocument();
    expect(screen.getByText(new RegExp(guidance))).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Back to discovery · 7D" })).toHaveAttribute("href", "/techint/discovery?range=7d");
    expect(screen.getByText(/entity evidence is not filtered by it/)).toBeInTheDocument();
  });
});

describe("Entity evidence", () => {
  it("counts source systems separately from shared origins on a bounded page", () => {
    const record = { id:"r1",sourceKey:"system-a",sourceClass:"FEED",upstreamOriginKey:"shared-origin",sourceRecordId:"source-1",canonicalKey:"key-1",recordKind:"IOC" };
    render(<EntityRelatedEvidence data={{relationshipBasis:"EXACT_CANONICAL_ENTITY_OVERLAP",records:[record,{...record,id:"r2",sourceKey:"system-b",sourceRecordId:"source-2"}],nextCursor:"opaque"}}/>);
    const counts=screen.getByText("Distinct upstream origins").parentElement!;
    expect(within(counts).getByText("1")).toBeInTheDocument();
    expect(within(screen.getByText("Distinct source systems").parentElement!).getByText("2")).toBeInTheDocument();
    expect(screen.getByText(/continuation cursor/)).toBeInTheDocument();
    expect(screen.getByText(/Counts refer to this returned page only/)).toBeInTheDocument();
    expect(screen.getByText("source-2")).toBeInTheDocument();
  });

  it("shows actual directed edge labels and truncation", () => {
    render(<EntityLineageEvidence data={{nodes:[{id:"node-a",type:"ENTITY",data:{}},{id:"node-b",type:"RECORD",data:{}}],edges:[{from:"node-a",to:"node-b",relation:"OBSERVED_IN"}],truncated:true}}/>);
    expect(screen.getByText("→ OBSERVED_IN →")).toBeInTheDocument();
    expect(screen.getByText(/Bounded result truncated/)).toBeInTheDocument();
    expect(screen.getByText("2 returned nodes · 1 returned edges")).toBeInTheDocument();
  });

  it("distinguishes missing from empty evidence", () => {
    render(<><EntityRelatedEvidence/><EntityLineageEvidence data={{nodes:[],edges:[],truncated:false}}/><EntityGeographyEvidence data={[]}/></>);
    expect(screen.getByRole("status")).toHaveTextContent("UNKNOWN");
    expect(screen.getByText("No relationships returned.")).toBeInTheDocument();
    expect(screen.getByText("No geographic assertions available.")).toBeInTheDocument();
  });

  it("preserves date-only geography and current snapshot semantics", () => {
    render(<EntityGeographyEvidence data={[{id:"geo-1",geoClass:"OBSERVED_INFRASTRUCTURE_LOCATION",countryCode:"PL",countryName:"Poland",continentCode:"EU",continentName:"Europe",locationPrecision:"COUNTRY",basisType:"PROVIDER",basisSourceKey:"source-a",upstreamOriginKey:"origin-a",observedTime:null,observedDate:"2026-12-01",timePrecision:"DATE",temporalPolicy:"CURRENT_SNAPSHOT_ONLY",qualityClass:"OBSERVED",providerContext:{},policyRevisionId:"policy-1",createdAt:"2026-12-02T00:00:00Z"}]}/>);
    expect(screen.getByText("Observed: 2026-12-01 · DATE")).toBeInTheDocument();
    expect(screen.getByText(/CURRENT_SNAPSHOT_ONLY/)).toBeInTheDocument();
    expect(screen.getByText(/Policy revision: policy-1/)).toBeInTheDocument();
  });
});

describe("Country distribution",()=>{
  const country=(countryCode:string,countryName:string,observedEntityCount:number)=>({countryCode,countryName,observedEntityCount,sourceSystemCount:2,upstreamOriginCount:1});
  it("orders the returned countries by count, preserves exact values and uses a relative bar scale",()=>{
    const countries=[country("PL","Poland",5),country("FR","France",10),country("DE","Germany",10),country("GB","United Kingdom",0)];
    render(<GeographyDistribution countries={countries}/>);
    const table=screen.getByRole("table",{name:"Country distribution of returned geographic assertions"});
    const rows=within(table).getAllByRole("rowheader");
    expect(rows.map(row=>row.textContent)).toEqual(["GermanyDE","FranceFR","PolandPL","United KingdomGB"]);
    const bars=within(table).getAllByTestId("country-entity-bar");
    expect(bars[0]).toHaveStyle({width:"100%"});
    expect(bars[2]).toHaveStyle({width:"50%"});
    expect(bars[3]).toHaveStyle({width:"0%"});
    expect(within(table).getByText("0")).toBeInTheDocument();
    expect(countries[0].countryCode).toBe("PL");
    expect(screen.getByText(/not shares of global activity/)).toBeInTheDocument();
  });
  it("keeps all-zero results at zero without implying missing coverage",()=>{
    render(<GeographyDistribution countries={[country("PL","Poland",0)]}/>);
    expect(screen.getByTestId("country-entity-bar")).toHaveStyle({width:"0%"});
    expect(screen.getByText("0")).toBeInTheDocument();
  });
  it("distinguishes an empty returned country list from zero-count rows",()=>{
    render(<GeographyDistribution countries={[]}/>);
    expect(screen.getByText("No country-level geographic assertions published for this range.")).toBeInTheDocument();
    expect(screen.queryByRole("table")).not.toBeInTheDocument();
  });
});

describe("Geographic provenance and temporal scope",()=>{
  const base={id:"geo-a",geoClass:"REPORTED_TARGET" as const,countryCode:"PL",countryName:"Poland",continentCode:"EU",continentName:"Europe",locationPrecision:"COUNTRY",basisType:"REPORT",basisSourceKey:"report-a",upstreamOriginKey:"origin-a",observedTime:null,observedDate:"2026-12-01",timePrecision:"DATE" as const,temporalPolicy:"HISTORICAL" as const,qualityClass:"REPORTED",providerContext:{},policyRevisionId:"policy-1",createdAt:"2026-12-02T03:04:05Z"};

  it("keeps historical assertions separate from current snapshots and dates separate from record times",()=>{
    render(<EntityGeographyEvidence data={[base,{...base,id:"geo-b",geoClass:"OBSERVED_INFRASTRUCTURE_LOCATION",temporalPolicy:"CURRENT_SNAPSHOT_ONLY",observedDate:null,timePrecision:"INSTANT",observedTime:"2026-12-03T10:00:00Z",createdAt:"2026-12-03T11:00:00Z"}]}/>);
    const historical=screen.getByRole("region",{name:"Historical assertions"});
    const snapshots=screen.getByRole("region",{name:"Current snapshots only"});
    expect(within(historical).getByText("Observed: 2026-12-01 · DATE")).toBeInTheDocument();
    expect(within(historical).getByText("Assertion recorded: 2026-12-02 03:04:05 UTC")).toBeInTheDocument();
    expect(within(historical).getByText("Assertion ID: geo-a")).toBeInTheDocument();
    expect(within(snapshots).getByText("Observed: 2026-12-03 10:00:00 UTC · INSTANT")).toBeInTheDocument();
    expect(within(snapshots).queryByText("Assertion ID: geo-a")).not.toBeInTheDocument();
  });

  it("never substitutes record time for missing observation time and discloses a bounded response",()=>{
    const rows=Array.from({length:50},(_,i)=>({...base,id:"geo-"+i,observedDate:null}));
    render(<EntityGeographyEvidence data={rows}/>);
    expect(screen.getAllByText("Observed: Unknown date · DATE")).toHaveLength(50);
    expect(screen.getByText(/response reached its 50-row bound/)).toBeInTheDocument();
  });

  it("discloses missing assertion-level metadata in aggregated country rows",()=>{
    render(<GeographyDistribution countries={[{countryCode:"PL",observedEntityCount:1,sourceSystemCount:1,upstreamOriginCount:1}]}/>);
    expect(screen.getByText(/do not provide assertion-level timestamps, temporal policy or source identities/)).toBeInTheDocument();
  });
});
