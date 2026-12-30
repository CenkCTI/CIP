import Link from "next/link";
import { notFound } from "next/navigation";
import { z } from "zod";
import { requireOwnedProject } from "@/lib/projects/ownership";
import { confidenceLevels, judgmentStatuses, judgmentEditHref, type Judgment } from "@/lib/analysis/structured/judgments";
import { judgmentChoices } from "@/lib/analysis/structured/judgment-queries";
import { pageOf, searchTerm, value, type Search } from "@/lib/analysis/structured/queries";
import { label, type AnalysisSession } from "@/lib/analysis/structured/schema";
import { JudgmentEditor } from "@/components/analysis/structured/judgment-editor";

export default async function JudgmentsPage({params,searchParams}:{params:Promise<{id:string}>;searchParams:Promise<Search>}) {
  const {id}=await params;
  const context=await requireOwnedProject(id).catch(()=>notFound());
  const {supabase,projectId}=context;
  const search=await searchParams;
  const page=pageOf(search.page);
  const title=searchTerm(search.q);
  const status=z.enum(judgmentStatuses).safeParse(search.status);
  const confidence=z.enum(confidenceLevels).safeParse(search.confidence);
  const question=z.uuid().safeParse(search.question);
  const session=z.uuid().safeParse(search.session);
  const finding=z.uuid().safeParse(search.finding);
  const root=`/projects/${projectId}/judgments`;
  let request=supabase.from("structured_judgment_current_v1").select("*",{count:"exact"}).eq("project_id",projectId);
  if(title)request=request.ilike("title",`%${title}%`);
  if(status.success)request=request.eq("status",status.data);
  if(confidence.success)request=request.eq("confidence",confidence.data);
  if(question.success)request=request.eq("question_id",question.data);
  if(search.review==="required")request=request.eq("review_required",true);
  const [result, choices, seed, selectedEntry]=await Promise.all([
    request.order("saved_at",{ascending:false}).order("judgment_id").range((page-1)*25,page*25-1),
    judgmentChoices(context,{sessionId:session.success?session.data:undefined,entryId:finding.success?finding.data:undefined}).catch(()=>null),
    session.success?supabase.from("structured_analysis_sessions").select("id,title,question,question_id,limitations")
      .eq("project_id",projectId).eq("id",session.data).maybeSingle():{data:null,error:null},
    session.success&&finding.success?supabase.from("structured_analysis_entries").select("id,kind").eq("project_id",projectId).eq("session_id",session.data).eq("id",finding.data).eq("archived",false).maybeSingle():{data:null,error:null},
  ]);
  const selectedBasis=!selectedEntry.error&&selectedEntry.data&&choices?.entries.some(entry=>entry.value===selectedEntry.data!.id)?selectedEntry.data.id:null;
  const source=seed.data as Pick<AnalysisSession,"id"|"title"|"question"|"question_id"|"limitations">|null;
  const withPage=(n:number)=>`${root}?${new URLSearchParams(Object.fromEntries(
    Object.entries({...search,page:String(n)}).map(([key,v])=>[key,value(v)]))).toString()}`;
  return <section className="mx-auto max-w-6xl space-y-3 pb-10">
    <header className="card">
      <Link className="text-sm text-amber-300 underline" href={`/projects/${projectId}/analysis`}>Structured Analysis</Link>
      <p className="citem-label mt-2">Analysis &amp; Reporting</p>
      <h1 className="text-2xl font-semibold">Analytical Judgments</h1>
      <p className="mt-2 text-sm text-stone-400">Author a conclusion, cite its analytical basis and review changes while retaining earlier revisions.</p>
    </header>
    {result.error||!choices?<p role="alert" className="card text-amber-200">Analytical Judgments storage or basis selection unavailable.</p>:<>
      {source && <p className="card text-sm text-amber-200">Starting from {source.title}. You can create a draft or attach this session to an existing judgment.</p>}
      <details className="card" open={Boolean(source)}><summary className="cursor-pointer font-semibold">Create Analytical Judgment</summary>
        <div className="mt-3"><JudgmentEditor projectId={projectId} choices={choices} basis={[]} seed={source?{
          question:source.question,questionId:source.question_id,limitations:source.limitations,sessions:[source.id],
          supporting:selectedBasis?[selectedBasis]:[],
        }:undefined}/></div>
      </details>
      <form className="card grid gap-2 sm:grid-cols-3 lg:grid-cols-6" action={root}>
        {source&&<input type="hidden" name="session" value={source.id}/>} {selectedBasis&&<input type="hidden" name="finding" value={selectedBasis}/>} 
        <label className="text-xs">Search<input name="q" maxLength={100} className="field mt-1" defaultValue={value(search.q)}/></label>
        <label className="text-xs">Lifecycle<select name="status" className="field mt-1" defaultValue={value(search.status)}><option value="">All</option>
          {judgmentStatuses.map(v=><option key={v} value={v}>{label(v)}</option>)}</select></label>
        <label className="text-xs">Confidence<select name="confidence" className="field mt-1" defaultValue={value(search.confidence)}><option value="">All</option>
          {confidenceLevels.map(v=><option key={v} value={v}>{label(v)}</option>)}</select></label>
        <label className="text-xs">Intelligence Question<select name="question" className="field mt-1" defaultValue={value(search.question)}><option value="">All</option>
          {choices.questions.map(v=><option key={v.value} value={v.value}>{v.label}</option>)}</select></label>
        <label className="text-xs">Review<select name="review" className="field mt-1" defaultValue={value(search.review)}><option value="">All</option><option value="required">Review Required</option></select></label>
        <button className="citem-button self-end">Apply filters</button>
      </form>
      <ul className="space-y-2">{((result.data??[]) as Judgment[]).map(judgment=><li className="card" key={judgment.id}>
        <div className="flex flex-wrap items-start justify-between gap-2">
          <Link className="min-w-0 flex-1 break-words font-semibold text-amber-300 underline" href={`${root}/${judgment.judgment_id}${source?"?"+new URLSearchParams({attach:source.id,...(selectedBasis?{attachEntry:selectedBasis}:{})}).toString():""}`}>{judgment.title}</Link>
          <Link className="citem-button-ghost shrink-0" aria-label={`Edit judgment: ${judgment.title}`}
            href={judgmentEditHref(projectId,judgment.judgment_id,source?.id,selectedBasis??undefined)}>Edit</Link>
        </div>
        <p className="text-xs text-stone-400">{label(judgment.status)} · {judgment.confidence??"Confidence unassigned"} · Revision {judgment.revision}</p>
        {judgment.review_required&&<p className="text-xs font-semibold text-amber-200">Review Required</p>}
      </li>)}
      {!result.data?.length&&<li className="card text-sm text-stone-400">No matching analytical judgments.</li>}</ul>
      <nav className="flex gap-4 text-sm text-amber-300" aria-label="Judgment pages">
        {page>1&&<Link href={withPage(page-1)}>Previous</Link>}{(result.count??0)>page*25&&<Link href={withPage(page+1)}>Next</Link>}
      </nav>
    </>}
  </section>;
}
