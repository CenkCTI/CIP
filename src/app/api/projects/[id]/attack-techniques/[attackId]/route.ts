import { NextRequest,NextResponse } from "next/server";
import { requireOwnedProject } from "@/lib/projects/ownership";
import { getEnterpriseCatalog,lookupTechnique } from "@/lib/attack/catalog/server";

const headers={"Cache-Control":"private, no-store","X-Content-Type-Options":"nosniff"};
export async function GET(_request:NextRequest,{params}:{params:Promise<{id:string;attackId:string}>}){
 const {id,attackId}=await params;const context=await requireOwnedProject(id).catch(()=>null);
 if(!context)return NextResponse.json({error:"Investigation unavailable"},{status:404,headers});
 const installed=await getEnterpriseCatalog();
 if(installed.status!=="AVAILABLE"||!installed.catalog)return NextResponse.json({error:"CATALOG_UNAVAILABLE"},{status:503,headers});
 const found=lookupTechnique(installed.catalog,attackId.toUpperCase());
 if(!found.technique)return NextResponse.json({error:"Technique unavailable"},{status:404,headers});
 return NextResponse.json({version:installed.catalog.release.version,technique:found.technique},{headers});
}

export async function POST(_request:NextRequest,{params}:{params:Promise<{id:string;attackId:string}>}){
 const {id,attackId}=await params;const context=await requireOwnedProject(id).catch(()=>null);
 if(!context)return NextResponse.json({error:"Investigation unavailable"},{status:404,headers});
 const installed=await getEnterpriseCatalog();
 if(installed.status!=="AVAILABLE"||!installed.catalog)return NextResponse.json({error:"CATALOG_UNAVAILABLE"},{status:503,headers});
 const found=lookupTechnique(installed.catalog,attackId.toUpperCase());const technique=found.technique as Record<string,unknown>|null;
 if(!technique||technique.revoked===true||technique.deprecated===true)return NextResponse.json({error:"Only active catalog techniques can be added."},{status:400,headers});
 const normalized=String(technique.attackId);const existing=await context.supabase.from("mitre_techniques").select("id").eq("project_id",id).eq("technique_id",normalized).maybeSingle();
 if(existing.error)return NextResponse.json({error:"Technique lookup unavailable"},{status:503,headers});
 if(existing.data)return NextResponse.json({id:existing.data.id,created:false},{headers});
 const tacticIds=Array.isArray(technique.tacticIds)?technique.tacticIds as string[]:[];
 const tacticNames=new Map((installed.catalog.tactics as {attackId:string;name:string}[]).map(t=>[t.attackId,t.name]));
 const inserted=await context.supabase.from("mitre_techniques").insert({project_id:id,technique_id:normalized,technique_name:String(technique.name),
  tactic:tacticIds.map(t=>tacticNames.get(t)??t).join(", "),description:String(technique.description??"")}).select("id").single();
 if(inserted.error)return NextResponse.json({error:"Technique could not be added"},{status:400,headers});
 return NextResponse.json({id:inserted.data.id,created:true},{status:201,headers});
}
