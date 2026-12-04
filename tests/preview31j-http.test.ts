import {describe,it,expect,vi,beforeEach} from "vitest";
import {historyDemoPair} from "@/lib/analysis/structured/visual/history-demo";
import {historicalSource,defaultFreezeConfig} from "@/lib/analysis/structured/visual/history-model";
const mocks=vi.hoisted(()=>({owned:vi.fn(),read:vi.fn(),commit:vi.fn()}));
vi.mock("server-only",()=>({}));
vi.mock("@/lib/projects/ownership",()=>({requireOwnedProject:mocks.owned}));
vi.mock("@/lib/supabase/admin",()=>({createAdminClient:()=>({rpc:mocks.commit})}));
import {frozenPost} from "@/lib/analysis/structured/visual/frozen-http";
const [b]=historyDemoPair("SB");if(b.kind!=="SESSION")throw Error("fixture");
const config=defaultFreezeConfig(historicalSource(b)!);
const data={kind:b.kind,sourceId:b.session.id,revision:b.revision,sourceToken:b.token,config};
const project=b.session.project_id;
const request=(body:unknown)=>new Request("https://citem.example/api/projects/"+project+"/analysis/frozen",{method:"POST",headers:{"Content-Type":"application/json","Origin":"https://citem.example","Host":"citem.example","X-Forwarded-Proto":"https"},body:JSON.stringify(body)});
beforeEach(()=>{vi.clearAllMocks();mocks.owned.mockResolvedValue({projectId:project,user:{id:"00000000-0000-4000-8000-000000000033"},supabase:{rpc:mocks.read}});mocks.read.mockResolvedValue({data:b,error:null});mocks.commit.mockImplementation(async(_name,args)=>({data:args.packet.outputId,error:null}));});
describe("3.1J server-resolved frozen output API",()=>{
 it("rejects cross-site and oversized requests without privileged work",async()=>{
  const body=JSON.stringify({...data,action:"PREVIEW"});
  const cross=new Request("https://citem.example/api/projects/"+project+"/analysis/frozen",{method:"POST",headers:{"Content-Type":"application/json","Origin":"https://evil.example","Host":"citem.example","X-Forwarded-Proto":"https","Sec-Fetch-Site":"cross-site"},body});
  expect((await frozenPost(cross,project)).status).toBe(403);
  expect((await frozenPost(request({...data,action:"PREVIEW",oversized:"x".repeat(25000)}),project)).status).toBe(413);
  expect(mocks.owned).not.toHaveBeenCalled();expect(mocks.commit).not.toHaveBeenCalled();
 });
 it("rejects canonical identity mismatch even if returned bundle has a valid shape",async()=>{
  const foreign={...b,session:{...b.session,project_id:"00000000-0000-4000-8000-000000000099"},entries:b.entries.map(e=>({...e,project_id:"00000000-0000-4000-8000-000000000099"}))};
  mocks.read.mockResolvedValueOnce({data:foreign,error:null});
  const response=await frozenPost(request({...data,action:"PREVIEW"}),project);
  expect(response.status).toBe(409);expect(response.headers.get("cache-control")).toBe("private, no-store");expect(mocks.commit).not.toHaveBeenCalled();
 });
 it("previews, re-resolves and persists only server-generated matching payload and canonical selection",async()=>{
  const response=await frozenPost(request({...data,action:"PREVIEW"}),project);expect(response.status).toBe(200);const preview=await response.json();expect(mocks.commit).not.toHaveBeenCalled();
  const saved=await frozenPost(request({...data,action:"FREEZE",receipt:preview.receipt,confirmed:true}),project);expect(saved.status).toBe(200);expect(mocks.read).toHaveBeenCalledTimes(2);expect(mocks.commit).toHaveBeenCalledTimes(1);const args=mocks.commit.mock.calls[0][1];expect(args.packet).toEqual(preview.output);expect(args.selection.included).toHaveLength(preview.output.rows.length);expect(args.selection.sourceToken).toBe(b.token);
 });
 it("rejects supplied payloads and unauthorized callers before privileged writes",async()=>{
  const forged=await frozenPost(request({...data,action:"PREVIEW",packet:{fake:true}}),project);expect(forged.status).toBe(400);mocks.owned.mockRejectedValueOnce(Error("not owner"));const denied=await frozenPost(request({...data,action:"PREVIEW"}),project);expect(denied.status).toBe(404);expect(mocks.commit).not.toHaveBeenCalled();
 });
 it("rejects stale/foreign source token and mismatched preview fingerprint",async()=>{
  const conflict=await frozenPost(request({...data,sourceToken:"0".repeat(64),action:"PREVIEW"}),project);expect(conflict.status).toBe(409);
  const p=await (await frozenPost(request({...data,action:"PREVIEW"}),project)).json();
  const denied=await frozenPost(request({...data,action:"FREEZE",receipt:{...p.receipt,fingerprint:"0".repeat(64)},confirmed:true}),project);expect(denied.status).toBe(409);expect(mocks.commit).not.toHaveBeenCalled();
 });
});
