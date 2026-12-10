import Link from "next/link";
import {notFound} from "next/navigation";
import {z} from "zod";
import {requireOwnedProject} from "@/lib/projects/ownership";
import {integration,type Population} from "@/lib/analysis/structured/visual/intrusion-integration";
import {OutputStudio} from "@/components/analysis/structured/visual/output-studio";
import {integrationOutputs} from "@/lib/analysis/structured/visual/intrusion-output";
import {IntegrationBoard} from "@/components/analysis/structured/visual/intrusion-integration-board";
import {EntryForm,ArchiveEntry,entryOptions} from "@/components/analysis/structured/session-tools";
import {short,prose,many} from "@/components/analysis/structured/fields";
import {storedIntrusionLink} from "@/lib/analysis/structured/intrusion-link";
import type {AnalysisEntry,AnalysisSession,Material} from "@/lib/analysis/structured/schema";
import {phaseNames,type KillChainPhase} from "@/lib/analysis/structured/kill-chain";
export default async function IntegrationPage({params,searchParams}:{params:Promise<{id:string}>;searchParams:Promise<{chain?:string;diamond?:string;pyramid?:string;phase?:string;target?:string;linkPage?:string}>}){
 const {id}=await params,{supabase,projectId}=await requireOwnedProject(id).catch(()=>notFound()),q=await searchParams;
 const root="/projects/"+projectId+"/analysis",endpoint="/api/projects/"+projectId+"/analysis/sessions";
 const directory=await supabase.from("structured_analysis_sessions").select("id,title,method,revision",{count:"exact"}).eq("project_id",projectId).in("method",["CKC","DM","POP"]).neq("status","ARCHIVED").order("title").order("id").limit(150);
 async function load(raw:unknown,method:string):Promise<Population|null>{
  const parsed=z.uuid().safeParse(raw);if(!parsed.success)return null;const sid=parsed.data;
  const [s,e,d]=await Promise.all([supabase.from("structured_analysis_sessions").select("*").eq("project_id",projectId).eq("id",sid).eq("method",method).neq("status","ARCHIVED").maybeSingle(),supabase.from("structured_analysis_entries").select("*",{count:"exact"}).eq("project_id",projectId).eq("session_id",sid).eq("archived",false).limit(600),supabase.from("structured_analysis_dependencies_v1").select("id,current_basis").eq("project_id",projectId).eq("session_id",sid).limit(600)]);
  if(s.error||!s.data||e.error||e.count===null||e.count>600||e.count!==(e.data??[]).length)return null;
  const recheck=await supabase.from("structured_analysis_sessions").select("revision,status").eq("project_id",projectId).eq("id",sid).maybeSingle();
  if(recheck.error||!recheck.data||recheck.data.revision!==s.data.revision||recheck.data.status!==s.data.status)return null;
  const entries=(e.data??[]) as AnalysisEntry[],today=new Date().toISOString().slice(0,10),warnings=new Set(entries.filter(x=>typeof x.data.reviewOn==="string"&&x.data.reviewOn<=today).map(x=>x.id));
  return {session:s.data as AnalysisSession,entries,current:d.error?null:new Map((d.data??[]).map(x=>[x.id,x.current_basis as Material|null])),warnings};
 }
 const [chain,diamond,pyramid]=await Promise.all([load(q.chain,"CKC"),load(q.diamond,"DM"),load(q.pyramid,"POP")]);
 const invalid=Boolean(q.chain&&!chain||q.diamond&&!diamond||q.pyramid&&!pyramid),data=chain&&!invalid?integration(projectId,chain,diamond,pyramid):null;
 const options=(method:string)=> (directory.data??[]).filter(s=>s.method===method);
 const tools=chain?{session:chain.session,entries:chain.entries,endpoint}:null;
 const phases=chain?.entries.filter(e=>e.kind==="CKC_PHASE_ASSESSMENT")??[];
 const targets=[...(diamond?[{population:diamond,kind:"DM_EVENT"}]:[]),...(pyramid?[{population:pyramid,kind:"POP_DETECTION"}]:[])].flatMap(({population,kind})=>population.entries.filter(e=>e.kind===kind).map(e=>({session:population.session,entry:e})));
 const targetOptions=targets.map(t=>({value:t.entry.id,label:t.session.method+" · "+String(t.entry.data.title)+" · r"+t.entry.revision}));
 const phase=phases.find(x=>x.id===q.phase),target=targets.find(x=>x.entry.id===q.target);
 const links=(chain?.entries.filter(e=>e.kind==="INTRUSION_LINK")??[]).sort((a,b)=>a.id.localeCompare(b.id));
 const existing=phase&&target?links.find(e=>e.data.phaseId===phase.id&&e.data.targetId===target.entry.id):undefined;
 const n=Number(q.linkPage),page=Math.min(Number.isSafeInteger(n)&&n>0?n:1,Math.max(1,Math.ceil(links.length/20)));
 const query=(p:number)=>root+"/integration?"+new URLSearchParams({chain:chain?.session.id??"",diamond:diamond?.session.id??"",pyramid:pyramid?.session.id??"",linkPage:String(p)}).toString();
 return <section className="mx-auto max-w-[1500px] min-w-0 space-y-3 pb-10"><header className="card space-y-2"><Link href={root} className="text-amber-300 underline">Analytical Workbench</Link><h1 className="text-2xl font-semibold">Unified Threat Analysis</h1><p className="text-sm">Select a Kill Chain and optional Diamond/Pyramid sessions from this Investigation. Shared material does not imply a relationship. Only explicitly saved links populate the matrix.</p></header>
 <form action={root+"/integration"} className="card grid gap-2 sm:grid-cols-3">{([["chain","CKC",q.chain,chain],["diamond","DM",q.diamond,diamond],["pyramid","POP",q.pyramid,pyramid]] as const).map(([name,method,val,pop])=><label key={name} className="text-xs">{method}<select className="field mt-1" name={name} defaultValue={val??""}><option value="">Select session</option>{pop&&!options(method).some(s=>s.id===pop.session.id)&&<option value={pop.session.id}>{pop.session.title}</option>}{options(method).map(s=><option key={s.id} value={s.id}>{s.title} · r{s.revision}</option>)}</select></label>)}<p className="text-xs">{directory.data?.length??0} of {directory.count??"unknown"} eligible sessions listed.</p><button className="citem-button">Load comparison</button></form>
 {invalid||directory.error?<p role="alert" className="card">Selected session or directory unavailable.</p>:null}
 {tools&&chain&&data?.status==="ready"&&<section className="card space-y-2"><h2 className="font-semibold">Explicit cross-model link</h2><p className="text-xs">Choose an existing phase assessment and a target record, then confirm rationale. No new evidence or target record is created.</p><form action={root+"/integration"} className="grid gap-2 sm:grid-cols-2"><input type="hidden" name="chain" value={chain.session.id}/><input type="hidden" name="diamond" value={diamond?.session.id??""}/><input type="hidden" name="pyramid" value={pyramid?.session.id??""}/><label className="text-xs">Phase<select className="field" name="phase" defaultValue={phase?.id??""}><option value="">Choose phase</option>{phases.map(p=><option key={p.id} value={p.id}>{phaseNames[p.data.phase as KillChainPhase]} · r{p.revision}</option>)}</select></label><label className="text-xs">Target<select className="field" name="target" defaultValue={target?.entry.id??""}><option value="">Choose target</option>{targetOptions.map(t=><option key={t.value} value={t.value}>{t.label}</option>)}</select></label><button className="citem-button">Inspect endpoints</button></form>
 {phase&&target&&<EntryForm tools={tools} kind="INTRUSION_LINK" entry={existing} fields={[short("title","Link title",3,160),prose("rationale","Why this target relates to the phase",10,2000),many("supporting","Optional supporting material in Kill Chain session",entryOptions(chain.entries.filter(e=>!["INFORMATION_GAP","COLLECTION_REQUIREMENT"].includes(String(e.data.type))),["MATERIAL"]))]} defaults={existing?.data??{title:String(phase.data.title).slice(0,65)+" ↔ "+String(target.entry.data.title).slice(0,65)}} data={{phaseId:phase.id,targetSessionId:target.session.id,targetId:target.entry.id,targetKind:target.entry.kind,expectedPhaseRevision:phase.revision,expectedTargetRevision:target.entry.revision}} submit={existing?"Save reviewed link revision":"Confirm explicit link"}/>}
 <p className="text-xs">{links.length} saved links in this chain (including other target sessions) · page {page}.</p>{links.slice((page-1)*20,page*20).map(e=>{const p=storedIntrusionLink.safeParse(e.data);return <details key={e.id} id={e.id} className="rounded border border-stone-700 p-2"><summary>{String(e.data.title)} · r{e.revision}</summary>{p.success&&<p className="text-xs">{p.data.recordPins[0].title} ↔ {p.data.recordPins[1].title} · {p.data.rationale}</p>}<Link className="text-xs text-amber-300 underline" href={"/projects/"+projectId+"/judgments?session="+chain.session.id+"&finding="+e.id}>Use link in judgment</Link><ArchiveEntry tools={tools} entry={e}/></details>;})}<div className="flex gap-3 text-xs">{page>1&&<Link href={query(page-1)}>Previous</Link>}{page*20<links.length&&<Link href={query(page+1)}>Next</Link>}</div></section>}
 {data&&chain&&<><IntegrationBoard data={data} projectId={projectId} chainId={chain.session.id}/><details className="card"><summary>Export selected live comparison</summary><OutputStudio source={integrationOutputs(chain.session,data)}/></details><Link className="text-xs text-amber-300 underline" href={root+"/history/session/"+chain.session.id+"?revision="+chain.session.revision}>Freeze saved cross-model assignments from history</Link></>}</section>;
}
