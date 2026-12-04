import {afterEach,describe,it,expect,vi} from "vitest";
import {cleanup,fireEvent,render,screen,waitFor} from "@testing-library/react";
import {BrainstormVisual} from "@/components/analysis/structured/visual/brainstorm-visual";
import {newIdea,projectBrainstorm} from "@/lib/analysis/structured/visual/brainstorm-projection";
import type {AnalysisSession,AnalysisEntry} from "@/lib/analysis/structured/schema";
const {refresh}=vi.hoisted(()=>({refresh:vi.fn()}));
vi.mock("next/navigation",()=>({useRouter:()=>({refresh})}));
vi.mock("@/components/analysis/structured/visual/affinity-graph",()=>({default:()=> <p>Graph mock</p>}));
const id=(n:number)=>"00000000-0000-4000-8000-"+String(n).padStart(12,"0");
const session:AnalysisSession={id:id(1),project_id:id(2),method:"SB",title:"Synthetic authentication",question:"What explains the authentication?",question_id:null,scope:"Synthetic",objective:"",limitations:"No attribution",status:"IN_PROGRESS",review_on:null,revision:5,updated_at:"2026-12-04T00:00:00Z"};
const entry:AnalysisEntry={id:id(3),session_id:session.id,kind:"IDEA",revision:2,data:{...newIdea("A benign explanation","Benign","ALTERNATIVE_EXPLANATION",[]),material:[id(9)]},archived:false,updated_at:session.updated_at};
const data=projectBrainstorm(session,[entry],new Map(),[{id:id(9),label:"Synthetic evidence",review:"REQUIRED"}]);
const props={data,output:false,selected:id(3),onSelect:vi.fn(),recordLinks:{[id(3)]:"?workspace=records&record="+id(3)}};
afterEach(()=>{cleanup();vi.unstubAllGlobals();refresh.mockClear();});
describe("brainstorm visual workbench",()=>{
 it("creates an unreviewed idea using the existing revision-aware endpoint",async()=>{
  const fetcher=vi.fn().mockResolvedValue({ok:true,json:async()=>({revision:6,entry_id:id(4)})});vi.stubGlobal("fetch",fetcher);
  render(<BrainstormVisual {...props} selected={null}/>);
  fireEvent.change(screen.getByLabelText("New speculative idea"),{target:{value:"A new speculative explanation"}});
  fireEvent.click(screen.getByRole("button",{name:"Add idea"}));
  await waitFor(()=>expect(refresh).toHaveBeenCalledOnce());
  const request=JSON.parse(fetcher.mock.calls[0][1].body);
  expect(request).toMatchObject({expected:5,sessionId:id(1),change:{op:"ENTRY",kind:"IDEA",data:{statement:"A new speculative explanation",status:"UNREVIEWED",evaluation:""}}});
 });
 it("moves and evaluates an idea through a full canonical write and does not optimistically change on failure",async()=>{
  const fetcher=vi.fn().mockResolvedValue({ok:false,status:409,json:async()=>({error:"Conflict"})});vi.stubGlobal("fetch",fetcher);
  render(<BrainstormVisual {...props}/>);
  fireEvent.click(screen.getByRole("button",{name:"Decision Board"}));
  fireEvent.change(screen.getByLabelText("Move to group"),{target:{value:"Malicious"}});
  fireEvent.change(screen.getByLabelText("Evaluation state"),{target:{value:"RETAINED"}});
  fireEvent.change(screen.getByLabelText("Evaluation rationale"),{target:{value:"Relevant to investigation"}});
  fireEvent.click(screen.getByRole("button",{name:"Save idea revision"}));
  expect(await screen.findByRole("alert")).toHaveTextContent("Reload and reconcile");
  const request=JSON.parse(fetcher.mock.calls[0][1].body);
  expect(request.change).toMatchObject({entryId:id(3),data:{group:"Malicious",status:"RETAINED",material:[id(9)],evaluation:"Relevant to investigation"}});
  expect(screen.getByText("RETAINED · 0 / 0")).toBeInTheDocument();
  expect(refresh).not.toHaveBeenCalled();
 });
 it("requires a rationale before an evaluated idea can be saved",async()=>{
  const fetcher=vi.fn();vi.stubGlobal("fetch",fetcher);
  render(<BrainstormVisual {...props}/>);
  fireEvent.change(screen.getByLabelText("Evaluation state"),{target:{value:"DISCARDED"}});
  fireEvent.change(screen.getByLabelText("Evaluation rationale"),{target:{value:"short"}});
  fireEvent.submit(screen.getByRole("button",{name:"Save idea revision"}).closest("form")!);
  expect(await screen.findByRole("alert")).toHaveTextContent("at least 10 characters");
  expect(fetcher).not.toHaveBeenCalled();
 });
 it("filters and renders the four live output views without writes",()=>{
  const fetcher=vi.fn();vi.stubGlobal("fetch",fetcher);
  render(<BrainstormVisual {...props} output/>);
  for(const name of ["Affinity Diagram","Evaluation Board","Conversion Map","Structured Brainstorming Summary"])expect(screen.getByRole("button",{name})).toBeInTheDocument();
  fireEvent.click(screen.getByRole("button",{name:"Structured Brainstorming Summary"}));
  expect(screen.getByRole("table")).toHaveTextContent("A benign explanation");
  expect(screen.queryByRole("button",{name:"Save idea revision"})).not.toBeInTheDocument();
  fireEvent.change(screen.getByLabelText("Search ideas"),{target:{value:"missing"}});
  expect(screen.getByText("No ideas match these filters.")).toBeInTheDocument();
  expect(fetcher).not.toHaveBeenCalled();
 });
});
