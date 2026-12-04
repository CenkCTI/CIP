import {afterEach,describe,it,expect,vi} from "vitest";
import {render,screen,waitFor} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import {AttackMappingPanel} from "@/components/attack/attack-mapping-panel";
import type {Stage3Candidate} from "@/lib/ai/stage3/candidates";

const {save}=vi.hoisted(()=>({save:vi.fn()}));
vi.mock("@/app/projects/[id]/source-processing-actions",()=>({createAnnotationOutput:save}));
const hit={attackId:"T1059.001",name:"PowerShell",description:"A catalog definition.",officialUrl:"https://attack.mitre.org/techniques/T1059/001/",parentAttackId:"T1059",tacticIds:["TA0002"],platforms:["Windows"],revoked:false,deprecated:false,existing:false};
const payload={version:"20.1",items:[hit],total:1,tactics:[{id:"TA0002",name:"Execution"}],platforms:["Windows"],sourceTitle:"Synthetic report",quality:null};
const props={projectId:"project",sourceId:"source",annotation:{id:"annotation",selected_text:"PowerShell is mentioned."}};
afterEach(()=>{vi.unstubAllGlobals();vi.resetAllMocks();});
describe("catalog mapping review",()=>{
  it("requires explicit selection, context and rationale and preserves original wording",async()=>{
    vi.stubGlobal("fetch",vi.fn().mockResolvedValue({ok:true,json:async()=>payload}));
    save.mockResolvedValue({success:"Saved"});
    const user=userEvent.setup();
    const onChanged=vi.fn();
    render(<AttackMappingPanel {...props} onChanged={onChanged}/>);
    await user.click(screen.getByRole("button",{name:"Search catalog"}));
    const choice=await screen.findByRole("button",{name:/T1059.001 · PowerShell/});
    expect(save).not.toHaveBeenCalled();
    expect(screen.queryByLabelText("Mapping rationale")).not.toBeInTheDocument();
    await user.click(choice);
    await user.selectOptions(screen.getByLabelText("Reporting context"),"MENTION_ONLY");
    await user.type(screen.getByLabelText("Mapping rationale"),"The source mentions the taxonomy reference.");
    await user.click(screen.getByRole("button",{name:"Create or link technique"}));
    await waitFor(()=>expect(save).toHaveBeenCalledOnce());
    const fd=save.mock.calls[0][4] as FormData;
    expect(fd.get("technique_id")).toBe("T1059.001");
    expect(fd.get("expected_source_wording")).toBe("PowerShell is mentioned.");
    expect(fd.get("mapping_context")).toBe("MENTION_ONLY");
    expect(fd.get("mapping_origin")).toBe("ANALYST_MAPPED");
    await waitFor(()=>expect(onChanged).toHaveBeenCalledOnce());
  });
  it("fails closed on unavailable catalog",async()=>{
    vi.stubGlobal("fetch",vi.fn().mockResolvedValue({ok:false,status:503}));
    const user=userEvent.setup();
    render(<AttackMappingPanel {...props} onChanged={vi.fn()}/>);
    await user.click(screen.getByRole("button",{name:"Search catalog"}));
    expect(await screen.findByRole("alert")).toHaveTextContent(/unavailable/i);
    expect(screen.queryByRole("button",{name:"Create or link technique"})).not.toBeInTheDocument();
    expect(save).not.toHaveBeenCalled();
  });
  it("does not mark a changed catalog selection as AI suggested",async()=>{
    const suggested={kind:"MITRE",techniqueId:"T1078"} as Stage3Candidate;
    vi.stubGlobal("fetch",vi.fn().mockResolvedValue({ok:true,json:async()=>payload}));
    const user=userEvent.setup();
    render(<AttackMappingPanel {...props} aiCandidate={suggested} onChanged={vi.fn()}/>);
    expect(screen.getByLabelText("Technique ID, name or parent")).toHaveValue("T1078");
    await user.click(screen.getByRole("button",{name:"Search catalog"}));
    await user.click(await screen.findByRole("button",{name:/T1059.001 · PowerShell/}));
    expect(screen.getByLabelText("Mapping origin")).toHaveValue("ANALYST_MAPPED");
    expect(screen.getByLabelText("Mapping origin")).not.toBeDisabled();
  });
});
