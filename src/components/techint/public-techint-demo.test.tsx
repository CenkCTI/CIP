import { cleanup,render,screen,within } from "@testing-library/react";
import { afterEach,expect,it } from "vitest";
import { PublicTechintDemo } from "./public-techint-demo";
afterEach(cleanup);
it("labels synthetic data and separates the three lanes",()=>{
  render(<PublicTechintDemo/>);
  expect(screen.getByText(/Synthetic demonstration only/)).toBeInTheDocument();
  expect(screen.getAllByRole("article")).toHaveLength(3);
  expect(screen.getAllByRole("table")).toHaveLength(3);
});
it("preserves missing observations rather than displaying zero",()=>{
  render(<PublicTechintDemo/>);
  const lane=screen.getAllByRole("article")[1];
  expect(within(lane).getByText("UNKNOWN")).toBeInTheDocument();
  expect(within(lane).getByText("Example coverage: PARTIAL")).toBeInTheDocument();
});
