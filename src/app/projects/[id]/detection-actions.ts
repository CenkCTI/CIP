"use server";
import {z} from "zod";
import {requireOwnedProject} from "@/lib/projects/ownership";
import {revalidatePath} from "next/cache";
const input=z.object({revision:z.coerce.number().int().min(0),telemetry:z.string().max(4000),idea:z.string().trim().min(3).max(4000),falsePositives:z.string().max(4000),limitations:z.string().max(4000),notes:z.string().max(4000),evidence:z.union([z.string().uuid(),z.literal("")])});
export async function saveDetectionOpportunity(projectId:string,techniqueId:string,_previous:{message:string;error?:boolean},form:FormData):Promise<{message:string;error?:boolean}>{
 const context=await requireOwnedProject(projectId).catch(()=>null),x=input.safeParse(Object.fromEntries(form));
 if(!context||!z.string().uuid().safeParse(techniqueId).success||!x.success)return {message:"Invalid opportunity or access denied.",error:true};
 const d=x.data;
 const result=await context.supabase.rpc("save_detection_opportunity_v1",{p_project:projectId,p_technique:techniqueId,p_expected:d.revision,p_telemetry:d.telemetry,p_idea:d.idea,p_false_positives:d.falsePositives,p_limitations:d.limitations,p_notes:d.notes,p_evidence:d.evidence||null});
 if(result.error)return {message:result.error.code==="40001"?"Note changed. Reload before editing.":"Unable to save opportunity.",error:true};
 revalidatePath(`/projects/${projectId}/mitre/${techniqueId}`);
 return {message:"Detection opportunity saved."};
}
