import "server-only";
import type {requireOwnedProject} from "@/lib/projects/ownership";
import type {AnalysisEntry,AnalysisSession} from "../schema";
import {snapshotSchema,type QualitySelection} from "./qic-projection";
export async function loadQicDrilldown(context:Awaited<ReturnType<typeof requireOwnedProject>>,session:AnalysisSession,scope:AnalysisEntry|undefined,raw:unknown,selection:QualitySelection){
 const snapshot=snapshotSchema.safeParse(raw);
 if(!scope||!snapshot.success||!selection.family||session.project_id!==context.projectId||session.method!=="QIC")return null;
 if((selection.token&&selection.token!==snapshot.data.token)||(selection.scopeRevision&&selection.scopeRevision!==scope.revision))return {status:"changed"};
 const result=await context.supabase.rpc("structured_qic_drilldown_v1",{p:context.projectId,s:session.id,p_scope_revision:scope.revision,p_token:snapshot.data.token,p_family:selection.family,p_grade:selection.grade,p_page:selection.page});
 return result.error?null:result.data;
}
