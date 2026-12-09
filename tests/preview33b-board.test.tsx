import {describe,it,expect,afterEach} from "vitest";
import {cleanup,fireEvent,render,screen,within} from "@testing-library/react";
import {DiamondBoard} from "@/components/analysis/structured/visual/diamond-board";
import {fixture} from "@/lib/analysis/structured/visual/diamond-demo";
afterEach(cleanup);
describe("Diamond board interface",()=>{
 it("discloses missing corners, opens evidence and compares exact identity",()=>{
  const {data}=fixture();if(data.status!=="ready")throw Error("fixture unavailable");
  render(<DiamondBoard data={data} links={{}} recordsHref="/records"/>);
  expect(screen.getAllByText(/Unknown \/ no component recorded/)).toHaveLength(3);
  fireEvent.click(screen.getByRole("button",{name:/Shared relay domain/}));
  expect(within(screen.getByRole("region",{name:"Diamond evidence inspector"})).getAllByText(/Pinned material revision 2/)).toHaveLength(2);
  fireEvent.change(screen.getByLabelText("Compare selected event with"),{target:{value:data.events[1].id}});
  expect(screen.getByText("Shared canonical identity (1)")).toBeInTheDocument();
  fireEvent.change(screen.getByLabelText("Search events"),{target:{value:"nothing matches"}});
  expect(screen.getByText(/No matching events/)).toBeInTheDocument();
 });
});
