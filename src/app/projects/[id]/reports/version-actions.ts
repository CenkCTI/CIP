"use server";
import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/auth";
import { idSchema,metadataSchema,referenceInputSchema } from "@/lib/reports/versioning";
const fail=()=>({error:"Unable to complete this report operation."});
async function owned(projectId:string,reportId:string){
 const ids=idSchema.safeParse(projectId), rid=idSchema.safeParse(reportId); if(!ids.success||!rid.success)return null;
 const {supabase,user}=await requireUser(); const {data:p}=await supabase.from("projects").select("id,owner_id").eq("id",projectId).single(); if(!p||p.owner_id!==user.id)return null;
 const {data:r}=await supabase.from("reports").select("*").eq("project_id",projectId).eq("id",reportId).single(); return r?{supabase,user,report:r}:null;
}
export async function updateProductMetadata(projectId:string,reportId:string,_:unknown,fd:FormData){
 const ctx=await owned(projectId,reportId); const input=metadataSchema.safeParse({productType:fd.get("productType"),lifecycleStatus:fd.get("lifecycleStatus")}); if(!ctx||!input.success)return fail();
 const {error}=await ctx.supabase.rpc("update_report_product_metadata",{p_project_id:projectId,p_report_id:reportId,p_product_type:input.data.productType,p_lifecycle_status:input.data.lifecycleStatus}); if(error)return fail();
 revalidatePath(`/projects/${projectId}/reports/${reportId}`); return {success:"Product metadata saved."};
}
const referenceColumns:Record<string,string>={SOURCE:"source_id",EVIDENCE:"evidence_id",INDICATOR:"indicator_id",ENRICHMENT_RESULT:"enrichment_result_id",INFRASTRUCTURE_CLUSTER:"infrastructure_cluster_id",TIMELINE_EVENT:"timeline_event_id",CAMPAIGN:"campaign_id",THREAT_ACTOR:"threat_actor_id",MALWARE:"malware_id",CVE:"cve_id",MITRE_TECHNIQUE:"mitre_technique_id",ATTRIBUTION_HYPOTHESIS:"attribution_hypothesis_id",ATTRIBUTION_ASSESSMENT:"attribution_assessment_id"};
export async function addReportReference(projectId:string,reportId:string,_:unknown,fd:FormData){const ctx=await owned(projectId,reportId);const p=referenceInputSchema.safeParse({referenceType:fd.get("referenceType"),targetId:fd.get("targetId")});if(!ctx||!p.success)return fail();const {error}=await ctx.supabase.from("report_references").insert({project_id:projectId,report_id:reportId,reference_type:p.data.referenceType,[referenceColumns[p.data.referenceType]]:p.data.targetId,created_by:ctx.user.id});if(error)return fail();revalidatePath(`/projects/${projectId}/reports/${reportId}`);return {success:"Analytical reference added."};}
export async function unlinkReportReference(projectId:string,reportId:string,referenceId:string){const ctx=await owned(projectId,reportId);if(!ctx||!idSchema.safeParse(referenceId).success)return fail();const {data,error}=await ctx.supabase.from("report_references").delete().eq("project_id",projectId).eq("report_id",reportId).eq("id",referenceId).select("id").single();if(error||!data)return fail();revalidatePath(`/projects/${projectId}/reports/${reportId}`);return {success:"Draft reference unlinked. Historical version snapshots were preserved."};}
