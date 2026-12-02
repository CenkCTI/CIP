import Link from "next/link";
import { notFound } from "next/navigation";
import { z } from "zod";
import { requireOwnedProject } from "@/lib/projects/ownership";
import { judgmentChoices } from "@/lib/analysis/structured/judgment-queries";
import { pageOf, type Search } from "@/lib/analysis/structured/queries";
import { label } from "@/lib/analysis/structured/schema";
import type { Judgment, JudgmentBasis } from "@/lib/analysis/structured/judgments";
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
  const root=`/projects/${projectId}/judgments/${judgmentId}`;
  const [latest,history,choices,links]=await Promise.all([
    supabase.from("structured_judgment_current_v1").select("*").eq("project_id",projectId).eq("judgment_id",judgmentId).maybeSingle(),
    supabase.from("structured_judgment_revisions").select("id,revision,saved_at,saved_by,confidence,status",{count:"exact"})
      .eq("project_id",projectId).eq("judgment_id",judgmentId).order("revision",{ascending:false}).range((page-1)*15,page*15-1),
    judgmentChoices(context).catch(()=>null),
    supabase.from("structured_judgment_basis").select("record_id,binding").eq("project_id",projectId).eq("judgment_id",judgmentId).limit(1),
  ]);
  if(latest.error||history.error)return <p className="card text-amber-200" role="alert">Judgment history unavailable.</p>;
  if(!latest.data)notFound();
  const saved=latest.data as Judgment;
  const old=requested.success&&requested.data!==saved.id?await supabase.from("structured_judgment_revisions").select("*")
    .eq("project_id",projectId).eq("judgment_id",judgmentId).eq("id",requested.data).maybeSingle():{data:null,error:null};
  const shown=(old.data??saved) as Judgment;
  const historic=shown.id!==saved.id;
  const basis=await supabase.from(historic?"structured_judgment_basis":"structured_judgment_dependencies_v1").select("*")
    .eq("project_id",projectId).eq("judgment_id",judgmentId).eq("version_id",shown.id).order("role").order("record_id").limit(180);
  const basisRows=(basis.data??[]) as JudgmentBasis[];
  const toAttach=incoming.success && choices?.sessions.some(item=>item.value===incoming.data) && !saved.data.sessions.includes(incoming.data)
    ? incoming.data : null;
  const editable=toAttach?{...saved,data:{...saved.data,status:"IN_REVIEW" as const,replacementId:null,sessions:[...saved.data.sessions,toAttach]}}:saved;
  return <section className="mx-auto max-w-6xl space-y-3 pb-10">
    <header className="card">
      <Link className="text-sm text-amber-300 underline" href={`/projects/${projectId}/judgments`}>Analytical Judgments</Link>
      <p className="citem-label mt-2">{label(shown.status)} · Revision {shown.revision} {historic&&"· Historical"}</p>
      <h1 className="mt-1 break-words text-2xl font-semibold">{shown.title}</h1>
      {saved.review_required&&!historic&&<p className="mt-2 font-semibold text-amber-300">Review Required</p>}
      {requested.success&&!old.data&&requested.data!==saved.id&&<p role="alert" className="text-sm text-amber-200">Requested revision unavailable.</p>}
      {historic&&<Link className="text-sm text-amber-300 underline" href={root}>Open current judgment</Link>}
    </header>
    <div className="grid items-start gap-3 lg:grid-cols-[minmax(0,1.3fr)_minmax(260px,1fr)]">
      <div className="min-w-0 space-y-3">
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
        {!historic&&choices&&!basis.error&&<details className="card" open={Boolean(toAttach)}>
          <summary className="cursor-pointer font-semibold">{toAttach?"Attach session to this judgment":"Reevaluate or revise"}</summary>
          <div className="mt-3"><JudgmentEditor projectId={projectId} judgment={editable}
            choices={{...choices,replacements:choices.replacements.filter(item=>item.value!==judgmentId)}} basis={basisRows}/></div>
        </details>}
        {!choices&&<p className="card text-amber-200" role="alert">Basis choices unavailable.</p>}
      </div>
      <aside className="min-w-0 space-y-3">
        <section className="card space-y-2">
          <h2 className="font-semibold">Saved analytical basis</h2>
          {basis.error||links.error?<p className="text-sm text-amber-200" role="alert">Analytical basis unavailable.</p>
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
    </div>
  </section>;
}
