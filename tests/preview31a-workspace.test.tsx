import { afterEach,describe,expect,it,vi } from "vitest";
import { cleanup,fireEvent,render,screen,within } from "@testing-library/react";
import { GraphBoundary,VisualWorkspace } from "@/components/analysis/structured/visual/visual-workspace";
import { projectSession } from "@/lib/analysis/structured/visual/projection";
import type { AnalysisSession,AnalysisEntry } from "@/lib/analysis/structured/schema";
afterEach(()=>{cleanup();vi.unstubAllGlobals();});
const id=(n:number)=>"00000000-0000-4000-8000-"+String(n).padStart(12,"0");
const session:AnalysisSession={id:id(1),project_id:id(2),method:"KAC",title:"Synthetic analysis",question:"What assumptions are critical?",question_id:null,objective:"",scope:"Synthetic scope",limitations:"",status:"IN_PROGRESS",review_on:null,revision:3,updated_at:"2026-12-04T00:00:00Z"};
const entries:AnalysisEntry[]=[{id:id(3),session_id:session.id,kind:"ASSUMPTION",data:{statement:"Service account ownership is known",criticality:"CRITICAL",status:"UNTESTED",rationale:"Synthetic rationale"},revision:2,archived:false,updated_at:session.updated_at}];
const projection=projectSession(session,entries,new Map(),new Set([id(3)]));
const props={projection,mode:"visual" as const,modeLinks:{visual:"?workspace=visual",records:"?workspace=records",output:"?workspace=output",history:"?workspace=history"},recordLinks:{[id(3)]:"?workspace=records&assumption="+id(3)},materialPanel:<p>Existing material picker</p>,recordsPanel:<p>Existing record editor</p>,historyPanel:<p>Existing revision history</p>,materialInspector:<p>Existing provenance inspector</p>};
describe("visual workspace",()=>{
  it("selects the exact record and filters without writing data",()=>{
    const fetcher=vi.fn();vi.stubGlobal("fetch",fetcher);
    render(<VisualWorkspace {...props}/>);
    fireEvent.click(screen.getByRole("button",{name:/Service account ownership is known/}));
    const inspector=screen.getByRole("complementary",{name:"Analytical inspector"});
    expect(within(inspector).getByText("Synthetic rationale")).toBeInTheDocument();
    expect(within(inspector).getByText("Review Required")).toBeInTheDocument();
    expect(within(inspector).getByRole("link",{name:"Open record and editing controls"})).toHaveAttribute("href",props.recordLinks[id(3)]);
    fireEvent.change(screen.getByLabelText("Search records"),{target:{value:"nothing"}});
    expect(screen.getByText("No records match these filters.")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button",{name:"Reset filters"}));
    expect(screen.getByRole("button",{name:/Service account ownership is known/})).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button",{name:"Expand workspace"}));
    expect(screen.queryByText("Existing material picker")).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button",{name:"Restore workspace"}));
    expect(screen.getByText("Existing material picker")).toBeInTheDocument();
    expect(fetcher).not.toHaveBeenCalled();
  });
  it("retains original record and history slots and distinguishes unavailable from empty",()=>{
    const {rerender}=render(<VisualWorkspace {...props} mode="records"/>);
    expect(screen.getByText("Existing record editor")).toBeInTheDocument();
    expect(screen.getByText("Existing provenance inspector")).toBeInTheDocument();
    rerender(<VisualWorkspace {...props} mode="history"/>);
    expect(screen.getByText("Existing revision history")).toBeInTheDocument();
    rerender(<VisualWorkspace {...props} projection={{status:"unavailable",message:"Projection unavailable"}}/>);
    expect(screen.getByRole("alert")).toHaveTextContent("Projection unavailable");
    rerender(<VisualWorkspace {...props} projection={projectSession(session,[],new Map())}/>);
    expect(screen.getByText(/No active analytical records/)).toBeInTheDocument();
  });
  it("contains an optional graph rendering error without hiding the records",()=>{
    const Throw=()=>{throw new Error("Synthetic rendering failure");};
    const spy=vi.spyOn(console,"error").mockImplementation(()=>{});
    try {
      render(<><GraphBoundary><Throw/></GraphBoundary><p>Accessible record list</p></>);
      expect(screen.getByRole("alert")).toHaveTextContent("Relationship graph rendering unavailable");
      expect(screen.getByText("Accessible record list")).toBeInTheDocument();
    }finally{spy.mockRestore();}
  });
  it("provides an actual revision-scoped structured preview rather than an export placeholder",()=>{
    render(<VisualWorkspace {...props} mode="output"/>);
    expect(screen.getByRole("table")).toHaveTextContent("Service account ownership is known");
    expect(screen.getByText("What assumptions are critical?")).toBeInTheDocument();
    expect(screen.getByText(/Persistent frozen snapshots are not yet available/)).toBeInTheDocument();
  });
});
