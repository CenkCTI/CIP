import {describe,it,expect} from "vitest";
import {execFileSync} from "node:child_process";
import {randomUUID} from "node:crypto";
import {mkdirSync,writeFileSync} from "node:fs";
import {join} from "node:path";
import {historyBundleSchema,historicalSource,defaultFreezeConfig,resolveFrozenSelection,historyDiff} from "@/lib/analysis/structured/visual/history-model";
import {analyticalOutputSchema,buildOutput} from "@/lib/analysis/structured/visual/output-model";
import {renderSvg,renderJson,renderHtml} from "@/lib/analysis/structured/visual/output-render";
import {stableJson} from "@/lib/analysis/structured/visual/judgment-projection";
const db=process.env.PREVIEW31K_TEST_DB;
// Do not permit a named remote DB or an unscoped connection string.
const enabled=process.env.PREVIEW31K_INTEGRATION==="1"&&!!db&&/^citem_preview4b_[0-9]+$/.test(db)&&process.env.PGHOST==="127.0.0.1";
const project="b2000000-0000-4000-8000-000000000041",owner="b1000000-0000-4000-8000-000000000001",other="b1000000-0000-4000-8000-000000000002";
const literal=(s:string)=>"'"+s.replaceAll("'","''")+"'";
function sql(query:string,role="authenticated",user=owner){
 return execFileSync("psql",["-X","-qAt","-v","ON_ERROR_STOP=1","-d",db!],{input:"set role "+role+"; set request.jwt.claim.sub="+literal(user)+";\n"+query+"\n",encoding:"utf8",maxBuffer:12*1024*1024}).trim();
}
function read(kind:string,id:string,r:number){
 return historyBundleSchema.parse(JSON.parse(sql("select public.structured_history_read_v1("+[literal(project),literal(kind),literal(id),r].join(",")+");")));
}
if(process.env.PREVIEW31K_INTEGRATION==="1"&&!enabled)throw Error("Integrated acceptance must use a disposable loopback test database");
describe.skipIf(!enabled)("3.1K integrated canonical PostgreSQL → renderer → immutable snapshot",()=>{
 it("creates six real full-schema snapshots, changes source data, reloads exact stored packets and checks RLS",()=>{
  const sources=JSON.parse(sql("select jsonb_agg(x) from (select 'SESSION' as kind,id,revision,method from public.structured_analysis_sessions where project_id="+literal(project)+" union all select 'JUDGMENT',judgment_id,revision,'JUDGMENT' from public.structured_judgment_current_v1 where project_id="+literal(project)+") x;")) as {kind:string;id:string;revision:number;method:string}[];
  expect(sources.map(s=>s.method).sort()).toEqual(["ACH","ISC","JUDGMENT","KAC","QIC","SB"]);
  const outputDir=process.env.PREVIEW31K_ARTIFACT_DIR;if(outputDir)mkdirSync(outputDir,{recursive:true});
  const saved=sources.map(s=>{
   const b=read(s.kind,s.id,s.revision),source=historicalSource(b);expect(source?.method).toBe(s.method);
   if(!source)throw Error("Historical projection unavailable");
   const resolved=resolveFrozenSelection(b,{...defaultFreezeConfig(source),section:s.method==="KAC"?4:1}),o=buildOutput(resolved.source,resolved.c,resolved.settings,new Date().toISOString(),randomUUID(),"FROZEN"),svg=renderSvg(o);
   const id=sql("select public.structured_frozen_commit_v1("+[literal(project),literal(owner),literal(s.kind),literal(s.id),s.revision,literal(b.token),literal(JSON.stringify(o))+"::jsonb",literal(JSON.stringify(resolved.selection))+"::jsonb"].join(",")+");","service_role");
   expect(id).toBe(o.outputId);
   if(outputDir){for(const [ext,body] of [["json",renderJson(o)],["svg",svg.svg],["html",renderHtml(o)]])writeFileSync(join(outputDir,s.method+"."+ext),body);}
   return {s,b,o,id};
  });
  const a=saved.find(s=>s.s.method==="KAC")!,b=a.b;if(b.kind!=="SESSION")throw Error("fixture");
  const entry=b.entries.find(e=>e.kind==="ASSUMPTION")!,{hypothesisVersion:_,sessionRevision:__,...input}=entry.data;void _;void __;
  const change={op:"ENTRY",kind:"ASSUMPTION",entryId:entry.id,data:{...input,status:"INVALIDATED",rationale:"Synthetic network data invalidates the source ownership assumption."}};
  sql("select * from public.structured_save_v1("+[literal(project),literal(a.s.id),a.s.revision,literal(randomUUID()),literal(JSON.stringify(change))+"::jsonb"].join(",")+");");
  const updated=read("SESSION",a.s.id,a.s.revision+1);expect(historyDiff(b,updated).records.some(r=>r.change==="CHANGED")).toBe(true);
  expect(historicalSource(updated)?.candidates.find(c=>c.id==="kac")?.rows.some(r=>r.matrix?.some(m=>m.label==="INVALIDATED"&&m.state==="1"))).toBe(true);
  for(const s of saved){
   const packet=analyticalOutputSchema.parse(JSON.parse(sql("select payload from public.structured_frozen_outputs where id="+literal(s.id)+" and project_id="+literal(project)+";")));
   expect(stableJson(packet)).toBe(stableJson(s.o));expect(renderSvg(packet).svg).toBe(renderSvg(s.o).svg);
   const fresh=JSON.parse(sql("select public.structured_frozen_freshness_v1("+literal(project)+","+literal(s.id)+");"));
   if(s.s.method==="KAC")expect(fresh.historical).toBe(true);
   if(["ACH","ISC","JUDGMENT"].includes(s.s.method))expect(fresh.reviewRequired).toBe(true);
   expect(sql("select count(*) from public.structured_frozen_outputs where id="+literal(s.id)+";","authenticated",other)).toBe("0");
  }
  expect(sql("select count(*) from public.structured_analysis_sessions where project_id="+literal(project)+";","authenticated",other)).toBe("0");
  // New snapshot is a separate identity; previous packet remains immutable.
  const source=historicalSource(updated)!,resolved=resolveFrozenSelection(updated,{...defaultFreezeConfig(source),section:4}),o=buildOutput(source,source.candidates.find(c=>c.id===resolved.c.id)!,resolved.settings,new Date().toISOString(),randomUUID(),"FROZEN");
  expect(sql("select public.structured_frozen_commit_v1("+[literal(project),literal(owner),literal("SESSION"),literal(a.s.id),updated.revision,literal(updated.token),literal(JSON.stringify(o))+"::jsonb",literal(JSON.stringify(resolved.selection))+"::jsonb"].join(",")+");","service_role")).toBe(o.outputId);
  expect(o.rows[0].matrix?.find(m=>m.label==="INVALIDATED")?.state).toBe("1");
  expect(a.o.rows[0].matrix?.find(m=>m.label==="INVALIDATED")?.state).toBe("0");
  expect(sql("select count(*) from public.structured_frozen_outputs where project_id="+literal(project)+";")).toBe("7");
 },120000);
});
