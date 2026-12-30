import { cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { SourceCatalog } from "./source-catalog";
afterEach(cleanup);
const status={sourceKey:"NVD",displayName:"NVD",operationalHealth:"DEGRADED",freshness:"FRESH",lastAttemptAt:"2026-12-28T10:00:00Z",lastSuccessfulCollectionAt:"2026-12-28T09:00:00Z"};
describe("Source collection health",()=>{
  it("preserves independent Node freshness and health and UTC timestamps",()=>{
    render(<SourceCatalog statuses={[status]} statusGeneratedAt="2026-12-28T11:00:00Z"/>);
    const card=within(screen.getByRole("article"));
    expect(card.getByText("DEGRADED")).toBeInTheDocument();
    expect(card.getByText("FRESH")).toBeInTheDocument();
    expect(card.getByText("2026-12-28 10:00:00 UTC")).toBeInTheDocument();
    expect(card.getByText("2026-12-28 09:00:00 UTC")).toBeInTheDocument();
    expect(screen.getByText("Status snapshot: 2026-12-28 11:00:00 UTC")).toBeInTheDocument();
  });
  it("does not display stale supplied status as current when retrieval failed",()=>{
    render(<SourceCatalog statuses={[status]} statusUnavailable statusGeneratedAt="2026-12-28T11:00:00Z"/>);
    expect(screen.queryByText("FRESH")).not.toBeInTheDocument();
    expect(screen.getByText("Collection status unknown.")).toBeInTheDocument();
    expect(screen.getByText("Status snapshot: Unknown time")).toBeInTheDocument();
  });
  it("keeps null collection times unknown",()=>{
    render(<SourceCatalog statuses={[{...status,lastAttemptAt:null,lastSuccessfulCollectionAt:null}]}/>);
    expect(within(screen.getByRole("article")).getAllByText("Unknown time")).toHaveLength(2);
  });
});

describe("Source coverage and reliability",()=>{
  const definition={sourceKey:"KEV",displayName:"KEV",sourceClass:"CATALOG",observationBasis:"REPORTED",collectionMode:"POLL",recoveryStrategy:"BACKFILL",semanticVersion:"v1",represents:"Catalog entries",doesNotRepresent:"All attacks"};
  it("keeps registry-only and status-only identities separate",()=>{
    render(<SourceCatalog definitions={[definition]} statuses={[{...status,coverage:"PARTIAL",dataAvailability:"AVAILABLE",historicalBackfillStatus:"PENDING"}]}/>);
    const summary=within(screen.getByRole("region",{name:"Coverage and reliability"}));
    expect(summary.getByText(/Returned source identities: 2.*Without returned definition: 1.*Without returned status: 1/)).toBeInTheDocument();
    for(const value of ["PARTIAL","AVAILABLE","PENDING"])expect(summary.getByText(value)).toBeInTheDocument();
    expect(screen.getByText("No current status returned for this source.")).toBeInTheDocument();
  });
  it("does not interpret missing status as zero activity or complete coverage",()=>{
    render(<SourceCatalog definitions={[definition]} statuses={[]} statusUnavailable/>);
    expect(screen.getByText("Coverage and recovery unknown.")).toBeInTheDocument();
    expect(screen.getByText(/Missing observations are not evidence of zero activity/)).toBeInTheDocument();
  });
  it("suppresses definitions from a failed registry read while retaining independent status",()=>{
    render(<SourceCatalog definitions={[definition]} statuses={[status]} registryUnavailable/>);
    expect(screen.queryByText("Catalog entries")).not.toBeInTheDocument();
    expect(screen.getByRole("heading",{name:"NVD"})).toBeInTheDocument();
  });
});

it("joins matching source keys once and preserves semantic limitations",()=>{
  const definition={sourceKey:"NVD",displayName:"NVD registry",sourceClass:"CATALOG",observationBasis:"REPORTED",collectionMode:"POLL",recoveryStrategy:"BACKFILL",semanticVersion:"v1",represents:"Published records",doesNotRepresent:"Observed attacks"};
  render(<SourceCatalog definitions={[definition]} statuses={[status]}/>);
  expect(screen.getAllByRole("article")).toHaveLength(1);
  const card=within(screen.getByRole("article"));
  expect(card.getByText("Published records")).toBeInTheDocument();
  expect(card.getByText("Observed attacks")).toBeInTheDocument();
  expect(card.getByText("DEGRADED")).toBeInTheDocument();
});
it("does not render stale identities when both reads fail",()=>{
  render(<SourceCatalog statuses={[status]} registryUnavailable statusUnavailable/>);
  expect(screen.queryByRole("article")).not.toBeInTheDocument();
  expect(screen.getByText("Coverage and recovery unknown.")).toBeInTheDocument();
});
