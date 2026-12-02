import "server-only";
import { requireOwnedProject } from "@/lib/projects/ownership";
import { getEnterpriseCatalog } from "@/lib/attack/catalog/server";

type Row=Record<string,unknown>;
const text=(value:unknown)=>typeof value==="string"?value:"";
export type AttackCatalogTechnique={attackId:string;name:string;tacticIds:string[];platforms:string[];parentAttackId:string|null;revoked:boolean;deprecated:boolean;officialUrl:string};
export type AttackWorkspaceRecord={id:string;attackId:string;name:string;analystTactic:string;description:string;mappingContexts:string[];sourceCount:number;annotationCount:number;actorCount:number;campaignCount:number;malwareCount:number;assessment:null|{id:string;assessmentId:string;revision:number;status:string;context:string;reviewRequired:boolean;reviewedAt:string}};
export type AttackWorkspaceData={ready:boolean;catalogVersion:string;tactics:{attackId:string;name:string;position:number}[];techniques:AttackCatalogTechnique[];records:AttackWorkspaceRecord[];assessmentReady:boolean;mappingTruncated:boolean;relationshipTruncated:boolean};

export async function loadAttackWorkspace(projectId:string):Promise<AttackWorkspaceData>{
 const context=await requireOwnedProject(projectId);const {supabase}=context;
 const installed=await getEnterpriseCatalog();
 const catalog=installed.status==="AVAILABLE"?installed.catalog as Row:null;
 const [records,outputs,actors,campaigns,malware,assessments]=await Promise.all([
  supabase.from("mitre_techniques").select("id,technique_id,technique_name,tactic,description").eq("project_id",projectId).order("technique_id"),
  supabase.from("source_annotation_outputs").select("source_annotation_id,mitre_technique_id,mapping_context").eq("project_id",projectId).eq("output_type","MITRE_TECHNIQUE").limit(5001),
  supabase.from("threat_actor_mitre_techniques").select("mitre_technique_id,threat_actor_id").eq("project_id",projectId).limit(5001),
  supabase.from("campaign_mitre_techniques").select("mitre_technique_id,campaign_id").eq("project_id",projectId).limit(5001),
  supabase.from("malware_mitre_techniques").select("mitre_technique_id,malware_id").eq("project_id",projectId).limit(5001),
  supabase.from("technique_behavior_assessment_current_v1").select("id,assessment_id,mitre_technique_id,revision,assessment_status,assessment_context,review_required,reviewed_at").eq("project_id",projectId),
 ]);
 if(records.error||outputs.error||actors.error||campaigns.error||malware.error)throw new Error("Unable to load Adversary Behavior Analysis.");
 const missingAssessment=["42P01","42703","PGRST204","PGRST205"].includes(assessments.error?.code??"");
 if(assessments.error&&!missingAssessment)throw new Error("Unable to load behavioral assessment summaries.");
 const assessmentReady=!assessments.error;
 const outputRows=((outputs.data??[]) as Row[]).slice(0,5000),actorRows=((actors.data??[]) as Row[]).slice(0,5000);
 const campaignRows=((campaigns.data??[]) as Row[]).slice(0,5000),malwareRows=((malware.data??[]) as Row[]).slice(0,5000);
 const by=(rows:Row[],key:string)=>{const index=new Map<string,Row[]>();for(const row of rows){const id=text(row[key]);index.set(id,[...(index.get(id)??[]),row]);}return index;};
 const outputIndex=by(outputRows,"mitre_technique_id"),actorIndex=by(actorRows,"mitre_technique_id");
 const campaignIndex=by(campaignRows,"mitre_technique_id"),malwareIndex=by(malwareRows,"mitre_technique_id");
 const assessmentIndex=new Map(((assessments.data??[]) as Row[]).map(row=>[text(row.mitre_technique_id),row]));
 const projectRecords=((records.data??[]) as Row[]).map(row=>{
  const id=text(row.id),mapped=outputIndex.get(id)??[],assessment=assessmentIndex.get(id);
  return {id,attackId:text(row.technique_id),name:text(row.technique_name),analystTactic:text(row.tactic),description:text(row.description),
   mappingContexts:[...new Set(mapped.map(x=>text(x.mapping_context)).filter(Boolean))].sort(),sourceCount:0,
   annotationCount:new Set(mapped.map(x=>text(x.source_annotation_id)).filter(Boolean)).size,actorCount:new Set((actorIndex.get(id)??[]).map(x=>text(x.threat_actor_id))).size,
   campaignCount:new Set((campaignIndex.get(id)??[]).map(x=>text(x.campaign_id))).size,malwareCount:new Set((malwareIndex.get(id)??[]).map(x=>text(x.malware_id))).size,
   assessment:assessment?{id:text(assessment.id),assessmentId:text(assessment.assessment_id),revision:Number(assessment.revision),status:text(assessment.assessment_status),
    context:text(assessment.assessment_context),reviewRequired:assessment.review_required===true,reviewedAt:text(assessment.reviewed_at)}:null};
 });
 // Resolve distinct sources in one bounded query without treating a source as behavior evidence.
 const annotationIds=[...new Set(outputRows.map(row=>text(row.source_annotation_id)).filter(Boolean))];
 if(annotationIds.length){
  const annotations=await supabase.from("source_annotations").select("id,source_id").eq("project_id",projectId).in("id",annotationIds.slice(0,5000));
  if(annotations.error)throw new Error("Unable to resolve technique source counts.");
  const sourceByAnnotation=new Map((annotations.data??[]).map(row=>[row.id,row.source_id]));
  for(const record of projectRecords)record.sourceCount=new Set((outputIndex.get(record.id)??[]).map(row=>sourceByAnnotation.get(text(row.source_annotation_id))).filter(Boolean)).size;
 }
 const tactics=Array.isArray(catalog?.tactics)?(catalog.tactics as Row[]).map(t=>({attackId:text(t.attackId),name:text(t.name),position:Number(t.position)})):[];
 const techniques=Array.isArray(catalog?.techniques)?(catalog.techniques as Row[]).map(t=>({attackId:text(t.attackId),name:text(t.name),
  tacticIds:Array.isArray(t.tacticIds)?t.tacticIds.map(text):[],platforms:Array.isArray(t.platforms)?t.platforms.map(text):[],parentAttackId:text(t.parentAttackId)||null,
  revoked:t.revoked===true,deprecated:t.deprecated===true,officialUrl:text(t.officialUrl)})):[];
 return {ready:Boolean(catalog),catalogVersion:text((catalog?.release as Row)?.version),tactics,techniques,records:projectRecords,assessmentReady,
  mappingTruncated:(outputs.data?.length??0)>5000,relationshipTruncated:[actors,campaigns,malware].some(result=>(result.data?.length??0)>5000)};
}
