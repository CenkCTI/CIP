import Link from "next/link";
import { notFound } from "next/navigation";
import { z } from "zod";
import { requireOwnedProject } from "@/lib/projects/ownership";
import { JudgmentVisual, type JudgmentNavigation } from "@/components/analysis/structured/visual/judgment-visual";
import { loadJudgmentVisual } from "@/lib/analysis/structured/visual/judgment-visual-queries";
import { judgmentChoices } from "@/lib/analysis/structured/judgment-queries";
import { pageOf, type Search } from "@/lib/analysis/structured/queries";
import { label } from "@/lib/analysis/structured/schema";
import { judgmentEditHref, judgmentEditRequested, type Judgment, type JudgmentBasis } from "@/lib/analysis/structured/judgments";
import { JudgmentBasisList, JudgmentEditor } from "@/components/analysis/structured/judgment-editor";

export default async function JudgmentDetail({params,searchParams}:{params:Promise<{id:string;judgmentId:string}>;searchParams:Promise<Search>}) {
  const {id,judgmentId}=await params;
  if(!z.uuid().safeParse(judgmentId).success)notFound();
  const context=await requireOwnedProject(id).catch(()=>notFound());
  const {supabase,projectId}=context;
  const filters=await searchParams;
  const page=pageOf(filters.page);
  const requested=z.uuid().safeParse(filters.version);
  const incoming=z.uuid().safeParse(filters.attach);
  const incomingEntry=z.uuid().safeParse(filters.attachEntry);
  const root=`/projects/${projectId}/judgments/${judgmentId}`;
  const [latest,history,choices,selectedEntry]=await Promise.all([
    supabase.from("structured_judgment_current_v1").select("id,project_id,judgment_id,revision,title,confidence,status,question_id,data,saved_at,saved_by,reviewed_at,review_required").eq("project_id",projectId).eq("judgment_id",judgmentId).maybeSingle(),
    supabase.from("structured_judgment_revisions").select("id,project_id,judgment_id,revision,title,confidence,status,question_id,data,saved_at,saved_by,reviewed_at",{count:"exact"})
      .eq("project_id",projectId).eq("judgment_id",judgmentId).order("revision",{ascending:false}).range((page-1)*15,page*15-1),
    judgmentChoices(context,{sessionId:incoming.success?incoming.data:undefined,entryId:incomingEntry.success?incomingEntry.data:undefined}).catch(()=>null),
    incoming.success&&incomingEntry.success?supabase.from("structured_analysis_entries").select("id").eq("project_id",projectId).eq("session_id",incoming.data).eq("id",incomingEntry.data).eq("archived",false).maybeSingle():{data:null,error:null},
  ]);
  if(latest.error||history.error)return <p className="card text-amber-200" role="alert">Judgment history unavailable.</p>;
  if(!latest.data)notFound();
  const saved=latest.data as Judgment;
  const old=requested.success&&requested.data!==saved.id?await supabase.from("structured_judgment_revisions").select("id,project_id,judgment_id,revision,title,confidence,status,question_id,data,saved_at,saved_by,reviewed_at")
    .eq("project_id",projectId).eq("judgment_id",judgmentId).eq("id",requested.data).maybeSingle():{data:null,error:null};
  if(filters.version!==undefined&&(!requested.success||requested.data!==saved.id&&(old.error||!old.data)))return <section className="card space-y-3"><h1 className="font-semibold">Requested judgment revision unavailable</h1><p role="alert" className="text-sm text-amber-300">No current judgment substituted for the requested revision.</p><Link className="text-sm text-amber-300 underline" href={root}>Open current judgment</Link></section>;
  const shown=(old.data??saved) as Judgment;
  const historic=shown.id!==saved.id;
  const basis=await supabase.from(historic?"structured_judgment_basis":"structured_judgment_dependencies_v1").select("*")
    .eq("project_id",projectId).eq("judgment_id",judgmentId).eq("version_id",shown.id).order("role").order("record_id").limit(180);
  const basisRows=(basis.data??[]) as JudgmentBasis[];
  const editing=judgmentEditRequested(filters.edit,historic);
  const mode=editing||filters.workspace==="records"||filters.attach?"records":filters.workspace==="history"?"history":filters.workspace==="output"?"output":"visual";
  const nav:JudgmentNavigation={base:root,mode,page,total:history.count??0,version:shown.id,compare:typeof filters.compare==="string"?filters.compare:"",context:typeof filters.contextSession==="string"?filters.contextSession:""};
  const liveHistoric=historic&&mode!=="records"&&!basis.error?await supabase.from("structured_judgment_dependencies_v1").select("*").eq("project_id",projectId).eq("judgment_id",judgmentId).eq("version_id",shown.id).limit(180):null;
  const liveById=new Map((liveHistoric?.error?[]:liveHistoric?.data??[]).map(r=>[r.id,r.current_binding]));
  const visualRows=historic?basisRows.map(r=>({...r,current_binding:liveById.get(r.id)})):basisRows;
  const visual=mode!=="records"?await loadJudgmentVisual(context,shown,saved,basis.error?null:visualRows,(history.data??[]) as Judgment[],history.count??0,filters.compare,filters.contextSession):null;
  const toAttach=incoming.success && choices?.sessions.some(item=>item.value===incoming.data) && !saved.data.sessions.includes(incoming.data)
    ? incoming.data : null;
  const toAttachEntry=!selectedEntry.error&&selectedEntry.data&&choices?.entries.some(item=>item.value===selectedEntry.data!.id)&&!saved.data.supporting.includes(selectedEntry.data.id)?selectedEntry.data.id:null;
  const editable=toAttach||toAttachEntry?{...saved,data:{...saved.data,status:"IN_REVIEW" as const,replacementId:null,sessions:toAttach?[...saved.data.sessions,toAttach]:saved.data.sessions,supporting:toAttachEntry?[...saved.data.supporting,toAttachEntry]:saved.data.supporting}}:saved;
  return <section className="mx-auto max-w-[1550px] space-y-3 pb-10">
    <header className="card">
      <Link className="text-sm text-amber-300 underline" href={`/projects/${projectId}/judgments`}>Analytical Judgments</Link>
      <p className="citem-label mt-2">{label(shown.status)} · Revision {shown.revision} {historic&&"· Historical"}</p>
      <div className="flex flex-wrap items-start justify-between gap-2">
        <h1 className="mt-1 min-w-0 flex-1 break-words text-2xl font-semibold">{shown.title}</h1>
        {!historic&&<Link className="citem-button-ghost shrink-0" href={judgmentEditHref(projectId,judgmentId)}>Edit judgment</Link>}
      </div>
      {saved.review_required&&!historic&&<p className="mt-2 font-semibold text-amber-300">Review Required</p>}
      {historic&&<Link className="text-sm text-amber-300 underline" href={root}>Open current judgment</Link>}
    </header>
    <Link className="text-sm text-amber-300 underline" href={"/projects/"+projectId+"/analysis/history/judgment/"+judgmentId+"?revision="+shown.revision}>Historical Reconstruction &amp; Frozen Outputs</Link>
    <nav aria-label="Judgment workspace modes" className="card flex flex-wrap gap-2">{([["visual","Visual"],["records","Table / Records"],["output","Output"],["history","History"]] as const).map(([m,title])=><Link className="citem-button-ghost" aria-current={mode===m?"page":undefined} key={m} href={root+"?"+new URLSearchParams({workspace:m,...(historic?{version:shown.id}:{}),page:String(page)}).toString()}>{title}</Link>)}</nav>
    {visual?<JudgmentVisual data={visual} nav={nav}/>:<div className="grid items-start gap-3 lg:grid-cols-[minmax(0,1.3fr)_minmax(260px,1fr)]">
      <div className="min-w-0 space-y-3">
        {!historic&&choices&&!basis.error&&<details id="edit-judgment" className="card scroll-mt-4" open={editing||Boolean(toAttach||toAttachEntry)}>
          <summary className="cursor-pointer font-semibold">{toAttachEntry?"Attach analytical basis to this judgment":toAttach?"Attach session to this judgment":"Edit judgment / revise"}</summary>
          <div className="mt-3"><JudgmentEditor projectId={projectId} judgment={editable} key={`${saved.id}:${toAttach??""}:${toAttachEntry??""}`}
            choices={{...choices,replacements:choices.replacements.filter(item=>item.value!==judgmentId)}} basis={basisRows}/></div>
        </details>}
        <article className="card space-y-3">
          <h2 className="font-semibold">Analytical judgment</h2>
          {([
            ["Question",shown.data.question],["Statement",shown.data.statement],["Confidence",shown.data.confidence??"Unassigned"],
            ["Confidence rationale",shown.data.confidenceRationale],["Limitations",shown.data.limitations],
            ["Alternative explanations",shown.data.alternatives],["Implications",shown.data.implications],
            ["Change conditions",shown.data.changeConditions],["Revision rationale",shown.data.changeRationale],
            ["Reviewer",shown.saved_by],["Saved",shown.saved_at.slice(0,10)],
          ] as const).map(([key,value])=><div key={key}><h3 className="text-xs font-semibold text-stone-400">{key}</h3>
            <p className="whitespace-pre-wrap break-words text-sm text-stone-200">{value||"Unspecified"}</p></div>)}
          {shown.data.replacementId&&<Link className="text-sm text-amber-300 underline"
            href={`/projects/${projectId}/judgments/${shown.data.replacementId}`}>Replacement judgment</Link>}
        </article>
        {!choices&&<p className="card text-amber-200" role="alert">Basis choices unavailable. Editing is disabled until the choices can be loaded.</p>}
        {!historic&&basis.error&&<p className="card text-amber-200" role="alert">Current basis unavailable. Editing is disabled to protect existing links.</p>}
      </div>
      <aside className="min-w-0 space-y-3">
        <section className="card space-y-2">
          <h2 className="font-semibold">Saved analytical basis</h2>
          {basis.error?<p className="text-sm text-amber-200" role="alert">Analytical basis unavailable.</p>
            :<JudgmentBasisList projectId={projectId} basis={basisRows} compare={!historic}/>}
        </section>
        <section className="card space-y-2">
          <h2 className="font-semibold">Judgment revisions</h2>
          <ol className="space-y-1 text-sm">{(history.data??[]).map(row=><li key={row.id}>
            <Link aria-current={row.id===shown.id?"page":undefined} className="text-amber-300 underline" href={`${root}?version=${row.id}&page=${page}`}>
              Revision {row.revision} · {row.saved_at.slice(0,10)} · {label(row.status)}</Link>
          </li>)}</ol>
          <nav className="flex gap-3 text-xs text-amber-300" aria-label="Revision pages">
            {page>1&&<Link href={`${root}?page=${page-1}`}>Newer</Link>}{(history.count??0)>page*15&&<Link href={`${root}?page=${page+1}`}>Older</Link>}
          </nav>
        </section>
      </aside>
    </div>}
  </section>;
}
