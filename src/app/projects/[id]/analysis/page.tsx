import Link from "next/link";
import { notFound } from "next/navigation";
import { z } from "zod";
import { requireOwnedProject } from "@/lib/projects/ownership";
import { methodCategories } from "@/lib/analysis/registry";
import { label, materialTypes, methodCodes, methods, statuses, type AnalysisSession } from "@/lib/analysis/structured/schema";
import { pageOf, searchTerm, value, type Search } from "@/lib/analysis/structured/queries";
import { InvestigationOverview, MethodSelector } from "@/components/analysis/structured/visual/overview";
import { loadOverview } from "@/lib/analysis/structured/visual/overview-queries";
import { groupSessions } from "@/lib/analysis/structured/visual/overview-projection";
import { MutationForm } from "@/components/analysis/structured/mutation-form";
import { sessionFields } from "@/components/analysis/structured/fields";

export default async function StructuredAnalysisPage({ params, searchParams }: {
  params: Promise<{id:string}>; searchParams: Promise<Search>;
}) {
  const { id } = await params;
  const context = await requireOwnedProject(id).catch(() => notFound());
  const { supabase, projectId }=context;
  const filters = await searchParams;
  const root = `/projects/${projectId}/analysis`;
  const endpoint = `/api/projects/${projectId}/analysis/sessions`;
  const page = pageOf(filters.page);
  const createMethod=z.enum(methodCodes).safeParse(filters.createMethod);
  const method = z.enum(methodCodes).safeParse(filters.method);
  const status = z.enum(statuses).safeParse(filters.status);
  const family = z.enum(materialTypes).safeParse(filters.materialType);
  const recordId = z.uuid().safeParse(filters.materialId);
  const incoming = family.success && recordId.success ? { type: family.data, recordId: recordId.data } : null;
  const intent=["DIAMOND","CHAIN","DETECTION","ACH","COLLECTION","JUDGMENT"].includes(value(filters.intent))?value(filters.intent):"";
  const incomingQuery=incoming?"?"+new URLSearchParams({workspace:"records",pickType:incoming.type,pickId:incoming.recordId,intent}).toString():"";
  let query = supabase.from("structured_analysis_directory_v1").select("*", { count: "exact" }).eq("project_id", projectId);
  if (method.success) query = query.eq("method", method.data);
  if (status.success) query = query.eq("status", status.data);
  if (filters.review === "required") query = query.eq("review_required", true);
  if (searchTerm(filters.q)) query = query.ilike("title", `%${searchTerm(filters.q)}%`);
  const [sessionsResult, questionsResult, project] = await Promise.all([
    query.order("updated_at", { ascending: false }).order("id").range((page - 1) * 30, page * 30 - 1),
    supabase.from("investigation_questions").select("id,question").eq("project_id", projectId).order("sort_order").limit(100),
    supabase.from("projects").select("name").eq("id", projectId).single(),
  ]);
  if (project.error || !project.data) notFound();
  const questionOptions = (questionsResult.data ?? []).map(q => ({ value: q.id, label: q.question }));
  const sessions = (sessionsResult.data ?? []) as AnalysisSession[];
  const pagination = (n: number) => `${root}?${new URLSearchParams(Object.fromEntries(
    Object.entries({ ...filters, page: String(n) }).map(([key, val]) => [key, value(val)]))).toString()}`;
  const overview=filters.view==="directory"||incoming?null:await loadOverview(context,sessions,sessionsResult.error?null:sessionsResult.count,filters.focus).catch(()=>null);
  const overviewHref=(focus:string)=>root+"?"+new URLSearchParams(Object.fromEntries(Object.entries({...filters,focus,view:"overview"}).map(([k,v])=>[k,value(v)]))).toString()+"#analysis-map";
  return <section className="mx-auto max-w-[1550px] space-y-4 pb-10">
    <header className="card">
      <p className="citem-label">Analysis &amp; Reporting · {project.data.name}</p>
      <h1 className="mt-1 text-2xl font-semibold text-stone-100">Analytical Workbench</h1>
      <p className="mt-2 text-sm text-stone-400">Open an analytical session whenever the question calls for it.</p>
      <Link className="mt-2 inline-block text-sm text-amber-300 underline" href={root + "/hypotheses"}>Working hypotheses</Link>
    </header>
    <nav aria-label="Analysis directory views" className="card flex flex-wrap gap-3 text-sm"><Link className="text-amber-300 underline" href={root+"/integration"}>Unified Threat Analysis</Link><Link className="text-amber-300 underline" href={root+"/frozen"}>Frozen outputs library</Link><Link className="text-amber-300 underline" href={root}>Investigation Overview</Link><Link className="text-amber-300 underline" href={root+"?view=directory"}>Session directory only</Link><Link className="text-amber-300 underline" href={"/projects/"+projectId+"/judgments"}>Analytical Judgments</Link><Link className="text-amber-300 underline" href={"/projects/"+projectId+"/collection"}>Collection Planning</Link></nav>
    <MethodSelector root={root} incoming={incoming}/>
    {overview?<InvestigationOverview data={overview} focusBase={overviewHref("")}/>:!incoming&&filters.view!=="directory"?<p role="alert" className="card text-amber-300">Investigation overview unavailable; existing directory remains available.</p>:null}
    {sessionsResult.error ? <p className="card text-amber-200" role="alert">Structured Analysis storage unavailable. Check the Analysis Core migration.</p> : <>
      {incoming && <p className="card text-sm text-amber-200">Choose a session for this {label(incoming.type).toLowerCase()} or create one and confirm the material link inside it.</p>}
      <details className="card" id="create-analysis-session" open={Boolean(incoming)||createMethod.success}>
        <summary className="cursor-pointer font-semibold">Create Analysis Session</summary>
        <MutationForm className="mt-3" endpoint={endpoint} submit="Create session" fields={sessionFields(questionOptions)}
          key={createMethod.success?createMethod.data:"default"} defaults={{ status: "DRAFT",...(createMethod.success?{method:createMethod.data}:{}) }} envelope={{ sessionId: null, expected: null }} fixed={{ op: "CREATE" }}
          after={root+"/{id}"+incomingQuery} />
      </details>
      <form className="card grid gap-2 sm:grid-cols-5" action={root}>
        {filters.view==="directory"&&<input type="hidden" name="view" value="directory"/>}
        {incoming && <><input type="hidden" name="intent" value={intent}/><input type="hidden" name="materialType" value={incoming.type}/><input type="hidden" name="materialId" value={incoming.recordId}/></>}
        <label className="text-xs">Session search<input className="field mt-1" name="q" maxLength={100} defaultValue={value(filters.q)}/></label>
        <label className="text-xs">Method<select name="method" className="field mt-1" defaultValue={value(filters.method)}><option value="">All methods</option>
          {methodCategories.map(category=><optgroup key={category.code} label={category.title}>{category.methods.map(code=><option value={code} key={code}>{methods[code].title}</option>)}</optgroup>)}</select></label>
        <label className="text-xs">Lifecycle<select name="status" className="field mt-1" defaultValue={value(filters.status)}><option value="">All statuses</option>
          {statuses.map(code => <option value={code} key={code}>{label(code)}</option>)}</select></label>
        <label className="text-xs">Review<select name="review" className="field mt-1" defaultValue={value(filters.review)}><option value="">All review states</option><option value="required">Review Required</option></select></label>
        <button className="citem-button self-end" type="submit">Apply filters</button>
      </form>
      {sessions.length === 0 && <p className="card text-sm text-stone-400">No matching analytical sessions.</p>}
      <p className="text-xs text-stone-400">Showing {sessions.length} of {sessionsResult.count??"unknown"} matching sessions · page {page}. Groups contain the current directory page.</p>
      {groupSessions(sessions).map(group=><details open className="card space-y-2" key={group.method}><summary className="cursor-pointer font-semibold">{group.title} · {group.rows.length} on page</summary><ul className="space-y-2">{group.rows.map(session => <li className="card flex flex-wrap items-start justify-between gap-2" key={session.id}>
        <div><Link className="font-semibold text-amber-300 underline" href={`${root}/${session.id}`}>{session.title}</Link>
          <p className="text-xs text-stone-400">{methods[session.method].title} · {label(session.status)} · Revision {session.revision}</p>
          {session.review_required && <p className="text-xs font-semibold text-amber-200">Review Required</p>}</div>
        {incoming && session.status !== "ARCHIVED" && <Link className="citem-button" href={root+"/"+session.id+incomingQuery}>Select session / confirm material</Link>}
      </li>)}</ul></details>)}
      <div className="flex gap-4 text-sm">
        {page > 1 && <Link className="text-amber-300 underline" href={pagination(page - 1)}>Previous</Link>}
        {(sessionsResult.count ?? 0) > page * 30 && <Link className="text-amber-300 underline" href={pagination(page + 1)}>Next</Link>}
      </div>
    </>}
  </section>;
}
