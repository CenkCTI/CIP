import "server-only";
import { z } from "zod";
import type { requireOwnedProject } from "@/lib/projects/ownership";
import { materialTypes } from "./schema";
import { loadAnnotationQuality } from "@/lib/analysis/annotation-credibility/queries";

type Context = Awaited<ReturnType<typeof requireOwnedProject>>;
export type Search = Record<string, string | string[] | undefined>;
export const value = (input: unknown) => typeof input === "string" ? input : "";
export const pageOf = (input: unknown) => Math.max(1, Math.min(500, Math.floor(Number(value(input)) || 1)));
export const searchTerm = (input: unknown) => value(input).slice(0, 100).replace(/[(),.*%_\\]/g, " ").trim();

export async function materialChoices(context: Context, options: Search) {
  const {supabase,projectId}=context;
  const page = pageOf(options.materialPage);
  const family = z.enum(materialTypes).safeParse(options.type);
  const type = family.success ? family.data : "ANNOTATION";
  const requirement = z.uuid().safeParse(options.materialRequirement);
  const scope = options.materialScope === "all" ? "all" : options.materialScope === "inherited" ? "inherited" : "direct";
  const source = z.uuid().safeParse(options.source);
  const special = type === "SOURCE_CLAIM_ASSERTION" || type === "INFRASTRUCTURE_CLUSTER" || type === "BEHAVIOR_ASSESSMENT";
  const [sources, requirements] = await Promise.all([
    supabase.from("sources").select("id,title").eq("project_id",projectId).is("archived_at",null).order("title").order("id").limit(500),
    supabase.from("collection_requirements").select("id,requirement").eq("project_id",projectId).order("sort_order").order("id").limit(500),
  ]);
  const facets = {sources:sources.data??[],requirements:requirements.data??[],scope,facetError:Boolean(sources.error||requirements.error),special};
  const pageSize = 10;
  // Do not silently drop a requested provenance filter for non-inventory families.
  if (special && (requirement.success || source.success)) return {
    ...facets,type,page,count:0,error:null,unsupportedFilter:true,items:[],
  };

  const terms = searchTerm(options.materialQ);
  const offset = (page - 1) * pageSize;
  if (type === "BEHAVIOR_ASSESSMENT") {
    let query = supabase.from("technique_behavior_assessment_current_v1")
      .select("assessment_id,assessment_status,assessment_context,revision,mitre_technique_id",{count:"exact"}).eq("project_id",projectId);
    if(terms)query=query.ilike("assessment_context",`%${terms}%`);
    const result=await query.order("reviewed_at",{ascending:false}).order("assessment_id").range(offset,offset+pageSize-1);
    const techniqueIds=[...new Set((result.data??[]).map(row=>row.mitre_technique_id))];
    const techniques=techniqueIds.length?await supabase.from("mitre_techniques").select("id,technique_id,technique_name").eq("project_id",projectId).in("id",techniqueIds):{data:[],error:null};
    const names=new Map((techniques.data??[]).map(row=>[row.id,`${row.technique_id} · ${row.technique_name}`]));
    return {...facets,type,page,count:result.count,error:result.error??techniques.error,items:(result.data??[]).map(row=>({id:row.assessment_id,
      title:`${names.get(row.mitre_technique_id)??"Technique"} · ${row.assessment_status.replaceAll("_"," ")}`,
      preview:`Revision ${row.revision} · ${row.assessment_context}`.slice(0,280),source:"",grade:null as number|null}))};
  }
  if (type === "SOURCE_CLAIM_ASSERTION" || type === "INFRASTRUCTURE_CLUSTER") {
    const table = type === "SOURCE_CLAIM_ASSERTION" ? "source_claim_assertions" : "infrastructure_clusters";
    const field = type === "SOURCE_CLAIM_ASSERTION" ? "stance" : "name";
    let query = supabase.from(table).select(`id,${field}`, { count: "exact" }).eq("project_id", projectId);
    if (terms && type === "INFRASTRUCTURE_CLUSTER") query = query.ilike("name", `%${terms}%`);
    const result = await query.order("id").range(offset, offset + pageSize - 1);
    const rows = result.data as unknown as Record<string, string>[] | null;
    return { ...facets, type, page, count: result.count, error: result.error, items: (rows ?? []).map(row => ({
      id: row.id, title: row[field], preview: "", source: "", grade: null as number | null,
    })) };
  }
  const annotations = type === "ANNOTATION";
  const scoped = requirement.success;
  const table = scoped ? "fusion_inventory_requirement_scope_v1" : annotations ? "fusion_inventory_annotation_quality_v1" : "fusion_inventory_items";
  const columns = "record_id,title,preview_text,source_id,source_ids" + (annotations && !scoped ? ",annotation_credibility" : "");
  let query = supabase.from(table).select(columns, { count: "exact" }).eq("project_id", projectId).eq("record_type", type);
  if (terms) query = query.or(`title.ilike.%${terms}%,preview_text.ilike.%${terms}%`);
  if (source.success) query = query.contains("source_ids", [source.data]);
  if (requirement.success) query = query.contains(scope === "all" ? "all_requirement_ids" : scope === "inherited" ? "inherited_requirement_ids" : "direct_requirement_ids", [requirement.data]);
  const result = await query.order("title").order("record_id").range(offset, offset + pageSize - 1);
  const rows = result.data as unknown as {
    record_id: string; title: string; preview_text: string | null; source_id: string | null; source_ids?: string[]; annotation_credibility?: number
  }[] | null;
  const quality=annotations&&scoped&&!result.error?await loadAnnotationQuality(context,(rows??[]).map(row=>row.record_id)):null;
  return { ...facets, type, page, count: result.count, error: result.error, items: (rows ?? []).map(row => ({
    id: row.record_id, title: row.title, preview: row.preview_text?.slice(0, 280) ?? "", source: row.source_id ?? row.source_ids?.[0] ?? "", grade: row.annotation_credibility ?? quality?.[row.record_id]?.credibility ?? null,
  })) };
}
