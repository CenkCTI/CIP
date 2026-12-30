import {describe,it,expect,afterEach,vi} from "vitest";
import {cleanup,fireEvent,render,screen,within,waitFor} from "@testing-library/react";
import {DiamondNetworkBoard} from "@/components/analysis/structured/visual/diamond-network-board";
import {networkFixture} from "@/lib/analysis/structured/visual/diamond-network-demo";
import {id} from "@/lib/analysis/structured/visual/diamond-demo";
vi.mock("next/navigation",()=>({useRouter:()=>({refresh:vi.fn(),push:vi.fn()})}));
afterEach(()=>{cleanup();vi.unstubAllGlobals();});
describe("Diamond network interface",()=>{
 it("keeps decisions, exact matches and accepted branches in separate regions",()=>{
  const {data}=networkFixture();if(data.status!=="ready")throw Error("fixture unavailable");
  render(<DiamondNetworkBoard data={data} links={{}}/>);
  fireEvent.change(screen.getByLabelText("Pivot starting event"),{target:{value:id(3)}});
  expect(within(screen.getByRole("region",{name:"Exact matches"})).getByText(/Other session relay event/)).toBeInTheDocument();
  expect(within(screen.getByRole("region",{name:"Saved candidate decisions"})).getByText(/Shared report rejected/)).toBeInTheDocument();
  expect(within(screen.getByRole("region",{name:"Candidate correlations"})).getByText(/No shared supporting-material candidate/)).toBeInTheDocument();
  expect(within(screen.getByRole("region",{name:"Accepted thread branches"})).getAllByText(/Accepted .* branch · ACCEPTED/)).toHaveLength(2);
  expect(screen.getByText("EXCLUDED events (1)")).toBeInTheDocument();
 });
 it("submits a real canonical revision envelope only on explicit rejection",async()=>{
  const {data}=networkFixture();if(data.status!=="ready")throw Error("fixture unavailable");
  const fetcher=vi.fn().mockResolvedValue({ok:true,json:async()=>({revision:23})});vi.stubGlobal("fetch",fetcher);
  vi.stubGlobal("crypto",{randomUUID:()=>id(99)});
  render(<DiamondNetworkBoard data={data} links={{}} writer={{endpoint:"/api/test",sessionId:data.sessionId,expected:data.revision,root:"/records",materials:[{value:id(6),label:"Relay material"}]}}/>);
  fireEvent.change(screen.getByLabelText("Pivot starting event"),{target:{value:id(3)}});
  const exact=within(screen.getByRole("region",{name:"Exact matches"}));
  fireEvent.click(exact.getByText("Review candidate / exact match"));
  fireEvent.change(exact.getByLabelText("Candidate decision"),{target:{value:"REJECTED"}});
  fireEvent.change(exact.getByLabelText("Decision rationale"),{target:{value:"Same relay is not proof of attribution."}});
  expect(fetcher).not.toHaveBeenCalled();fireEvent.click(exact.getByRole("button",{name:"Save candidate decision"}));
  await waitFor(()=>expect(fetcher).toHaveBeenCalledTimes(1));
  const body=JSON.parse(fetcher.mock.calls[0][1].body);
  expect(body).toMatchObject({sessionId:data.sessionId,expected:data.revision,requestId:id(99),change:{op:"ENTRY",kind:"DM_RELATION",data:{fromEventId:id(3),toEventId:id(4),decision:"REJECTED",source:"EXACT_MATCH",anchorId:id(6),confidence:null,rationale:"Same relay is not proof of attribution."}}});
 });
});
