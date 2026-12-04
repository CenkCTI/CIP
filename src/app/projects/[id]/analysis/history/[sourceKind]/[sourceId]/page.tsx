import Link from "next/link";
import {notFound} from "next/navigation";
import {z} from "zod";
import {requireOwnedProject} from "@/lib/projects/ownership";
import {historyBundleSchema,historicalSource,historyDiff} from "@/lib/analysis/structured/visual/history-model";
import {HistoricalWorkbench} from "@/components/analysis/structured/visual/historical-workbench";
import {pageOf,type Search} from "@/lib/analysis/structured/queries";
export default async function HistoryPage({params,searchParams}:{params:Promise<{id:string;sourceKind:string;sourceId:string}>;searchParams:Promise<Search>}){
 const {id,sourceKind,sourceId}=await params;if(!z.uuid().safeParse(sourceId).success||!["session","judgment"].includes(sourceKind))notFound();
 const context=await requireOwnedProject(id).catch(()=>notFound()),{supabase,projectId}=context,filters=await searchParams,page=pageOf(filters.page);
 const kind=sourceKind==="session"?"SESSION":"JUDGMENT";
 const root="/projects/"+projectId+"/analysis",base=root+"/history/"+sourceKind+"/"+sourceId,live=kind==="SESSION"?root+"/"+sourceId:"/projects/"+projectId+"/judgments/"+sourceId;
 const current=kind==="SESSION"?await supabase.from("structured_analysis_sessions").select("revision,title").eq("project_id",projectId).eq("id",sourceId).maybeSingle():await supabase.from("structured_judgment_current_v1").select("revision,title").eq("project_id",projectId).eq("judgment_id",sourceId).maybeSingle();
 if(current.error)return <p role="alert" className="card">Historical source unavailable.</p>;if(!current.data)notFound();
 const rev=(v:unknown)=>typeof v==="string"&&/^[1-9]\d{0,4}$/.test(v)&&Number(v)<=10000?Number(v):null;
 const requested=filters.revision===undefined?current.data.revision:rev(filters.revision),compare=rev(filters.compare);
 if(!requested||requested>current.data.revision||requested>10000)return <p role="alert" className="card">Requested revision unavailable or outside reconstruction limit. <Link href={live}>Open live source</Link></p>;
 const journal=kind==="SESSION"?supabase.from("structured_analysis_revisions").select("revision,saved_at",{count:"exact"}).eq("project_id",projectId).eq("session_id",sourceId):supabase.from("structured_judgment_revisions").select("revision,saved_at",{count:"exact"}).eq("project_id",projectId).eq("judgment_id",sourceId);
 const [history,loaded,other]=await Promise.all([journal.order("revision",{ascending:false}).range((page-1)*15,page*15-1),supabase.rpc("structured_history_read_v1",{p:projectId,k:kind,s:sourceId,r:requested}),compare?supabase.rpc("structured_history_read_v1",{p:projectId,k:kind,s:sourceId,r:compare}):Promise.resolve({data:null,error:null})]);
 const p=historyBundleSchema.safeParse(loaded.data),q=historyBundleSchema.safeParse(other.data);
 const source=!loaded.error&&p.success?historicalSource(p.data):null;
 const diff=source&&p.success&&q.success&&!other.error?historyDiff(q.data,p.data):null;
 const href=(r:number,c?:number,pg=page)=>base+"?"+new URLSearchParams({revision:String(r),page:String(pg),...(c?{compare:String(c)}:{})});
 return <section className="mx-auto max-w-[1400px] space-y-4 pb-10"><header className="card space-y-2"><div className="flex gap-3 text-xs"><Link className="text-amber-300 underline" href={live}>Open Live View</Link><Link className="text-amber-300 underline" href={root+"/frozen"}>Frozen outputs library</Link></div><h1 className="font-semibold text-xl">Historical Reconstruction</h1><p className="text-xs">Selected revision {requested} · Latest revision {current.data.revision} · {requested<current.data.revision?"Historical":"Current saved revision (historical read only)"}</p></header>
 <section className="card space-y-2"><h2 className="font-semibold">Select and compare saved revisions</h2>{history.error?<p role="alert">Revision directory unavailable.</p>:(history.data??[]).map(r=><div className="flex flex-wrap gap-3 text-xs" key={r.revision}><span>Revision {r.revision} · {r.saved_at}</span><Link className="text-amber-300 underline" href={href(r.revision,compare??undefined)}>Inspect revision {r.revision}</Link><Link className="text-amber-300 underline" href={href(requested,r.revision)}>Compare revision {r.revision}</Link></div>)}<div className="flex gap-3 text-xs">{page>1&&<Link href={href(requested,compare??undefined,page-1)}>Newer revisions</Link>}{(history.count??0)>page*15&&<Link href={href(requested,compare??undefined,page+1)}>Older revisions</Link>}</div></section>
 {compare&&<section className="card space-y-2"><h2 className="font-semibold">Revision comparison · {compare} → {requested}</h2>{diff?<><p className="text-xs">Changed metadata fields: {diff.metadata.join(", ")||"None"}</p>{["ADDED","REMOVED","ARCHIVED","CHANGED","UNCHANGED"].map(change=><details key={change}><summary className="cursor-pointer text-xs">{change} · {diff.records.filter(r=>r.change===change).length}</summary>{diff.records.filter(r=>r.change===change).map(r=><p className="text-xs break-words" key={r.id}>{r.title}</p>)}</details>)}</>:<p role="alert" className="text-xs text-amber-300">Compared revision unavailable. No current data substituted.</p>}</section>}
 {source&&p.success?<HistoricalWorkbench key={kind+":"+sourceId+":"+requested} source={source} sourceToken={p.data.token} kind={kind} sourceId={sourceId} endpoint={"/api/projects/"+projectId+"/analysis/frozen"} outputBase={root+"/frozen"}/>:<p role="alert" className="card text-amber-300">Historical reconstruction unavailable or incomplete. No current data substituted. Migration 101 must be installed for this feature.</p>}</section>;
}
