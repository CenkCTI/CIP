import {NextResponse} from "next/server";
import {z} from "zod";
import {requireOwnedProject} from "@/lib/projects/ownership";
export async function GET(_req:Request,{params}:{params:Promise<{id:string;actorId:string}>}){
 const {id,actorId}=await params;
 const ctx=await requireOwnedProject(id).catch(()=>null);
 if(!ctx||!z.string().uuid().safeParse(actorId).success)return NextResponse.json({error:"Not found"},{status:404});
 const {supabase,projectId}=ctx;
 const actor=await supabase.from("threat_actors").select("id,name,aliases,description,country,motivations").eq("project_id",projectId).eq("id",actorId).maybeSingle();
 if(actor.error||!actor.data)return NextResponse.json({error:"Not found"},{status:404});
 const counts=await Promise.all(["campaign_threat_actors","threat_actor_mitre_techniques","threat_actor_malware","threat_actor_indicators"].map(table=>supabase.from(table).select("*",{count:"exact",head:true}).eq("project_id",projectId).eq("threat_actor_id",actorId)));
 if(counts.some(r=>r.error))return NextResponse.json({error:"Relationship counts unavailable"},{status:500});
 return NextResponse.json({actor:actor.data,campaignCount:counts[0].count??0,techniqueCount:counts[1].count??0,malwareCount:counts[2].count??0,indicatorCount:counts[3].count??0},{headers:{"Cache-Control":"private, no-store"}});
}
