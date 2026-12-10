import {describe,it,expect,afterEach} from "vitest";
import {cleanup,fireEvent,render,screen,within} from "@testing-library/react";
import {MethodSelector} from "@/components/analysis/structured/visual/overview";
import {intrusionMethodCodes,methods} from "@/lib/analysis/registry";
afterEach(cleanup);
const root="/projects/20000000-0000-4000-8000-000000000001/analysis";
const recordId="20000000-0000-4000-8000-000000000002";
describe("PREVIEW-3.3A method navigation",()=>{
 it("groups intrusion methods and preserves incoming material in real creation links",()=>{
  render(<MethodSelector root={root} incoming={{type:"SOURCE",recordId}}/>);
  const selector=screen.getByLabelText("Choose any method");
  const groups=within(selector).getAllByRole("group");
  expect(groups.map(g=>g.getAttribute("label"))).toEqual(["Structured Analytical Techniques","Intrusion & Threat Analysis","Analysis & Synthesis"]);
  for(const method of intrusionMethodCodes){
   fireEvent.change(selector,{target:{value:method}});
   const link=screen.getByRole("link",{name:"Open: "+methods[method].title});
   expect(link).toHaveAttribute("href",root+"?createMethod="+method+"&materialType=SOURCE&materialId="+recordId+"#create-analysis-session");
   if(method==="POP")expect(screen.getByText(/Dedicated model tools are not yet available/)).toBeInTheDocument();
  }
 });
 it("keeps historical synthetic demo navigation limited to existing demos",()=>{
  render(<MethodSelector root={root} demo/>);
  expect(within(screen.getByLabelText("Choose any method")).queryByRole("option",{name:"Diamond Model"})).not.toBeInTheDocument();
 });
});
