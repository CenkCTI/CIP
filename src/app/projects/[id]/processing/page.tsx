import Link from "next/link";
import { notFound } from "next/navigation";
import { requireOwnedProject } from "@/lib/projects/ownership";
import { loadProcessingQueue } from "@/lib/processing/queue";
import { parseQueueFilters,queueHref,queuePageSize,queueStates,queueTypes,queueOutputs } from "@/lib/processing/queue-filters";

const labels={unprocessed:"Eligible unprocessed",processed:"Processed",ignored:"Ignored",mapped:"Annotations mapped to ATT&CK",techniques:"Unique mapped techniques",unevaluated:"Unevaluated active annotations",stale:"Stale reviews"};
export default async function ProcessingPage({params,searchParams}:{params:Promise<{id:string}>;searchParams:Promise<Record<string,string|string[]|undefined>>}) {
  const {id}=await params;
  const context=await requireOwnedProject(id).catch(()=>notFound());
  const f=parseQueueFilters(await searchParams);
  const result=await loadProcessingQueue(context,f);
  const root=`/projects/${id}/processing`;
  return <section className="mx-auto max-w-7xl space-y-4">
    <header><p className="citem-label">01 — Collection &amp; Validation</p><h1 className="text-2xl font-semibold text-stone-100">Processing &amp; Enrichment</h1>
      <p className="text-sm text-stone-400">Structure collected information. Mapping is not confirmation of adversary behavior.</p></header>
    <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">{Object.entries(labels).map(([key,label])=><div key={key} className="card">
      <p className="citem-label">{label}</p><p className="text-xl text-stone-100">{result.metrics[key as keyof typeof labels]??"Unavailable"}</p></div>)}</div>
    <p className="text-xs text-stone-500">Unprocessed counts eligible annotations only; processed, ignored and mapped counts include historical annotations. Technique count is distinct Investigation records, not attacks. Quality counts use existing reviews.</p>
    {!result.qualityAvailable&&<p role="status" className="text-amber-300">Quality unavailable — verify annotation credibility migration and queue quality view.</p>}
    <form action={root} method="get" className="card grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
      <label>State<select name="state" className="field" defaultValue={f.state}>{queueStates.map(x=><option key={x}>{x}</option>)}</select></label>
      <label>Source<select name="source" className="field" defaultValue={f.source}><option value="">All</option>{f.source&&!result.sources?.some(x=>x.id===f.source)&&<option value={f.source}>Selected source</option>}{result.sources?.map(x=><option value={x.id} key={x.id}>{x.title}</option>)}</select></label>
      <label>Annotation type<select name="type" className="field" defaultValue={f.type}><option value="">All</option>{queueTypes.map(x=><option key={x}>{x}</option>)}</select></label>
      <label>Output type<select name="output" className="field" defaultValue={f.output}><option value="">All</option>{queueOutputs.map(x=><option key={x}>{x}</option>)}</select></label>
      <label>MITRE mapping<select name="mitre" className="field" defaultValue={f.mitre}><option value="">All</option><option value="yes">Mapped</option><option value="no">Not mapped</option></select></label>
      <label>Credibility<select name="quality" className="field" defaultValue={f.quality}><option value="">All</option>{[2,3,4,5,6].map(x=><option key={x}>{x}</option>)}<option value="pending">Not evaluated</option><option value="stale">Stale review</option></select></label>
      <label>Search source wording<input name="q" className="field" maxLength={200} defaultValue={f.q}/></label>
      <div className="flex items-end gap-2"><button className="citem-button" type="submit">Apply filters</button><Link className="citem-button-ghost" href={root}>Reset</Link></div>
    </form>
    {result.sources?.length===200&&<p className="text-xs text-stone-400">Source picker shows first 200 sources; queue itself is not limited to those sources.</p>}
    <div className="card space-y-3">
      <p className="citem-label">Annotation queue · {result.total??"Unavailable"} matching</p>
      {result.rows===null?<p role="alert" className="text-amber-300">{result.qualityBlocked?"Quality filter unavailable. Remove the filter to view the base queue.":"Queue unavailable. Verify migration 093 and try again."}</p>:
        result.rows.length===0?<p className="text-stone-400">No matching annotations.</p>:
        result.rows.map(row=><article key={row.annotation_id} className="rounded border border-stone-800 p-3 space-y-2">
          <div className="flex flex-wrap justify-between gap-2"><h2 className="font-semibold text-stone-100">{row.source_title}</h2><span className="text-xs text-amber-300">{row.eligible?row.processing_state:"Ineligible · "+row.processing_state}</span></div>
          <p className="text-xs text-stone-400">{row.annotation_type} · Page {row.page_number??"—"} · {row.anchor_kind}</p>
          <p className="whitespace-pre-wrap break-words text-sm text-stone-300">{row.preview||"No selected wording or comment."}</p>
          <p className="text-xs text-stone-400">Reliability: {result.qualityAvailable?(row.source_reliability??"Not evaluated"):"Unavailable"}{row.source_reliability_stale?" · stale":""} · Credibility: {result.qualityAvailable?(row.credibility??"Not evaluated"):"Unavailable"}{row.stale?" · stale":""}{row.subject_status&&row.subject_status!=="ACTIVE"?" · "+row.subject_status:""}</p>
          <p className="text-xs text-stone-400">Outputs ({row.output_count}): {row.output_types.join(", ")||"None"} · Last processed: {row.processed_at??"—"}</p>
          <Link className="text-sm text-amber-300 underline" href={`/projects/${id}/sources/${row.source_id}?annotation=${row.annotation_id}${row.eligible?"&process=1":""}`}>{row.eligible?"Open annotation · Process / Extract":"Open historical annotation"}</Link>
        </article>)}
      <nav className="flex items-center gap-3" aria-label="Queue pagination">
        {f.page>1&&<Link className="citem-button-ghost" href={queueHref(id,f,f.page-1)}>Previous</Link>}
        <span className="text-xs text-stone-400">Page {f.page}</span>
        {result.total!==null&&f.page*queuePageSize<result.total&&f.page<10000&&<Link className="citem-button-ghost" href={queueHref(id,f,f.page+1)}>Next</Link>}
      </nav>
    </div>
  </section>;
}
