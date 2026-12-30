import {describe,it,expect,afterEach} from "vitest";
import {cleanup,fireEvent,render,screen,within} from "@testing-library/react";
import {PyramidBoard} from "@/components/analysis/structured/visual/pyramid-board";
import {pyramidFixture} from "@/lib/analysis/structured/visual/pyramid-demo";
afterEach(cleanup);
describe("Pyramid of Pain workbench",()=>{
 it("filters actual layers, keeps verification separate and exposes manual priorities",()=>{
  const {data}=pyramidFixture();render(<PyramidBoard data={data} links={{}}/>);
  fireEvent.click(screen.getByRole("button",{name:"Hash Values layer"}));
  const inventory=within(screen.getByRole("region",{name:"Detection inventory"})),inspector=within(screen.getByRole("region",{name:"Detection inspector"}));
  expect(inventory.getByRole("button",{name:"Inspect File hash match"})).toBeInTheDocument();
  expect(inventory.queryByRole("button",{name:"Inspect Behavioral detection"})).not.toBeInTheDocument();
  expect(inspector.getByText(/Saved TESTED · VERIFIED · current VERIFIED/)).toBeInTheDocument();
  fireEvent.click(screen.getByRole("button",{name:"TTPs layer"}));
  expect(inspector.getByText(/Saved PROPOSED · GAP · current GAP/)).toBeInTheDocument();
  expect(inspector.getByText(/Missing: Endpoint behavior logs are not available/)).toBeInTheDocument();
  const priority=within(screen.getByRole("region",{name:"Detection priority board"}));
  expect(priority.getAllByRole("row")[1]).toHaveTextContent("File hash match");
  expect(priority.getAllByRole("row")[1]).toHaveTextContent("HIGH");
 });
});
