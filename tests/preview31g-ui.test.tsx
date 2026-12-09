import {describe,it,expect,vi,afterEach} from "vitest";
import {cleanup,fireEvent,render,screen,within} from "@testing-library/react";
import {JudgmentPreviewDemo} from "@/components/analysis/structured/visual/judgment-preview-demo";
vi.mock("@/components/analysis/structured/visual/judgment-graph",()=>({default:()=> <div>Graph fixture</div>}));
afterEach(()=>cleanup());
describe("3.1G visual judgment",()=>{
 it("filters roles and inspects exact pinned basis",()=>{
  render(<JudgmentPreviewDemo mode="visual"/>);
  fireEvent.change(screen.getByLabelText("Relationship role"),{target:{value:"CONTRADICTING"}});
  fireEvent.click(screen.getByRole("button",{name:"CONTRADICTING · 1 on page"}));
  fireEvent.click(screen.getByRole("button",{name:/Scheduled job is a plausible alternative/}));
  expect(screen.getByRole("region",{name:"Judgment inspector"})).toHaveTextContent("Pinned at assessment");
  expect(screen.getByRole("region",{name:"Judgment inspector"})).toHaveTextContent("Direct judgment basis");
 });
 it("simulates dependency changes without rewriting reviewed statement or confidence",()=>{
  render(<JudgmentPreviewDemo mode="visual"/>);
  fireEvent.click(screen.getByRole("button",{name:"Simulate dependency changes"}));
  fireEvent.click(screen.getByRole("button",{name:"Change Impact Summary"}));
  expect(screen.getByText("Hypothesis revision changed")).toBeInTheDocument();
  expect(screen.getByText("Assumption revision changed")).toBeInTheDocument();
  expect(screen.getByText("Behavioral assessment context/revision changed")).toBeInTheDocument();
  fireEvent.click(screen.getByRole("button",{name:"Key Judgment Summary"}));
  expect(screen.getByText("The available evidence does not establish whether the access was authorized.")).toBeInTheDocument();
  expect(screen.getByText(/Analyst confidence: LOW/)).toBeInTheDocument();
 });
 it("compares and selects immutable revisions",()=>{
  render(<JudgmentPreviewDemo mode="history"/>);
  expect(screen.getByText("Compare saved revision 1 with 3")).toBeInTheDocument();
  fireEvent.click(screen.getByRole("button",{name:"Compare revision 2"}));
  expect(screen.getByText("Compare saved revision 2 with 3")).toBeInTheDocument();
  fireEvent.click(screen.getByRole("button",{name:"Inspect revision 1"}));
  expect(screen.getByText(/Historical saved revision · Revision 1/)).toBeInTheDocument();
 });
 it("shows all five live output views",()=>{
  render(<JudgmentPreviewDemo mode="output"/>);
  const views=screen.getByRole("navigation",{name:"Judgment visual views"});
  for(const name of ["Argument Map","Analytical Basis Map","Key Judgment Summary","Judgment Revision Comparison","Change Impact Summary"])expect(within(views).getByRole("button",{name})).toBeInTheDocument();
  expect(screen.getByText(/Live preview only; not a frozen export/)).toBeInTheDocument();
 });
});
