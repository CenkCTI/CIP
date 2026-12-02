import "server-only";
import { z } from "zod";
import type { requireOwnedProject } from "@/lib/projects/ownership";
import { materialTypes } from "./schema";

type Context = Awaited<ReturnType<typeof requireOwnedProject>>;
export type Search = Record<string, string | string[] | undefined>;
export const value = (input: unknown) => typeof input === "string" ? input : "";
export const pageOf = (input: unknown) => Math.max(1, Math.min(500, Math.floor(Number(value(input)) || 1)));
export const searchTerm = (input: unknown) => value(input).slice(0, 100).replace(/[(),.*%_\\]/g, " ").trim();

export async function materialChoices({ supabase, projectId }: Context, options: Search) {
  const page = pageOf(options.materialPage);
  const family = z.enum(materialTypes).safeParse(options.type);
  const type = family.success ? family.data : "ANNOTATION";
  const terms = searchTerm(options.materialQ);
  const offset = (page - 1) * 20;
  if (type === "SOURCE_CLAIM_ASSERTION" || type === "INFRASTRUCTURE_CLUSTER") {
    const table = type === "SOURCE_CLAIM_ASSERTION" ? "source_claim_assertions" : "infrastructure_clusters";
    const field = type === "SOURCE_CLAIM_ASSERTION" ? "stance" : "name";
    let query = supabase.from(table).select(`id,${field}`, { count: "exact" }).eq("project_id", projectId);
    if (terms && type === "INFRASTRUCTURE_CLUSTER") query = query.ilike("name", `%${terms}%`);
    const result = await query.order("id").range(offset, offset + 19);
    const rows = result.data as unknown as Record<string, string>[] | null;
    return { type, page, count: result.count, error: result.error, items: (rows ?? []).map(row => ({
      id: row.id, title: row[field], preview: "", source: "", grade: null as number | null,
    })) };
  }
  const annotations = type === "ANNOTATION";
  const table = annotations ? "fusion_inventory_annotation_quality_v1" : "fusion_inventory_items";
  const columns = "record_id,title,preview_text,source_id" + (annotations ? ",annotation_credibility" : "");
  let query = supabase.from(table).select(columns, { count: "exact" }).eq("project_id", projectId).eq("record_type", type);
  if (terms) query = query.or(`title.ilike.%${terms}%,preview_text.ilike.%${terms}%`);
  if (z.uuid().safeParse(options.source).success) query = query.contains("source_ids", [String(options.source)]);
  const result = await query.order("record_id").range(offset, offset + 19);
  const rows = result.data as unknown as {
    record_id: string; title: string; preview_text: string | null; source_id: string | null; annotation_credibility?: number
  }[] | null;
  return { type, page, count: result.count, error: result.error, items: (rows ?? []).map(row => ({
    id: row.record_id, title: row.title, preview: row.preview_text?.slice(0, 280) ?? "", source: row.source_id ?? "", grade: row.annotation_credibility ?? null,
  })) };
}
