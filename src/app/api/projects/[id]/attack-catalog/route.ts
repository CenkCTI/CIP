import { NextRequest,NextResponse } from "next/server";
import { z } from "zod";
import { requireOwnedProject } from "@/lib/projects/ownership";
import { getEnterpriseCatalog,searchTechniques } from "@/lib/attack/catalog/server";
import { loadAnnotationQuality } from "@/lib/analysis/annotation-credibility/queries";
import type { CatalogSearchResponse } from "@/lib/attack/mapping-contract";
const filters=z.object({
  source:z.uuid(),annotation:z.uuid(),q:z.string().max(200).default(""),
  tactic:z.string().regex(/^(TA\d{4})?$/).default(""),platform:z.string().max(100).default(""),
  status:z.enum(["active","historical","all"]).default("active"),
  offset:z.coerce.number().int().min(0).max(10000).default(0),
});
const headers={"Cache-Control":"private, no-store","X-Content-Type-Options":"nosniff"};
export async function GET(request:NextRequest,{params}:{params:Promise<{id:string}>}){
  const {id}=await params;
  const context=await requireOwnedProject(id).catch(()=>null);
  if(!context)return NextResponse.json({error:"Investigation unavailable"},{status:404,headers});
  const parsed=filters.safeParse(Object.fromEntries(request.nextUrl.searchParams));
  if(!parsed.success)return NextResponse.json({error:"Invalid catalog filters"},{status:400,headers});
  const f=parsed.data;
  const [annotation,source]=await Promise.all([
    context.supabase.from("source_annotations").select("id").eq("project_id",id).eq("source_id",f.source).eq("id",f.annotation).maybeSingle(),
    context.supabase.from("sources").select("title").eq("project_id",id).eq("id",f.source).maybeSingle(),
  ]);
  if(annotation.error||!annotation.data||source.error||!source.data)return NextResponse.json({error:"Annotation unavailable"},{status:404,headers});
  const installed=await getEnterpriseCatalog();
  if(installed.status!=="AVAILABLE"||!installed.catalog)return NextResponse.json({error:"CATALOG_UNAVAILABLE"},{status:503,headers});
  const c=installed.catalog;
  const found=searchTechniques(c,{query:f.q,tacticId:f.tactic,platform:f.platform,status:f.status,offset:f.offset,limit:20});
  const ids=found.items.map((t:{attackId:string})=>t.attackId);
  const [existing,quality]=await Promise.all([
    ids.length?context.supabase.from("mitre_techniques").select("technique_id").eq("project_id",id).in("technique_id",ids):Promise.resolve({data:[],error:null}),
    loadAnnotationQuality(context,[f.annotation]),
  ]);
  if(existing.error)return NextResponse.json({error:"Investigation technique lookup unavailable"},{status:503,headers});
  const existingIds=new Set((existing.data??[]).map(t=>t.technique_id));
  const tactics=(c.tactics as {attackId:string;name:string}[]).map(t=>({id:t.attackId,name:t.name}));
  const platforms=[...new Set((c.techniques as {platforms:string[]}[]).flatMap(t=>t.platforms))].sort();
  const response:CatalogSearchResponse={version:c.release.version,items:found.items.map((t:Omit<CatalogSearchResponse["items"][number],"existing">)=>({...t,description:t.description.slice(0,2000),existing:existingIds.has(t.attackId)})),total:found.total??0,tactics,platforms,sourceTitle:source.data.title,quality:quality?.[f.annotation]??null};
  return NextResponse.json(response,{headers});
}
