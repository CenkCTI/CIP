import {describe,it,expect,vi,afterEach} from "vitest";
import {cleanup,fireEvent,render,screen,within} from "@testing-library/react";
import {OverviewPreviewDemo} from "@/components/analysis/structured/visual/overview-preview-demo";
vi.mock("@/components/analysis/structured/visual/overview-graph",()=>({default:()=> <div>Graph fixture</div>}));
afterEach(()=>cleanup());
describe("3.1H overview interface",()=>{
 it("suggests a method but preserves analyst choice and functional navigation",()=>{
  render(<OverviewPreviewDemo/>);
  fireEvent.change(screen.getByLabelText("What do you need to do?"),{target:{value:"ACH"}});
  expect(screen.getByText("Suggested:")).toHaveTextContent("Analysis of Competing Hypotheses");
  fireEvent.change(screen.getByLabelText("Choose any method"),{target:{value:"ISC"}});
  expect(screen.getByRole("link",{name:/Open demo: Indicators/})).toHaveAttribute("href","/preview31-demo?method=isc");
 });
 it("inspects isolated records and discloses bounded graph",()=>{
  render(<OverviewPreviewDemo/>);
  const groups=screen.getByRole("region",{name:"Analysis graph record groups"});
  fireEvent.click(within(groups).getByRole("button",{name:"Unrelated training question"}));
  expect(screen.getByRole("region",{name:"Analysis map inspector"})).toHaveTextContent("No explicit edges in retrieved scope");
  fireEvent.click(screen.getByRole("button",{name:"Load bounded large graph"}));
  expect(screen.getByText(/retrieved nodes omitted by graph bound/)).toBeInTheDocument();
 });
 it("filters grouped directory and independently filters graph",()=>{
  render(<OverviewPreviewDemo/>);
  fireEvent.change(screen.getByLabelText("Session search"),{target:{value:"source ownership"}});
  expect(screen.getByRole("link",{name:/Source ownership assumptions/})).toBeInTheDocument();
  expect(screen.queryByRole("link",{name:"Unrelated training question"})).not.toBeInTheDocument();
  fireEvent.change(screen.getByLabelText("Graph record type"),{target:{value:"HYPOTHESIS"}});
  expect(screen.getByText(/1 of .* displayed nodes/)).toBeInTheDocument();
 });
});
