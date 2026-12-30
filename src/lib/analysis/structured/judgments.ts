import { z } from "zod";
import { referenceIds, text } from "./validation";
export const judgmentStatuses = ["DRAFT","IN_REVIEW","REVIEWED","SUPERSEDED","ARCHIVED"] as const;
export const confidenceLevels = ["LOW","MODERATE","HIGH"] as const;
const basis = referenceIds.refine(ids=>ids.length<=30);
export const judgmentSchema = z.strictObject({
  title:text(3,160),statement:text(0,4000),question:text(5,2000),questionId:z.uuid().nullable(),
  status:z.enum(judgmentStatuses),confidence:z.enum(confidenceLevels).nullable(),confidenceRationale:text(0,2000),
  limitations:text(0,2000),alternatives:text(0,2000),implications:text(0,2000),changeConditions:text(0,2000),
  changeRationale:text(10,2000),replacementId:z.uuid().nullable(),
  sessions:basis,hypotheses:basis,gaps:basis,supporting:basis,contradicting:basis,limiting:basis,
}).superRefine((entry,ctx)=>{
  if ((entry.status==="SUPERSEDED")!==Boolean(entry.replacementId))
    ctx.addIssue({code:"custom",message:"A superseded judgment requires an explicit replacement."});
  if (entry.status==="REVIEWED" && (
    !entry.confidence || [entry.statement,entry.confidenceRationale,entry.limitations,entry.alternatives,entry.changeConditions].some(v=>v.length<10)
    || !(entry.gaps.length+entry.supporting.length+entry.contradicting.length+entry.limiting.length)
  )) ctx.addIssue({code:"custom",message:"Review requires a statement, confidence and rationale, an evidenced basis, limits, alternatives and change conditions."});
});
export const judgmentSaveSchema=z.strictObject({
  judgmentId:z.uuid().nullable(),expected:z.uuid().nullable(),requestId:z.uuid(),
  change:z.strictObject({data:judgmentSchema}),
}).refine(value=>value.judgmentId?Boolean(value.expected):value.expected===null&&value.change.data.status==="DRAFT");

export type JudgmentData=z.infer<typeof judgmentSchema>;
export type Judgment = {
  id:string; project_id:string; judgment_id:string; revision:number; title:string;
  confidence:JudgmentData["confidence"]; status:JudgmentData["status"]; question_id:string|null;
  data:JudgmentData; saved_at:string; saved_by:string; reviewed_at:string|null; review_required?:boolean;
};
export type Binding = {
  id:string; label:string; type:string; revision?:number; sessionId?:string; version?:string;
  updatedAt?:string; observationRevision?:number;
};
export type JudgmentBasis = {id:string;role:string;record_id:string;binding:Binding;current_binding?:Binding|null};
export function basisLink(projectId:string,binding:Binding) {
  const root=`/projects/${projectId}`;
  if(binding.type==="INFORMATION_GAP") return `${root}/collection?gap=${binding.id}`;
  if(binding.type==="HYPOTHESIS") return `${root}/analysis/hypotheses/${binding.id}`;
  return binding.sessionId?`${root}/analysis/${binding.sessionId}${binding.type==="SESSION"?"":`?workspace=records&record=${binding.id}#${binding.id}`}`:root;
}

/** A revision editor always targets the latest saved judgment, never a historical version. */
export function judgmentEditHref(projectId:string,judgmentId:string,attach?:string,attachEntry?:string) {
  const params=new URLSearchParams({workspace:"records",edit:"1"});
  if(attach){
    params.set("attach",attach);
    if(attachEntry)params.set("attachEntry",attachEntry);
  }
  return `/projects/${projectId}/judgments/${judgmentId}?${params.toString()}#edit-judgment`;
}
export function judgmentEditRequested(edit:unknown,historic:boolean) {
  return edit==="1"&&!historic;
}
