import "server-only";
import type { AnnotationQuality } from "@/lib/analysis/annotation-credibility/schema";
import { loadAnnotationQuality } from "@/lib/analysis/annotation-credibility/queries";
import { z } from "zod";
import { requireOwnedProject } from "@/lib/projects/ownership";
import { fusionGroupKinds, fusionRequirementScopes, fusionRequirementColumns, type FusionRequirementScope, type FusionInventoryFilters, type FusionInventoryItem } from "./types";
import countries from "./countries.json";
import type { QuickReadingExtras } from "./quick-reading";
const uuid=z.string().uuid();
const safeUuid=(x:string)=>uuid.safeParse(x).success?x:"";
const take=(x:unknown,n=120)=>typeof x==="string"?x.slice(0,n):"";
const searchSafe=(x:unknown)=>take(x).replace(/[(),.*%_\\]/g," ").trim();
export function parseInventoryFilters(raw:Record<string,string|string[]|undefined>):FusionInventoryFilters {
 const group=take(raw.group,20);
 const scope=take(raw.requirementScope,20) as FusionRequirementScope;
 return {
  q:searchSafe(raw.q),
  type:take(raw.type,40).replace(/[^A-Z_]/g,""),
  source:safeUuid(take(raw.source,50)), gap:safeUuid(take(raw.gap,50)),
  requirement:safeUuid(take(raw.requirement,50)),
  requirementScope:fusionRequirementScopes.includes(scope)?scope:"direct",
  country:/^[A-Z]{2}$/.test(take(raw.country,3))?take(raw.country,3):"",
  state:["UNPROCESSED","PROCESSED","IGNORED"].includes(take(raw.state,20))?take(raw.state,20):"",
  credibility:/^(unevaluated|stale|[1-6])$/.test(take(raw.credibility,16))?take(raw.credibility,16):"",
  attack:/^T\d{4}(?:\.\d{3})?$/.test(take(raw.attack,20).trim().toUpperCase())?take(raw.attack,20).trim().toUpperCase():"",
  group:fusionGroupKinds.includes(group as FusionInventoryFilters["group"])?group as FusionInventoryFilters["group"]:"source",
  page:Math.max(1,Math.min(20000,Number.isFinite(Number(raw.page))?Math.floor(Number(raw.page)):1)),
  sort:["updated_at","created_at","title"].includes(take(raw.sort,20))?take(raw.sort,20):"updated_at",
 };
}
export async function loadFusionInventory(projectId:string, filters:FusionInventoryFilters) {
 const context=await requireOwnedProject(projectId);
 const {supabase}=context;
 const scoped=Boolean(filters.requirement)||filters.group==="requirement";
 const requirementScope=filters.requirementScope??"direct";
 const columns="project_id,record_type,record_id,title,summary,preview_text,created_at,updated_at,origin_kind,source_id,source_annotation_id,processing_state,metadata,annotation_ids,source_ids,gap_ids,requirement_ids,country_codes";
 const makeQuery=(manual:boolean, credibility?:string, attack=false)=>{
  const assignmentColumns=manual?",assigned_source_ids,assigned_gap_ids,assigned_requirement_ids":"";
  const reviewColumns=credibility?",annotation_review_id,annotation_credibility,annotation_credibility_stale,annotation_reviewed_at,annotation_subject_status,annotation_source_reliability,annotation_source_reliability_stale":"";
  const attackColumns=attack?",attack_ids":"";
  const scopeColumns=scoped?",direct_requirement_ids,inherited_requirement_ids,all_requirement_ids":"";
  let query=supabase.from(scoped?"fusion_inventory_requirement_scope_v1":attack?"fusion_inventory_attack_v1":credibility?"fusion_inventory_annotation_quality_v1":"fusion_inventory_items")
    .select(columns+assignmentColumns+reviewColumns+attackColumns+scopeColumns,{count:"exact"}).eq("project_id",projectId);
  if(filters.q)query=query.or(`title.ilike.%${filters.q}%,summary.ilike.%${filters.q}%,preview_text.ilike.%${filters.q}%`);
  if(credibility) {
    query=query.eq("record_type","ANNOTATION");
    if(credibility==="stale")query=query.eq("annotation_credibility_stale",true);
    else if(credibility==="unevaluated")query=query.eq("annotation_subject_status","ACTIVE").is("annotation_review_id",null);
    else query=query.eq("annotation_credibility",Number(credibility)).eq("annotation_credibility_stale",false);
  } else if(filters.type)query=query.eq("record_type",filters.type);
  if(filters.source)query=manual?query.or(`source_ids.cs.{${filters.source}},assigned_source_ids.cs.{${filters.source}}`):
    query.contains("source_ids",[filters.source]);
  if(filters.gap)query=manual?query.or(`gap_ids.cs.{${filters.gap}},assigned_gap_ids.cs.{${filters.gap}}`):
    query.contains("gap_ids",[filters.gap]);
  if(filters.requirement)query=query.contains(fusionRequirementColumns[requirementScope],[filters.requirement]);
  if(filters.country)query=query.contains("country_codes",[filters.country]);
  if(filters.state)query=query.eq("processing_state",filters.state);
  if(attack)query=query.contains("attack_ids",[filters.attack]);
  return query.order(filters.sort,{ascending:filters.sort==="title"}).order("record_type",{ascending:true})
   .order("record_id",{ascending:true}).range((filters.page-1)*50,filters.page*50-1);
 };
 let credibilityFilterUnavailable=false,attackFilterUnavailable=false;
 let attackActive=Boolean(filters.attack);
 let result=await makeQuery(true,filters.credibility,attackActive);
 // Scope depends on the new invoker view. Never silently broaden the results.
 if(result.error && scoped)throw Error("Requirement scope unavailable. Apply the Fusion requirement scope migration.");
 if(result.error&&attackActive){
  attackFilterUnavailable=true;attackActive=false;
  result=await makeQuery(true,filters.credibility,false);
 }
 if(result.error && filters.credibility){
  credibilityFilterUnavailable=true;
  result=await makeQuery(true,undefined,attackActive);
 }
 let assignmentReady=true;
 // Allow the existing read-only Inventory to keep working before SQL 076 is deployed.
 if(result.error && ["42703","PGRST204"].includes(result.error.code)){
  assignmentReady=false;
  result=await makeQuery(false,credibilityFilterUnavailable?undefined:filters.credibility,attackActive);
 }
 if(result.error)throw Error("Unable to load Fusion Inventory records");
 const rows=(result.data??[]) as unknown as Record<string,unknown>[];
 const items=rows.map(row=>({
   ...row,assigned_source_ids:row.assigned_source_ids??[],
   assigned_gap_ids:row.assigned_gap_ids??[],
   assigned_requirement_ids:row.assigned_requirement_ids??[]
 })) as unknown as FusionInventoryItem[];
 const idsFor=(kind:string)=>items.filter(i=>i.record_type===kind).map(i=>i.record_id);
 const sourceRecordIds=idsFor("SOURCE"), indicatorIds=idsFor("INDICATOR"),
  noteIds=idsFor("RESEARCH_NOTE"), requirementIds=idsFor("COLLECTION_REQUIREMENT"), mitreIds=idsFor("MITRE");
 const sourceIds=[...new Set(items.flatMap(i=>[...i.source_ids,...i.assigned_source_ids]))];
 const gapIds=[...new Set(items.flatMap(i=>[...i.gap_ids,...i.assigned_gap_ids]))];
 const annotationIds=items.filter(item=>item.record_type==="ANNOTATION").map(item=>item.record_id);
 const filterApplied=Boolean(filters.credibility && !credibilityFilterUnavailable);
 const filteredQuality=Object.fromEntries(rows.map(row=>[row.record_id,{
   annotation_id:row.record_id,source_id:row.source_id,subject_status:row.annotation_subject_status,
   review_id:row.annotation_review_id,credibility:row.annotation_credibility,stale:row.annotation_credibility_stale,
   reviewed_at:row.annotation_reviewed_at,source_reliability:row.annotation_source_reliability,
   source_reliability_stale:row.annotation_source_reliability_stale,
 }])) as Record<string,AnnotationQuality>;
 const [sources,gaps,requirements,annotationQuality,sourceNotes,indicatorNotes,researchNotes,requirementNotes,mitreMappings]=await Promise.all([

  sourceIds.length?supabase.from("sources").select("id,title").eq("project_id",projectId).in("id",sourceIds):Promise.resolve({data:[],error:null}),
  gapIds.length?supabase.from("investigation_information_gaps").select("id,description").eq("project_id",projectId).in("id",gapIds):Promise.resolve({data:[],error:null}),
  supabase.from("collection_requirements").select("id,requirement").eq("project_id",projectId).order("sort_order",{ascending:true}).order("id",{ascending:true}),
  filterApplied ? Promise.resolve(filteredQuality) : loadAnnotationQuality(context,annotationIds),
  sourceRecordIds.length?supabase.from("sources").select("id,analyst_notes").eq("project_id",projectId).in("id",sourceRecordIds):Promise.resolve({data:[],error:null}),
  indicatorIds.length?supabase.from("indicators").select("id,analyst_rationale,current_relevance,status").eq("project_id",projectId).in("id",indicatorIds):Promise.resolve({data:[],error:null}),
  noteIds.length?supabase.from("research_notes").select("id,content").eq("project_id",projectId).in("id",noteIds):Promise.resolve({data:[],error:null}),
  requirementIds.length?supabase.from("collection_requirements").select("id,rationale").eq("project_id",projectId).in("id",requirementIds):Promise.resolve({data:[],error:null}),
  mitreIds.length?supabase.from("source_annotation_outputs").select("id,mitre_technique_id,mapping_rationale,mapping_context").eq("project_id",projectId).in("mitre_technique_id",mitreIds).eq("output_type","MITRE_TECHNIQUE").order("id",{ascending:true}).limit(201):Promise.resolve({data:[],error:null}),
 ]);
 if(sources.error||gaps.error||requirements.error) throw new Error("Unable to resolve investigation provenance.");
 const toMap=(rows:Record<string,unknown>[],field:string)=>Object.fromEntries(rows.map(r=>[String(r.id),String(r[field]??"")]));
 const labels={
  source:toMap((sources.data??[]) as Record<string,unknown>[],"title"),
  gap:toMap((gaps.data??[]) as Record<string,unknown>[],"description"),
  requirement:toMap((requirements.data??[]) as Record<string,unknown>[],"requirement"),
  country:Object.fromEntries(countries.map(c=>[c.iso2,c.name])),
 };
 const quickReading:QuickReadingExtras={};
 const add=(kind:string,id:unknown,label:string,value:unknown)=>{
  if(typeof id!=="string"||typeof value!=="string"||!value.trim())return;
  const key=kind+":"+id;
  (quickReading[key]??=[]).push({label,text:value});
 };
 const readExtras=(kind:string,ids:string[],response:{data:unknown;error:unknown},fields:[string,string][])=>{
  if(response.error){
   for(const id of ids)add(kind,id,"Reading status","Additional record notes unavailable. Open record details to retry.");
   return;
  }
  for(const row of (response.data??[]) as Record<string,unknown>[])
   for(const [field,label] of fields)add(kind,row.id,label,row[field]);
 };
 readExtras("SOURCE",sourceRecordIds,sourceNotes,[["analyst_notes","Analyst note"]]);
 readExtras("INDICATOR",indicatorIds,indicatorNotes,[["analyst_rationale","Analyst rationale"],["current_relevance","Current relevance"],["status","Indicator status"]]);
 readExtras("RESEARCH_NOTE",noteIds,researchNotes,[["content","Research note"]]);
 readExtras("COLLECTION_REQUIREMENT",requirementIds,requirementNotes,[["rationale","Requirement rationale"]]);
 if(mitreMappings.error){
  for(const id of mitreIds)add("MITRE",id,"Reading status","Mapping explanations unavailable. Open record details to retry.");
 }else{
  const mappings=(mitreMappings.data??[]) as Record<string,unknown>[];
  for(const row of mappings.slice(0,200)){
   const context=typeof row.mapping_context==="string"?` (${row.mapping_context})`:"";
   add("MITRE",row.mitre_technique_id,"Mapping rationale"+context,row.mapping_rationale);
  }
  if(mappings.length>200)for(const id of mitreIds)add("MITRE",id,"Reading status","Mapping explanations limited to the first 200 on this page. Open record details for all mappings.");
 }
 return {items,count:result.count??0,labels,assignmentReady,annotationQuality,credibilityFilterUnavailable,attackFilterUnavailable,quickReading};
}
