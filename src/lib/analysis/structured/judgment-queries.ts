import "server-only";
import type { requireOwnedProject } from "@/lib/projects/ownership";
import type { JudgmentChoices } from "@/components/analysis/structured/judgment-editor";
import { label, type Material } from "./schema";

type Context=Awaited<ReturnType<typeof requireOwnedProject>>;
export async function judgmentChoices({supabase,projectId}:Context):Promise<JudgmentChoices> {
  const [questions,sessions,hypotheses,gaps,entries,judgments]=await Promise.all([
    supabase.from("investigation_questions").select("id,question").eq("project_id",projectId).order("sort_order").limit(100),
    supabase.from("structured_analysis_sessions").select("id,title,method,revision").eq("project_id",projectId)
      .order("updated_at",{ascending:false}).limit(150),
    supabase.from("analytic_hypothesis_current_v1").select("hypothesis_id,title,revision").eq("project_id",projectId).order("title").limit(150),
    supabase.from("investigation_information_gaps").select("id,description").eq("project_id",projectId).order("sort_order").limit(100),
    supabase.from("structured_analysis_entries").select("id,kind,data,session_id,revision").eq("project_id",projectId).eq("archived",false)
      .in("kind",["MATERIAL","FINDING","ASSUMPTION","QIC_DIMENSION","ACH_EVIDENCE","SIGNPOST","OBSERVATION"])
      .order("updated_at",{ascending:false}).limit(300),
    supabase.from("structured_judgment_current_v1").select("judgment_id,title").eq("project_id",projectId)
      .not("status","in","(ARCHIVED,SUPERSEDED)").order("title").limit(100),
  ]);
  if ([questions,sessions,hypotheses,gaps,entries,judgments].some(result=>result.error))
    throw new Error("Judgment basis choices unavailable");
  const sessionNames=new Map((sessions.data??[]).map(row=>[row.id,row.title]));
  return {
    questions:(questions.data??[]).map(row=>({value:row.id,label:row.question})),
    sessions:(sessions.data??[]).map(row=>({value:row.id,label:`${row.method} · ${row.title} · Revision ${row.revision}`})),
    hypotheses:(hypotheses.data??[]).map(row=>({value:row.hypothesis_id,label:`${row.title} · Revision ${row.revision}`})),
    gaps:(gaps.data??[]).map(row=>({value:row.id,label:row.description})),
    entries:(entries.data??[]).map(row=>({
      value:row.id,
      label:`${label(row.kind)} · ${String(row.data.title??row.data.statement??row.data.dimension??row.data.observed
        ??(row.data.basis as Material|undefined)?.label??row.id).slice(0,100)} · ${sessionNames.get(row.session_id)??"Session"} · Revision ${row.revision}`,
    })),
    replacements:(judgments.data??[]).map(row=>({value:row.judgment_id,label:row.title})),
  };
}
