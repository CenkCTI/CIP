import { z } from "zod";

export const behaviorAssessmentStatuses=["SUSPECTED","ASSESSED_OBSERVED","INCONCLUSIVE","ASSESSED_NOT_OBSERVED"] as const;
export const behaviorAssessmentInput=z.object({
  techniqueId:z.string().uuid(),assessmentId:z.string().uuid().nullable(),expectedReviewId:z.string().uuid().nullable(),
  requestId:z.string().uuid(),status:z.enum(behaviorAssessmentStatuses),context:z.string().trim().min(3).max(2000),
  observationStart:z.iso.date().nullable(),observationEnd:z.iso.date().nullable(),rationale:z.string().trim().min(10).max(4000),
  supportingAnnotationIds:z.array(z.string().uuid()).max(50),contradictingAnnotationIds:z.array(z.string().uuid()).max(50),
  limitations:z.string().trim().max(4000),coverageContext:z.string().trim().max(4000),alternativeInterpretations:z.string().trim().max(4000),
}).superRefine((value,ctx)=>{
  if(value.observationStart&&value.observationEnd&&value.observationStart>value.observationEnd)ctx.addIssue({code:"custom",path:["observationEnd"],message:"Observation end must not precede the start."});
  if(value.status==="ASSESSED_OBSERVED"&&(!value.supportingAnnotationIds.length||value.limitations.length<3))ctx.addIssue({code:"custom",path:["status"],message:"Observed assessments require supporting information and stated limitations."});
  if(value.status==="ASSESSED_NOT_OBSERVED"&&(!value.supportingAnnotationIds.length||!value.observationStart||!value.observationEnd||value.coverageContext.length<10||value.limitations.length<10))ctx.addIssue({code:"custom",path:["status"],message:"Not-observed assessments require a bounded window, supporting coverage and limitations."});
  const support=new Set(value.supportingAnnotationIds);
  if(value.contradictingAnnotationIds.some(id=>support.has(id)))ctx.addIssue({code:"custom",path:["contradictingAnnotationIds"],message:"A reference cannot have both roles."});
});
export type BehaviorAssessmentInput=z.infer<typeof behaviorAssessmentInput>;

export type BehaviorAssessmentReview={
  id:string;assessment_id:string;mitre_technique_id:string;revision:number;assessment_scope:"INVESTIGATION";
  assessment_context:string;observation_start:string|null;observation_end:string|null;
  assessment_status:typeof behaviorAssessmentStatuses[number];assessment_rationale:string;
  supporting_reference_ids:string[];contradicting_reference_ids:string[];limitations:string;coverage_context:string;
  alternative_interpretations:string;catalog_release_id:string;reviewed_at:string;reviewed_by:string;review_required?:boolean;
};
