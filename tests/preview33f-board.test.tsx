import {describe,it,expect,afterEach} from "vitest";
import {cleanup,fireEvent,render,screen,within} from "@testing-library/react";
import {IntegrationBoard} from "@/components/analysis/structured/visual/intrusion-integration-board";
import {SendToAnalysis} from "@/components/analysis/structured/send-to-analysis";
import {integrationFixture,id} from "@/lib/analysis/structured/visual/intrusion-integration-demo";
afterEach(cleanup);
describe("Unified Threat Analysis",()=>{
 it("opens real linked cell data and distinguishes no link from a gap",()=>{
  const f=integrationFixture();render(<IntegrationBoard data={f.data} projectId={f.chain.session.project_id} chainId={f.chain.session.id} readOnly/>);
  const cell=screen.getByRole("button",{name:"Exploitation × Hash Values"});expect(cell).toHaveTextContent("V1");fireEvent.click(cell);
  expect(within(screen.getByRole("region",{name:"Matrix cell inspector"})).getByText(/VERIFIED · link CURRENT/)).toBeInTheDocument();
  fireEvent.click(screen.getByRole("button",{name:"Exploitation × TTPs"}));expect(within(screen.getByRole("region",{name:"Matrix cell inspector"})).getByText(/GAP · link CURRENT/)).toBeInTheDocument();
  fireEvent.click(screen.getByRole("button",{name:"Delivery × Hash Values"}));expect(within(screen.getByRole("region",{name:"Matrix cell inspector"})).getByText("No explicit link; not assessed.")).toBeInTheDocument();
 });
 it("sends canonical identity and intent to real confirmation routes",()=>{
  render(<SendToAnalysis projectId={id(1)} type="EVIDENCE" recordId={id(2)}/>);
  const link=screen.getByText("Add to ACH Evidence",{selector:"a"}),url=new URL(link.getAttribute("href")!,"https://example.invalid");
  expect(url.searchParams.get("method")).toBe("ACH");expect(url.searchParams.get("materialId")).toBe(id(2));expect(url.searchParams.get("materialType")).toBe("EVIDENCE");
  expect(screen.getByText("Link to Analytical Judgment",{selector:"a"})).toHaveAttribute("href",expect.stringContaining("intent=JUDGMENT"));
 });
});
