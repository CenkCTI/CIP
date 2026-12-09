import {describe,it,expect,afterEach} from "vitest";
import {cleanup,render,screen,fireEvent,within} from "@testing-library/react";
import {HistoricalWorkbench} from "@/components/analysis/structured/visual/historical-workbench";
import {FrozenOutputView,FrozenFreshness} from "@/components/analysis/structured/visual/frozen-output-view";
import {historyDemoPair,demoFrozenId} from "@/lib/analysis/structured/visual/history-demo";
import {historicalSource,freezePacket,defaultFreezeConfig} from "@/lib/analysis/structured/visual/history-model";
afterEach(cleanup);
describe("3.1J historical UI",()=>{
 it("shows stored immutable content and separate current freshness",()=>{
  const [b]=historyDemoPair("SB"),o=freezePacket(b,defaultFreezeConfig(historicalSource(b)!),"2026-12-04T15:00:00.000Z",demoFrozenId(1));
  render(<><FrozenFreshness freshness={{latestRevision:b.revision+1,historical:true,reviewRequired:true,changedDependencies:1,unavailableDependencies:1,scope:"Saved source"}}/><FrozenOutputView output={o}/></>);
  expect(screen.getByText(/Newer relevant revision available/)).toBeInTheDocument();expect(screen.getByText(/Original dependency unavailable: 1/)).toBeInTheDocument();
  const view=screen.getByRole("region",{name:"Frozen output content"});expect(within(view).getByRole("img")).toHaveAttribute("src",expect.stringContaining("data:image/svg+xml"));expect(within(view).getByRole("button",{name:"Download SVG"})).toBeDisabled();fireEvent.click(within(view).getByRole("checkbox"));expect(within(view).getByRole("button",{name:"Download SVG"})).toBeEnabled();
 });
 it("shows no editing controls in historical workbench",()=>{
  const [b]=historyDemoPair("KAC"),s=historicalSource(b)!;
  render(<HistoricalWorkbench source={s} sourceToken={b.token} kind={b.kind} sourceId={demoFrozenId(5)} endpoint="/unused" outputBase="/unused"/>);
  expect(screen.getByText(/Read-only · Exact saved revision/)).toBeInTheDocument();expect(screen.queryByRole("button",{name:"Save session revision"})).not.toBeInTheDocument();expect(screen.getByRole("button",{name:"Generate frozen preview"})).toBeEnabled();
 });
});
