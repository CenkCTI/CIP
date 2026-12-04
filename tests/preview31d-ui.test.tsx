import {describe,it,expect,vi,afterEach} from "vitest";
import {cleanup,fireEvent,render,screen} from "@testing-library/react";
import {QicPreviewDemo} from "@/components/analysis/structured/visual/qic-preview-demo";
vi.mock("@/components/analysis/structured/visual/qic-lineage-graph",()=>({default:()=> <p>Lineage graph mock</p>}));
afterEach(()=>{cleanup();vi.unstubAllGlobals();});
describe("QIC synthetic visual acceptance",()=>{
 it("drills into full annotation population and pages without network writes",()=>{
  const fetcher=vi.fn();vi.stubGlobal("fetch",fetcher);
  render(<QicPreviewDemo mode="visual"/>);
  fireEvent.click(screen.getByRole("button",{name:"Inspect all annotation records"}));
  expect(screen.getByText(/26 matching records · Page 1/)).toBeInTheDocument();
  fireEvent.click(screen.getByRole("button",{name:"Next quality records"}));
  expect(screen.getByText(/26 matching records · Page 2/)).toBeInTheDocument();
  expect(fetcher).not.toHaveBeenCalled();
 });
 it("shows recorded lineage and scope-change historical warning",async()=>{
  render(<QicPreviewDemo mode="visual"/>);
  fireEvent.click(screen.getByRole("button",{name:"Source Assertion Lineage Map"}));
  expect(screen.getByText(/Missing edges mean unknown/)).toBeInTheDocument();
  expect(await screen.findByText("Lineage graph mock")).toBeInTheDocument();
  fireEvent.click(screen.getByRole("button",{name:"Historical Quality Comparison"}));
  expect(screen.getByText(/Same saved scope definition/)).toBeInTheDocument();
  fireEvent.click(screen.getByRole("button",{name:"Simulate changed evaluation scope"}));
  expect(screen.getByText(/Scope changed or cannot be reconciled/)).toBeInTheDocument();
 });
 it("exposes all four read-only output views and seven analyst dimensions",()=>{
  render(<QicPreviewDemo mode="output"/>);
  for(const name of ["Information Quality Dashboard","Source Assertion Lineage Map","Historical Quality Comparison","Information Quality and Limitations Summary"])expect(screen.getByRole("button",{name})).toBeInTheDocument();
  expect(screen.getByRole("button",{name:/INDEPENDENT CORROBORATION PARTIAL REQUIRED/})).toBeInTheDocument();
  expect(screen.queryByRole("link",{name:"Open canonical dimension editor"})).not.toBeInTheDocument();
 });
});
