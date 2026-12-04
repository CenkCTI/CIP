import {afterEach,beforeEach,describe,it,expect,vi} from "vitest";
import {cleanup,fireEvent,render,screen,waitFor} from "@testing-library/react";
import {AdversaryBehaviorWorkspace} from "@/components/attack/adversary-behavior-workspace";
import type {AttackWorkspaceData} from "@/lib/attack/workspace";
import {AttackMatrixPicker} from "@/components/attack/attack-matrix-picker";
import type {MatrixCatalog} from "@/lib/attack/matrix-picker";
const {refresh}=vi.hoisted(()=>({refresh:vi.fn()}));
vi.mock("next/navigation",()=>({useRouter:()=>({refresh})}));
const t=(attackId:string,name:string,tacticIds:string[],parentAttackId:string|null=null)=>({attackId,name,tacticIds,parentAttackId,revoked:false,deprecated:false,platforms:["Windows"],officialUrl:"https://attack.mitre.org/techniques/"+attackId+"/"});
const catalog:MatrixCatalog={version:"20.1",existingIds:["T1059"],tactics:[{attackId:"TA0002",name:"Execution",position:0},{attackId:"TA0003",name:"Persistence",position:1}],techniques:[t("T1059","Command and Scripting Interpreter",["TA0002","TA0003"]),t("T1059.001","PowerShell",["TA0002"],"T1059")]};
beforeEach(()=>{
 Object.defineProperty(HTMLDialogElement.prototype,"showModal",{configurable:true,value:function(this:HTMLDialogElement){this.setAttribute("open","");}});
 Object.defineProperty(HTMLDialogElement.prototype,"close",{configurable:true,value:function(this:HTMLDialogElement){this.removeAttribute("open");}});
 refresh.mockClear();
});
afterEach(()=>{cleanup();vi.unstubAllGlobals();});
const response=(body:unknown)=>({ok:true,json:async()=>body});
describe("interactive matrix selection",()=>{
 it("selects a multi-tactic technique once and inserts the exact metadata into a document",async()=>{
  const fetcher=vi.fn().mockResolvedValue(response(catalog));vi.stubGlobal("fetch",fetcher);
  const onInsert=vi.fn();render(<AttackMatrixPicker projectId="p" mode="document" onInsert={onInsert}/>);
  fireEvent.click(screen.getByRole("button",{name:"Open ATT&CK matrix"}));
  const buttons=await screen.findAllByRole("button",{name:"Select T1059 Command and Scripting Interpreter"});
  expect(buttons).toHaveLength(2);fireEvent.click(buttons[0]);
  expect(buttons[1]).toHaveAttribute("aria-pressed","true");
  expect(screen.getByText("1 selected")).toBeInTheDocument();
  fireEvent.click(screen.getByRole("button",{name:"Expand all sub-techniques"}));
  fireEvent.click(screen.getByRole("button",{name:"Select T1059.001 PowerShell"}));
  fireEvent.click(screen.getByRole("button",{name:"Insert selected TTP table"}));
  expect(onInsert).toHaveBeenCalledWith([expect.objectContaining({attackId:"T1059",tactics:["Execution","Persistence"]}),expect.objectContaining({attackId:"T1059.001",name:"PowerShell"})]);
  expect(fetcher).toHaveBeenCalledTimes(1);
 });
 it("saves explicit bulk selection in one request and refreshes the Investigation",async()=>{
  const fetcher=vi.fn().mockResolvedValueOnce(response(catalog)).mockResolvedValueOnce(response({added:1,selected:2}));vi.stubGlobal("fetch",fetcher);
  render(<AttackMatrixPicker projectId="p"/>);fireEvent.click(screen.getByRole("button",{name:"Open ATT&CK matrix"}));
  fireEvent.click((await screen.findAllByRole("button",{name:"Select T1059 Command and Scripting Interpreter"}))[0]);
  fireEvent.click(screen.getByRole("button",{name:"Expand all sub-techniques"}));
  fireEvent.click(screen.getByRole("button",{name:"Select T1059.001 PowerShell"}));
  fireEvent.click(screen.getByRole("button",{name:"Add selected to Investigation"}));
  await waitFor(()=>expect(refresh).toHaveBeenCalledOnce());
  expect(fetcher).toHaveBeenLastCalledWith("/api/projects/p/attack-matrix",expect.objectContaining({method:"POST",body:JSON.stringify({ids:["T1059","T1059.001"]})}));
  expect(await screen.findByText("1 added · 1 already in Investigation")).toBeInTheDocument();
 });
});

describe("simplified Investigation workspace",()=>{
 it("shows only Investigation techniques by default and hides advanced filters",()=>{
 const data:AttackWorkspaceData={ready:true,catalogVersion:"20.1",tactics:catalog.tactics,techniques:catalog.techniques,records:[{id:"record",attackId:"T1059.001",name:"PowerShell",analystTactic:"Execution",description:"",mappingContexts:[],sourceCount:0,annotationCount:0,actorCount:0,campaignCount:0,malwareCount:0,assessment:null}],assessmentReady:true,mappingTruncated:false,relationshipTruncated:false};
 render(<AdversaryBehaviorWorkspace projectId="p" data={data}/>);
 expect(screen.getByRole("button",{name:"Investigation TTPs"})).toHaveAttribute("aria-pressed","true");
 expect(screen.getByText("PowerShell")).toBeInTheDocument();
 expect(screen.queryByText("Command and Scripting Interpreter")).not.toBeInTheDocument();
 expect(screen.queryByLabelText("Platform")).not.toBeInTheDocument();
 fireEvent.click(screen.getByRole("button",{name:"More filters"}));
 expect(screen.getByLabelText("Platform")).toBeInTheDocument();
 fireEvent.click(screen.getByRole("button",{name:"Tactic overview"}));
 expect(screen.getByRole("region",{name:"Investigation tactic overview"})).toBeInTheDocument();
 });
});
