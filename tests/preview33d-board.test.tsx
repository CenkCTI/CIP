import {describe,it,expect,afterEach,vi} from "vitest";
import {cleanup,fireEvent,render,screen,within,waitFor} from "@testing-library/react";
import {KillChainBoard} from "@/components/analysis/structured/visual/kill-chain-board";
import {MutationForm} from "@/components/analysis/structured/mutation-form";
import {killChainFixture,id,phaseInput} from "@/lib/analysis/structured/visual/kill-chain-demo";
import {saveSchema} from "@/lib/analysis/structured/schema";
vi.mock("next/navigation",()=>({useRouter:()=>({refresh:vi.fn(),push:vi.fn()})}));
afterEach(()=>{cleanup();vi.unstubAllGlobals();});
describe("Kill Chain workbench",()=>{
 it("inspects independent statuses, scoped verification, gaps, original timeline precision and comparison",()=>{
  const f=killChainFixture();render(<KillChainBoard data={f.data} links={{}} comparison={f.comparison}/>);
  fireEvent.click(screen.getByRole("button",{name:/02 Weaponization UNKNOWN/}));
  expect(within(screen.getByRole("region",{name:"Phase inspector"})).getByText(/No saved phase assessment/)).toBeInTheDocument();
  fireEvent.click(screen.getByRole("button",{name:/03 Delivery NOT OBSERVED/}));
  expect(within(screen.getByRole("region",{name:"Phase inspector"})).getByText(/Gateway telemetry for the one-hour/)).toBeInTheDocument();
  fireEvent.click(screen.getByRole("button",{name:"Exploitation DETECT controls"}));
  expect(within(screen.getByRole("region",{name:"Phase inspector"})).getByText(/Test date 2026-12-02 · Result PASS/)).toBeInTheDocument();
  expect(screen.getByText("Approximately early December · APPROXIMATE")).toBeInTheDocument();
  expect(within(screen.getByRole("region",{name:"Phase matrix"})).getAllByText("UNKNOWN · unsaved",{exact:true})).toHaveLength(3);
  expect(screen.getByText(/Alternative synthetic chain/)).toBeInTheDocument();
 });
 it("canonical mutation sends expected revision and never saves until submit",async()=>{
  const fetcher=vi.fn().mockResolvedValue({ok:true,json:async()=>({revision:2})});vi.stubGlobal("fetch",fetcher);vi.stubGlobal("crypto",{randomUUID:()=>id(99)});
  render(<MutationForm endpoint="/api/test" envelope={{sessionId:id(1),expected:1}} fixed={{op:"ENTRY",kind:"CKC_PHASE_ASSESSMENT",data:phaseInput}} submit="Save phase assessment"/>);
  expect(fetcher).not.toHaveBeenCalled();fireEvent.click(screen.getByRole("button",{name:"Save phase assessment"}));
  await waitFor(()=>expect(fetcher).toHaveBeenCalledTimes(1));
  expect(saveSchema.safeParse(JSON.parse(fetcher.mock.calls[0][1].body)).success).toBe(true);
 });
});
