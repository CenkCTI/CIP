import "server-only";
import type { requireOwnedProject } from "@/lib/projects/ownership";
import type { JudgmentChoices } from "@/components/analysis/structured/judgment-editor";
import { label, type Material } from "./schema";

type Context=Awaited<ReturnType<typeof requireOwnedProject>>;
const supportedKinds=["MATERIAL","FINDING","ASSUMPTION","QIC_DIMENSION","ACH_EVIDENCE","SIGNPOST","OBSERVATION","DM_EVENT","DM_FEATURE","DM_RELATION","DM_THREAD","DM_GROUP","DM_MEMBERSHIP","CKC_PHASE_ASSESSMENT","CKC_ACTIVITY","CKC_CONTROL","POP_DETECTION","POP_COVERAGE_REVIEW","POP_PRIORITY","INTRUSION_LINK"];
export async function judgmentChoices({supabase,projectId}:Context,focus?:{sessionId?:string;entryId?:string}):Promise<JudgmentChoices> {
  const [questions,sessions,hypotheses,gaps,entries,judgments]=await Promise.all([
    supabase.from("investigation_questions").select("id,question").eq("project_id",projectId).order("sort_order").limit(100),
    supabase.from("structured_analysis_sessions").select("id,title,method,revision").eq("project_id",projectId)
      .order("updated_at",{ascending:false}).limit(150),
    supabase.from("analytic_hypothesis_current_v1").select("hypothesis_id,title,revision").eq("project_id",projectId).order("title").limit(150),
    supabase.from("investigation_information_gaps").select("id,description").eq("project_id",projectId).order("sort_order").limit(100),
    supabase.from("structured_analysis_entries").select("id,kind,data,session_id,revision").eq("project_id",projectId).eq("archived",false)
      .in("kind",supportedKinds)
      .order("updated_at",{ascending:false}).limit(300),
    supabase.from("structured_judgment_current_v1").select("judgment_id,title").eq("project_id",projectId)
      .not("status","in","(ARCHIVED,SUPERSEDED)").order("title").limit(100),
  ]);
  if ([questions,sessions,hypotheses,gaps,entries,judgments].some(result=>result.error))
    throw new Error("Judgment basis choices unavailable");
  const sessionRows=sessions.data??[],entryRows=entries.data??[];
  if(focus?.sessionId&&!sessionRows.some(row=>row.id===focus.sessionId)){
    const result=await supabase.from("structured_analysis_sessions").select("id,title,method,revision").eq("project_id",projectId).eq("id",focus.sessionId).maybeSingle();
    if(result.error)throw new Error("Focused session unavailable");if(result.data)sessionRows.unshift(result.data);
  }
  if(focus?.sessionId&&focus.entryId&&!entryRows.some(row=>row.id===focus.entryId)){
    const result=await supabase.from("structured_analysis_entries").select("id,kind,data,session_id,revision").eq("project_id",projectId).eq("session_id",focus.sessionId).eq("id",focus.entryId).eq("archived",false).in("kind",supportedKinds).maybeSingle();
    if(result.error)throw new Error("Focused entry unavailable");if(result.data)entryRows.unshift(result.data);
  }
  const sessionNames=new Map(sessionRows.map(row=>[row.id,row.title]));
  return {
    questions:(questions.data??[]).map(row=>({value:row.id,label:row.question})),
    sessions:sessionRows.map(row=>({value:row.id,label:`${row.method} · ${row.title} · Revision ${row.revision}`})),
    hypotheses:(hypotheses.data??[]).map(row=>({value:row.hypothesis_id,label:`${row.title} · Revision ${row.revision}`})),
    gaps:(gaps.data??[]).map(row=>({value:row.id,label:row.description})),
    entries:entryRows.map(row=>({
      value:row.id,
      label:`${label(row.kind)} · ${String(row.data.title??row.data.statement??row.data.dimension??row.data.observed
        ??(row.data.basis as Material|undefined)?.label??row.id).slice(0,100)} · ${sessionNames.get(row.session_id)??"Session"} · Revision ${row.revision}`,
    })),
    replacements:(judgments.data??[]).map(row=>({value:row.judgment_id,label:row.title})),
  };
}
