import "server-only";
import { requireOwnedProject } from "@/lib/projects/ownership";
import { z } from "zod";
import { getEnterpriseCatalog,lookupTechnique } from "@/lib/attack/catalog/server";

export const profileKinds = { actors:"ACTOR",campaigns:"CAMPAIGN",malware:"MALWARE" } as const;
export type ProfileModule=keyof typeof profileKinds;
export type ProfileTechnique={
  mitre_technique_id:string;attack_id:string;analyst_name:string;analyst_tactic:string;official_name:string|null;
  release_version:string|null;official_tactics:string[];catalog_status:string;technique_kind:string;
  relationship_table:string;linked_at:string;relationship_id:string;
  officialUrl:string|null;parentAttackId:string|null;officialMetadataAvailable:boolean;
};
export type ProfileMapping={
  mapping_id:string;entity_output_id:string;mitre_technique_id:string;attack_id:string;annotation_id:string;
  source_id:string;source_title:string;page_number:number|null;source_wording:string|null;mapping_origin:string;
  mapping_context:string|null;mapping_rationale:string|null;attack_catalog_release:string|null;entity_mapping_origin:string;
  evidence_id:string|null;archived_at:string|null;source_reliability:string|null;source_reliability_stale:boolean|null;
  credibility:number|null;credibility_stale:boolean|null;subject_status:string|null;
};
export type ProfileAssessment={
  mitre_technique_id:string;id:string;assessment_scope:string;assessment_status:string;assessment_context:string;
  revision:number;review_required:boolean;observation_start:string|null;observation_end:string|null;limitations:string;
};
type Summary={unique_techniques:number;tactic_memberships:number;parent_techniques:number;subtechniques:number;unresolved:number};
const zero:Summary={unique_techniques:0,tactic_memberships:0,parent_techniques:0,subtechniques:0,unresolved:0};
const comparisonSchema=z.object({shared:z.number(),only_a:z.number(),only_b:z.number(),items:z.array(z.object({
  technique_id:z.string(),attack_id:z.string(),name:z.string(),kind:z.enum(["shared","only_a","only_b"])
}))});
const targetSchema=z.string().regex(/^(ACTOR|CAMPAIGN|MALWARE):[0-9a-f-]{36}$/i);
const uuid=z.string().uuid();
export const profilePageSize=25;
export async function loadThreatBehaviorProfile(projectId:string,module:ProfileModule,profileId:string,page:number,compare?:string){
  const {supabase}=await requireOwnedProject(projectId);
  const kind=profileKinds[module];
  const scoped=(table:string,columns:string)=>supabase.from(table).select(columns,{count:"exact"}).eq("project_id",projectId).eq("profile_type",kind).eq("profile_id",profileId);
  const offset=(page-1)*profilePageSize;
  const [summary,techniques,tactics,actorOptions,campaignOptions,malwareOptions]=await Promise.all([
    scoped("attack_profile_summary_v1","*").maybeSingle(),
    scoped("attack_profile_techniques_v1","mitre_technique_id,attack_id,analyst_name,analyst_tactic,official_name,release_version,official_tactics,catalog_status,technique_kind,relationship_table,linked_at,relationship_id").order("attack_id").order("mitre_technique_id").range(offset,offset+profilePageSize-1),
    scoped("attack_profile_tactics_v1","tactic,technique_count").order("tactic"),
    supabase.from("threat_actors").select("id,name").eq("project_id",projectId).order("name").order("id").limit(100),
    supabase.from("campaigns").select("id,name").eq("project_id",projectId).order("name").order("id").limit(100),
    supabase.from("malware").select("id,name").eq("project_id",projectId).order("name").order("id").limit(100),
  ]);
  if(summary.error||techniques.error||tactics.error)return null;
  const installed=await getEnterpriseCatalog();
  const catalog=installed.status==="AVAILABLE"?installed.catalog:null;
  const rows=((techniques.data??[]) as unknown as Omit<ProfileTechnique,"officialUrl"|"parentAttackId"|"officialMetadataAvailable">[]).map(row=>{
    const ref=catalog&&row.release_version===catalog.release.version?lookupTechnique(catalog,row.attack_id).technique:null;
    return {...row,officialUrl:ref?.officialUrl??null,parentAttackId:ref?.parentAttackId??null,officialMetadataAvailable:Boolean(ref)};
  });
  const ids=rows.map(t=>t.mitre_technique_id);
  const [mappings,assessments]=await Promise.all([
    ids.length?scoped("attack_profile_mapping_context_v1","*").in("mitre_technique_id",ids).order("created_at",{ascending:false}).order("mapping_id").limit(100):Promise.resolve({data:[],count:0,error:null}),
    ids.length?supabase.from("technique_behavior_assessment_current_v1").select("mitre_technique_id,id,assessment_scope,assessment_status,assessment_context,revision,review_required,observation_start,observation_end,limitations").eq("project_id",projectId).eq("assessment_scope","INVESTIGATION").in("mitre_technique_id",ids):Promise.resolve({data:[],error:null}),
  ]);
  const optionsAvailable=![actorOptions,campaignOptions,malwareOptions].some(x=>x.error);
  const options=optionsAvailable?[
    ...(actorOptions.data??[]).map(x=>({value:"ACTOR:"+x.id,label:"Actor · "+x.name})),
    ...(campaignOptions.data??[]).map(x=>({value:"CAMPAIGN:"+x.id,label:"Campaign · "+x.name})),
    ...(malwareOptions.data??[]).map(x=>({value:"MALWARE:"+x.id,label:"Malware · "+x.name})),
  ].filter(x=>x.value!==kind+":"+profileId):[];
  let comparison:z.infer<typeof comparisonSchema>|null=null;
  let compareError=false;
  if(compare){
    const target=targetSchema.safeParse(compare);
    const [targetKind,targetId]=target.success?target.data.split(":"):["",""];
    if(!target.success||!uuid.safeParse(targetId).success||!options.some(x=>x.value===compare))compareError=true;
    else {
      const result=await supabase.rpc("compare_attack_profiles_v1",{p_project:projectId,p_type_a:kind,p_id_a:profileId,p_type_b:targetKind,p_id_b:targetId});
      const parsed=comparisonSchema.safeParse(result.data);
      if(result.error||!parsed.success)compareError=true;else comparison=parsed.data;
    }
  }
  return {summary:(summary.data??zero) as unknown as Summary,rows,tactics:(tactics.data??[]) as unknown as {tactic:string;technique_count:number}[],
    mappings:mappings.error?null:(mappings.data??[]) as unknown as ProfileMapping[],mappingCount:mappings.error?null:mappings.count,
    assessments:assessments.error?null:(assessments.data??[]) as unknown as ProfileAssessment[],
    options,optionsAvailable,comparison,compareError};
}
