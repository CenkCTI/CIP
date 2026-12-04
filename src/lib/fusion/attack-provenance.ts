import "server-only";
import type { requireOwnedProject } from "@/lib/projects/ownership";
import { getEnterpriseCatalog,lookupTechnique } from "@/lib/attack/catalog/server";
import { loadAnnotationQuality } from "@/lib/analysis/annotation-credibility/queries";
import type { FusionAttackOfficialReference,FusionAttackProvenance } from "./types";

type Context=Awaited<ReturnType<typeof requireOwnedProject>>;
type Row=Record<string,unknown>;
const text=(value:unknown)=>typeof value==="string"?value:"";

function officialReference(catalog:Record<string,unknown>|null,attackId:string):FusionAttackOfficialReference|null{
 if(!catalog)return null;
 const match=lookupTechnique(catalog,attackId);
 const technique=match.technique as Record<string,unknown>|null;
 if(!technique)return null;
 const tactics=Array.isArray(catalog.tactics)?catalog.tactics as Row[]:[];
 const tacticNames=new Map(tactics.map(t=>[text(t.attackId),text(t.name)]));
 return {status:match.status,attackId:text(technique.attackId),name:text(technique.name),description:text(technique.description),
  officialUrl:text(technique.officialUrl),releaseVersion:text((catalog.release as Row)?.version),sourceVersion:text(technique.sourceVersion),
  tactics:Array.isArray(technique.tacticIds)?technique.tacticIds.map(text).map(id=>tacticNames.get(id)??id):[],
  platforms:Array.isArray(technique.platforms)?technique.platforms.map(text):[],parentAttackId:text(technique.parentAttackId)||null,
  revoked:technique.revoked===true,deprecated:technique.deprecated===true};
}

async function associatedEntities(context:Context,techniqueId:string){
 const {supabase,projectId}=context;
 const [actors,campaigns,malware]=await Promise.all([
  supabase.from("threat_actor_mitre_techniques").select("threat_actor_id").eq("project_id",projectId).eq("mitre_technique_id",techniqueId).limit(100),
  supabase.from("campaign_mitre_techniques").select("campaign_id").eq("project_id",projectId).eq("mitre_technique_id",techniqueId).limit(100),
  supabase.from("malware_mitre_techniques").select("malware_id").eq("project_id",projectId).eq("mitre_technique_id",techniqueId).limit(100),
 ]);
 if(actors.error||campaigns.error||malware.error)throw new Error("Unable to resolve explicit ATT&CK entity associations.");
 const actorIds=(actors.data??[]).map(row=>row.threat_actor_id),campaignIds=(campaigns.data??[]).map(row=>row.campaign_id),malwareIds=(malware.data??[]).map(row=>row.malware_id);
 const [actorRows,campaignRows,malwareRows]=await Promise.all([
  actorIds.length?supabase.from("threat_actors").select("id,name").eq("project_id",projectId).in("id",actorIds):Promise.resolve({data:[],error:null}),
  campaignIds.length?supabase.from("campaigns").select("id,name").eq("project_id",projectId).in("id",campaignIds):Promise.resolve({data:[],error:null}),
  malwareIds.length?supabase.from("malware").select("id,name").eq("project_id",projectId).in("id",malwareIds):Promise.resolve({data:[],error:null}),
 ]);
 if(actorRows.error||campaignRows.error||malwareRows.error)throw new Error("Unable to resolve associated entity labels.");
 return [
  ...(actorRows.data??[]).map(row=>({type:"ACTOR" as const,id:row.id,label:row.name})),
  ...(campaignRows.data??[]).map(row=>({type:"CAMPAIGN" as const,id:row.id,label:row.name})),
  ...(malwareRows.data??[]).map(row=>({type:"MALWARE" as const,id:row.id,label:row.name})),
 ];
}

