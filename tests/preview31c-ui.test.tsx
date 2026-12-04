import {describe,it,expect,vi,afterEach} from "vitest";
import {cleanup,fireEvent,render,screen} from "@testing-library/react";
import {KacPreviewDemo} from "@/components/analysis/structured/visual/kac-preview-demo";
import {KacVisual} from "@/components/analysis/structured/visual/kac-visual";
import {projectKac} from "@/lib/analysis/structured/visual/kac-projection";
import {projectSession} from "@/lib/analysis/structured/visual/projection";
import type {AnalysisEntry,AnalysisSession} from "@/lib/analysis/structured/schema";
vi.mock("@/components/analysis/structured/visual/kac-graph",()=>({default:()=> <p>Graph mock</p>}));
const id=(n:number)=>"00000000-0000-4000-8000-"+String(n).padStart(12,"0");
const session:AnalysisSession={id:id(1),project_id:id(2),method:"KAC",title:"Synthetic",question:"What explains the login?",question_id:null,scope:"Synthetic",objective:"",limitations:"No attribution",status:"IN_PROGRESS",review_on:null,revision:5,updated_at:"2026-12-04T00:00:00Z"};
const entries:AnalysisEntry[]=[{id:id(3),session_id:session.id,kind:"ASSUMPTION",revision:2,archived:false,updated_at:session.updated_at,data:{statement:"Source identity assumption",rationale:"Identity needs independent verification",necessity:"ESSENTIAL",criticality:"CRITICAL",status:"UNTESTED",supporting:[],contradicting:[],invalidating:"Gateway confirmed",impact:"Attribution would be unreliable",plan:"Collect network records",reviewOn:"2026-12-03",hypothesisId:null,relatedSessionId:null}}];
const data=projectKac(session,entries,projectSession(session,entries,new Map()),{hypotheses:[],sessions:[],ach:[],judgments:[],warnings:[]},new Map(),"2026-12-04",new Set([id(3)]),false);
const props={data,selected:null,onSelect:vi.fn(),recordLinks:{[id(3)]:"?workspace=records&record="+id(3)},feedbackLinks:{[id(3)]:"?workspace=records&feedback="+id(3)+"#collection-feedback"},output:false};
afterEach(()=>cleanup());
describe("KAC visual workspace",()=>{
 it("selects categorical cells and filters without writing",()=>{
  render(<KacVisual {...props}/>);
  fireEvent.click(screen.getByRole("button",{name:"CRITICAL UNTESTED 1 assumptions"}));
  expect(screen.getByText("Selected cell: CRITICAL / UNTESTED")).toBeInTheDocument();
  fireEvent.click(screen.getByRole("button",{name:"Source identity assumption"}));
  expect(props.onSelect).toHaveBeenCalledWith(id(3));
  fireEvent.change(screen.getByLabelText("Assessment"),{target:{value:"SUPPORTED"}});
  expect(screen.getByText("No matching assumptions.")).toBeInTheDocument();
 });
 it("shows impact, explicit review warning, and canonical collection action",()=>{
  render(<KacVisual {...props} selected={id(3)}/>);
  expect(screen.getByRole("region",{name:"Impact inspector"})).toHaveTextContent("Attribution would be unreliable");
  expect(screen.getByRole("region",{name:"Impact inspector"})).toHaveTextContent("REQUIRED");
  expect(screen.getByRole("link",{name:"Open canonical editor"})).toHaveAttribute("href",props.recordLinks[id(3)]);
  expect(screen.getAllByRole("link",{name:"Create or link collection feedback"})[0]).toHaveAttribute("href",props.feedbackLinks[id(3)]);
 });
 it("demonstrates local invalidation and changed matrix counts without a network write",()=>{
  const fetcher=vi.fn();vi.stubGlobal("fetch",fetcher);
  try{
   render(<KacPreviewDemo mode="visual"/>);
   expect(screen.getByRole("button",{name:"CRITICAL UNTESTED 1 assumptions"})).toBeInTheDocument();
   fireEvent.click(screen.getByRole("button",{name:"Save local assessment"}));
   expect(screen.getByRole("button",{name:"CRITICAL UNTESTED 0 assumptions"})).toBeInTheDocument();
   expect(screen.getByRole("button",{name:"CRITICAL INVALIDATED 2 assumptions"})).toBeInTheDocument();
   expect(fetcher).not.toHaveBeenCalled();
  }finally{vi.unstubAllGlobals();}
 });
 it("has four read-only output views",()=>{
  render(<KacVisual {...props} output selected={id(3)}/>);
  for(const name of ["Criticality × Assessment Matrix","Assumption Dependency Map","Critical Assumption Register","Validation and Impact Summary"])expect(screen.getByRole("button",{name})).toBeInTheDocument();
  expect(screen.queryByRole("link",{name:"Open canonical editor"})).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole("button",{name:"Validation and Impact Summary"}));
  expect(screen.getByText(/Critical untested: 1/)).toBeInTheDocument();
 });
});
