import {NextRequest,NextResponse} from "next/server";
import {z} from "zod";
import {requireOwnedProject} from "@/lib/projects/ownership";
import {getEnterpriseCatalog} from "@/lib/attack/catalog/server";
import {buildNavigatorLayer,type ExportRecord} from "@/lib/attack/navigator";
const schema=z.object({ids:z.array(z.string().uuid()).min(1).max(900),confirm:z.literal("yes")});
export async function POST(request:NextRequest,{params}:{params:Promise<{id:string}>}){
 const {id}=await params;const context=await requireOwnedProject(id).catch(()=>null);
 if(!context)return NextResponse.json({error:"Investigation unavailable"},{status:404});
 const form=await request.formData().catch(()=>null);
 const input=schema.safeParse({ids:form?.getAll("technique"),confirm:form?.get("confirm")});
 if(!input.success)return NextResponse.json({error:"Select techniques and confirm the local export."},{status:400});
 const ids=[...new Set(input.data.ids)],{supabase}=context;
 const [project,catalog]=await Promise.all([supabase.from("projects").select("name").eq("id",id).single(),getEnterpriseCatalog()]);
 if(project.error||catalog.status!=="AVAILABLE"||!catalog.catalog)return NextResponse.json({error:"Export data unavailable"},{status:503});
 const activeIds=new Set<string>((catalog.catalog.techniques as {attackId:string;revoked:boolean;deprecated:boolean}[]).filter(t=>!t.revoked&&!t.deprecated).map(t=>t.attackId));
 const records:ExportRecord[]=[];
 for(let i=0;i<ids.length;i+=100){
  const batch=ids.slice(i,i+100);
  const [techniques,assessments,mappings]=await Promise.all([
   supabase.from("mitre_techniques").select("id,technique_id").eq("project_id",id).in("id",batch),
   supabase.from("technique_behavior_assessment_current_v1").select("mitre_technique_id,assessment_status,review_required").eq("project_id",id).in("mitre_technique_id",batch),
   supabase.from("processing_mapped_techniques_v1").select("mitre_technique_id").eq("project_id",id).in("mitre_technique_id",batch)]);
  if(techniques.error||assessments.error||mappings.error)return NextResponse.json({error:"Export data unavailable"},{status:503});
  if(techniques.data.length!==batch.length)return NextResponse.json({error:"One or more selected techniques are unavailable"},{status:404});
  const a=new Map((assessments.data??[]).map(x=>[x.mitre_technique_id,x])),m=new Set((mappings.data??[]).map(x=>x.mitre_technique_id));
  records.push(...techniques.data.map(t=>({attackId:t.technique_id,assessment:a.get(t.id)?.assessment_status??null,reviewRequired:a.get(t.id)?.review_required===true,mapped:m.has(t.id)})));
 }
 const layer=buildNavigatorLayer(project.data.name,records,activeIds,catalog.catalog.release.version);
 if(!layer.techniques.length)return NextResponse.json({error:"No active catalog techniques selected; unknown and historical IDs are excluded."},{status:400});
 return new NextResponse(JSON.stringify(layer,null,2),{headers:{"Content-Type":"application/json; charset=utf-8","Content-Disposition":'attachment; filename="citem-attack-layer.json"',"Cache-Control":"private, no-store","X-Content-Type-Options":"nosniff"}});
}
