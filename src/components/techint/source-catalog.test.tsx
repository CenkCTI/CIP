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
