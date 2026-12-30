import {describe,it,expect,vi,afterEach} from "vitest";
import {cleanup,fireEvent,render,screen,within,waitFor} from "@testing-library/react";
import {AchPreviewDemo} from "@/components/analysis/structured/visual/ach-preview-demo";
import {AchVisual} from "@/components/analysis/structured/visual/ach-visual";
import {initialAchDemo,projectAchDemo} from "@/lib/analysis/structured/visual/ach-demo";
const {refresh}=vi.hoisted(()=>({refresh:vi.fn()}));
vi.mock("next/navigation",()=>({useRouter:()=>({refresh})}));
afterEach(()=>{cleanup();vi.unstubAllGlobals();refresh.mockClear();});
const matrix=()=>screen.getByRole("region",{name:"ACH visual comparison matrix"});
const cell=(name:RegExp)=>within(matrix()).getByRole("button",{name});
describe("ACH visual workbench",()=>{
 it("selects cells, navigates using keyboard and shows pinned source quality",()=>{
  render(<AchPreviewDemo mode="visual"/>);
  const c=cell(/147 failed logons.*vs Credential guessing/);fireEvent.click(c);
  const inspector=screen.getByRole("region",{name:"ACH cell inspector"});
  expect(inspector).toHaveTextContent("Pinned proposition:");
  expect(inspector).toHaveTextContent("Source reliability: B");
  fireEvent.keyDown(c,{key:"ArrowRight"});
  expect(cell(/147 failed logons.*vs Misconfigured backup job/)).toHaveFocus();
  expect(inspector).toHaveTextContent("Misconfigured backup job");
 });
 it("updates a demo cell locally, distinguishes missing and saved question marks",()=>{
  const fetcher=vi.fn();vi.stubGlobal("fetch",fetcher);render(<AchPreviewDemo mode="visual"/>);
  expect(cell(/Post-login process.*vs Credential guessing.*missing/)).toBeInTheDocument();
  expect(cell(/Post-login process.*vs Credential rotation.*saved/)).toBeInTheDocument();
  fireEvent.click(cell(/147 failed logons.*vs Credential guessing/));
  fireEvent.change(within(screen.getByRole("region",{name:"ACH cell inspector"})).getByLabelText("Consistency"),{target:{value:"NEUTRAL"}});
  fireEvent.change(screen.getByLabelText("Cell rationale"),{target:{value:"Synthetic changed assessment after reviewing the observation."}});
  fireEvent.click(screen.getByRole("button",{name:"Save local consistency assessment"}));
  expect(cell(/147 failed logons.*vs Credential guessing.*NEUTRAL/)).toBeInTheDocument();expect(fetcher).not.toHaveBeenCalled();
 });
 it("temporarily excludes evidence and resets sensitivity counts",()=>{
  render(<AchPreviewDemo mode="visual"/>);fireEvent.click(screen.getByRole("button",{name:"Sensitivity Comparison"}));
  fireEvent.click(screen.getByRole("checkbox",{name:"Backup scheduler records show a matching job window"}));
  expect(screen.getByText("1 excluded · 5 included · 6 full observations")).toBeInTheDocument();
  expect(screen.getByText("Credential guessing · Δ I -1 · Δ High diagnosticity I -1")).toBeInTheDocument();
  fireEvent.click(screen.getByRole("button",{name:"Reset sensitivity exclusions"}));expect(screen.getByText("0 excluded · 6 included · 6 full observations")).toBeInTheDocument();
 });
 it("renders near-limit matrix and five output views",()=>{
  render(<AchPreviewDemo mode="output"/>);
  fireEvent.click(screen.getByRole("button",{name:"Load 8 × 40 matrix"}));
  expect(within(matrix()).getAllByRole("cell")).toHaveLength(320);
  fireEvent.click(cell(/^147 failed logons for svc_backup vs Credential guessing ·/));
  expect(screen.queryByRole("button",{name:"Save local consistency assessment"})).not.toBeInTheDocument();
  for(const name of ["ACH Evidence Matrix","Hypothesis Comparison Profile","Diagnosticity Summary","Sensitivity Comparison","Unresolved Contradictions and Assessment Gaps Summary"])expect(screen.getByRole("button",{name})).toBeInTheDocument();
 }, 15000);
 it("uses the existing revision-aware writer and does not optimistically change on conflict",async()=>{
  const data=projectAchDemo(initialAchDemo()),fetcher=vi.fn().mockResolvedValue({ok:false,status:409,json:async()=>({error:"Review conflict"})});vi.stubGlobal("fetch",fetcher);
  render(<AchVisual data={data} output={false} onSelect={vi.fn()} recordLinks={{}} endpoint="/api/projects/fixture/analysis/sessions"/>);
  fireEvent.click(cell(/147 failed logons.*vs Credential guessing/));
  const inspector=screen.getByRole("region",{name:"ACH cell inspector"});
  fireEvent.change(within(inspector).getByLabelText("Consistency"),{target:{value:"NEUTRAL"}});
  fireEvent.change(within(inspector).getByLabelText("Cell rationale"),{target:{value:"Updated consistency rationale for a synthetic test."}});
  fireEvent.click(within(inspector).getByRole("button",{name:"Save consistency assessment"}));
  await waitFor(()=>expect(within(inspector).getByRole("alert")).toHaveTextContent("Review conflict"));
  expect(JSON.parse(fetcher.mock.calls[0][1].body)).toMatchObject({expected:100,change:{op:"ENTRY",kind:"ACH_CELL",data:{state:"NEUTRAL",rationale:"Updated consistency rationale for a synthetic test."}}});
  expect(cell(/147 failed logons.*vs Credential guessing.*CONSISTENT/)).toBeInTheDocument();expect(refresh).not.toHaveBeenCalled();
 });
});
