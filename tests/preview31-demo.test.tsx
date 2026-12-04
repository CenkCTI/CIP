import {afterEach,describe,it,expect,vi} from "vitest";
import {cleanup,fireEvent,render,screen} from "@testing-library/react";
import {PreviewDemo} from "@/components/analysis/structured/visual/preview-demo";
import {initialDemo,saveDemoIdea,demoId} from "@/lib/analysis/structured/visual/preview-demo";
import {projectBrainstorm} from "@/lib/analysis/structured/visual/brainstorm-projection";
import {projectSession} from "@/lib/analysis/structured/visual/projection";
vi.mock("next/navigation",()=>({useRouter:()=>({refresh:vi.fn()})}));
afterEach(()=>{cleanup();vi.unstubAllGlobals();});
describe("isolated synthetic preview",()=>{
 it("uses the actual shared and SB projections",()=>{
  const state=initialDemo();
  const projection=projectSession(state.session,state.entries,new Map());
  expect(projection.status).toBe("ready");
  const sb=projectBrainstorm(state.session,state.entries,new Map(),[]);
  expect(sb.status).toBe("ready");
  if(sb.status==="ready"){expect(sb.ideas).toHaveLength(12);expect(sb.conversions).toHaveLength(6);}
 });
 it("validates edits against the local expected revision",()=>{
  const state=initialDemo();
  const idea=state.entries.find(e=>e.kind==="IDEA")!;
  expect(saveDemoIdea(state,{entryId:idea.id,data:idea.data},0,demoId(99))).toBeNull();
  const next=saveDemoIdea(state,{entryId:idea.id,data:{...idea.data,group:"Local test"}},state.session.revision,demoId(99));
  expect(next?.session.revision).toBe(state.session.revision+1);
  expect(next?.entries.find(e=>e.id===idea.id)?.data.group).toBe("Local test");
  expect(state.entries.find(e=>e.id===idea.id)?.data.group).not.toBe("Local test");
 });
 it("adds a demo idea without a network write and resets the fixture",async()=>{
  const fetcher=vi.fn();vi.stubGlobal("fetch",fetcher);
  render(<PreviewDemo mode="visual"/>);
  fireEvent.change(screen.getByLabelText("New speculative idea"),{target:{value:"A local-only test idea"}});
  fireEvent.click(screen.getByRole("button",{name:"Add idea"}));
  expect(await screen.findByRole("button",{name:"A local-only test idea"})).toBeInTheDocument();
  expect(fetcher).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole("button",{name:"Reset synthetic demo"}));
  expect(screen.queryByRole("button",{name:"A local-only test idea"})).not.toBeInTheDocument();
 });
});
