import { NextRequest,NextResponse } from "next/server";
import { z } from "zod";
import { requireOwnedProject } from "@/lib/projects/ownership";
import { behaviorAssessmentInput } from "@/lib/attack/assessments/schema";

const query=z.object({technique:z.string().uuid()});
const headers={"Cache-Control":"private, no-store","X-Content-Type-Options":"nosniff"};
const unavailable=(code?:string)=>["42P01","42703","PGRST204","PGRST205"].includes(code??"");

export async function GET(request:NextRequest,{params}:{params:Promise<{id:string}>}){
 const {id}=await params;const context=await requireOwnedProject(id).catch(()=>null);
 if(!context)return NextResponse.json({error:"Investigation unavailable"},{status:404,headers});
 const parsed=query.safeParse(Object.fromEntries(request.nextUrl.searchParams));
 if(!parsed.success)return NextResponse.json({error:"Invalid technique"},{status:400,headers});
 const technique=await context.supabase.from("mitre_techniques").select("id").eq("project_id",id).eq("id",parsed.data.technique).maybeSingle();
 if(technique.error||!technique.data)return NextResponse.json({error:"Technique unavailable"},{status:404,headers});
 const [current,history,outputs]=await Promise.all([
  context.supabase.from("technique_behavior_assessment_current_v1").select("*").eq("project_id",id).eq("mitre_technique_id",parsed.data.technique).maybeSingle(),
  context.supabase.from("technique_behavior_assessment_reviews").select("*").eq("project_id",id).eq("mitre_technique_id",parsed.data.technique).order("revision",{ascending:false}).limit(50),
  context.supabase.from("source_annotation_outputs").select("source_annotation_id").eq("project_id",id).eq("mitre_technique_id",parsed.data.technique).eq("output_type","MITRE_TECHNIQUE").limit(100),
 ]);
 if(unavailable(current.error?.code)||unavailable(history.error?.code))return NextResponse.json({ready:false,current:null,history:[],references:[]},{headers});
 if(current.error||history.error||outputs.error)return NextResponse.json({error:"Assessment data unavailable"},{status:503,headers});
 const annotationIds=[...new Set((outputs.data??[]).map(row=>row.source_annotation_id))];
 const annotations=annotationIds.length?await context.supabase.from("source_annotations").select("id,source_id,page_number,selected_text,comment").eq("project_id",id).in("id",annotationIds):{data:[],error:null};
 if(annotations.error)return NextResponse.json({error:"Assessment references unavailable"},{status:503,headers});
 const sourceIds=[...new Set((annotations.data??[]).map(row=>row.source_id))];
 const sources=sourceIds.length?await context.supabase.from("sources").select("id,title").eq("project_id",id).in("id",sourceIds):{data:[],error:null};
 if(sources.error)return NextResponse.json({error:"Assessment references unavailable"},{status:503,headers});
 const sourceNames=new Map((sources.data??[]).map(row=>[row.id,row.title]));
 const references=(annotations.data??[]).map(row=>({id:row.id,sourceId:row.source_id,sourceTitle:sourceNames.get(row.source_id)??"Source",page:row.page_number,
  wording:row.selected_text||row.comment||"Original wording unavailable"}));
 return NextResponse.json({ready:true,current:current.data,history:history.data??[],historyTruncated:(history.data?.length??0)===50,references},{headers});
}

export async function POST(request:NextRequest,{params}:{params:Promise<{id:string}>}){
 const {id}=await params;const context=await requireOwnedProject(id).catch(()=>null);
 if(!context)return NextResponse.json({error:"Investigation unavailable"},{status:404,headers});
 const body=await request.json().catch(()=>null);const parsed=behaviorAssessmentInput.safeParse(body);
 if(!parsed.success)return NextResponse.json({error:parsed.error.issues[0]?.message??"Invalid assessment"},{status:400,headers});
 const x=parsed.data;
 const {data,error}=await context.supabase.rpc("save_technique_behavior_assessment_v1",{
  p_project:id,p_technique:x.techniqueId,p_assessment:x.assessmentId,p_expected_review:x.expectedReviewId,p_request:x.requestId,
  p_status:x.status,p_context:x.context,p_observation_start:x.observationStart,p_observation_end:x.observationEnd,
  p_rationale:x.rationale,p_supporting:x.supportingAnnotationIds,p_contradicting:x.contradictingAnnotationIds,
  p_limitations:x.limitations,p_coverage_context:x.coverageContext,p_alternative_interpretations:x.alternativeInterpretations,
 });
 if(error){
  if(unavailable(error.code))return NextResponse.json({error:"Behavioral assessment migration 096 is not installed."},{status:503,headers});
  const conflict=error.code==="40001";return NextResponse.json({error:conflict?"Assessment changed. Reload and review the current revision.":"Assessment could not be saved."},{status:conflict?409:400,headers});
 }
 return NextResponse.json(Array.isArray(data)?data[0]:data,{status:201,headers});
}
