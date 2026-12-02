import { z } from "zod";
import { requireOwnedProject } from "@/lib/projects/ownership";
import { judgmentSaveSchema } from "@/lib/analysis/structured/judgments";
import { analysisDbError, analysisError, privateHeaders, readAnalysisBody } from "@/lib/analysis/structured/http";

export async function GET(request:Request,{params}:{params:Promise<{id:string}>}) {
  const {id}=await params;
  const query=new URL(request.url).searchParams;
  const judgment=z.uuid().safeParse(query.get("judgmentId"));
  const version=z.uuid().safeParse(query.get("versionId"));
  if(!judgment.success||!version.success) return analysisError("Exact judgment and revision IDs are required.",400);
  const context=await requireOwnedProject(id).catch(()=>null);
  if(!context) return analysisError("Investigation not found.",404);
  const [revision,basis]=await Promise.all([
    context.supabase.from("structured_judgment_revisions").select("id,judgment_id,revision,status,confidence,title,data,reviewed_at,saved_at")
      .eq("project_id",context.projectId).eq("judgment_id",judgment.data).eq("id",version.data).maybeSingle(),
    context.supabase.from("structured_judgment_basis").select("id,role,record_id,binding").eq("project_id",context.projectId)
      .eq("judgment_id",judgment.data).eq("version_id",version.data).order("role").order("record_id").limit(180),
  ]);
  if(revision.error||basis.error) return analysisError("Judgment history unavailable.",503);
  if(!revision.data) return analysisError("Judgment revision not found.",404);
  return Response.json({revision:revision.data,basis:basis.data??[]},{headers:privateHeaders});
}

export async function POST(request:Request,{params}:{params:Promise<{id:string}>}) {
  const decoded=await readAnalysisBody(request);
  if(decoded.error) return decoded.error;
  const parsed=judgmentSaveSchema.safeParse(decoded.data);
  if(!parsed.success) return analysisError(parsed.error.issues[0]?.message??"Invalid judgment revision.",400);
  const {id}=await params;
  const context=await requireOwnedProject(id).catch(()=>null);
  if(!context) return analysisError("Investigation not found.",404);
  const {judgmentId,expected,requestId,change}=parsed.data;
  const result=await context.supabase.rpc("structured_judgment_receipt_v1",{
    p:context.projectId,target:judgmentId,expected,request:requestId,d:change.data,
  }).single();
  if(result.error?.message==="SAVE_AND_INSPECT_REVIEW_BASIS")
    return analysisError("Save In review and inspect the captured basis before marking this judgment Reviewed.",409);
  if(result.error||!result.data) return analysisDbError(result.error?.code);
  return Response.json(result.data,{headers:privateHeaders});
}