export async function loadFusionAttackProvenance(context:Context,recordType:string,recordId:string):Promise<FusionAttackProvenance>{
 const {supabase,projectId}=context;
 if(recordType!=="ANNOTATION"&&recordType!=="MITRE")return {ready:true,catalogAvailable:true,mappings:[],mappingCount:0,distinctSourceCount:0,truncated:false,techniqueAttackId:null,techniqueOfficial:null,associatedEntities:[]};
 let request=supabase.from("source_annotation_outputs").select(
  "id,source_annotation_id,mitre_technique_id,output_action,mapping_origin,raw_value,normalized_value,created_at,attack_catalog_release,attack_catalog_id,mapping_context,mapping_rationale",
  {count:"exact"},
 ).eq("project_id",projectId).eq("output_type","MITRE_TECHNIQUE");
 request=recordType==="ANNOTATION"?request.eq("source_annotation_id",recordId):request.eq("mitre_technique_id",recordId);
 const outputs=await request.order("created_at",{ascending:true}).order("id",{ascending:true}).limit(100);
 if(outputs.error){
  if(["42703","PGRST204"].includes(outputs.error.code))return {ready:false,catalogAvailable:false,mappings:[],mappingCount:0,distinctSourceCount:0,truncated:false,techniqueAttackId:null,techniqueOfficial:null,associatedEntities:[]};
  throw new Error("Unable to load ATT&CK mapping provenance.");
 }
 const rows=(outputs.data??[]) as Row[];
 const annotationIds=[...new Set(rows.map(row=>text(row.source_annotation_id)).filter(Boolean))];
 const techniqueIds=[...new Set(rows.map(row=>text(row.mitre_technique_id)).filter(Boolean))];
 const [annotations,techniques,quality,installed,directTechnique]=await Promise.all([
  annotationIds.length?supabase.from("source_annotations").select("id,source_id,page_number,selected_text,comment").eq("project_id",projectId).in("id",annotationIds):Promise.resolve({data:[],error:null}),
  techniqueIds.length?supabase.from("mitre_techniques").select("id,technique_id,technique_name").eq("project_id",projectId).in("id",techniqueIds):Promise.resolve({data:[],error:null}),
  loadAnnotationQuality(context,annotationIds),
  getEnterpriseCatalog(),
  recordType==="MITRE"?supabase.from("mitre_techniques").select("id,technique_id,technique_name").eq("project_id",projectId).eq("id",recordId).maybeSingle():Promise.resolve({data:null,error:null}),
 ]);
 if(annotations.error||techniques.error||directTechnique.error)throw new Error("Unable to resolve ATT&CK provenance subjects.");
 const annotationIndex=new Map(((annotations.data??[]) as Row[]).map(row=>[text(row.id),row]));
 const sourceIds=[...new Set(((annotations.data??[]) as Row[]).map(row=>text(row.source_id)).filter(Boolean))];
 const sources=sourceIds.length?await supabase.from("sources").select("id,title").eq("project_id",projectId).in("id",sourceIds):{data:[],error:null};
 if(sources.error)throw new Error("Unable to resolve ATT&CK provenance sources.");
 const sourceIndex=new Map(((sources.data??[]) as Row[]).map(row=>[text(row.id),text(row.title)]));
 const techniqueIndex=new Map(((techniques.data??[]) as Row[]).map(row=>[text(row.id),row]));
 const assessmentTechniqueIds=recordType==="MITRE"?[recordId]:techniqueIds;
 const assessmentResult=assessmentTechniqueIds.length?await supabase.from("technique_behavior_assessment_current_v1")
  .select("id,assessment_id,mitre_technique_id,assessment_status,assessment_context,revision,review_required")
  .eq("project_id",projectId).in("mitre_technique_id",assessmentTechniqueIds):{data:[],error:null};
 const assessmentReady=!assessmentResult.error;
 if(assessmentResult.error&&!['42P01','42703','PGRST204','PGRST205'].includes(assessmentResult.error.code))throw new Error("Unable to resolve behavioral assessments.");
 const catalog=installed.status==="AVAILABLE"?installed.catalog as Record<string,unknown>:null;
 const mappings=rows.map(row=>{
  const annotation=annotationIndex.get(text(row.source_annotation_id))??{};
  const technique=techniqueIndex.get(text(row.mitre_technique_id))??{};
  const attackId=text(row.attack_catalog_id)||text(row.normalized_value)||text(technique.technique_id);
  const annotationId=text(row.source_annotation_id),sourceId=text(annotation.source_id);
  return {outputId:text(row.id),annotationId,sourceId,sourceTitle:sourceIndex.get(sourceId)??"Source",page:typeof annotation.page_number==="number"?annotation.page_number:null,
   sourceWording:text(row.raw_value)||text(annotation.selected_text)||text(annotation.comment),outputAction:text(row.output_action),mappingOrigin:text(row.mapping_origin),
   mappingContext:text(row.mapping_context)||null,mappingRationale:text(row.mapping_rationale)||null,catalogRelease:text(row.attack_catalog_release)||null,
   createdAt:text(row.created_at),investigationTechniqueId:text(row.mitre_technique_id),investigationTechniqueName:text(technique.technique_name),attackId,
   official:officialReference(catalog,attackId),quality:(quality?.[annotationId]??null) as Record<string,unknown>|null};
 });
 const entities=recordType==="MITRE"?await associatedEntities(context,recordId):[];
 const techniqueAttackId=recordType==="MITRE"?text(directTechnique.data?.technique_id):null;
 return {ready:true,catalogAvailable:Boolean(catalog),mappings,mappingCount:outputs.count??mappings.length,
  distinctSourceCount:new Set(mappings.map(mapping=>mapping.sourceId).filter(Boolean)).size,truncated:(outputs.count??0)>100,
  techniqueAttackId,techniqueOfficial:techniqueAttackId?officialReference(catalog,techniqueAttackId):null,associatedEntities:entities,
  assessmentReady,behaviorAssessments:((assessmentResult.data??[]) as Row[]).map(row=>({assessmentId:text(row.assessment_id),reviewId:text(row.id),
   techniqueId:text(row.mitre_technique_id),status:text(row.assessment_status),context:text(row.assessment_context),revision:Number(row.revision),reviewRequired:row.review_required===true}))};
}
