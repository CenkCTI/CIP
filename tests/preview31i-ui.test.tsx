import {describe,it,expect,afterEach} from "vitest";
import {cleanup,fireEvent,render,screen,within} from "@testing-library/react";
import {OutputStudio} from "@/components/analysis/structured/visual/output-studio";
import {outputFixtures} from "@/lib/analysis/structured/visual/output-demo-fixtures";
afterEach(()=>cleanup());
describe("3.1I output studio",()=>{
 it("generates inspectable preview, requires consent, invalidates on settings change",()=>{
  const s=outputFixtures()[0]!;render(<OutputStudio source={s}/>);
  fireEvent.click(screen.getByRole("button",{name:"Generate output preview"}));
  const preview=screen.getByRole("region",{name:"Generated output preview"});
  expect(within(preview).getByRole("img")).toHaveAttribute("src",expect.stringContaining("data:image/svg+xml"));
  expect(within(preview).getByRole("button",{name:"Download SVG"})).toBeDisabled();
  fireEvent.click(within(preview).getByRole("checkbox"));expect(within(preview).getByRole("button",{name:"Download PNG"})).toBeEnabled();
  fireEvent.change(screen.getByLabelText("Output title"),{target:{value:"Modified title"}});
  expect(screen.queryByRole("button",{name:"Download SVG"})).not.toBeInTheDocument();
 });
 it("fails closed when the authorized projection is unavailable",()=>{
  render(<OutputStudio source={null}/>);expect(screen.getByRole("alert")).toHaveTextContent("No export generated");
 });
 it("uses explicit filters and reports empty selection without a download",()=>{
  const s=outputFixtures()[0]!;render(<OutputStudio source={s}/>);
  fireEvent.change(screen.getByLabelText("Filter output records"),{target:{value:"absent term qqqqq"}});
  expect(screen.getByRole("button",{name:"Generate output preview"})).toBeDisabled();
  expect(screen.getByText(/No matching records/)).toBeInTheDocument();
 });
});
