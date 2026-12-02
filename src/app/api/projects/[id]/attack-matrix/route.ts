import {NextRequest,NextResponse} from "next/server";
import {requireOwnedProject} from "@/lib/projects/ownership";
import {getEnterpriseCatalog} from "@/lib/attack/catalog/server";
import {matrixSelectionSchema,selectedReferences,type MatrixCatalog,type MatrixTechnique,type MatrixTactic} from "@/lib/attack/matrix-picker";
const headers={"Cache-Control":"private, no-store","X-Content-Type-Options":"nosniff"};
async function loadCatalog(projectId:string){
 const context=await requireOwnedProject(projectId).catch(()=>null);
 if(!context)return {error:NextResponse.json({error:"Investigation unavailable"},{status:404,headers})} as const;
 const installed=await getEnterpriseCatalog();
 if(installed.status!=="AVAILABLE"||!installed.catalog)return {error:NextResponse.json({error:"Verified ATT&CK catalog unavailable"},{status:503,headers})} as const;
 const source=installed.catalog;
 const existing=await context.supabase.from("mitre_techniques").select("technique_id").eq("project_id",projectId).limit(1000);
 if(existing.error)return {error:NextResponse.json({error:"Investigation technique lookup unavailable"},{status:503,headers})} as const;
 const catalog:MatrixCatalog={version:source.release.version,tactics:(source.tactics as MatrixTactic[]).map(t=>({attackId:t.attackId,name:t.name,position:t.position})),techniques:(source.techniques as MatrixTechnique[]).map(t=>({attackId:t.attackId,name:t.name,tacticIds:t.tacticIds,platforms:t.platforms,parentAttackId:t.parentAttackId,revoked:t.revoked,deprecated:t.deprecated,officialUrl:t.officialUrl})),existingIds:(existing.data??[]).map(t=>t.technique_id)};
 return {context,catalog,source} as const;
}
export async function GET(_request:NextRequest,{params}:{params:Promise<{id:string}>}){
 const {id}=await params;const result=await loadCatalog(id);
 if("error" in result)return result.error;
 return NextResponse.json(result.catalog,{headers});
}
export async function POST(request:NextRequest,{params}:{params:Promise<{id:string}>}){
 const {id}=await params;const result=await loadCatalog(id);
 if("error" in result)return result.error;
 const input=matrixSelectionSchema.safeParse(await request.json().catch(()=>null));
 if(!input.success)return NextResponse.json({error:"Invalid selection"},{status:400,headers});
 let references;
 try{references=selectedReferences(result.catalog,input.data.ids);}catch{return NextResponse.json({error:"Select active official technique IDs only"},{status:400,headers});}
 const definitions=new Map((result.source.techniques as {attackId:string;description:string}[]).map(t=>[t.attackId,t.description]));
 const rows=references.map(t=>({project_id:id,technique_id:t.attackId,technique_name:t.name,tactic:t.tactics.join(", "),description:definitions.get(t.attackId)??""}));
 // One statement, conflict-ignore preserves existing analyst data and concurrent imports.
 const inserted=await result.context.supabase.from("mitre_techniques").upsert(rows,{onConflict:"project_id,technique_id",ignoreDuplicates:true}).select("id,technique_id");
 if(inserted.error)return NextResponse.json({error:"Unable to add selected Investigation references"},{status:400,headers});
 return NextResponse.json({selected:references.length,added:inserted.data?.length??0,references},{headers});
}
