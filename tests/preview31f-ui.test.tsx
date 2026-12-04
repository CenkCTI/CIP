import {describe,it,expect,vi,afterEach} from "vitest";
import {cleanup,fireEvent,render,screen,within} from "@testing-library/react";
import {IscPreviewDemo} from "@/components/analysis/structured/visual/isc-preview-demo";
vi.mock("next/navigation",()=>({useRouter:()=>({refresh:vi.fn()})}));
afterEach(()=>{cleanup();vi.unstubAllGlobals();});
describe("ISC visual workbench",()=>{
 it("shows all six immutable observations, overlap and historical definition",()=>{
  render(<IscPreviewDemo mode="visual"/>);
  const lanes=screen.getByRole("region",{name:"Observation swimlanes"});
  expect(within(lanes).getAllByRole("button",{name:/^Inspect observation/})).toHaveLength(6);
  expect(within(lanes).getAllByText(/Overlap with/).length).toBeGreaterThan(1);
  fireEvent.click(within(lanes).getByRole("button",{name:/Inspect observation 12/}));
  expect(screen.getByRole("region",{name:"Signpost inspector"})).toHaveTextContent("Another recorded failed login burst");
  fireEvent.change(screen.getByLabelText("Observation state"),{target:{value:"NOT_OBSERVED"}});
  // The timeline is remounted to reset its page when filters change; query the mounted region.
  expect(within(screen.getByRole("region",{name:"Observation swimlanes"})).getAllByRole("button",{name:/^Inspect observation/})).toHaveLength(1);
 });
 it("separates trigger and coverage, lists missing observation and collection feedback",()=>{
  render(<IscPreviewDemo mode="visual"/>);
  fireEvent.click(screen.getByRole("button",{name:"Trigger Dashboard"}));
  expect(screen.getByText(/Observation: No recorded observation · Trigger: Unknown/)).toBeInTheDocument();
  fireEvent.click(screen.getByRole("button",{name:"Signpost Review Queue"}));
  fireEvent.click(screen.getAllByRole("button",{name:"Post-login endpoint telemetry"})[0]);
  expect(screen.getByRole("region",{name:"Signpost inspector"})).toHaveTextContent("complete endpoint logs");
 });
 it("appends only valid local observations, with no network writes",()=>{
  const fetcher=vi.fn();vi.stubGlobal("fetch",fetcher);render(<IscPreviewDemo mode="visual"/>);
  fireEvent.click(within(screen.getByRole("region",{name:"Observation swimlanes"})).getByRole("button",{name:"Repeated authentication activity"}));
  fireEvent.click(screen.getByRole("button",{name:"Record new observation"}));
  const inspector=screen.getByRole("region",{name:"Signpost inspector"});
  fireEvent.change(within(inspector).getByLabelText("Event date"),{target:{value:"2026-12-04"}});
  fireEvent.change(within(inspector).getByLabelText("Observed information"),{target:{value:"Synthetic additional observation"}});
  fireEvent.change(within(inspector).getByLabelText("Monitoring coverage and limitations"),{target:{value:"Coverage remains incomplete."}});
  fireEvent.change(within(inspector).getByLabelText("Observation assessment rationale"),{target:{value:"Insufficient evidence for a negative conclusion."}});
  fireEvent.change(within(inspector).getByLabelText("Observation state"),{target:{value:"NOT_OBSERVED"}});
  fireEvent.click(within(inspector).getByRole("button",{name:"Record local observation"}));
  expect(within(inspector).getByRole("alert")).toHaveTextContent("Rejected");
  fireEvent.change(within(inspector).getByLabelText("Observation state"),{target:{value:"UNKNOWN"}});
  fireEvent.click(within(inspector).getByRole("button",{name:"Record local observation"}));
  expect(within(screen.getByRole("region",{name:"Observation swimlanes"})).getAllByRole("button",{name:/^Inspect observation/})).toHaveLength(7);
  expect(fetcher).not.toHaveBeenCalled();
 });
 it("exposes five read-only outputs",()=>{
  render(<IscPreviewDemo mode="output"/>);
  for(const name of ["Observation Timeline","Trigger Dashboard","Monitoring Coverage Timeline","Signpost Review Queue","Change and Monitoring Limitations Summary"])expect(screen.getByRole("button",{name})).toBeInTheDocument();
  expect(screen.queryByRole("button",{name:"Record new observation"})).not.toBeInTheDocument();
 });
});
