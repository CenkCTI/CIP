import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import ChangeRoute from "@/app/techint/global/changes/page";
const mocks=vi.hoisted(()=>({requireUser:vi.fn(),getNodeChanges:vi.fn()}));
vi.mock("@/lib/auth",()=>({requireUser:mocks.requireUser}));
vi.mock("@/lib/baykush-node/queries",()=>({getNodeChanges:mocks.getNodeChanges}));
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

describe("Bounded change filtering and cursor navigation",()=>{
  const asOf="2026-01-03T00:00:00.000Z";
  const measurement=fact.measurement_key;
  const feed={generatedAt,data:[fact,{...fact,measurement_key:"other.fact",fact_revision_id:"r2"}],meta:{nextCursor:"next_-"}};

  it("filters only the returned page and preserves cursor, range and window in navigation",()=>{
    render(<FactualChangesPage feed={feed} range="7d" asOf={asOf} cursor="current_-" measurement={measurement}/>);
    expect(screen.getAllByRole("listitem")).toHaveLength(1);
    expect(screen.getByText(/Showing 1 of 2 returned facts/)).toBeInTheDocument();
    expect(screen.getByRole("combobox",{name:"Measurement (returned page only)"})).toHaveValue(measurement);
    const next=new URL(screen.getByRole("link",{name:"Next page"}).getAttribute("href")!,"https://citem.invalid");
    expect(Object.fromEntries(next.searchParams)).toEqual({range:"7d",asOf,cursor:"next_-",measurement});
    const first=new URL(screen.getByRole("link",{name:"First page"}).getAttribute("href")!,"https://citem.invalid");
    expect(Object.fromEntries(first.searchParams)).toEqual({range:"7d",asOf,measurement});
    const rangeLink=new URL(screen.getByRole("link",{name:"30D"}).getAttribute("href")!,"https://citem.invalid");
    expect(Object.fromEntries(rangeLink.searchParams)).toEqual({range:"30d",measurement});
  });

  it("distinguishes no matches from an empty feed and suppresses repeated cursors",()=>{
    render(<FactualChangesPage feed={feed} range="24h" asOf={asOf} cursor="next_-" measurement="absent"/>);
    expect(screen.getByText("No matching facts on this returned page.")).toBeInTheDocument();
    expect(screen.queryByRole("link",{name:"Next page"})).not.toBeInTheDocument();
    expect(screen.getByRole("link",{name:"First page"})).toBeInTheDocument();
  });

  it("uses the supplied anchor and opaque cursor in the authenticated route",async()=>{
    mocks.requireUser.mockResolvedValue({id:"test"});
    mocks.getNodeChanges.mockResolvedValue(feed);
    render(await ChangeRoute({searchParams:Promise.resolve({range:"7d",asOf,cursor:"current_-",measurement})}));
    expect(mocks.getNodeChanges).toHaveBeenLastCalledWith("7d",new Date(asOf),"current_-");
    expect(screen.getByText(/Observation window ends 2026-01-03 00:00:00 UTC/)).toBeInTheDocument();
  });

  it("does not pass an unanchored or invalid cursor to Node",async()=>{
    mocks.requireUser.mockResolvedValue({id:"test"});
    mocks.getNodeChanges.mockResolvedValue(feed);
    render(await ChangeRoute({searchParams:Promise.resolve({range:"24h",asOf:"invalid",cursor:"bad&cursor"})}));
    expect(mocks.getNodeChanges).toHaveBeenLastCalledWith("24h",expect.any(Date),undefined);
    expect(screen.getByRole("status")).toHaveTextContent("Invalid page parameters");
  });
});

it("displays fact-specific provenance without linking a fact revision as a bucket revision",()=>{
  render(<FactualChangesPage range="24h" feed={{generatedAt,data:[{...fact,entity_type:"CVE",created_at:"2026-12-28T01:00:00Z"}]}}/>);
  expect(screen.getByText("CVE")).toBeInTheDocument();
  expect(screen.getByText("2026-12-28 01:00:00 UTC")).toBeInTheDocument();
  expect(screen.getByText(/Fact revision IDs are not measurement bucket revision IDs/)).toBeInTheDocument();
  expect(screen.queryByRole("link",{name:/provenance/i})).not.toBeInTheDocument();
});

describe("Change feed acceptance",()=>{
  it("authenticates before reading the change feed",async()=>{
    mocks.getNodeChanges.mockClear();
    mocks.requireUser.mockRejectedValueOnce(new Error("not authenticated"));
    await expect(ChangeRoute({searchParams:Promise.resolve({})})).rejects.toThrow("not authenticated");
    expect(mocks.getNodeChanges).not.toHaveBeenCalled();
  });

  it("follows a returned cursor into the next page without changing the observation window",async()=>{
    const asOf="2026-01-03T00:00:00.000Z";
    mocks.requireUser.mockResolvedValue({id:"test"});
    mocks.getNodeChanges.mockClear();
    mocks.getNodeChanges.mockResolvedValueOnce({generatedAt,data:[fact],meta:{nextCursor:"second_-"}})
      .mockResolvedValueOnce({generatedAt,data:[{...fact,entity_key:"CVE-2099-0002",fact_revision_id:"r2"}],meta:{nextCursor:null}});
    const {rerender}=render(await ChangeRoute({searchParams:Promise.resolve({range:"7d",asOf})}));
    const next=new URL(screen.getByRole("link",{name:"Next page"}).getAttribute("href")!,"https://citem.invalid");
    rerender(await ChangeRoute({searchParams:Promise.resolve(Object.fromEntries(next.searchParams))}));
    expect(mocks.getNodeChanges).toHaveBeenNthCalledWith(1,"7d",new Date(asOf),undefined);
    expect(mocks.getNodeChanges).toHaveBeenNthCalledWith(2,"7d",new Date(asOf),"second_-");
    expect(screen.getByText("Entity: CVE-2099-0002")).toBeInTheDocument();
    expect(screen.queryByText("Entity: CVE-2099-0001")).not.toBeInTheDocument();
    expect(screen.queryByRole("link",{name:"Next page"})).not.toBeInTheDocument();
    expect(screen.getByRole("link",{name:"First page"})).toBeInTheDocument();
  });

  it("keeps navigation available on a failed continuation read",async()=>{
    mocks.requireUser.mockResolvedValue({id:"test"});
    mocks.getNodeChanges.mockRejectedValueOnce(new Error("unavailable"));
    render(await ChangeRoute({searchParams:Promise.resolve({range:"7d",asOf:"2026-01-03T00:00:00.000Z",cursor:"second_-"})}));
    expect(screen.getByRole("status")).toHaveTextContent("UNKNOWN");
    expect(screen.getByRole("link",{name:"First page"})).toBeInTheDocument();
    expect(screen.queryByRole("link",{name:"Next page"})).not.toBeInTheDocument();
  });
});
