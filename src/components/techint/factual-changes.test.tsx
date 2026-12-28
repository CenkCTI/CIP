import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { FactualChangesPage, FactualChangesPreview } from "./factual-changes";

afterEach(cleanup);
const generatedAt="2026-12-28T12:00:00Z";
const fact={measurement_key:"exploitation.cisa_kev.additions",event_date:"2026-12-27",event_time:null,entity_key:"CVE-2099-0001",fact_revision_id:"revision-id",numeric_value:0};

describe("Factual change feed",()=>{
  it("preserves date-only precision, zero, revision identity and range navigation",()=>{
    render(<FactualChangesPage range="7d" feed={{generatedAt,data:[fact],meta:{nextCursor:"opaque"}}}/>);
    expect(screen.getByText("2026-12-27 · date only")).toBeInTheDocument();
    expect(screen.getByText("0")).toBeInTheDocument();
    expect(screen.getByText("revision-id")).toBeInTheDocument();
    expect(screen.getByText(/Feed generated 2026-12-28 12:00:00 UTC/)).toBeInTheDocument();
    expect(screen.getByText(/Additional records may be available/)).toBeInTheDocument();
    expect(screen.getByRole("link",{name:"7D"})).toHaveAttribute("aria-current","page");
    expect(screen.getByRole("link",{name:"Back to global view"})).toHaveAttribute("href","/techint/global?range=7d#changes");
  });
  it("formats instant event times independently of feed generation and preserves supplied numeric strings",()=>{
    render(<FactualChangesPage range="24h" feed={{generatedAt,data:[{...fact,event_time:"2026-12-27T23:15:00Z",numeric_value:"0.000"}]}}/>);
    expect(screen.getByText("2026-12-27 23:15:00 UTC")).toBeInTheDocument();
    expect(screen.getByText("0.000")).toBeInTheDocument();
  });
  it("keeps unavailable and empty feeds distinct while preserving navigation",()=>{
    const {rerender}=render(<FactualChangesPage feed={null} range="30d"/>);
    expect(screen.getByRole("status")).toHaveTextContent("UNKNOWN");
    expect(screen.getByRole("link",{name:"30D"})).toHaveAttribute("aria-current","page");
    rerender(<FactualChangesPage feed={{generatedAt,data:[]}} range="30d"/>);
    expect(screen.queryByRole("status")).not.toBeInTheDocument();
    expect(screen.getByText("No factual changes returned for this window.")).toBeInTheDocument();
  });
  it("limits the preview to ten returned rows without claiming a global total",()=>{
    render(<FactualChangesPreview range="24h" feed={{generatedAt,data:Array.from({length:12},(_,i)=>({...fact,entity_key:"entity-"+i,fact_revision_id:"rev-"+i}))}}/>);
    expect(screen.getAllByRole("listitem")).toHaveLength(10);
    expect(screen.getByText(/Showing 10 of 12 returned facts/)).toBeInTheDocument();
    expect(screen.getByRole("link",{name:"Full feed"})).toHaveAttribute("href","/techint/global/changes?range=24h");
  });
});
